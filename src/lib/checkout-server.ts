import { Firestore } from 'firebase-admin/firestore';
import { Discount, Product, StoreSettings } from '@/app/types';
import { DEFAULT_STORE_SETTINGS } from '@/lib/constants';
import { evaluateDiscount } from '@/lib/commerce-service';
import { getProductVariants } from '@/lib/product-utils';
import { firebaseConfig } from '@/firebase/config';

export class CheckoutServerError extends Error {
  status: number;
  code: string;

  constructor(message: string, status = 400, code = 'CHECKOUT_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function getFirestoreRestBase(): string {
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || firebaseConfig.projectId;
  const emu = process.env.FIRESTORE_EMULATOR_HOST;
  if (emu) {
    return `http://${emu}/v1/projects/${projectId}/databases/(default)/documents`;
  }
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`;
}

function decodeFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val) return undefined;
  if ('nullValue' in val) return null;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('stringValue' in val) return String(val.stringValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Array<Record<string, unknown>> })?.values || [];
    return arr.map((item) => decodeFirestoreValue(item));
  }
  if ('mapValue' in val) {
    const fields =
      (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields || {};
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function decodeFirestoreDoc<T>(docJson: {
  name?: string;
  fields?: Record<string, Record<string, unknown>>;
}): T & { id: string } {
  const id = (docJson.name || '').split('/').pop() || '';
  const out: Record<string, unknown> = { id };
  if (docJson.fields) {
    for (const [k, v] of Object.entries(docJson.fields)) {
      out[k] = decodeFirestoreValue(v);
    }
  }
  return out as T & { id: string };
}

export async function fetchStoreSettingsServer(
  adminDb: Firestore | null
): Promise<StoreSettings> {
  if (adminDb) {
    const snap = await adminDb.collection('storeSettings').doc('default').get();
    if (snap.exists) {
      return {
        ...DEFAULT_STORE_SETTINGS,
        ...(snap.data() as Partial<StoreSettings>),
        paymentMethods: {
          ...DEFAULT_STORE_SETTINGS.paymentMethods,
          ...((snap.data() as Partial<StoreSettings>)?.paymentMethods || {}),
        },
      };
    }
    return DEFAULT_STORE_SETTINGS;
  }

  try {
    const res = await fetch(`${getFirestoreRestBase()}/storeSettings/default`, {
      cache: 'no-store',
    });
    if (!res.ok) return DEFAULT_STORE_SETTINGS;
    const raw = await res.json();
    const parsed = decodeFirestoreDoc<Partial<StoreSettings>>(raw);
    return {
      ...DEFAULT_STORE_SETTINGS,
      ...parsed,
      paymentMethods: {
        ...DEFAULT_STORE_SETTINGS.paymentMethods,
        ...(parsed.paymentMethods || {}),
      },
    };
  } catch {
    return DEFAULT_STORE_SETTINGS;
  }
}

export async function fetchProductRest(productId: string): Promise<Product | null> {
  const res = await fetch(
    `${getFirestoreRestBase()}/products/${encodeURIComponent(productId)}`,
    { cache: 'no-store' }
  );
  if (!res.ok) return null;
  const raw = await res.json();
  return decodeFirestoreDoc<Product>(raw);
}

export async function fetchDiscountByCodeRest(code: string): Promise<Discount | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;
  const baseUrl = getFirestoreRestBase();
  const res = await fetch(`${baseUrl}:runQuery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    cache: 'no-store',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'discounts' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'code' },
            op: 'EQUAL',
            value: { stringValue: normalized },
          },
        },
        limit: 1,
      },
    }),
  });
  if (!res.ok) return null;
  const rows = (await res.json()) as Array<{ document?: Record<string, unknown> }>;
  const firstDoc = rows.find((r) => r.document)?.document;
  if (!firstDoc) return null;
  return decodeFirestoreDoc<Discount>(firstDoc as { name?: string; fields?: Record<string, Record<string, unknown>> });
}

export interface RequestedCheckoutItem {
  productId: string;
  variantId?: string;
  size?: string;
  color?: string;
  quantity: number;
}

export interface ResolvedCheckoutLine {
  productId: string;
  productName: string;
  category: string;
  imageUrl: string;
  variantId: string;
  variantLabel: string;
  size: string;
  color: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
  previousStock: number;
  newVariantStock: number;
}

export function resolveAuthoritativeOrderCalculation(params: {
  requestedItems: RequestedCheckoutItem[];
  productsById: Map<string, Product>;
  discount: Discount | null;
  discountCode?: string;
  shippingMethod: 'Standard' | 'Express' | 'Store Pickup';
  paymentMethod: 'COD' | 'GCash' | 'Bank Transfer' | 'Maya';
  settings: StoreSettings;
}) {
  const {
    requestedItems,
    productsById,
    discount,
    discountCode,
    shippingMethod,
    paymentMethod,
    settings,
  } = params;

  // Validate enabled payment method against storeSettings
  const pm = settings.paymentMethods;
  if (paymentMethod === 'COD' && !pm.codEnabled) {
    throw new CheckoutServerError('Cash on Delivery is currently disabled.', 400, 'PAYMENT_DISABLED');
  }
  if (paymentMethod === 'GCash' && !pm.gcashEnabled) {
    throw new CheckoutServerError('GCash checkout is currently disabled.', 400, 'PAYMENT_DISABLED');
  }
  if (paymentMethod === 'Bank Transfer' && !pm.bankTransferEnabled) {
    throw new CheckoutServerError('Bank Transfer checkout is currently disabled.', 400, 'PAYMENT_DISABLED');
  }
  if (paymentMethod === 'Maya' && !pm.mayaEnabled) {
    throw new CheckoutServerError('Maya checkout is currently disabled.', 400, 'PAYMENT_DISABLED');
  }

  // Deep-clone product states so multiple line items of the same product deduct accurately
  const workingProducts = new Map<string, Product>();
  productsById.forEach((p, k) => workingProducts.set(k, JSON.parse(JSON.stringify(p))));

  const resolvedLines: ResolvedCheckoutLine[] = [];
  let subtotal = 0;
  let totalCost = 0;
  let totalQuantity = 0;

  for (const item of requestedItems) {
    const prod = workingProducts.get(item.productId);
    if (!prod) {
      throw new CheckoutServerError('One or more selected products no longer exist.', 404, 'PRODUCT_NOT_FOUND');
    }
    if (prod.isVisible === false || prod.status !== 'Active') {
      throw new CheckoutServerError(`${prod.name} is currently unavailable for purchase.`, 400, 'PRODUCT_UNAVAILABLE');
    }

    const qty = Math.floor(item.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new CheckoutServerError(`Invalid quantity for ${prod.name}.`, 400, 'INVALID_QUANTITY');
    }

    if (prod.variants && prod.variants.length > 0) {
      const variants = getProductVariants(prod);
      const idx = variants.findIndex(
        (v) =>
          (item.variantId && v.id === item.variantId) ||
          (item.size && v.size === item.size && (!item.color || v.color === item.color))
      );
      if (idx === -1) {
        throw new CheckoutServerError(`Requested variant for ${prod.name} is unavailable.`, 400, 'VARIANT_UNAVAILABLE');
      }
      const target = variants[idx];
      if (target.stock < qty) {
        throw new CheckoutServerError(
          `Insufficient stock for ${prod.name} (${target.size} / ${target.color}). Available: ${target.stock}.`,
          409,
          'OUT_OF_STOCK'
        );
      }

      const nextVarStock = target.stock - qty;
      prod.variants = variants.map((v, i) => (i === idx ? { ...v, stock: nextVarStock } : v));
      prod.stock = prod.variants.reduce((acc, v) => acc + Math.max(0, Number(v.stock) || 0), 0);
      prod.salesCount = (prod.salesCount || 0) + qty;

      const unitPrice = Number(target.price ?? prod.price);
      const unitCost = Number(target.costPrice ?? prod.costPrice ?? 0);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      totalCost += unitCost * qty;
      totalQuantity += qty;

      resolvedLines.push({
        productId: prod.id,
        productName: prod.name,
        category: prod.category,
        imageUrl: prod.imageUrl || prod.images?.[0] || '',
        variantId: target.id,
        variantLabel: `${target.size}${target.color ? ` / ${target.color}` : ''}`,
        size: target.size,
        color: target.color || prod.color || 'Standard',
        sku: target.sku || prod.sku || 'HDR',
        quantity: qty,
        unitPrice,
        unitCost,
        lineTotal,
        previousStock: target.stock,
        newVariantStock: nextVarStock,
      });
    } else {
      if (prod.stock < qty) {
        throw new CheckoutServerError(
          `Insufficient stock for ${prod.name}. Available: ${prod.stock}.`,
          409,
          'OUT_OF_STOCK'
        );
      }
      const prev = prod.stock;
      const next = prev - qty;
      prod.stock = next;
      prod.salesCount = (prod.salesCount || 0) + qty;

      const unitPrice = Number(prod.price);
      const unitCost = Number(prod.costPrice ?? 0);
      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      totalCost += unitCost * qty;
      totalQuantity += qty;

      resolvedLines.push({
        productId: prod.id,
        productName: prod.name,
        category: prod.category,
        imageUrl: prod.imageUrl || prod.images?.[0] || '',
        variantId: item.variantId || `default-${prod.id}`,
        variantLabel: `Size ${item.size || prod.size || 'OS'}${(item.color || prod.color) ? ` / ${item.color || prod.color}` : ''}`,
        size: item.size || prod.size || 'OS',
        color: item.color || prod.color || 'Standard',
        sku: prod.sku || 'HDR',
        quantity: qty,
        unitPrice,
        unitCost,
        lineTotal,
        previousStock: prev,
        newVariantStock: next,
      });
    }
  }

  let discountAmount = 0;
  let validatedDiscount: Discount | null = null;
  if (discountCode?.trim()) {
    if (!discount) {
      throw new CheckoutServerError('Voucher code was not found.', 400, 'INVALID_VOUCHER');
    }
    const evalRes = evaluateDiscount(discount, subtotal, 'online');
    if (!evalRes.valid) {
      throw new CheckoutServerError(evalRes.reason || 'Voucher cannot be applied.', 400, 'INVALID_VOUCHER');
    }
    discountAmount = evalRes.amount;
    validatedDiscount = discount;
  }

  let shippingFee = 0;
  if (shippingMethod === 'Standard') {
    shippingFee =
      subtotal >= settings.freeShippingThreshold ? 0 : settings.standardShippingFee;
  } else if (shippingMethod === 'Express') {
    shippingFee = settings.expressShippingFee;
  }

  const netSubtotal = Math.max(0, subtotal - discountAmount);
  const taxAmount =
    settings.taxEnabled && !settings.taxInclusive
      ? Math.round((netSubtotal * settings.taxRate) / 100)
      : 0;
  const totalAmount = Math.max(0, netSubtotal + shippingFee + taxAmount);

  return {
    resolvedLines,
    workingProducts,
    validatedDiscount,
    subtotal,
    discountAmount,
    shippingFee,
    taxAmount,
    totalAmount,
    totalCost,
    totalQuantity,
  };
}

export async function assertFinanceAuthorizedStaff(
  adminDb: Firestore,
  email: string
): Promise<{ email: string; role: string }> {
  const cleanEmail = email.toLowerCase().trim();
  if (!cleanEmail) {
    throw new CheckoutServerError('Staff authentication required.', 401, 'UNAUTHORIZED');
  }
  if (cleanEmail === 'admin@hadrico.ph') {
    return { email: cleanEmail, role: 'Admin' };
  }
  const snap = await adminDb.collection('staffMembers').doc(cleanEmail).get();
  if (!snap.exists) {
    throw new CheckoutServerError('Forbidden: Staff authorization missing.', 403, 'FORBIDDEN');
  }
  const data = snap.data() as { status?: string; role?: string };
  if (data.status !== 'Active' || !['Admin', 'Manager'].includes(data.role || '')) {
    throw new CheckoutServerError(
      'Forbidden: Only Admin or Manager staff can verify payments or update order status.',
      403,
      'FORBIDDEN'
    );
  }
  return { email: cleanEmail, role: data.role || 'Manager' };
}
