import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  OrderStatus,
  PaymentRecord,
  PaymentStatus,
  Product,
  SalesTransaction,
} from '@/app/types';
import { verifyFirebaseIdToken } from '@/lib/server-auth';
import { getAdminFirestore } from '@/lib/firebase-admin';
import { assertFinanceAuthorizedStaff, CheckoutServerError } from '@/lib/checkout-server';
import { getProductVariants, getTotalVariantStock } from '@/lib/product-utils';

const VerifyPaymentSchema = z.object({
  orderId: z.string().min(1),
  sourceCollection: z.enum(['orders', 'salesTransactions']).default('orders'),
  newStatus: z.enum([
    'Pending',
    'Awaiting Payment',
    'Payment Verification',
    'Confirmed',
    'Processing',
    'Ready to Ship',
    'Shipped',
    'Delivered',
    'Completed',
    'Cancelled',
    'Refunded',
  ]),
  newPaymentStatus: z
    .enum(['Unpaid', 'Pending Verification', 'Paid', 'Rejected', 'Refunded'])
    .optional(),
  trackingNumber: z.string().max(120).optional(),
  note: z.string().max(400).optional(),
  restockItems: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  try {
    const adminDb = getAdminFirestore();
    if (!adminDb) {
      return NextResponse.json(
        {
          code: 'ADMIN_CREDENTIALS_MISSING',
          error: 'Server Admin credentials not configured.',
        },
        { status: 503 }
      );
    }

    const verifiedUser = await verifyFirebaseIdToken(req.headers.get('authorization'));
    if (!verifiedUser) {
      return NextResponse.json({ code: 'UNAUTHORIZED', error: 'Unauthorized' }, { status: 401 });
    }

    const staff = await assertFinanceAuthorizedStaff(adminDb, verifiedUser.email);
    const parsed = VerifyPaymentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid verification payload.' },
        { status: 400 }
      );
    }

    const {
      orderId,
      sourceCollection,
      newStatus,
      newPaymentStatus,
      trackingNumber,
      note,
      restockItems,
    } = parsed.data;
    const nowIso = new Date().toISOString();

    await adminDb.runTransaction(async (tx) => {
      const orderRef = adminDb.collection(sourceCollection).doc(orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) {
        throw new CheckoutServerError('Order record not found.', 404, 'ORDER_NOT_FOUND');
      }

      const txDoc = { ...(orderSnap.data() as SalesTransaction), id: orderSnap.id };
      const items = txDoc.items || [];
      const shouldRestock =
        Boolean(restockItems) &&
        (newStatus === 'Cancelled' || newStatus === 'Refunded') &&
        !txDoc.restockedOnCancel &&
        items.length > 0;

      const productMap = new Map<string, Product>();
      if (shouldRestock) {
        const pids = Array.from(
          new Set(items.map((i) => i.productId || i.productVariantId).filter(Boolean))
        ) as string[];
        for (const pid of pids) {
          const pSnap = await tx.get(adminDb.collection('products').doc(pid));
          if (pSnap.exists) {
            productMap.set(pid, { ...(pSnap.data() as Product), id: pSnap.id });
          }
        }
      }

      const trackingRef = txDoc.orderNumber
        ? adminDb.collection('orderTracking').doc(txDoc.orderNumber)
        : null;
      const trackingSnap = trackingRef ? await tx.get(trackingRef) : null;

      const proofRef = txDoc.proofOfPaymentId
        ? adminDb.collection('paymentProofs').doc(txDoc.proofOfPaymentId)
        : null;
      const proofSnap = proofRef ? await tx.get(proofRef) : null;

      const payRef =
        sourceCollection === 'orders' ? adminDb.collection('payments').doc(orderId) : null;
      const paySnap = payRef ? await tx.get(payRef) : null;

      if (shouldRestock) {
        for (const item of items) {
          const pid = item.productId || item.productVariantId;
          const product = productMap.get(pid);
          if (!product) continue;

          let prevStock = product.stock;
          let nextVariantStock = product.stock + item.quantity;

          if (product.variants && product.variants.length > 0) {
            const variants = getProductVariants(product);
            const idx = variants.findIndex(
              (v) =>
                v.id === item.productVariantId ||
                (v.size === item.size && (!item.color || v.color === item.color))
            );
            if (idx >= 0) {
              prevStock = variants[idx].stock;
              nextVariantStock = prevStock + item.quantity;
              product.variants = variants.map((v, i) =>
                i === idx ? { ...v, stock: nextVariantStock } : v
              );
              product.stock = getTotalVariantStock(product.variants);
            } else {
              product.stock += item.quantity;
            }
          } else {
            product.stock += item.quantity;
          }

          const pUpdate: Partial<Product> = {
            stock: product.stock,
            updatedAt: nowIso,
          };
          if (product.variants) pUpdate.variants = product.variants;
          tx.update(adminDb.collection('products').doc(pid), pUpdate);

          const movRef = adminDb.collection('inventoryMovements').doc();
          tx.set(movRef, {
            id: movRef.id,
            productId: pid,
            productName: product.name,
            variantId: item.productVariantId,
            variantLabel: item.variantDetails,
            sku: item.sku || product.sku || '',
            type: newStatus === 'Refunded' ? 'Return' : 'Cancellation Restock',
            quantityDelta: item.quantity,
            previousStock: prevStock,
            newStock: nextVariantStock,
            referenceId: txDoc.orderNumber || txDoc.id,
            reason: note || `Order ${newStatus}`,
            performedBy: staff.email,
            createdAt: nowIso,
          });
        }
      }

      const nextHistory = [
        ...(txDoc.statusHistory || []),
        {
          status: newStatus as OrderStatus,
          note: note?.trim() || `Status updated to ${newStatus}`,
          updatedBy: staff.email,
          timestamp: nowIso,
        },
      ];

      const resolvedPaymentStatus: PaymentStatus =
        newPaymentStatus ||
        (newStatus === 'Refunded' ? 'Refunded' : txDoc.paymentStatus || 'Unpaid');

      const orderUpdate: Partial<SalesTransaction> = {
        status: newStatus,
        paymentStatus: resolvedPaymentStatus,
        statusHistory: nextHistory,
        restockedOnCancel: txDoc.restockedOnCancel || shouldRestock,
        refundedAmount:
          newStatus === 'Refunded' ? txDoc.totalAmount : txDoc.refundedAmount || 0,
        updatedAt: nowIso,
      };
      if (trackingNumber !== undefined) {
        orderUpdate.trackingNumber = trackingNumber.trim() || null;
      }

      tx.update(orderRef, orderUpdate);

      if (trackingRef && trackingSnap?.exists) {
        const trackUpdate: Partial<SalesTransaction> & { trackingNumber?: string | null } = {
          status: newStatus,
          paymentStatus: resolvedPaymentStatus,
          statusHistory: nextHistory,
          updatedAt: nowIso,
        };
        if (trackingNumber !== undefined) {
          trackUpdate.trackingNumber = trackingNumber.trim() || null;
        }
        tx.update(trackingRef, trackUpdate);
      }

      if (proofRef && proofSnap?.exists && newPaymentStatus) {
        tx.update(proofRef, {
          status:
            newPaymentStatus === 'Paid'
              ? 'Verified'
              : newPaymentStatus === 'Rejected'
                ? 'Rejected'
                : 'Pending',
          verifiedBy: staff.email,
          verifiedAt: nowIso,
          rejectionReason:
            newPaymentStatus === 'Rejected'
              ? note?.trim() || 'Payment could not be verified'
              : '',
        });
      }

      if (payRef && paySnap?.exists && newPaymentStatus) {
        const prevPayHistory = ((paySnap.data() as PaymentRecord).verificationHistory || []);
        tx.update(payRef, {
          status: resolvedPaymentStatus,
          verifiedAmount: newPaymentStatus === 'Paid' ? txDoc.totalAmount : 0,
          verifiedBy: staff.email,
          verifiedAt: nowIso,
          rejectionReason:
            newPaymentStatus === 'Rejected' ? note?.trim() || 'Rejected by finance' : null,
          verificationHistory: [
            ...prevPayHistory,
            {
              status: resolvedPaymentStatus,
              note: note?.trim() || `Updated by ${staff.role}`,
              actor: staff.email,
              timestamp: nowIso,
            },
          ],
          updatedAt: nowIso,
        });
      }

      if (newStatus === 'Refunded') {
        const refundRef = adminDb.collection('refunds').doc();
        tx.set(refundRef, {
          id: refundRef.id,
          transactionId: txDoc.id,
          orderNumber: txDoc.orderNumber || txDoc.id,
          channel: txDoc.type,
          amount: txDoc.totalAmount,
          reason: note?.trim() || 'Customer refund processed',
          restockItems: shouldRestock,
          processedBy: staff.email,
          approvedBy: staff.email,
          status: 'Completed',
          createdAt: nowIso,
        });
      }

      const logRef = adminDb.collection('activityLogs').doc();
      tx.set(logRef, {
        id: logRef.id,
        actorEmail: staff.email,
        actorRole: staff.role,
        action: `Updated order status to ${newStatus}`,
        module: newStatus === 'Refunded' ? 'Refunds' : 'Orders',
        targetId: txDoc.id,
        targetLabel: txDoc.orderNumber || txDoc.id,
        details: `${note || ''}${shouldRestock ? ' (Inventory restocked)' : ''}`.trim(),
        createdAt: nowIso,
      });
    });

    return NextResponse.json({ success: true, status: newStatus });
  } catch (err: unknown) {
    if (err instanceof CheckoutServerError) {
      return NextResponse.json(
        { code: err.code, error: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to update order.' },
      { status: 400 }
    );
  }
}
