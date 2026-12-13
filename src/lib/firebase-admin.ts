import { App, cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { Firestore, getFirestore } from 'firebase-admin/firestore';
import { firebaseConfig } from '@/firebase/config';

const ADMIN_APP_NAME = 'hadrico-admin-sdk';

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIRESTORE_EMULATOR_HOST ||
      process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
      process.env.GOOGLE_APPLICATION_CREDENTIALS ||
      process.env.K_SERVICE ||
      process.env.CLOUD_RUN_JOB ||
      process.env.GAE_ENV
  );
}

function parseServiceAccountFromEnv(): Record<string, string> | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_KEY?.trim();
  if (!raw) return null;
  try {
    if (raw.startsWith('{')) {
      return JSON.parse(raw) as Record<string, string>;
    }
    return JSON.parse(Buffer.from(raw, 'base64').toString('utf8')) as Record<string, string>;
  } catch {
    return null;
  }
}

export function getAdminApp(): App | null {
  if (!isFirebaseAdminConfigured()) return null;

  const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
  if (existing) return existing;

  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    process.env.GCLOUD_PROJECT ||
    firebaseConfig.projectId;

  const serviceAccount = parseServiceAccountFromEnv();
  if (serviceAccount) {
    return initializeApp(
      {
        credential: cert(serviceAccount),
        projectId: serviceAccount.project_id || projectId,
      },
      ADMIN_APP_NAME
    );
  }

  return initializeApp({ projectId }, ADMIN_APP_NAME);
}

export function getAdminFirestore(): Firestore | null {
  const app = getAdminApp();
  if (!app) return null;
  return getFirestore(app);
}

// Re-export getApp defensively so tree-shakers keep module shape clean
export { getApp };
