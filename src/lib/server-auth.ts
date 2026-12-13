import crypto from 'crypto';
import { firebaseConfig } from '@/firebase/config';

const CERT_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const res = await fetch(CERT_URL, { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Failed to retrieve Google auth verification certificates.');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await res.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: Date.now() + ttlMs };
  return certs;
}

function base64UrlDecode(str: string): Buffer {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  exp: number;
  iat: number;
}

export async function verifyFirebaseIdToken(
  authHeader: string | null
): Promise<VerifiedFirebaseToken | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      email?: string;
      exp?: number;
      iat?: number;
    };

    const expectedIss = `https://securetoken.google.com/${firebaseConfig.projectId}`;
    if (payload.aud !== firebaseConfig.projectId || payload.iss !== expectedIss) return null;
    if (!payload.sub || !payload.exp || payload.exp * 1000 < Date.now()) return null;

    // Firebase Auth Emulator issues unsigned JWTs (`alg: "none"`) strictly when FIREBASE_AUTH_EMULATOR_HOST is configured.
    if (process.env.FIREBASE_AUTH_EMULATOR_HOST && header.alg === 'none') {
      return {
        uid: payload.sub,
        email: (payload.email || '').toLowerCase(),
        exp: payload.exp,
        iat: payload.iat || 0,
      };
    }

    if (header.alg !== 'RS256' || !header.kid) return null;

    const certs = await getGooglePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    const valid = verifier.verify(cert, base64UrlDecode(parts[2]));
    if (!valid) return null;

    return {
      uid: payload.sub,
      email: (payload.email || '').toLowerCase(),
      exp: payload.exp,
      iat: payload.iat || 0,
    };
  } catch {
    return null;
  }
}
