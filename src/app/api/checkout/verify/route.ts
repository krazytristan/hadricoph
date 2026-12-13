import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { Discount, Product } from '@/app/types';
import { verifyFirebaseIdToken } from '@/lib/server-auth';
import { getAdminFirestore } from '@/lib/firebase-admin';
import {
  CheckoutServerError,
  fetchDiscountByCodeRest,
  fetchProductRest,
  fetchStoreSettingsServer,
  resolveAuthoritativeOrderCalculation,
} from '@/lib/checkout-server';

const CheckoutValidationSchema = z.object({
  customerEmail: z.string().email('Valid email address is required'),
  shippingMethod: z.enum(['Standard', 'Express', 'Store Pickup']),
  paymentMethod: z.enum(['COD', 'GCash', 'Bank Transfer', 'Maya']),
  discountCode: z.string().optional(),
  referenceNumber: z.string().optional(),
  hasProofImage: z.boolean().optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().optional(),
        size: z.string().optional(),
        color: z.string().optional(),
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

    const adminDb = getAdminFirestore();
    const settings = await fetchStoreSettingsServer(adminDb);

    if (!settings.allowGuestCheckout && !verifiedUser) {
      return NextResponse.json(
        {
          valid: false,
          code: 'AUTH_REQUIRED',
          error: 'Please sign in to place an online order.',
        },
        { status: 401 }
      );
    }

    const { items, discountCode, shippingMethod, paymentMethod, referenceNumber, hasProofImage } =
      parsed.data;

    // Fetch authoritative products & optional discount from Firestore (Admin SDK or REST)
    const uniqueIds = Array.from(new Set(items.map((i) => i.productId)));
    const productsById = new Map<string, Product>();

    if (adminDb) {
      for (const pid of uniqueIds) {
        const snap = await adminDb.collection('products').doc(pid).get();
        if (snap.exists) {
          productsById.set(pid, { ...(snap.data() as Product), id: snap.id });
        }
      }
    } else {
      const fetched = await Promise.all(uniqueIds.map((pid) => fetchProductRest(pid)));
      fetched.forEach((p, idx) => {
        if (p) productsById.set(uniqueIds[idx], p);
      });
    }

    let discountDoc: Discount | null = null;
    if (discountCode?.trim()) {
      const normalized = discountCode.trim().toUpperCase();
      if (adminDb) {
        const dSnap = await adminDb
          .collection('discounts')
          .where('code', '==', normalized)
          .limit(1)
          .get();
        if (!dSnap.empty) {
          const d = dSnap.docs[0];
          discountDoc = { ...(d.data() as Discount), id: d.id };
        }
      } else {
        discountDoc = await fetchDiscountByCodeRest(normalized);
      }
    }

    const calc = resolveAuthoritativeOrderCalculation({
      requestedItems: items,
      productsById,
      discount: discountDoc,
      discountCode,
      shippingMethod,
      paymentMethod,
      settings,
    });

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
      serverExecutionReady: Boolean(adminDb),
      authenticatedUid: verifiedUser?.uid || null,
      expectedOrderStatus,
      expectedPaymentStatus,
      quote: {
        subtotal: calc.subtotal,
        discountAmount: calc.discountAmount,
        shippingFee: calc.shippingFee,
        taxAmount: calc.taxAmount,
        totalAmount: calc.totalAmount,
        totalQuantity: calc.totalQuantity,
      },
    });
  } catch (err: unknown) {
    if (err instanceof CheckoutServerError) {
      return NextResponse.json(
        { valid: false, code: err.code, error: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { valid: false, error: 'Malformed request or verification error.' },
      { status: 400 }
    );
  }
}
