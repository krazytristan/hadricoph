import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocs,
  increment,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  ActivityLog,
  CartItem,
  Customer,
  Discount,
  InventoryMovement,
  InventoryMovementType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Product,
  ProductVariant,
  SalesItem,
  SalesTransaction,
  ShippingInfo,
  StoreSettings,
} from '@/app/types';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_STORE_SETTINGS,
  STARTER_DISCOUNTS,
  STARTER_PRODUCTS,
  STARTER_TESTIMONIALS,
} from './constants';
import { generateOrderNumber, maskEmail } from './format';
import { getProductVariants, getTotalVariantStock } from './product-utils';

export function evaluateDiscount(
  discount: Discount,
  subtotal: number,
  channel: 'online' | 'pos'
): { valid: boolean; amount: number; reason?: string } {
  if (!discount.isActive) {
    return { valid: false, amount: 0, reason: 'This promo code is inactive.' };
  }
  if (discount.channel !== 'all' && discount.channel !== channel) {
    return { valid: false, amount: 0, reason: `This promo code is only valid for ${discount.channel.toUpperCase()} orders.` };
  }
  const now = Date.now();
  if (discount.startsAt && new Date(discount.startsAt).getTime() > now) {
    return { valid: false, amount: 0, reason: 'This promo code is not yet active.' };
  }
  if (discount.expiresAt && new Date(discount.expiresAt).getTime() < now) {
    return { valid: false, amount: 0, reason: 'This promo code has expired.' };
  }
  if (discount.usageLimit && discount.usedCount >= discount.usageLimit) {
    return { valid: false, amount: 0, reason: 'This promo code has reached its redemption limit.' };
  }
  if (discount.minOrderAmount && subtotal < discount.minOrderAmount) {
    return {
      valid: false,
      amount: 0,
      reason: `Minimum spend of ₱${discount.minOrderAmount.toLocaleString()} required.`,
    };
  }

  let amount =
    discount.type === 'percentage'
      ? Math.round((subtotal * discount.value) / 100)
      : Math.round(discount.value);

  if (discount.maxDiscountAmount && discount.maxDiscountAmount > 0) {
    amount = Math.min(amount, discount.maxDiscountAmount);
  }
  amount = Math.min(amount, subtotal);

  return { valid: true, amount: Math.max(0, amount) };
}

export async function lookupDiscountByCode(
  db: Firestore,
  code: string
): Promise<Discount | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const q = query(collection(db, 'discounts'), where('code', '==', normalized));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  const d = snap.docs[0];
  return { ...(d.data() as Discount), id: d.id };
}

export async function logActivity(
  db: Firestore,
  entry: Omit<ActivityLog, 'id' | 'createdAt'>
): Promise<void> {
  try {
    const logRef = doc(collection(db, 'activityLogs'));
    await setDoc(logRef, {
      ...entry,
      id: logRef.id,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Activity log skipped:', err);
  }
}

function deductProductStockState(
  product: Product,
  item: { variantId?: string; size?: string; color?: string; quantity: number; name: string }
): {
  nextStock: number;
  nextVariants?: ProductVariant[];
  unitCost: number;
  unitPrice: number;
  sku: string;
  variantLabel: string;
  previousVariantStock: number;
  newVariantStock: number;
} {
  const qty = item.quantity;
  if (qty <= 0) {
    throw new Error(`Invalid quantity for ${item.name}.`);
  }

  if (product.variants && product.variants.length > 0) {
    const variants = getProductVariants(product);
    const idx = variants.findIndex(
      (v) =>
        (item.variantId && v.id === item.variantId) ||
        (v.size === item.size && (!item.color || v.color === item.color))
    );
    if (idx === -1) {
      throw new Error(`Selected variant for ${product.name} is no longer available.`);
    }
    const target = variants[idx];
    if (target.stock < qty) {
      throw new Error(
        `Insufficient stock for ${product.name} (${target.size} / ${target.color}). Available: ${target.stock}.`
      );
    }
    const updatedVariants = variants.map((v, i) =>
      i === idx ? { ...v, stock: v.stock - qty } : v
    );
    const nextStock = getTotalVariantStock(updatedVariants);
    return {
      nextStock,
      nextVariants: updatedVariants,
      unitCost: target.costPrice ?? product.costPrice ?? 0,
      unitPrice: target.price ?? product.price,
      sku: target.sku || product.sku || 'HDR',
      variantLabel: `${target.size}${target.color ? ` / ${target.color}` : ''}`,
      previousVariantStock: target.stock,
      newVariantStock: target.stock - qty,
    };
  }

  if (product.stock < qty) {
    throw new Error(
      `Insufficient stock for ${product.name}. Available: ${product.stock}.`
    );
  }

  return {
    nextStock: product.stock - qty,
    unitCost: product.costPrice ?? 0,
    unitPrice: product.price,
    sku: product.sku || 'HDR',
    variantLabel: `Size ${item.size || product.size || 'OS'}${item.color ? ` / ${item.color}` : ''}`,
    previousVariantStock: product.stock,
    newVariantStock: product.stock - qty,
  };
}

export interface PlaceOnlineOrderInput {
  cartItems: CartItem[];
  shippingInfo: ShippingInfo;
  customerEmail: string;
  customerUid?: string | null;
  shippingMethod: 'Standard' | 'Express' | 'Store Pickup';
  paymentMethod: Extract<PaymentMethod, 'COD' | 'GCash' | 'Bank Transfer' | 'Maya'>;
  discountCode?: string;
  referenceNumber?: string;
  proofImageDataUrl?: string;
  paymentNotes?: string;
  settings: StoreSettings;
}

export async function placeOnlineOrderAtomic(
  db: Firestore,
  input: PlaceOnlineOrderInput
): Promise<{ orderId: string; orderNumber: string; totalAmount: number; status: OrderStatus }> {
  if (!input.cartItems.length) {
    throw new Error('Your shopping cart is empty.');
  }
  const email = input.customerEmail.trim().toLowerCase();
  if (!email) {
    throw new Error('Customer email is required.');
  }

  // Look up discount document ID prior to transaction if provided
  let discountMatch: Discount | null = null;
  if (input.discountCode?.trim()) {
    discountMatch = await lookupDiscountByCode(db, input.discountCode);
    if (!discountMatch) {
      throw new Error('Discount or voucher code was not found.');
    }
  }

  const nowIso = new Date().toISOString();
  const orderNumber = generateOrderNumber(input.settings.invoicePrefix || 'HDR');
  const orderRef = doc(collection(db, 'orders'));
  const orderId = orderRef.id;

  const uniqueProductIds = Array.from(new Set(input.cartItems.map((c) => c.productId || c.id)));

  const orderResult = await runTransaction(db, async (tx) => {
    // 1. ALL READS FIRST (only public/checkout-readable docs; never read protected customer docs inside tx)
    const productSnaps = new Map<string, Product>();
    for (const pid of uniqueProductIds) {
      const pRef = doc(db, 'products', pid);
      const pSnap = await tx.get(pRef);
      if (!pSnap.exists()) {
        throw new Error('One or more items in your cart no longer exist.');
      }
      productSnaps.set(pid, { ...(pSnap.data() as Product), id: pSnap.id });
    }

    let freshDiscount: Discount | null = null;
    if (discountMatch) {
      const dRef = doc(db, 'discounts', discountMatch.id);
      const dSnap = await tx.get(dRef);
      if (dSnap.exists()) {
        freshDiscount = { ...(dSnap.data() as Discount), id: dSnap.id };
      }
    }

    // 2. VALIDATIONS & CALCULATIONS
    // Group deductions per product so multiple variants of the same product deduct accurately
    const workingProducts = new Map<string, Product>();
    productSnaps.forEach((v, k) => workingProducts.set(k, JSON.parse(JSON.stringify(v))));

    const lineItems: SalesItem[] = [];
    const movements: Array<Omit<InventoryMovement, 'id'>> = [];
    let subtotal = 0;
    let totalCost = 0;
    let totalQuantity = 0;

    for (const cartItem of input.cartItems) {
      const pid = cartItem.productId || cartItem.id;
      const product = workingProducts.get(pid);
      if (!product) throw new Error('Product missing during checkout.');
      if (product.isVisible === false || product.status === 'Archived') {
        throw new Error(`${product.name} is currently unavailable.`);
      }

      const deducted = deductProductStockState(product, {
        variantId: cartItem.variantId || cartItem.selectedVariantId,
        size: cartItem.size,
        color: cartItem.color,
        quantity: cartItem.quantity,
        name: product.name,
      });

      product.stock = deducted.nextStock;
      if (deducted.nextVariants) {
        product.variants = deducted.nextVariants;
      }
      product.salesCount = (product.salesCount || 0) + cartItem.quantity;

      const lineTotal = deducted.unitPrice * cartItem.quantity;
      subtotal += lineTotal;
      totalCost += deducted.unitCost * cartItem.quantity;
      totalQuantity += cartItem.quantity;

      const itemRef = doc(collection(orderRef, 'items'));
      lineItems.push({
        id: itemRef.id,
        salesTransactionId: orderId,
        productId: pid,
        productVariantId: cartItem.variantId || cartItem.selectedVariantId || pid,
        productName: product.name,
        sku: deducted.sku,
        category: product.category,
        imageUrl: product.imageUrl || cartItem.imageUrl || '',
        variantDetails: deducted.variantLabel,
        size: cartItem.size || product.size || 'OS',
        color: cartItem.color || product.color || 'Standard',
        quantity: cartItem.quantity,
        unitPrice: deducted.unitPrice,
        unitCost: deducted.unitCost,
        itemDiscountAmount: 0,
        itemTotal: lineTotal,
      });

      const movVariantId = cartItem.variantId || cartItem.selectedVariantId;
      movements.push({
        productId: pid,
        productName: product.name,
        ...(movVariantId ? { variantId: movVariantId } : {}),
        variantLabel: deducted.variantLabel,
        sku: deducted.sku,
        type: 'Online Sale',
        quantityDelta: -cartItem.quantity,
        previousStock: deducted.previousVariantStock,
        newStock: deducted.newVariantStock,
        referenceId: orderNumber,
        reason: `Online checkout (${input.paymentMethod})`,
        performedBy: email,
        createdAt: nowIso,
      });
    }

    let discountAmount = 0;
    if (freshDiscount) {
      const check = evaluateDiscount(freshDiscount, subtotal, 'online');
      if (!check.valid) {
        throw new Error(check.reason || 'Promo code is invalid.');
      }
      discountAmount = check.amount;
    }

    let shippingFee = 0;
    if (input.shippingMethod === 'Standard') {
      shippingFee =
        subtotal >= input.settings.freeShippingThreshold
          ? 0
          : input.settings.standardShippingFee;
    } else if (input.shippingMethod === 'Express') {
      shippingFee = input.settings.expressShippingFee;
    }

    const netSubtotal = Math.max(0, subtotal - discountAmount);
    const taxAmount =
      input.settings.taxEnabled && !input.settings.taxInclusive
        ? Math.round((netSubtotal * input.settings.taxRate) / 100)
        : 0;
    const totalAmount = netSubtotal + shippingFee + taxAmount;

    const hasProof = Boolean(input.referenceNumber?.trim() || input.proofImageDataUrl);
    let initialStatus: OrderStatus = 'Pending';
    let paymentStatus: PaymentStatus = 'Unpaid';

    if (input.paymentMethod !== 'COD') {
      initialStatus = hasProof ? 'Payment Verification' : 'Awaiting Payment';
      paymentStatus = hasProof ? 'Pending Verification' : 'Unpaid';
    }

    // 3. ALL WRITES
    workingProducts.forEach((updatedProduct, pid) => {
      const pRef = doc(db, 'products', pid);
      const updatePayload: Partial<Product> = {
        stock: updatedProduct.stock,
        salesCount: updatedProduct.salesCount || 0,
        updatedAt: nowIso,
      };
      if (updatedProduct.variants) {
        updatePayload.variants = updatedProduct.variants;
      }
      tx.update(pRef, updatePayload);
    });

    const proofId = hasProof && input.paymentMethod !== 'COD' ? orderId : null;
    const customerFullName = `${input.shippingInfo.firstName} ${input.shippingInfo.lastName}`.trim();

    const statusHistory = [
      {
        status: initialStatus,
        note:
          initialStatus === 'Payment Verification'
            ? `Payment reference ${input.referenceNumber || 'attached'} submitted for manual verification.`
            : initialStatus === 'Awaiting Payment'
              ? `Order created via ${input.paymentMethod}. Awaiting payment proof.`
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
      customerUid: input.customerUid || null,
      customerEmail: email,
      customerName: customerFullName,
      customerPhone: input.shippingInfo.phoneNumber,
      subtotalAmount: subtotal,
      discountAmount,
      taxAmount,
      shippingFee,
      shippingMethod: input.shippingMethod,
      totalAmount,
      totalCost,
      totalQuantity,
      paymentType: input.paymentMethod,
      paymentStatus,
      status: initialStatus,
      referenceNumber: input.referenceNumber?.trim() || null,
      proofOfPaymentId: proofId,
      voucherApplied: freshDiscount?.code || null,
      discountId: freshDiscount?.id || null,
      shippingInfo: input.shippingInfo,
      items: lineItems,
      statusHistory,
      sourceCollection: 'orders',
    };

    tx.set(orderRef, orderPayload);

    for (const item of lineItems) {
      const itemRef = doc(orderRef, 'items', item.id);
      tx.set(itemRef, item);
    }

    const trackingRef = doc(db, 'orderTracking', orderNumber);
    tx.set(trackingRef, {
      id: orderNumber,
      orderNumber,
      orderId,
      maskedEmail: maskEmail(email),
      status: initialStatus,
      paymentType: input.paymentMethod,
      paymentStatus,
      shippingMethod: input.shippingMethod,
      totalAmount,
      itemCount: totalQuantity,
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

    if (proofId) {
      const proofRef = doc(db, 'paymentProofs', proofId);
      tx.set(proofRef, {
        id: proofId,
        orderId,
        orderNumber,
        customerEmail: email,
        method: input.paymentMethod,
        referenceNumber: input.referenceNumber?.trim() || 'Uploaded Receipt',
        proofImageDataUrl: input.proofImageDataUrl || '',
        notes: input.paymentNotes || '',
        status: 'Pending',
        submittedAt: nowIso,
      });
    }

    for (const mov of movements) {
      const movRef = doc(collection(db, 'inventoryMovements'));
      tx.set(movRef, { ...mov, id: movRef.id });
    }

    if (freshDiscount) {
      tx.update(doc(db, 'discounts', freshDiscount.id), {
        usedCount: (freshDiscount.usedCount || 0) + 1,
        updatedAt: nowIso,
      });
    }

    return { orderId, orderNumber, totalAmount, status: initialStatus };
  });

  // Sync CRM customer record post-order without requiring unauthenticated read access
  const customerRef = doc(db, 'customers', email);
  try {
    await updateDoc(customerRef, {
      totalSpent: increment(orderResult.totalAmount),
      orderCount: increment(1),
      lastOrderAt: nowIso,
      updatedAt: nowIso,
    });
  } catch {
    await setDoc(customerRef, {
      id: email,
      ...(input.customerUid ? { uid: input.customerUid } : {}),
      firstName: input.shippingInfo.firstName,
      lastName: input.shippingInfo.lastName,
      email,
      phoneNumber: input.shippingInfo.phoneNumber,
      totalSpent: orderResult.totalAmount,
      orderCount: 1,
      lastOrderAt: nowIso,
      addresses: [input.shippingInfo],
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    }).catch(() => {});
  }

  return orderResult;
}

export interface ProcessPosTransactionInput {
  cartItems: CartItem[];
  staffEmail: string;
  staffName: string;
  staffRole: string;
  customerEmail?: string | null;
  customerName?: string | null;
  paymentType: PaymentMethod;
  amountTendered?: number;
  referenceNumber?: string | null;
  discountAmount: number;
  discountCode?: string | null;
  discountId?: string | null;
  taxAmount: number;
  settings: StoreSettings;
  notes?: string;
}

export async function processPosTransactionAtomic(
  db: Firestore,
  input: ProcessPosTransactionInput
): Promise<SalesTransaction> {
  if (!input.cartItems.length) {
    throw new Error('POS cart is empty.');
  }

  const nowIso = new Date().toISOString();
  const receiptNo = generateOrderNumber(input.settings.posPrefix || 'POS');
  const txRef = doc(collection(db, 'salesTransactions'));
  const txId = txRef.id;
  const uniqueProductIds = Array.from(new Set(input.cartItems.map((c) => c.productId || c.id)));
  const cleanCustomerEmail =
    input.customerEmail && input.customerEmail !== 'guest'
      ? input.customerEmail.trim().toLowerCase()
      : null;

  const result = await runTransaction(db, async (tx) => {
    const productSnaps = new Map<string, Product>();
    for (const pid of uniqueProductIds) {
      const pRef = doc(db, 'products', pid);
      const pSnap = await tx.get(pRef);
      if (!pSnap.exists()) throw new Error('Product not found in database.');
      productSnaps.set(pid, { ...(pSnap.data() as Product), id: pSnap.id });
    }

    let freshDiscount: Discount | null = null;
    if (input.discountId) {
      const dSnap = await tx.get(doc(db, 'discounts', input.discountId));
      if (dSnap.exists()) {
        freshDiscount = { ...(dSnap.data() as Discount), id: dSnap.id };
      }
    }

    let customerSnapData: Customer | null = null;
    if (cleanCustomerEmail) {
      const cSnap = await tx.get(doc(db, 'customers', cleanCustomerEmail));
      if (cSnap.exists()) {
        customerSnapData = { ...(cSnap.data() as Customer), id: cSnap.id };
      }
    }

    const workingProducts = new Map<string, Product>();
    productSnaps.forEach((v, k) => workingProducts.set(k, JSON.parse(JSON.stringify(v))));

    const lineItems: SalesItem[] = [];
    const movements: Array<Omit<InventoryMovement, 'id'>> = [];
    let subtotal = 0;
    let totalCost = 0;
    let totalQuantity = 0;

    for (const cartItem of input.cartItems) {
      const pid = cartItem.productId || cartItem.id;
      const product = workingProducts.get(pid);
      if (!product) throw new Error('Product missing during POS transaction.');

      const deducted = deductProductStockState(product, {
        variantId: cartItem.variantId || cartItem.selectedVariantId,
        size: cartItem.size,
        color: cartItem.color,
        quantity: cartItem.quantity,
        name: product.name,
      });

      product.stock = deducted.nextStock;
      if (deducted.nextVariants) product.variants = deducted.nextVariants;
      product.salesCount = (product.salesCount || 0) + cartItem.quantity;

      const lineTotal = deducted.unitPrice * cartItem.quantity;
      subtotal += lineTotal;
      totalCost += deducted.unitCost * cartItem.quantity;
      totalQuantity += cartItem.quantity;

      const itemRef = doc(collection(txRef, 'salesItems'));
      lineItems.push({
        id: itemRef.id,
        salesTransactionId: txId,
        productId: pid,
        productVariantId: cartItem.variantId || cartItem.selectedVariantId || pid,
        productName: product.name,
        sku: deducted.sku,
        category: product.category,
        imageUrl: product.imageUrl,
        variantDetails: deducted.variantLabel,
        size: cartItem.size,
        color: cartItem.color,
        quantity: cartItem.quantity,
        unitPrice: deducted.unitPrice,
        unitCost: deducted.unitCost,
        itemDiscountAmount: 0,
        itemTotal: lineTotal,
        staffMemberId: input.staffEmail,
      });

      const posMovVariantId = cartItem.variantId || cartItem.selectedVariantId;
      movements.push({
        productId: pid,
        productName: product.name,
        ...(posMovVariantId ? { variantId: posMovVariantId } : {}),
        variantLabel: deducted.variantLabel,
        sku: deducted.sku,
        type: 'POS Sale',
        quantityDelta: -cartItem.quantity,
        previousStock: deducted.previousVariantStock,
        newStock: deducted.newVariantStock,
        referenceId: receiptNo,
        reason: `POS transaction (${input.paymentType})`,
        performedBy: input.staffEmail,
        createdAt: nowIso,
      });
    }

    const safeDiscount = Math.min(Math.max(0, input.discountAmount || 0), subtotal);
    const totalAmount = Math.max(0, subtotal - safeDiscount + (input.taxAmount || 0));
    const tendered = input.paymentType === 'Cash' ? input.amountTendered ?? totalAmount : totalAmount;
    if (input.paymentType === 'Cash' && tendered < totalAmount) {
      throw new Error('Tendered cash is less than the total amount due.');
    }
    const changeDue = input.paymentType === 'Cash' ? Math.max(0, tendered - totalAmount) : 0;

    // WRITES
    workingProducts.forEach((updatedProduct, pid) => {
      const updatePayload: Partial<Product> = {
        stock: updatedProduct.stock,
        salesCount: updatedProduct.salesCount || 0,
        updatedAt: nowIso,
      };
      if (updatedProduct.variants) updatePayload.variants = updatedProduct.variants;
      tx.update(doc(db, 'products', pid), updatePayload);
    });

    const transactionPayload: SalesTransaction = {
      id: txId,
      orderNumber: receiptNo,
      type: 'POS',
      transactionDateTime: nowIso,
      updatedAt: nowIso,
      staffMemberId: input.staffEmail,
      staffName: input.staffName,
      customerId: cleanCustomerEmail,
      customerEmail: cleanCustomerEmail,
      customerName:
        input.customerName ||
        (customerSnapData ? `${customerSnapData.firstName} ${customerSnapData.lastName}` : null),
      subtotalAmount: subtotal,
      discountAmount: safeDiscount,
      taxAmount: input.taxAmount || 0,
      shippingFee: 0,
      totalAmount,
      totalCost,
      totalQuantity,
      paymentType: input.paymentType,
      paymentStatus: 'Paid',
      status: 'Completed',
      amountTendered: tendered,
      changeDue,
      referenceNumber: input.referenceNumber || null,
      voucherApplied: input.discountCode || null,
      discountId: input.discountId || null,
      notes: input.notes || '',
      items: lineItems,
      sourceCollection: 'salesTransactions',
    };

    tx.set(txRef, transactionPayload);
    for (const item of lineItems) {
      tx.set(doc(txRef, 'salesItems', item.id), item);
    }

    for (const mov of movements) {
      const movRef = doc(collection(db, 'inventoryMovements'));
      tx.set(movRef, { ...mov, id: movRef.id });
    }

    if (freshDiscount) {
      tx.update(doc(db, 'discounts', freshDiscount.id), {
        usedCount: (freshDiscount.usedCount || 0) + 1,
        updatedAt: nowIso,
      });
    }

    if (cleanCustomerEmail && customerSnapData) {
      tx.update(doc(db, 'customers', cleanCustomerEmail), {
        totalSpent: (customerSnapData.totalSpent || 0) + totalAmount,
        orderCount: (customerSnapData.orderCount || 0) + 1,
        lastOrderAt: nowIso,
        updatedAt: nowIso,
      });
    }

    return transactionPayload;
  });

  await logActivity(db, {
    actorEmail: input.staffEmail,
    actorRole: input.staffRole,
    action: 'Completed POS Sale',
    module: 'POS',
    targetId: result.id,
    targetLabel: result.orderNumber || result.id,
    details: `${result.totalQuantity} items • ₱${result.totalAmount.toLocaleString()} via ${result.paymentType}`,
  });

  return result;
}

export async function adjustInventoryAtomic(
  db: Firestore,
  params: {
    productId: string;
    variantId?: string;
    movementType: InventoryMovementType;
    quantityDelta: number; // positive for Restock/Return, negative for Damaged/Reduction
    reason: string;
    actorEmail: string;
    actorRole: string;
  }
): Promise<void> {
  const nowIso = new Date().toISOString();
  let productName = '';
  let variantLabel = '';

  await runTransaction(db, async (tx) => {
    const pRef = doc(db, 'products', params.productId);
    const pSnap = await tx.get(pRef);
    if (!pSnap.exists()) throw new Error('Product not found.');
    const product = { ...(pSnap.data() as Product), id: pSnap.id };
    productName = product.name;

    let prevStock = product.stock;
    let nextStock = product.stock;
    let nextVariants: ProductVariant[] | undefined;
    let sku = product.sku || 'HDR';

    if (product.variants && product.variants.length > 0) {
      const variants = getProductVariants(product);
      const idx = variants.findIndex((v) => v.id === params.variantId) ?? 0;
      const targetIdx = idx >= 0 ? idx : 0;
      const target = variants[targetIdx];
      prevStock = target.stock;
      const updatedVarStock = prevStock + params.quantityDelta;
      if (updatedVarStock < 0) {
        throw new Error(`Stock cannot go below 0 (current ${target.size}/${target.color}: ${prevStock}).`);
      }
      nextVariants = variants.map((v, i) =>
        i === targetIdx ? { ...v, stock: updatedVarStock } : v
      );
      nextStock = getTotalVariantStock(nextVariants);
      variantLabel = `${target.size} / ${target.color}`;
      sku = target.sku || sku;

      tx.update(pRef, {
        variants: nextVariants,
        stock: nextStock,
        updatedAt: nowIso,
      });

      const movRef = doc(collection(db, 'inventoryMovements'));
      tx.set(movRef, {
        id: movRef.id,
        productId: product.id,
        productName: product.name,
        variantId: target.id,
        variantLabel,
        sku,
        type: params.movementType,
        quantityDelta: params.quantityDelta,
        previousStock: prevStock,
        newStock: updatedVarStock,
        reason: params.reason,
        performedBy: params.actorEmail,
        createdAt: nowIso,
      });
    } else {
      const updatedGlobal = product.stock + params.quantityDelta;
      if (updatedGlobal < 0) {
        throw new Error(`Stock cannot go below 0 (current: ${product.stock}).`);
      }
      variantLabel = `Size ${product.size || 'OS'}`;
      tx.update(pRef, {
        stock: updatedGlobal,
        updatedAt: nowIso,
      });

      const movRef = doc(collection(db, 'inventoryMovements'));
      tx.set(movRef, {
        id: movRef.id,
        productId: product.id,
        productName: product.name,
        variantLabel,
        sku,
        type: params.movementType,
        quantityDelta: params.quantityDelta,
        previousStock: prevStock,
        newStock: updatedGlobal,
        reason: params.reason,
        performedBy: params.actorEmail,
        createdAt: nowIso,
      });
    }
  });

  await logActivity(db, {
    actorEmail: params.actorEmail,
    actorRole: params.actorRole,
    action: `${params.movementType} (${params.quantityDelta >= 0 ? `+${params.quantityDelta}` : params.quantityDelta})`,
    module: 'Inventory',
    targetId: params.productId,
    targetLabel: `${productName} (${variantLabel})`,
    details: params.reason,
  });
}

export async function updateOrderStatusAndRestockAtomic(
  db: Firestore,
  params: {
    transaction: SalesTransaction;
    newStatus: OrderStatus;
    newPaymentStatus?: PaymentStatus;
    restockItems?: boolean;
    note?: string;
    actorEmail: string;
    actorRole: string;
  }
): Promise<void> {
  const { transaction, newStatus, newPaymentStatus, restockItems, note, actorEmail, actorRole } = params;
  const nowIso = new Date().toISOString();
  const colName = transaction.sourceCollection === 'orders' ? 'orders' : 'salesTransactions';
  const items = transaction.items || [];

  const shouldRestock =
    Boolean(restockItems) &&
    (newStatus === 'Cancelled' || newStatus === 'Refunded') &&
    !transaction.restockedOnCancel &&
    items.length > 0;

  await runTransaction(db, async (tx) => {
    const orderRef = doc(db, colName, transaction.id);
    const orderSnap = await tx.get(orderRef);
    if (!orderSnap.exists()) throw new Error('Transaction record not found.');

    const productMap = new Map<string, Product>();
    if (shouldRestock) {
      const pids = Array.from(new Set(items.map((i) => i.productId || i.productVariantId).filter(Boolean)));
      for (const pid of pids) {
        const pSnap = await tx.get(doc(db, 'products', pid));
        if (pSnap.exists()) {
          productMap.set(pid, { ...(pSnap.data() as Product), id: pSnap.id });
        }
      }
    }

    let trackingSnapExists = false;
    const trackingRef = transaction.orderNumber
      ? doc(db, 'orderTracking', transaction.orderNumber)
      : null;
    if (trackingRef) {
      const tSnap = await tx.get(trackingRef);
      trackingSnapExists = tSnap.exists();
    }

    let proofSnapExists = false;
    const proofRef = transaction.proofOfPaymentId
      ? doc(db, 'paymentProofs', transaction.proofOfPaymentId)
      : null;
    if (proofRef) {
      const prSnap = await tx.get(proofRef);
      proofSnapExists = prSnap.exists();
    }

    // Restock products if cancelling/refunding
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
        tx.update(doc(db, 'products', pid), pUpdate);

        const movRef = doc(collection(db, 'inventoryMovements'));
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
          referenceId: transaction.orderNumber || transaction.id,
          reason: note || `Order ${newStatus}`,
          performedBy: actorEmail,
          createdAt: nowIso,
        });
      }
    }

    const prevHistory = transaction.statusHistory || [];
    const nextHistory = [
      ...prevHistory,
      {
        status: newStatus,
        note: note || `Status updated to ${newStatus}`,
        updatedBy: actorEmail,
        timestamp: nowIso,
      },
    ];

    const resolvedPaymentStatus =
      newPaymentStatus ||
      (newStatus === 'Refunded' ? 'Refunded' : transaction.paymentStatus || 'Unpaid');

    tx.update(orderRef, {
      status: newStatus,
      paymentStatus: resolvedPaymentStatus,
      statusHistory: nextHistory,
      restockedOnCancel: transaction.restockedOnCancel || shouldRestock,
      refundedAmount: newStatus === 'Refunded' ? transaction.totalAmount : transaction.refundedAmount || 0,
      updatedAt: nowIso,
    });

    if (trackingRef && trackingSnapExists) {
      tx.update(trackingRef, {
        status: newStatus,
        paymentStatus: resolvedPaymentStatus,
        statusHistory: nextHistory,
        updatedAt: nowIso,
      });
    }

    if (proofRef && proofSnapExists && newPaymentStatus) {
      tx.update(proofRef, {
        status:
          newPaymentStatus === 'Paid'
            ? 'Verified'
            : newPaymentStatus === 'Rejected'
              ? 'Rejected'
              : 'Pending',
        verifiedBy: actorEmail,
        verifiedAt: nowIso,
        rejectionReason: newPaymentStatus === 'Rejected' ? note || 'Payment could not be verified' : '',
      });
    }

    if (newStatus === 'Refunded') {
      const refundRef = doc(collection(db, 'refunds'));
      tx.set(refundRef, {
        id: refundRef.id,
        transactionId: transaction.id,
        orderNumber: transaction.orderNumber || transaction.id,
        channel: transaction.type,
        amount: transaction.totalAmount,
        reason: note || 'Customer refund processed',
        restockItems: shouldRestock,
        processedBy: actorEmail,
        approvedBy: actorEmail,
        status: 'Completed',
        createdAt: nowIso,
      });
    }
  });

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: `Updated order status to ${newStatus}`,
    module: newStatus === 'Refunded' ? 'Refunds' : 'Orders',
    targetId: transaction.id,
    targetLabel: transaction.orderNumber || transaction.id,
    details: `${note || ''}${shouldRestock ? ' (Inventory restocked)' : ''}`.trim(),
  });
}

export async function initializeStarterStore(
  db: Firestore,
  actorEmail: string,
  actorRole: string
): Promise<{ productsAdded: number; categoriesAdded: number }> {
  const nowIso = new Date().toISOString();
  const batch = writeBatch(db);

  // 1. Store Settings
  batch.set(doc(db, 'storeSettings', 'default'), {
    ...DEFAULT_STORE_SETTINGS,
    updatedAt: nowIso,
    updatedBy: actorEmail,
  });

  // 2. Categories (only if empty)
  const existingCats = await getDocs(collection(db, 'categories'));
  let categoriesAdded = 0;
  if (existingCats.empty) {
    for (const cat of DEFAULT_CATEGORIES) {
      const catRef = doc(db, 'categories', cat.slug);
      batch.set(catRef, {
        ...cat,
        id: cat.slug,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      categoriesAdded++;
    }
  }

  // 3. Products (only if empty)
  const existingProducts = await getDocs(collection(db, 'products'));
  let productsAdded = 0;
  if (existingProducts.empty) {
    for (const prod of STARTER_PRODUCTS) {
      const prodRef = doc(collection(db, 'products'));
      batch.set(prodRef, {
        ...prod,
        id: prodRef.id,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
      const movRef = doc(collection(db, 'inventoryMovements'));
      batch.set(movRef, {
        id: movRef.id,
        productId: prodRef.id,
        productName: prod.name,
        variantLabel: 'All Variants',
        sku: prod.sku,
        type: 'Initial Stock',
        quantityDelta: prod.stock,
        previousStock: 0,
        newStock: prod.stock,
        reason: 'Initial catalog setup',
        performedBy: actorEmail,
        createdAt: nowIso,
      });
      productsAdded++;
    }
  }

  // 4. Testimonials (only if empty)
  const existingTestimonials = await getDocs(collection(db, 'testimonials'));
  if (existingTestimonials.empty) {
    for (const t of STARTER_TESTIMONIALS) {
      const tRef = doc(collection(db, 'testimonials'));
      batch.set(tRef, {
        ...t,
        id: tRef.id,
        createdAt: nowIso,
      });
    }
  }

  // 5. Discounts (only if empty)
  const existingDiscounts = await getDocs(collection(db, 'discounts'));
  if (existingDiscounts.empty) {
    for (const d of STARTER_DISCOUNTS) {
      const dRef = doc(collection(db, 'discounts'));
      batch.set(dRef, {
        ...d,
        id: dRef.id,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  await batch.commit();

  await logActivity(db, {
    actorEmail,
    actorRole,
    action: 'Initialized Store Settings & Starter Catalog',
    module: 'Settings',
    targetId: 'default',
    targetLabel: 'HadriCo Store Setup',
    details: `Added ${categoriesAdded} categories and ${productsAdded} starter products.`,
  });

  return { productsAdded, categoriesAdded };
}

export async function deleteOrdersCascade(
  db: Firestore,
  params: {
    transactions: SalesTransaction[];
    actorEmail: string;
    actorRole: string;
  }
): Promise<{ deletedCount: number }> {
  const { transactions, actorEmail, actorRole } = params;
  if (transactions.length === 0) {
    return { deletedCount: 0 };
  }

  const refsToDelete: Array<ReturnType<typeof doc>> = [];
  const paymentIds: string[] = [];

  for (const tx of transactions) {
    const colName =
      tx.sourceCollection === 'salesTransactions' || tx.type === 'POS'
        ? 'salesTransactions'
        : 'orders';
    const subColName = colName === 'orders' ? 'items' : 'salesItems';

    const childSnap = await getDocs(collection(db, colName, tx.id, subColName));
    childSnap.forEach((childDoc) => {
      refsToDelete.push(childDoc.ref);
    });

    refsToDelete.push(doc(db, colName, tx.id));

    if (colName === 'orders' && tx.orderNumber) {
      refsToDelete.push(doc(db, 'orderTracking', tx.orderNumber));
    }
    if (tx.proofOfPaymentId) {
      refsToDelete.push(doc(db, 'paymentProofs', tx.proofOfPaymentId));
    }
    if (colName === 'orders') {
      paymentIds.push(tx.id);
    }
  }

  // Commit in chunks safely below Firestore's 500 operations/batch limit
  for (let i = 0; i < refsToDelete.length; i += 400) {
    const chunk = refsToDelete.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((ref) => batch.delete(ref));
    await batch.commit();
  }

  // Clean up associated payment ledger docs if delete rules allow Admin deletion
  for (const pid of paymentIds) {
    await deleteDoc(doc(db, 'payments', pid)).catch(() => {});
  }

  const deletedCount = transactions.length;
  await logActivity(db, {
    actorEmail,
    actorRole,
    action:
      deletedCount === 1
        ? 'Deleted Order / Transaction'
        : `Deleted All Orders (${deletedCount})`,
    module: 'Orders',
    targetId:
      deletedCount === 1
        ? transactions[0].orderNumber || transactions[0].id
        : 'bulk-orders-delete',
    targetLabel:
      deletedCount === 1
        ? transactions[0].orderNumber || transactions[0].id
        : `${deletedCount} orders/transactions removed`,
  });

  return { deletedCount };
}
