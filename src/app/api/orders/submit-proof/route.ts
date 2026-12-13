import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { OrderStatus, PaymentRecord, SalesTransaction } from '@/app/types';
import { verifyFirebaseIdToken } from '@/lib/server-auth';
import { getAdminFirestore } from '@/lib/firebase-admin';
import { CheckoutServerError } from '@/lib/checkout-server';

const SubmitProofSchema = z.object({
  orderId: z.string().min(1),
  referenceNumber: z.string().max(120).optional().default(''),
  proofImageDataUrl: z.string().max(1_300_000).optional().default(''),
  notes: z.string().max(400).optional().default(''),
});

export async function POST(req: NextRequest) {
  try {
    const adminDb = getAdminFirestore();
    if (!adminDb) {
      return NextResponse.json(
        {
          code: 'ADMIN_CREDENTIALS_MISSING',
          error: 'Server Admin credentials required for payment proof submission.',
        },
        { status: 503 }
      );
    }

    const verifiedUser = await verifyFirebaseIdToken(req.headers.get('authorization'));
    if (!verifiedUser) {
      return NextResponse.json(
        { code: 'UNAUTHORIZED', error: 'Sign in required to submit payment proof.' },
        { status: 401 }
      );
    }

    const parsed = SubmitProofSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid proof payload.' },
        { status: 400 }
      );
    }

    const { orderId, referenceNumber, proofImageDataUrl, notes } = parsed.data;
    if (!referenceNumber.trim() && !proofImageDataUrl.trim()) {
      return NextResponse.json(
        { error: 'Please provide a payment reference number or upload a receipt image.' },
        { status: 400 }
      );
    }
    if (proofImageDataUrl && !proofImageDataUrl.startsWith('data:image/')) {
      return NextResponse.json({ error: 'Receipt must be an image.' }, { status: 400 });
    }

    const nowIso = new Date().toISOString();

    await adminDb.runTransaction(async (tx) => {
      const orderRef = adminDb.collection('orders').doc(orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw new CheckoutServerError('Order not found.', 404, 'ORDER_NOT_FOUND');
      }

      const order = { ...(orderSnap.data() as SalesTransaction), id: orderSnap.id };
      const isOwner =
        (order.customerUid && order.customerUid === verifiedUser.uid) ||
        (order.customerEmail &&
          verifiedUser.email &&
          order.customerEmail.toLowerCase() === verifiedUser.email.toLowerCase());

      if (!isOwner) {
        throw new CheckoutServerError(
          'Forbidden: You can only submit proofs for your own orders.',
          403,
          'FORBIDDEN'
        );
      }

      if (!['Pending', 'Awaiting Payment', 'Payment Verification'].includes(order.status)) {
        throw new CheckoutServerError(
          `Cannot modify payment proof once order is ${order.status}.`,
          400,
          'INVALID_STATE'
        );
      }
      if (order.paymentStatus === 'Paid') {
        throw new CheckoutServerError('Order payment is already verified.', 400, 'ALREADY_PAID');
      }

      const payRef = adminDb.collection('payments').doc(orderId);
      const paySnap = await tx.get(payRef);

      const nextHistory = [
        ...(order.statusHistory || []),
        {
          status: 'Payment Verification' as OrderStatus,
          note: `Payment proof submitted (${referenceNumber.trim() || 'receipt screenshot'}).`,
          updatedBy: verifiedUser.email || verifiedUser.uid,
          timestamp: nowIso,
        },
      ];

      tx.set(
        adminDb.collection('paymentProofs').doc(orderId),
        {
          id: orderId,
          orderId,
          orderNumber: order.orderNumber || orderId,
          customerEmail: order.customerEmail || verifiedUser.email,
          method: order.paymentType,
          referenceNumber: referenceNumber.trim() || 'Uploaded Receipt',
          proofImageDataUrl,
          notes: notes.trim(),
          status: 'Pending',
          submittedAt: nowIso,
        },
        { merge: true }
      );

      tx.update(orderRef, {
        referenceNumber: referenceNumber.trim() || order.referenceNumber || null,
        proofOfPaymentId: orderId,
        status: 'Payment Verification',
        paymentStatus: 'Pending Verification',
        statusHistory: nextHistory,
        updatedAt: nowIso,
      });

      if (order.orderNumber) {
        tx.update(adminDb.collection('orderTracking').doc(order.orderNumber), {
          status: 'Payment Verification',
          paymentStatus: 'Pending Verification',
          statusHistory: nextHistory,
          updatedAt: nowIso,
        });
      }

      const prevHistory = paySnap.exists
        ? ((paySnap.data() as PaymentRecord).verificationHistory || [])
        : [];
      tx.set(
        payRef,
        {
          id: orderId,
          orderId,
          orderNumber: order.orderNumber || orderId,
          customerUid: order.customerUid || verifiedUser.uid,
          customerEmail: order.customerEmail || verifiedUser.email,
          method: order.paymentType,
          expectedAmount: order.totalAmount,
          status: 'Pending Verification',
          referenceNumber: referenceNumber.trim() || order.referenceNumber || null,
          proofOfPaymentId: orderId,
          verificationHistory: [
            ...prevHistory,
            {
              status: 'Pending Verification',
              note: `Proof submitted (${referenceNumber.trim() || 'receipt image'}).`,
              actor: verifiedUser.email || verifiedUser.uid,
              timestamp: nowIso,
            },
          ],
          updatedAt: nowIso,
        },
        { merge: true }
      );
    });

    return NextResponse.json({ success: true, status: 'Payment Verification' });
  } catch (err: unknown) {
    if (err instanceof CheckoutServerError) {
      return NextResponse.json(
        { code: err.code, error: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to submit proof.' },
      { status: 400 }
    );
  }
}
