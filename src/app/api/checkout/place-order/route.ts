import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  Customer,
  Discount,
  OrderStatus,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  Product,
  SalesItem,
  SalesTransaction,
} from '@/app/types';
import { verifyFirebaseIdToken } from '@/lib/server-auth';
import { getAdminFirestore } from '@/lib/firebase-admin';
import {
  CheckoutServerError,
  fetchStoreSettingsServer,
  resolveAuthoritativeOrderCalculation,
} from '@/lib/checkout-server';
import { generateOrderNumber, maskEmail } from '@/lib/format';

const PlaceOrderSchema = z.object({
  customerEmail: z.string().email('Valid email address is required'),
  shippingInfo: z.object({
    firstName: z.string().min(1, 'First name is required').max(80),
    lastName: z.string().min(1, 'Last name is required').max(80),
    addressLine1: z.string().max(240).default(''),
    addressLine2: z.string().max(240).optional().default(''),
    city: z.string().max(100).default(''),
    province: z.string().max(100).default(''),
    postalCode: z.string().max(24).optional().default(''),
    phoneNumber: z.string().min(6, 'Valid contact number is required').max(30),
    deliveryInstructions: z.string().max(400).optional().default(''),
  }),
  shippingMethod: z.enum(['Standard', 'Express', 'Store Pickup']),
  paymentMethod: z.enum(['COD', 'GCash', 'Bank Transfer', 'Maya']),
  discountCode: z.string().max(60).optional(),
  referenceNumber: z.string().max(120).optional(),
  proofImageDataUrl: z.string().max(1_300_000).optional(),
  paymentNotes: z.string().max(400).optional(),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().optional(),
        size: z.string().optional(),
        color: z.string().optional(),
        quantity: z.number().int().positive().max(99),
      })
    )
    .min(1, 'Cart cannot be empty')
    .max(50),
});

export async function POST(req: NextRequest) {
  try {
    const adminDb = getAdminFirestore();
    if (!adminDb) {
      return NextResponse.json(
        {
          code: 'ADMIN_CREDENTIALS_MISSING',
          error:
            'Server-side Checkout requires Firebase Admin credentials (FIREBASE_SERVICE_ACCOUNT_KEY or GOOGLE_APPLICATION_CREDENTIALS).',
        },
        { status: 503 }
      );
    }

    const body = await req.json();
    const parsed = PlaceOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          code: 'INVALID_PAYLOAD',
          error: parsed.error.issues[0]?.message || 'Invalid checkout information.',
        },
        { status: 400 }
      );
    }

    const authHeader = req.headers.get('authorization');
    const verifiedUser = await verifyFirebaseIdToken(authHeader);
    if (authHeader && !verifiedUser) {
      return NextResponse.json(
        { code: 'INVALID_TOKEN', error: 'Invalid or expired authentication session.' },
        { status: 401 }
      );
    }

    const settings = await fetchStoreSettingsServer(adminDb);
    if (!settings.allowGuestCheckout && !verifiedUser) {
      return NextResponse.json(
        {
          code: 'AUTH_REQUIRED',
          error: 'Please sign in before placing an order.',
        },
        { status: 401 }
      );
    }

    const data = parsed.data;
    if (
      data.shippingMethod !== 'Store Pickup' &&
      (!data.shippingInfo.addressLine1.trim() ||
        !data.shippingInfo.city.trim() ||
        !data.shippingInfo.province.trim() ||
        !data.shippingInfo.postalCode.trim())
    ) {
      return NextResponse.json(
        {
          code: 'MISSING_SHIPPING_ADDRESS',
          error: 'Street address, city, province, and postal code are required for delivery.',
        },
        { status: 400 }
      );
    }

    if (
      data.proofImageDataUrl &&
      !data.proofImageDataUrl.startsWith('data:image/')
    ) {
      return NextResponse.json(
        { code: 'INVALID_PROOF_FORMAT', error: 'Proof upload must be a valid image.' },
        { status: 400 }
      );
    }

    const email = (verifiedUser?.email || data.customerEmail).toLowerCase().trim();
    const shippingInfo = {
      ...data.shippingInfo,
      firstName: data.shippingInfo.firstName.trim(),
      lastName: data.shippingInfo.lastName.trim(),
      addressLine1:
        data.shippingMethod === 'Store Pickup'
          ? settings.address
          : data.shippingInfo.addressLine1.trim(),
      addressLine2: data.shippingInfo.addressLine2.trim(),
      city:
        data.shippingMethod === 'Store Pickup'
          ? settings.city
          : data.shippingInfo.city.trim(),
      province:
        data.shippingMethod === 'Store Pickup'
          ? settings.province
          : data.shippingInfo.province.trim(),
      postalCode: data.shippingInfo.postalCode.trim(),
      phoneNumber: data.shippingInfo.phoneNumber.trim(),
      deliveryInstructions: data.shippingInfo.deliveryInstructions.trim(),
    };

    // Resolve optional discount document ref before transaction
    let discountDocId: string | null = null;
    if (data.discountCode?.trim()) {
      const codeUpper = data.discountCode.trim().toUpperCase();
      const dSnap = await adminDb
        .collection('discounts')
        .where('code', '==', codeUpper)
        .limit(1)
        .get();
      if (dSnap.empty) {
        throw new CheckoutServerError('Discount or voucher code was not found.', 400, 'INVALID_VOUCHER');
      }
      discountDocId = dSnap.docs[0].id;
    }

    const nowIso = new Date().toISOString();
    const orderNumber = generateOrderNumber(settings.invoicePrefix || 'HDR');
    const orderRef = adminDb.collection('orders').doc();
    const orderId = orderRef.id;
    const uniqueProductIds = Array.from(new Set(data.items.map((i) => i.productId)));

    const result = await adminDb.runTransaction(async (tx) => {
      // 1. Authoritative reads
      const productsById = new Map<string, Product>();
      for (const pid of uniqueProductIds) {
        const pSnap = await tx.get(adminDb.collection('products').doc(pid));
        if (!pSnap.exists) {
          throw new CheckoutServerError(
            'One or more items in your cart no longer exist.',
            404,
            'PRODUCT_NOT_FOUND'
          );
        }
        productsById.set(pid, { ...(pSnap.data() as Product), id: pSnap.id });
      }

      let freshDiscount: Discount | null = null;
      if (discountDocId) {
        const dSnap = await tx.get(adminDb.collection('discounts').doc(discountDocId));
        if (dSnap.exists) {
          freshDiscount = { ...(dSnap.data() as Discount), id: dSnap.id };
        }
      }

      const customerRef = adminDb.collection('customers').doc(email);
      const customerSnap = await tx.get(customerRef);

      // 2. Authoritative calculations & inventory validation
      const calc = resolveAuthoritativeOrderCalculation({
        requestedItems: data.items,
        productsById,
        discount: freshDiscount,
        discountCode: data.discountCode,
        shippingMethod: data.shippingMethod,
        paymentMethod: data.paymentMethod as Extract<
          PaymentMethod,
          'COD' | 'GCash' | 'Bank Transfer' | 'Maya'
        >,
        settings,
      });

      const hasProof = Boolean(data.referenceNumber?.trim() || data.proofImageDataUrl);
      let initialStatus: OrderStatus = 'Pending';
      let paymentStatus: PaymentStatus = 'Unpaid';
      let paymentLedgerStatus: PaymentRecord['status'] = 'Pending Collection';

      if (data.paymentMethod !== 'COD') {
        initialStatus = hasProof ? 'Payment Verification' : 'Awaiting Payment';
        paymentStatus = hasProof ? 'Pending Verification' : 'Unpaid';
        paymentLedgerStatus = hasProof ? 'Pending Verification' : 'Awaiting Proof';
      }

      // 3. Atomic writes across inventory, orders, items, tracking, payments, proofs, movements, discounts, customers
      calc.workingProducts.forEach((updatedProduct, pid) => {
        const updatePayload: Partial<Product> = {
          stock: updatedProduct.stock,
          salesCount: updatedProduct.salesCount || 0,
          updatedAt: nowIso,
        };
        if (updatedProduct.variants) {
          updatePayload.variants = updatedProduct.variants;
        }
        tx.update(adminDb.collection('products').doc(pid), updatePayload);
      });

      const lineItems: SalesItem[] = calc.resolvedLines.map((line) => {
        const itemRef = orderRef.collection('items').doc();
        return {
          id: itemRef.id,
          salesTransactionId: orderId,
          productId: line.productId,
          productVariantId: line.variantId,
          productName: line.productName,
          sku: line.sku,
          category: line.category,
          imageUrl: line.imageUrl,
          variantDetails: line.variantLabel,
          size: line.size,
          color: line.color,
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          unitCost: line.unitCost,
          itemDiscountAmount: 0,
          itemTotal: line.lineTotal,
        };
      });

      const proofId = hasProof && data.paymentMethod !== 'COD' ? orderId : null;
      const customerFullName = `${shippingInfo.firstName} ${shippingInfo.lastName}`.trim();

      const statusHistory = [
        {
          status: initialStatus,
          note:
            initialStatus === 'Payment Verification'
              ? `Payment reference ${data.referenceNumber?.trim() || 'attached'} submitted for manual verification.`
              : initialStatus === 'Awaiting Payment'
                ? `Order created via ${data.paymentMethod}. Awaiting payment proof.`
                : 'Order placed with Cash on Delivery.',
          updatedBy: email,
          timestamp: nowIso,
        },
      ];

      const orderPayload: SalesTransaction = {
        id: orderId,
        orderNumber,
        type: 'Online',
        transactionDateTime: nowIso,
        updatedAt: nowIso,
        customerId: email,
        customerUid: verifiedUser?.uid || null,
        customerEmail: email,
        customerName: customerFullName,
        customerPhone: shippingInfo.phoneNumber,
        subtotalAmount: calc.subtotal,
        discountAmount: calc.discountAmount,
        taxAmount: calc.taxAmount,
        shippingFee: calc.shippingFee,
        shippingMethod: data.shippingMethod,
        totalAmount: calc.totalAmount,
        totalCost: calc.totalCost,
        totalQuantity: calc.totalQuantity,
        paymentType: data.paymentMethod,
        paymentStatus,
        status: initialStatus,
        referenceNumber: data.referenceNumber?.trim() || null,
        proofOfPaymentId: proofId,
        voucherApplied: calc.validatedDiscount?.code || null,
        discountId: calc.validatedDiscount?.id || null,
        shippingInfo,
        items: lineItems,
        statusHistory,
        sourceCollection: 'orders',
      };

      tx.set(orderRef, orderPayload);

      for (const item of lineItems) {
        tx.set(orderRef.collection('items').doc(item.id), item);
      }

      tx.set(adminDb.collection('orderTracking').doc(orderNumber), {
        id: orderNumber,
        orderNumber,
        orderId,
        maskedEmail: maskEmail(email),
        status: initialStatus,
        paymentType: data.paymentMethod,
        paymentStatus,
        shippingMethod: data.shippingMethod,
        totalAmount: calc.totalAmount,
        itemCount: calc.totalQuantity,
        itemsSummary: lineItems.map((i) => ({
          productName: i.productName,
          variantDetails: i.variantDetails,
          quantity: i.quantity,
          itemTotal: i.itemTotal,
        })),
        statusHistory,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      const paymentRecord: PaymentRecord = {
        id: orderId,
        orderId,
        orderNumber,
        customerUid: verifiedUser?.uid || null,
        customerEmail: email,
        method: data.paymentMethod,
        expectedAmount: calc.totalAmount,
        verifiedAmount: 0,
        status: paymentLedgerStatus,
        referenceNumber: data.referenceNumber?.trim() || null,
        proofOfPaymentId: proofId,
        verifiedBy: null,
        verifiedAt: null,
        rejectionReason: null,
        verificationHistory: [
          {
            status: paymentLedgerStatus,
            note:
              data.paymentMethod === 'COD'
                ? 'Cash on Delivery selected; payment collected upon delivery.'
                : hasProof
                  ? 'Initial reference/proof submitted during checkout.'
                  : 'Order awaiting customer proof upload.',
            actor: email,
            timestamp: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      tx.set(adminDb.collection('payments').doc(orderId), paymentRecord);

      if (proofId) {
        tx.set(adminDb.collection('paymentProofs').doc(proofId), {
          id: proofId,
          orderId,
          orderNumber,
          customerEmail: email,
          method: data.paymentMethod,
          referenceNumber: data.referenceNumber?.trim() || 'Uploaded Receipt',
          proofImageDataUrl: data.proofImageDataUrl || '',
          notes: data.paymentNotes?.trim() || '',
          status: 'Pending',
          submittedAt: nowIso,
        });
      }

      for (const line of calc.resolvedLines) {
        const movRef = adminDb.collection('inventoryMovements').doc();
        tx.set(movRef, {
          id: movRef.id,
          productId: line.productId,
          productName: line.productName,
          variantId: line.variantId,
          variantLabel: line.variantLabel,
          sku: line.sku,
          type: 'Online Sale',
          quantityDelta: -line.quantity,
          previousStock: line.previousStock,
          newStock: line.newVariantStock,
          referenceId: orderNumber,
          reason: `Online checkout (${data.paymentMethod})`,
          performedBy: email,
          createdAt: nowIso,
        });
      }

      if (calc.validatedDiscount) {
        tx.update(adminDb.collection('discounts').doc(calc.validatedDiscount.id), {
          usedCount: (calc.validatedDiscount.usedCount || 0) + 1,
          updatedAt: nowIso,
        });
      }

      if (customerSnap.exists) {
        const existing = customerSnap.data() as Customer;
        tx.update(customerRef, {
          totalSpent: (existing.totalSpent || 0) + calc.totalAmount,
          orderCount: (existing.orderCount || 0) + 1,
          lastOrderAt: nowIso,
          updatedAt: nowIso,
        });
      } else {
        tx.set(customerRef, {
          id: email,
          ...(verifiedUser?.uid ? { uid: verifiedUser.uid } : {}),
          firstName: shippingInfo.firstName,
          lastName: shippingInfo.lastName,
          email,
          phoneNumber: shippingInfo.phoneNumber,
          totalSpent: calc.totalAmount,
          orderCount: 1,
          lastOrderAt: nowIso,
          addresses: [shippingInfo],
          status: 'Active',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      if (verifiedUser?.uid) {
        tx.set(
          adminDb.collection('carts').doc(verifiedUser.uid),
          { items: [], updatedAt: nowIso },
          { merge: true }
        );
      }

      return {
        orderId,
        orderNumber,
        subtotalAmount: calc.subtotal,
        discountAmount: calc.discountAmount,
        shippingFee: calc.shippingFee,
        taxAmount: calc.taxAmount,
        totalAmount: calc.totalAmount,
        status: initialStatus,
        paymentStatus,
      };
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err: unknown) {
    if (err instanceof CheckoutServerError) {
      return NextResponse.json(
        { code: err.code, error: err.message },
        { status: err.status }
      );
    }
    return NextResponse.json(
      {
        code: 'CHECKOUT_FAILED',
        error: err instanceof Error ? err.message : 'Unable to process checkout.',
      },
      { status: 400 }
    );
  }
}
