import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyFirebaseIdToken } from '@/lib/server-auth';

const CheckoutValidationSchema = z.object({
  customerEmail: z.string().email('Valid email address is required'),
  shippingMethod: z.enum(['Standard', 'Express', 'Store Pickup']),
  paymentMethod: z.enum(['COD', 'GCash', 'Bank Transfer', 'Maya']),
  referenceNumber: z.string().optional(),
  hasProofImage: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, 'At least one item is required'),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = CheckoutValidationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          valid: false,
          error: parsed.error.issues[0]?.message || 'Invalid checkout payload',
        },
        { status: 400 }
      );
    }

    const authHeader = req.headers.get('authorization');
    const verifiedUser = await verifyFirebaseIdToken(authHeader);

    if (authHeader && !verifiedUser) {
      return NextResponse.json(
        { valid: false, error: 'Invalid or expired authentication token.' },
        { status: 401 }
      );
    }

    const { paymentMethod, referenceNumber, hasProofImage } = parsed.data;
    const requiresManualVerification = paymentMethod !== 'COD';
    const hasSubmittedProof = Boolean(referenceNumber?.trim() || hasProofImage);

    const expectedPaymentStatus = !requiresManualVerification
      ? 'Unpaid'
      : hasSubmittedProof
        ? 'Pending Verification'
        : 'Unpaid';

    const expectedOrderStatus = !requiresManualVerification
      ? 'Pending'
      : hasSubmittedProof
        ? 'Payment Verification'
        : 'Awaiting Payment';

    return NextResponse.json({
      valid: true,
      authenticatedUid: verifiedUser?.uid || null,
      expectedOrderStatus,
      expectedPaymentStatus,
    });
  } catch {
    return NextResponse.json(
      { valid: false, error: 'Malformed request body.' },
      { status: 400 }
    );
  }
}
