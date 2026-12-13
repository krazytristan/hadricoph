'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banknote,
  Barcode,
  CheckCircle2,
  CreditCard,
  Download,
  History,
  Loader2,
  Minus,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useFirestore } from '@/firebase';
import {
  CartItem,
  Discount,
  PaymentMethod,
  Product,
  ProductVariant,
  SalesTransaction,
} from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useDebounce } from '@/hooks/use-debounce';
import {
  evaluateDiscount,
  lookupDiscountByCode,
  processPosTransactionAtomic,
  updateOrderStatusAndRestockAtomic,
} from '@/lib/commerce-service';
import { DEFAULT_CATEGORIES } from '@/lib/constants';
import {
  downloadReceiptFile,
  printThermalReceipt,
} from '@/lib/export-utils';
import { formatManilaDateTime, formatPHP } from '@/lib/format';
import { getProductVariants } from '@/lib/product-utils';
import { getUpsellSuggestions } from '@/ai/flows/ai-upsell-suggestions';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const POS_CART_STORAGE_KEY = 'hadrico_pos_cart_v1';

export default function PosTerminalPage() {
  const db = useFirestore();
  const { settings } = useStoreSettings();
  const { userEmail, staffProfile, role, isManagerOrAdmin, permissions } = useStaffAccess();
  const {
    products,
    categories: dbCategories,
    customers,
    posSales,
    isProductsLoading,
  } = useAdminData();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 140);
  const [activeCategory, setActiveCategory] = useState('All');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [selectedCustomerEmail, setSelectedCustomerEmail] = useState('guest');

  const [variantProduct, setVariantProduct] = useState<Product | null>(null);
  const [promoCode, setPromoCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<Discount | null>(null);
  const [manualDiscount, setManualDiscount] = useState<number>(0);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash');
  const [checkoutDialogOpen, setCheckoutDialogOpen] = useState(false);
  const [cashTendered, setCashTendered] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [processingSale, setProcessingSale] = useState(false);
  const saleSubmitLockRef = useRef(false);

  const [completedTx, setCompletedTx] = useState<SalesTransaction | null>(null);
  const [receiptWidth, setReceiptWidth] = useState<58 | 80>(80);

  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [newCustomer, setNewCustomer] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
  });
  const [savingCustomer, setSavingCustomer] = useState(false);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [refundTarget, setRefundTarget] = useState<SalesTransaction | null>(null);
  const [refundAction, setRefundAction] = useState<'Cancelled' | 'Refunded'>('Refunded');
  const [refundReason, setRefundReason] = useState('');
  const [authOverridePass, setAuthOverridePass] = useState('');
  const [processingRefund, setProcessingRefund] = useState(false);

  const [upsells, setUpsells] = useState<string[]>([]);

  // Persist active POS cart across admin tab switches
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(POS_CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // ignore
    } finally {
      setCartHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      sessionStorage.setItem(POS_CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart, cartHydrated]);

  const categoriesList = useMemo(() => {
    const active = dbCategories
      .filter((c) => c.isActive !== false)
      .map((c) => c.name);
    return ['All', ...(active.length > 0 ? active : DEFAULT_CATEGORIES.map((c) => c.name))];
  }, [dbCategories]);

  const filteredProducts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (p.status === 'Archived') return false;
      const catMatch = activeCategory === 'All' || p.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      const variantMatch = (p.variants || []).some((v) => v.sku.toLowerCase().includes(q));
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        variantMatch
      );
    });
  }, [products, activeCategory, debouncedSearch]);

  const addVariantToCart = useCallback(
    (product: Product, variant: ProductVariant) => {
      if (variant.stock <= 0) {
        toast({
          variant: 'destructive',
          title: 'Out of Stock',
          description: `${product.name} (${variant.size}/${variant.color}) is sold out.`,
        });
        return;
      }

      const cartItemId = `${product.id}__${variant.id}`;
      setCart((prev) => {
        const existing = prev.find((i) => i.cartItemId === cartItemId);
        if (existing) {
          if (existing.quantity >= variant.stock) {
            toast({
              variant: 'destructive',
              title: 'Stock Limit Reached',
              description: `Only ${variant.stock} unit(s) available.`,
            });
            return prev;
          }
          return prev.map((i) =>
            i.cartItemId === cartItemId
              ? { ...i, quantity: i.quantity + 1, stock: variant.stock }
              : i
          );
        }
        const next: CartItem = {
          cartItemId,
          id: product.id,
          productId: product.id,
          variantId: variant.id,
          selectedVariantId: variant.id,
          name: product.name,
          sku: variant.sku || product.sku,
          category: product.category,
          price: variant.price ?? product.price,
          costPrice: variant.costPrice ?? product.costPrice,
          stock: variant.stock,
          size: variant.size,
          color: variant.color,
          imageUrl: product.imageUrl,
          quantity: 1,
        };
        return [...prev, next];
      });
      setVariantProduct(null);
    },
    [toast]
  );

  const handleProductClick = useCallback(
    (product: Product) => {
      const variants = getProductVariants(product);
      if (variants.length === 1) {
        addVariantToCart(product, variants[0]);
      } else {
        setVariantProduct(product);
      }
    },
    [addVariantToCart]
  );

  const handleBarcodeSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim().toLowerCase();
    if (!q) return;

    for (const p of products) {
      if ((p.barcode || '').toLowerCase() === q || (p.sku || '').toLowerCase() === q) {
        handleProductClick(p);
        setSearchTerm('');
        return;
      }
      const matchedVariant = getProductVariants(p).find((v) => v.sku.toLowerCase() === q);
      if (matchedVariant) {
        addVariantToCart(p, matchedVariant);
        setSearchTerm('');
        return;
      }
    }
  };

  const updateQty = useCallback((cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev.map((i) => {
        if (i.cartItemId !== cartItemId) return i;
        const nextQty = Math.max(1, Math.min(i.stock, i.quantity + delta));
        return { ...i, quantity: nextQty };
      })
    );
  }, []);

  const subtotal = useMemo(
    () => cart.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [cart]
  );

  const discountAmount = useMemo(() => {
    if (appliedDiscount) {
      const res = evaluateDiscount(appliedDiscount, subtotal, 'pos');
      return res.valid ? res.amount : 0;
    }
    return Math.min(subtotal, Math.max(0, manualDiscount || 0));
  }, [appliedDiscount, manualDiscount, subtotal]);

  const netSubtotal = Math.max(0, subtotal - discountAmount);
  const taxAmount =
    settings.taxEnabled && !settings.taxInclusive
      ? Math.round((netSubtotal * settings.taxRate) / 100)
      : 0;
  const grandTotal = netSubtotal + taxAmount;
  const changeDue = Math.max(0, (Number(cashTendered) || 0) - grandTotal);

  const cartSignature = useMemo(
    () => cart.map((c) => `${c.productId}:${c.category}`).join('|'),
    [cart]
  );

  useEffect(() => {
    if (!cartSignature) {
      setUpsells([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await getUpsellSuggestions({
          cartItems: cart.map((i) => ({ productName: i.name, productCategory: i.category })),
        });
        setUpsells(res.suggestions);
      } catch {
        setUpsells([]);
      }
    }, 650);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartSignature]);

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    const found = await lookupDiscountByCode(db, promoCode);
    if (!found) {
      toast({ variant: 'destructive', title: 'Code Not Found' });
      return;
    }
    const check = evaluateDiscount(found, subtotal, 'pos');
    if (!check.valid) {
      toast({ variant: 'destructive', title: 'Invalid Promo', description: check.reason });
      return;
    }
    setAppliedDiscount(found);
    setManualDiscount(0);
    toast({ title: 'Promo Applied', description: `${found.code} (-${formatPHP(check.amount)})` });
  };

  const handleCompleteSale = async () => {
    if (saleSubmitLockRef.current || processingSale || cart.length === 0) return;
    if (paymentMethod === 'Cash' && Number(cashTendered || 0) < grandTotal) {
      toast({
        variant: 'destructive',
        title: 'Insufficient Cash',
        description: 'Tendered amount must cover the grand total.',
      });
      return;
    }
    if ((paymentMethod === 'GCash' || paymentMethod === 'Maya') && !referenceNumber.trim()) {
      toast({
        variant: 'destructive',
        title: 'Reference Required',
        description: `Enter the ${paymentMethod} reference number.`,
      });
      return;
    }

    saleSubmitLockRef.current = true;
    setProcessingSale(true);
    try {
      const chosenCustomer = customers.find((c) => c.email === selectedCustomerEmail);
      const staffName = staffProfile
        ? `${staffProfile.firstName} ${staffProfile.lastName}`.trim()
        : 'Master Admin';

      const tx = await processPosTransactionAtomic(db, {
        cartItems: cart,
        staffEmail: userEmail,
        staffName,
        staffRole: role,
        customerEmail: selectedCustomerEmail,
        customerName: chosenCustomer
          ? `${chosenCustomer.firstName} ${chosenCustomer.lastName}`
          : null,
        paymentType: paymentMethod,
        amountTendered: paymentMethod === 'Cash' ? Number(cashTendered) : grandTotal,
        referenceNumber: referenceNumber.trim() || null,
        discountAmount,
        discountCode: appliedDiscount?.code || (manualDiscount > 0 ? 'MANUAL' : null),
        discountId: appliedDiscount?.id || null,
        taxAmount,
        settings,
      });

      setCompletedTx(tx);
      setCheckoutDialogOpen(false);
      setCart([]);
      setPromoCode('');
      setAppliedDiscount(null);
      setManualDiscount(0);
      setCashTendered('');
      setReferenceNumber('');
      setSelectedCustomerEmail('guest');
      toast({
        title: 'Sale Completed',
        description: `Receipt ${tx.orderNumber} recorded & inventory updated.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to complete transaction.';
      toast({ variant: 'destructive', title: 'Transaction Error', description: msg });
    } finally {
      saleSubmitLockRef.current = false;
      setProcessingSale(false);
    }
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newCustomer.email.trim().toLowerCase();
    if (!cleanEmail || !newCustomer.firstName.trim()) return;
    setSavingCustomer(true);
    try {
      const nowIso = new Date().toISOString();
      await setDoc(
        doc(db, 'customers', cleanEmail),
        {
          id: cleanEmail,
          firstName: newCustomer.firstName.trim(),
          lastName: newCustomer.lastName.trim(),
          email: cleanEmail,
          phoneNumber: newCustomer.phoneNumber.trim(),
          totalSpent: 0,
          orderCount: 0,
          status: 'Active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      setSelectedCustomerEmail(cleanEmail);
      setAddCustomerOpen(false);
      setNewCustomer({ firstName: '', lastName: '', email: '', phoneNumber: '' });
      toast({ title: 'Customer Added', description: `${cleanEmail} linked to current POS cart.` });
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save customer.' });
    } finally {
      setSavingCustomer(false);
    }
  };

  const handleRefundSubmit = async () => {
    if (!refundTarget) return;
    if (!isManagerOrAdmin && !authOverridePass.trim()) {
      toast({
        variant: 'destructive',
        title: 'Manager Authorization Required',
        description: 'Enter supervisor authorization note/PIN or ask a Manager/Admin.',
      });
      return;
    }
    setProcessingRefund(true);
    try {
      await updateOrderStatusAndRestockAtomic(db, {
        transaction: refundTarget,
        newStatus: refundAction,
        restockItems: settings.restockOnRefund,
        note: `${refundReason.trim() || refundAction}${authOverridePass ? ` (Auth: ${authOverridePass})` : ''}`,
        actorEmail: userEmail,
        actorRole: role,
      });
      toast({
        title: `Transaction ${refundAction}`,
        description: settings.restockOnRefund ? 'Inventory restored automatically.' : 'Audit log saved.',
      });
      setRefundTarget(null);
      setRefundReason('');
      setAuthOverridePass('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to process refund.';
      toast({ variant: 'destructive', title: 'Failed', description: msg });
    } finally {
      setProcessingRefund(false);
    }
  };

  if (!permissions.canAccessPOS) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions to access the POS Terminal.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
      <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#111111]/10">
          <form onSubmit={handleBarcodeSearchSubmit} className="relative flex-1 min-w-[240px]">
            <Barcode className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#9B8463]" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Scan Barcode / Enter SKU or Search Product Name..."
              className="pl-10 h-11 bg-[#F5F5F3] border-none text-sm"
            />
          </form>
          <Button
            variant="outline"
            onClick={() => setHistoryOpen(true)}
            className="h-11 rounded-xl border-[#111111]/15 text-xs font-semibold"
          >
            <History className="size-4 mr-2" /> POS History ({posSales.length})
          </Button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1">
          {categoriesList.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={cn(
                'px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors',
                activeCategory === cat
                  ? 'bg-[#111111] text-white'
                  : 'bg-white text-[#292929] border border-[#111111]/10 hover:bg-[#111111]/5'
              )}
            >
              {cat}
            </button>
          ))}
        </div>

        {isProductsLoading && products.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-24">
            <Loader2 className="size-8 animate-spin text-[#9B8463]" />
          </div>
        ) : filteredProducts.length === 0 ? (
          <Card className="p-16 text-center bg-white border-dashed">
            <Search className="size-10 mx-auto text-[#292929]/25 mb-3" />
            <p className="text-sm font-medium">No matching products found</p>
          </Card>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto pb-6">
            {filteredProducts.map((product) => {
              const variants = getProductVariants(product);
              const soldOut = product.stock <= 0;
              return (
                <button
                  key={product.id}
                  type="button"
                  disabled={soldOut}
                  onClick={() => handleProductClick(product)}
                  className={cn(
                    'group text-left bg-white rounded-2xl border border-[#111111]/10 overflow-hidden transition-all flex flex-col',
                    soldOut
                      ? 'opacity-50 cursor-not-allowed'
                      : 'hover:border-[#111111] hover:shadow-md'
                  )}
                >
                  <div className="aspect-[4/3] w-full bg-[#F5F5F3] relative overflow-hidden">
                    <img
                      src={product.imageUrl || 'https://placehold.co/300x240?text=H'}
                      alt={product.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <Badge
                      className={cn(
                        'absolute top-2 right-2 text-[10px]',
                        soldOut
                          ? 'bg-red-600 text-white'
                          : product.stock <= 5
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-white/90 text-[#111111]'
                      )}
                    >
                      {soldOut ? 'Out' : `${product.stock} left`}
                    </Badge>
                  </div>
                  <div className="p-3 flex-1 flex flex-col justify-between gap-2 w-full">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#9B8463] font-semibold">
                        {product.category}
                      </p>
                      <h3 className="text-xs font-bold text-[#111111] line-clamp-2 mt-0.5">
                        {product.name}
                      </h3>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-sm font-bold">{formatPHP(product.price)}</span>
                      <span className="text-[10px] text-[#292929]/60">
                        {variants.length > 1 ? `${variants.length} vars` : variants[0]?.size}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="lg:col-span-5 xl:col-span-4">
        <Card className="bg-white border-[#111111]/15 rounded-2xl overflow-hidden flex flex-col lg:h-[calc(100vh-7.5rem)] sticky top-4 shadow-lg">
          <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="size-4 text-[#C6B293]" />
              <span className="text-xs font-bold uppercase tracking-[0.2em]">Current Sale</span>
            </div>
            <Badge className="bg-[#C6B293] text-[#111111] text-[10px] font-bold">
              {cart.reduce((s, i) => s + i.quantity, 0)} ITEMS
            </Badge>
          </div>

          <div className="p-3.5 border-b border-[#F5F5F3] flex items-center gap-2 shrink-0 bg-[#F5F5F3]/50">
            <Select value={selectedCustomerEmail} onValueChange={setSelectedCustomerEmail}>
              <SelectTrigger className="h-9 bg-white text-xs flex-1">
                <SelectValue placeholder="Walk-in Guest" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="guest">Walk-in Guest</SelectItem>
                {customers.map((c) => (
                  <SelectItem key={c.id} value={c.email}>
                    {c.firstName} {c.lastName} ({c.email})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="icon"
              title="Add Customer"
              onClick={() => setAddCustomerOpen(true)}
              className="h-9 w-9 bg-white shrink-0"
            >
              <UserPlus className="size-4" />
            </Button>
          </div>

          <ScrollArea className="flex-1 p-4">
            {cart.length === 0 ? (
              <div className="py-20 text-center space-y-2 text-[#292929]/45">
                <ShoppingCart className="size-10 mx-auto opacity-30" />
                <p className="text-xs font-medium">Tap a product or scan SKU to begin</p>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.cartItemId}
                    className="p-3 rounded-xl border border-[#111111]/10 flex gap-3 items-center"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="size-12 rounded-lg object-cover bg-[#F5F5F3] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold truncate">{item.name}</p>
                      <p className="text-[11px] text-[#292929]/60">
                        {item.size} · {item.color}
                      </p>
                      <div className="flex items-center justify-between mt-1.5">
                        <div className="flex items-center gap-1.5 bg-[#F5F5F3] rounded-full px-1 py-0.5">
                          <button
                            type="button"
                            onClick={() => updateQty(item.cartItemId, -1)}
                            className="size-5 rounded-full bg-white flex items-center justify-center"
                          >
                            <Minus className="size-2.5" />
                          </button>
                          <span className="text-xs font-bold px-1.5">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(item.cartItemId, 1)}
                            disabled={item.quantity >= item.stock}
                            className="size-5 rounded-full bg-white flex items-center justify-center disabled:opacity-30"
                          >
                            <Plus className="size-2.5" />
                          </button>
                        </div>
                        <span className="text-xs font-bold">
                          {formatPHP(item.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCart((prev) => prev.filter((i) => i.cartItemId !== item.cartItemId))
                      }
                      className="text-[#292929]/35 hover:text-red-600"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </ScrollArea>

          {upsells.length > 0 && cart.length > 0 && (
            <div className="px-4 py-2.5 bg-[#F5F5F3] border-t border-[#111111]/5 shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#9B8463] flex items-center gap-1 mb-1">
                <Sparkles className="size-3" /> Stylist Pairings
              </p>
              <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
                {upsells.map((u, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] bg-white px-2.5 py-1 rounded-full border border-[#111111]/10 whitespace-nowrap"
                  >
                    {u}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="p-4 border-t border-[#111111]/10 space-y-3 bg-white shrink-0">
            {cart.length > 0 && (
              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-7 flex gap-1.5">
                  <Input
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Promo code"
                    className="h-9 text-xs font-mono uppercase"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleApplyPromo}
                    className="h-9 px-3 text-xs"
                  >
                    <Tag className="size-3.5" />
                  </Button>
                </div>
                <div className="col-span-5">
                  <Input
                    type="number"
                    min="0"
                    value={manualDiscount || ''}
                    onChange={(e) => {
                      setAppliedDiscount(null);
                      setManualDiscount(Number(e.target.value));
                    }}
                    placeholder="Manual ₱ off"
                    className="h-9 text-xs"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#292929]/70">
                <span>Subtotal</span>
                <span>{formatPHP(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount {appliedDiscount ? `(${appliedDiscount.code})` : ''}</span>
                  <span>-{formatPHP(discountAmount)}</span>
                </div>
              )}
              {taxAmount > 0 && (
                <div className="flex justify-between text-[#292929]/70">
                  <span>Tax ({settings.taxRate}%)</span>
                  <span>{formatPHP(taxAmount)}</span>
                </div>
              )}
              <Separator className="my-1" />
              <div className="flex justify-between items-baseline pt-1">
                <span className="font-bold text-sm">Grand Total</span>
                <span className="text-2xl font-bold text-[#111111]">{formatPHP(grandTotal)}</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'Cash', label: 'Cash', icon: Banknote },
                { id: 'GCash', label: 'GCash', icon: Smartphone },
                { id: 'Maya', label: 'Maya', icon: Smartphone },
                { id: 'Card', label: 'Card', icon: CreditCard },
              ].map((pm) => {
                const Icon = pm.icon;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id as PaymentMethod)}
                    className={cn(
                      'py-2 rounded-lg border text-[11px] font-semibold flex flex-col items-center gap-1 transition-all',
                      paymentMethod === pm.id
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#F5F5F3] text-[#292929] border-transparent hover:border-[#111111]/30'
                    )}
                  >
                    <Icon className="size-3.5" />
                    {pm.label}
                  </button>
                );
              })}
            </div>

            <Button
              type="button"
              disabled={cart.length === 0}
              onClick={() => {
                setCashTendered(String(grandTotal));
                setCheckoutDialogOpen(true);
              }}
              className="w-full h-12 rounded-xl bg-[#111111] text-white hover:bg-[#292929] uppercase text-xs tracking-[0.2em] font-bold"
            >
              Complete Sale · {formatPHP(grandTotal)}
            </Button>
          </div>
        </Card>
      </div>

      {/* Variant Picker Modal */}
      <Dialog open={Boolean(variantProduct)} onOpenChange={(o) => !o && setVariantProduct(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>{variantProduct?.name}</DialogTitle>
            <DialogDescription className="text-xs">
              Select size &amp; color variant to add to sale
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-80 overflow-y-auto py-2">
            {variantProduct &&
              getProductVariants(variantProduct).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  disabled={v.stock <= 0}
                  onClick={() => addVariantToCart(variantProduct, v)}
                  className={cn(
                    'w-full p-3.5 rounded-xl border flex items-center justify-between text-left transition-colors',
                    v.stock <= 0
                      ? 'opacity-40 cursor-not-allowed bg-[#F5F5F3]'
                      : 'hover:border-[#111111] hover:bg-[#F5F5F3]/60'
                  )}
                >
                  <div>
                    <p className="text-sm font-bold">
                      Size {v.size} · {v.color}
                    </p>
                    <p className="text-[11px] font-mono text-[#292929]/60">{v.sku}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold">{formatPHP(v.price ?? variantProduct.price)}</p>
                    <Badge variant={v.stock > 0 ? 'outline' : 'destructive'} className="text-[10px]">
                      {v.stock > 0 ? `${v.stock} in stock` : 'Sold Out'}
                    </Badge>
                  </div>
                </button>
              ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Complete Sale Dialog */}
      <Dialog open={checkoutDialogOpen} onOpenChange={setCheckoutDialogOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Confirm {paymentMethod} Payment</DialogTitle>
            <DialogDescription className="text-xs">
              Amount due: <strong>{formatPHP(grandTotal)}</strong>
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {paymentMethod === 'Cash' ? (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs">Cash Tendered (₱)</Label>
                  <Input
                    type="number"
                    autoFocus
                    value={cashTendered}
                    onChange={(e) => setCashTendered(e.target.value)}
                    className="h-14 text-2xl font-bold"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {[grandTotal, 500, 1000, 2000, 5000].map((amt, i) => (
                    <Button
                      key={i}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setCashTendered(String(amt))}
                    >
                      {i === 0 ? 'Exact' : formatPHP(amt)}
                    </Button>
                  ))}
                </div>
                <div className="p-4 rounded-xl bg-[#F5F5F3] flex items-center justify-between">
                  <span className="text-xs font-semibold">Change Due</span>
                  <span className="text-2xl font-bold text-emerald-700">
                    {formatPHP(changeDue)}
                  </span>
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <Label className="text-xs">{paymentMethod} Reference / Approval Code</Label>
                <Input
                  autoFocus
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  placeholder="Enter trace / approval reference"
                  className="h-12 font-mono"
                />
              </div>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              onClick={handleCompleteSale}
              disabled={processingSale}
              className="w-full h-12 bg-[#111111] text-white"
            >
              {processingSale ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
              Finalize &amp; Generate Receipt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Thermal Receipt Modal */}
      <Dialog open={Boolean(completedTx)} onOpenChange={(o) => !o && setCompletedTx(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700">
              <CheckCircle2 className="size-5" /> Transaction Completed
            </DialogTitle>
            <DialogDescription className="text-xs">
              Receipt {completedTx?.orderNumber} · Ready for 58mm / 80mm thermal printing
            </DialogDescription>
          </DialogHeader>

          {completedTx && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs bg-[#F5F5F3] p-2 rounded-lg">
                <span className="font-semibold">Paper Width:</span>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    variant={receiptWidth === 58 ? 'default' : 'outline'}
                    onClick={() => setReceiptWidth(58)}
                    className="h-7 text-xs"
                  >
                    58mm
                  </Button>
                  <Button
                    size="sm"
                    variant={receiptWidth === 80 ? 'default' : 'outline'}
                    onClick={() => setReceiptWidth(80)}
                    className="h-7 text-xs"
                  >
                    80mm
                  </Button>
                </div>
              </div>

              <div
                className={cn(
                  'mx-auto border border-dashed border-[#111111]/30 p-4 bg-white font-mono text-[11px] space-y-2 max-h-80 overflow-y-auto',
                  receiptWidth === 58 ? 'max-w-[240px]' : 'max-w-[320px]'
                )}
              >
                <div className="text-center border-b border-dashed pb-2">
                  <p className="font-bold text-sm uppercase">{settings.storeName}</p>
                  <p className="text-[10px]">{settings.address}</p>
                  <p className="text-[10px]">
                    {settings.city}, {settings.province}
                  </p>
                </div>
                <div className="text-[10px] space-y-0.5 border-b border-dashed pb-2">
                  <p>TX#: {completedTx.orderNumber || completedTx.id}</p>
                  <p>Date: {formatManilaDateTime(completedTx.transactionDateTime)}</p>
                  <p>Cashier: {completedTx.staffName || userEmail}</p>
                </div>
                <div className="space-y-1.5 border-b border-dashed pb-2">
                  {(completedTx.items || []).map((item) => (
                    <div key={item.id}>
                      <p className="font-bold">{item.productName}</p>
                      <div className="flex justify-between text-[10px]">
                        <span>
                          {item.quantity}x ({item.size})
                        </span>
                        <span>{formatPHP(item.itemTotal, 2)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-0.5 text-[11px]">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span>{formatPHP(completedTx.subtotalAmount, 2)}</span>
                  </div>
                  {(completedTx.discountAmount || 0) > 0 && (
                    <div className="flex justify-between">
                      <span>Discount</span>
                      <span>-{formatPHP(completedTx.discountAmount, 2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-sm pt-1">
                    <span>TOTAL</span>
                    <span>{formatPHP(completedTx.totalAmount, 2)}</span>
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span>{completedTx.paymentType}</span>
                    <span>
                      {completedTx.paymentType === 'Cash'
                        ? `Tender: ${formatPHP(completedTx.amountTendered)} / Chg: ${formatPHP(completedTx.changeDue)}`
                        : completedTx.referenceNumber || 'Paid'}
                    </span>
                  </div>
                </div>
                <p className="text-center text-[9px] pt-2 border-t border-dashed whitespace-pre-line">
                  {settings.receiptFooter}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={() =>
                    downloadReceiptFile({
                      transaction: completedTx,
                      items: completedTx.items || [],
                      settings,
                      widthMm: receiptWidth,
                    })
                  }
                >
                  <Download className="size-4 mr-2" /> Download
                </Button>
                <Button
                  className="bg-[#111111] text-white"
                  onClick={() => {
                    try {
                      printThermalReceipt({
                        transaction: completedTx,
                        items: completedTx.items || [],
                        settings,
                        widthMm: receiptWidth,
                      });
                    } catch (err: unknown) {
                      toast({
                        variant: 'destructive',
                        title: 'Print Error',
                        description: err instanceof Error ? err.message : 'Popup blocked',
                      });
                    }
                  }}
                >
                  <Printer className="size-4 mr-2" /> Print ({receiptWidth}mm)
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Quick Add Customer Modal */}
      <Dialog open={addCustomerOpen} onOpenChange={setAddCustomerOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Add Customer from POS</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCustomer} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                required
                placeholder="First Name"
                value={newCustomer.firstName}
                onChange={(e) => setNewCustomer({ ...newCustomer, firstName: e.target.value })}
              />
              <Input
                required
                placeholder="Last Name"
                value={newCustomer.lastName}
                onChange={(e) => setNewCustomer({ ...newCustomer, lastName: e.target.value })}
              />
            </div>
            <Input
              type="email"
              required
              placeholder="Email Address"
              value={newCustomer.email}
              onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })}
            />
            <Input
              placeholder="Phone Number"
              value={newCustomer.phoneNumber}
              onChange={(e) => setNewCustomer({ ...newCustomer, phoneNumber: e.target.value })}
            />
            <DialogFooter>
              <Button type="submit" disabled={savingCustomer} className="w-full bg-[#111111] text-white">
                {savingCustomer ? <Loader2 className="size-4 animate-spin" /> : 'Save & Link Customer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* POS Transaction History Modal */}
      <Dialog open={historyOpen} onOpenChange={setHistoryOpen}>
        <DialogContent className="sm:max-w-3xl bg-white max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Recent POS Transactions</DialogTitle>
            <DialogDescription className="text-xs">
              Print receipts or process authorized returns &amp; cancellations
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2.5">
            {posSales.slice(0, 30).map((tx) => (
              <div
                key={tx.id}
                className="p-3.5 rounded-xl border border-[#111111]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold">
                      {tx.orderNumber || tx.id}
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {tx.status}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-[#292929]/65">
                    {formatManilaDateTime(tx.transactionDateTime)} · {tx.paymentType} ·{' '}
                    {tx.totalQuantity} item(s)
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm mr-2">{formatPHP(tx.totalAmount)}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setHistoryOpen(false);
                      setCompletedTx(tx);
                    }}
                    className="h-8 text-xs"
                  >
                    <Printer className="size-3.5 mr-1" /> Receipt
                  </Button>
                  {tx.status === 'Completed' && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setHistoryOpen(false);
                        setRefundTarget(tx);
                      }}
                      className="h-8 text-xs text-red-600 hover:bg-red-50"
                    >
                      <RotateCcw className="size-3.5 mr-1" /> Void/Refund
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Refund / Cancel Authorization Dialog */}
      <Dialog open={Boolean(refundTarget)} onOpenChange={(o) => !o && setRefundTarget(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Authorize Transaction {refundAction}</DialogTitle>
            <DialogDescription className="text-xs">
              Receipt {refundTarget?.orderNumber || refundTarget?.id} ·{' '}
              {formatPHP(refundTarget?.totalAmount)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Action Type</Label>
              <Select
                value={refundAction}
                onValueChange={(v) => setRefundAction(v as 'Cancelled' | 'Refunded')}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Refunded">Refund &amp; Restock</SelectItem>
                  <SelectItem value="Cancelled">Cancel / Void Transaction</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason *</Label>
              <Input
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Wrong size, defective item, customer return..."
              />
            </div>
            {!isManagerOrAdmin && (
              <div className="space-y-1.5">
                <Label className="text-xs">Supervisor Authorization Reference *</Label>
                <Input
                  value={authOverridePass}
                  onChange={(e) => setAuthOverridePass(e.target.value)}
                  placeholder="Manager approval code / name"
                />
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              disabled={processingRefund || !refundReason.trim()}
              onClick={handleRefundSubmit}
              className="w-full bg-red-600 hover:bg-red-700 text-white"
            >
              {processingRefund ? <Loader2 className="size-4 animate-spin" /> : 'Confirm & Log Audit'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
