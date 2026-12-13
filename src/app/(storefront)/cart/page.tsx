'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useFirestore } from '@/firebase';
import { Discount } from '@/app/types';
import { evaluateDiscount, lookupDiscountByCode } from '@/lib/commerce-service';
import { formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';

export default function CartPage() {
  const db = useFirestore();
  const { settings } = useStoreSettings();
  const { items, itemCount, subtotal, updateQuantity, removeItem } = useCart();
  const { toast } = useToast();

  const [promoInput, setPromoInput] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{
    discount: Discount;
    amount: number;
  } | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  useEffect(() => {
    try {
      const savedCode = sessionStorage.getItem('hadrico_promo_code');
      if (savedCode) setPromoInput(savedCode);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!appliedDiscount) return;
    const check = evaluateDiscount(appliedDiscount.discount, subtotal, 'online');
    if (!check.valid) {
      setAppliedDiscount(null);
    } else if (check.amount !== appliedDiscount.amount) {
      setAppliedDiscount({ ...appliedDiscount, amount: check.amount });
    }
  }, [subtotal, appliedDiscount]);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    setCheckingPromo(true);
    try {
      const found = await lookupDiscountByCode(db, promoInput);
      if (!found) {
        toast({ variant: 'destructive', title: 'Invalid Code', description: 'Discount code not found.' });
        return;
      }
      const res = evaluateDiscount(found, subtotal, 'online');
      if (!res.valid) {
        toast({ variant: 'destructive', title: 'Code Not Applicable', description: res.reason });
        return;
      }
      setAppliedDiscount({ discount: found, amount: res.amount });
      try {
        sessionStorage.setItem('hadrico_promo_code', found.code);
      } catch {
        // ignore
      }
      toast({ title: 'Discount Applied', description: `${found.code} saved ${formatPHP(res.amount)}.` });
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not verify code.' });
    } finally {
      setCheckingPromo(false);
    }
  };

  const clearPromo = () => {
    setAppliedDiscount(null);
    setPromoInput('');
    try {
      sessionStorage.removeItem('hadrico_promo_code');
    } catch {
      // ignore
    }
  };

  const discountAmount = appliedDiscount?.amount || 0;
  const shippingFee =
    items.length === 0
      ? 0
      : subtotal >= settings.freeShippingThreshold
        ? 0
        : settings.standardShippingFee;
  const grandTotal = Math.max(0, subtotal - discountAmount) + shippingFee;

  return (
    <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-24 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8 border-b border-[#111111]/10 mb-10">
        <div>
          <Badge className="bg-[#F5F5F3] text-[#111111] border-none text-[10px] uppercase tracking-widest mb-3">
            Shopping Bag
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">Your Cart</h1>
        </div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#292929]/60">
          {itemCount} {itemCount === 1 ? 'Item' : 'Items'} Selected
        </p>
      </div>

      {items.length === 0 ? (
        <div className="py-24 text-center space-y-6 rounded-2xl border border-dashed border-[#111111]/15 bg-[#F5F5F3]/40">
          <div className="size-16 rounded-full bg-white flex items-center justify-center mx-auto shadow-sm">
            <ShoppingBag className="size-7 text-[#292929]/40" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold">Your shopping bag is empty</h2>
            <p className="text-sm text-[#292929]/65 max-w-sm mx-auto">
              Discover contemporary essentials and studio drops to begin your order.
            </p>
          </div>
          <Button asChild className="rounded-full bg-[#111111] text-white hover:bg-[#292929] h-11 px-8 text-xs uppercase tracking-widest">
            <Link href="/collections">Continue Shopping</Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-8 space-y-6">
            <div className="hidden md:grid grid-cols-12 pb-3 border-b border-[#111111]/10 text-[11px] font-bold uppercase tracking-widest text-[#292929]/60">
              <div className="col-span-6">Product</div>
              <div className="col-span-2 text-center">Price</div>
              <div className="col-span-2 text-center">Quantity</div>
              <div className="col-span-2 text-right">Total</div>
            </div>

            <div className="divide-y divide-[#F5F5F3]">
              {items.map((item) => (
                <div
                  key={item.cartItemId}
                  className="py-5 grid grid-cols-1 md:grid-cols-12 gap-4 items-center"
                >
                  <div className="md:col-span-6 flex gap-4 items-center">
                    <Link
                      href={`/products/${item.productId}`}
                      className="w-20 h-24 rounded-xl bg-[#F5F5F3] overflow-hidden shrink-0 border border-[#111111]/5"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    </Link>
                    <div className="space-y-1 min-w-0">
                      <Link
                        href={`/products/${item.productId}`}
                        className="font-semibold text-sm text-[#111111] hover:underline line-clamp-1"
                      >
                        {item.name}
                      </Link>
                      <p className="text-xs text-[#292929]/65">
                        Size {item.size}
                        {item.color ? ` · ${item.color}` : ''}
                      </p>
                      {item.sku && (
                        <p className="text-[11px] font-mono text-[#292929]/45">{item.sku}</p>
                      )}
                      <button
                        type="button"
                        onClick={() => removeItem(item.cartItemId)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 hover:underline pt-1"
                      >
                        <Trash2 className="size-3.5" /> Remove
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-2 md:text-center text-sm font-medium">
                    {formatPHP(item.price)}
                  </div>

                  <div className="md:col-span-2 flex md:justify-center">
                    <div className="flex items-center border border-[#111111]/15 rounded-full">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                        className="size-8 flex items-center justify-center rounded-l-full hover:bg-[#F5F5F3]"
                      >
                        <Minus className="size-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                        disabled={item.quantity >= item.stock}
                        className="size-8 flex items-center justify-center rounded-r-full hover:bg-[#F5F5F3] disabled:opacity-30"
                      >
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-2 md:text-right text-sm font-bold">
                    {formatPHP(item.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-4">
              <Link
                href="/collections"
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#111111] hover:text-[#9B8463]"
              >
                <ArrowLeft className="size-4" /> Continue Shopping
              </Link>
            </div>
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-[#111111]/15 bg-[#F5F5F3]/50 p-6 sm:p-8 space-y-6 sticky top-24">
              <h2 className="text-lg font-bold tracking-tight">Order Summary</h2>

              <form onSubmit={handleApplyPromo} className="space-y-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[#292929] flex items-center gap-1.5">
                  <Tag className="size-3.5 text-[#9B8463]" /> Discount / Voucher Code
                </label>
                {appliedDiscount ? (
                  <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-white border border-emerald-200 text-xs">
                    <span className="font-semibold text-emerald-700">
                      {appliedDiscount.discount.code} (-{formatPHP(appliedDiscount.amount)})
                    </span>
                    <button
                      type="button"
                      onClick={clearPromo}
                      className="text-[#292929]/50 hover:text-red-600"
                    >
                      <X className="size-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <Input
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                      placeholder="e.g. HADRICO10"
                      className="bg-white h-10 text-xs uppercase font-mono"
                    />
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={checkingPromo}
                      className="h-10 px-4 border-[#111111] text-xs font-semibold"
                    >
                      {checkingPromo ? '...' : 'Apply'}
                    </Button>
                  </div>
                )}
              </form>

              <Separator />

              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-[#292929]/75">
                  <span>Subtotal</span>
                  <span className="font-medium text-[#111111]">{formatPHP(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatPHP(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#292929]/75">
                  <span>Estimated Shipping</span>
                  <span className="font-medium text-[#111111]">
                    {shippingFee === 0 ? 'Complimentary' : formatPHP(shippingFee)}
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between items-baseline pt-1">
                  <span className="font-bold text-base">Grand Total</span>
                  <span className="text-2xl font-bold text-[#111111]">
                    {formatPHP(grandTotal)}
                  </span>
                </div>
              </div>

              <Button
                asChild
                className="w-full h-12 rounded-full bg-[#111111] text-white hover:bg-[#292929] uppercase text-xs tracking-[0.2em] font-semibold"
              >
                <Link href="/checkout" className="flex items-center justify-center gap-2">
                  Proceed to Checkout <ArrowRight className="size-4" />
                </Link>
              </Button>

              <div className="space-y-2 pt-2 text-xs text-[#292929]/65">
                <p className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-[#9B8463] shrink-0" />
                  Atomic stock verification at checkout
                </p>
                <p className="flex items-center gap-2">
                  <PackageCheck className="size-4 text-[#9B8463] shrink-0" />
                  Complimentary standard shipping over {formatPHP(settings.freeShippingThreshold)}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
