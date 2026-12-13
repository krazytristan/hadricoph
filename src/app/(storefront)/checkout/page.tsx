'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Banknote,
  Building2,
  Check,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Tag,
  Upload,
  X,
} from 'lucide-react';
import { doc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { Customer, Discount, PaymentMethod } from '@/app/types';
import {
  evaluateDiscount,
  lookupDiscountByCode,
  placeOnlineOrderAtomic,
} from '@/lib/commerce-service';
import { compressImageFile } from '@/lib/image-utils';
import { formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export default function CheckoutPage() {
  const router = useRouter();
  const db = useFirestore();
  const { user } = useUser();
  const { settings } = useStoreSettings();
  const { items, subtotal, clearCart } = useCart();
  const { toast } = useToast();

  const userEmail = user?.email?.toLowerCase().trim() || '';
  const customerRef = useMemoFirebase(
    () => (userEmail ? doc(db, 'customers', userEmail) : null),
    [db, userEmail]
  );
  const { data: customerProfile } = useDoc<Customer>(customerRef);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');

  const [shippingMethod, setShippingMethod] = useState<'Standard' | 'Express' | 'Store Pickup'>(
    'Standard'
  );
  const [paymentMethod, setPaymentMethod] = useState<
    Extract<PaymentMethod, 'COD' | 'GCash' | 'Bank Transfer' | 'Maya'>
  >('COD');

  const [promoCode, setPromoCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{
    discount: Discount;
    amount: number;
  } | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  const [referenceNumber, setReferenceNumber] = useState('');
  const [proofImageDataUrl, setProofImageDataUrl] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (customerProfile) {
      setFirstName((prev) => prev || customerProfile.firstName || '');
      setLastName((prev) => prev || customerProfile.lastName || '');
      setEmail((prev) => prev || customerProfile.email || userEmail);
      setPhoneNumber((prev) => prev || customerProfile.phoneNumber || '');
      const defaultAddr =
        customerProfile.addresses?.find((a) => a.isDefault) ||
        customerProfile.addresses?.[0];
      if (defaultAddr) {
        setAddressLine1((prev) => prev || defaultAddr.addressLine1 || '');
        setAddressLine2((prev) => prev || defaultAddr.addressLine2 || '');
        setCity((prev) => prev || defaultAddr.city || '');
        setProvince((prev) => prev || defaultAddr.province || '');
        setPostalCode((prev) => prev || defaultAddr.postalCode || '');
        setDeliveryInstructions((prev) => prev || defaultAddr.deliveryInstructions || '');
      }
    } else if (userEmail) {
      setEmail((prev) => prev || userEmail);
    }
  }, [customerProfile, userEmail]);

  useEffect(() => {
    try {
      const savedCode = sessionStorage.getItem('hadrico_promo_code');
      if (savedCode && subtotal > 0) {
        setPromoCode(savedCode);
        lookupDiscountByCode(db, savedCode).then((found) => {
          if (found) {
            const res = evaluateDiscount(found, subtotal, 'online');
            if (res.valid) setAppliedDiscount({ discount: found, amount: res.amount });
          }
        });
      }
    } catch {
      // ignore
    }
  }, [db, subtotal]);

  const handleApplyPromo = async () => {
    if (!promoCode.trim()) return;
    setCheckingPromo(true);
    try {
      const found = await lookupDiscountByCode(db, promoCode);
      if (!found) {
        toast({ variant: 'destructive', title: 'Invalid Code', description: 'Voucher not found.' });
        return;
      }
      const res = evaluateDiscount(found, subtotal, 'online');
      if (!res.valid) {
        toast({ variant: 'destructive', title: 'Cannot Apply', description: res.reason });
        return;
      }
      setAppliedDiscount({ discount: found, amount: res.amount });
      toast({ title: 'Voucher Applied', description: `Saved ${formatPHP(res.amount)}.` });
    } finally {
      setCheckingPromo(false);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, 900, 0.78);
      setProofImageDataUrl(compressed);
      toast({ title: 'Proof Attached', description: 'Payment screenshot ready for verification.' });
    } catch {
      toast({ variant: 'destructive', title: 'Upload Failed', description: 'Please select a valid image.' });
    }
  };

  const discountAmount = appliedDiscount?.amount || 0;
  const shippingFee =
    shippingMethod === 'Store Pickup'
      ? 0
      : shippingMethod === 'Express'
        ? settings.expressShippingFee
        : subtotal >= settings.freeShippingThreshold
          ? 0
          : settings.standardShippingFee;

  const netSubtotal = Math.max(0, subtotal - discountAmount);
  const taxAmount =
    settings.taxEnabled && !settings.taxInclusive
      ? Math.round((netSubtotal * settings.taxRate) / 100)
      : 0;
  const grandTotal = netSubtotal + shippingFee + taxAmount;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (items.length === 0) {
      toast({ variant: 'destructive', title: 'Cart Empty', description: 'Add items before checking out.' });
      return;
    }

    setSubmitting(true);
    try {
      const token = user ? await user.getIdToken() : null;
      const shippingPayload = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        addressLine1: shippingMethod === 'Store Pickup' ? settings.address : addressLine1.trim(),
        addressLine2: addressLine2.trim(),
        city: shippingMethod === 'Store Pickup' ? settings.city : city.trim(),
        province: shippingMethod === 'Store Pickup' ? settings.province : province.trim(),
        postalCode: postalCode.trim(),
        phoneNumber: phoneNumber.trim(),
        deliveryInstructions: deliveryInstructions.trim(),
      };

      const itemPayload = items.map((i) => ({
        productId: i.productId || i.id,
        variantId: i.variantId || i.selectedVariantId,
        size: i.size,
        color: i.color,
        quantity: i.quantity,
      }));

      const verifyRes = await fetch('/api/checkout/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          customerEmail: email.trim().toLowerCase(),
          shippingMethod,
          paymentMethod,
          discountCode: appliedDiscount?.discount.code,
          referenceNumber: referenceNumber.trim(),
          hasProofImage: Boolean(proofImageDataUrl),
          items: itemPayload,
        }),
      });
      const verifyData = await verifyRes.json();
      if (!verifyRes.ok || !verifyData.valid) {
        throw new Error(verifyData.error || 'Checkout validation failed.');
      }

      let result: { orderNumber: string; status: string };

      if (verifyData.serverExecutionReady) {
        // Authoritative server-side order creation & financial recalculation via Admin SDK
        const placeRes = await fetch('/api/checkout/place-order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            customerEmail: email.trim().toLowerCase(),
            shippingInfo: shippingPayload,
            shippingMethod,
            paymentMethod,
            discountCode: appliedDiscount?.discount.code,
            referenceNumber: referenceNumber.trim(),
            proofImageDataUrl,
            paymentNotes: paymentNotes.trim(),
            items: itemPayload,
          }),
        });
        const placeData = await placeRes.json();
        if (!placeRes.ok) {
          throw new Error(placeData.error || 'Checkout submission failed.');
        }
        result = { orderNumber: placeData.orderNumber, status: placeData.status };
      } else {
        // Local dev fallback while Firebase Service Account credentials aren't in .env yet
        const atomicRes = await placeOnlineOrderAtomic(db, {
          cartItems: items,
          customerEmail: email.trim().toLowerCase(),
          customerUid: user?.uid || null,
          shippingInfo: shippingPayload,
          shippingMethod,
          paymentMethod,
          discountCode: appliedDiscount?.discount.code,
          referenceNumber: referenceNumber.trim(),
          proofImageDataUrl,
          paymentNotes: paymentNotes.trim(),
          settings,
        });
        result = { orderNumber: atomicRes.orderNumber, status: atomicRes.status };
      }

      clearCart();
      try {
        sessionStorage.removeItem('hadrico_promo_code');
      } catch {
        // ignore
      }

      toast({
        title: `Order ${result.orderNumber} Placed`,
        description:
          result.status === 'Pending'
            ? 'Your COD order is confirmed for processing.'
            : result.status === 'Payment Verification'
              ? 'Payment proof received. Awaiting manual verification by our team.'
              : 'Order created. Upload your payment proof anytime on the tracking page.',
      });

      router.push(`/orders?track=${encodeURIComponent(result.orderNumber)}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to place order.';
      toast({ variant: 'destructive', title: 'Checkout Error', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4 pt-28 pb-20 text-center space-y-5">
        <h1 className="text-2xl font-bold">Your checkout bag is empty</h1>
        <p className="text-sm text-[#292929]/65 max-w-sm">
          Please add items from our collection before proceeding to checkout.
        </p>
        <Button asChild className="rounded-full bg-[#111111] text-white px-8 h-11">
          <Link href="/collections">Explore Collection</Link>
        </Button>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-24 pb-20">
      <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#111111]/10 mb-10">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#9B8463]">
            Secure Checkout
          </p>
          <h1 className="text-3xl font-bold tracking-tight mt-1">Complete Your Order</h1>
        </div>
        {!user && (
          <Link
            href="/login?redirect=/checkout"
            className="text-xs font-semibold underline text-[#111111] hover:text-[#9B8463]"
          >
            Sign in for saved addresses
          </Link>
        )}
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7 space-y-10">
          <section className="space-y-5">
            <div className="flex items-center gap-3">
              <span className="size-7 rounded-full bg-[#111111] text-white text-xs font-bold flex items-center justify-center">
                1
              </span>
              <h2 className="text-lg font-bold tracking-tight">Customer &amp; Shipping Information</h2>
            </div>

            {customerProfile?.addresses && customerProfile.addresses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {customerProfile.addresses.map((addr, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setFirstName(addr.firstName);
                      setLastName(addr.lastName);
                      setAddressLine1(addr.addressLine1);
                      setAddressLine2(addr.addressLine2 || '');
                      setCity(addr.city);
                      setProvince(addr.province);
                      setPostalCode(addr.postalCode);
                      setPhoneNumber(addr.phoneNumber);
                    }}
                    className="px-3 py-1.5 rounded-full text-xs border border-[#111111]/15 bg-[#F5F5F3] hover:border-[#111111]"
                  >
                    Use: {addr.label || addr.city} ({addr.addressLine1})
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">First Name *</Label>
                <Input
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Juan"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Last Name *</Label>
                <Input
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Dela Cruz"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Email Address *</Label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Contact Number *</Label>
                <Input
                  required
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+63 9XX XXX XXXX"
                />
              </div>
            </div>

            {shippingMethod !== 'Store Pickup' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="text-xs">Street Address / House No. / Barangay *</Label>
                  <Input
                    required
                    value={addressLine1}
                    onChange={(e) => setAddressLine1(e.target.value)}
                    placeholder="123 Mabini St., Brgy. 5"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="text-xs">Unit / Landmark (Optional)</Label>
                  <Input
                    value={addressLine2}
                    onChange={(e) => setAddressLine2(e.target.value)}
                    placeholder="Near Lipa City Cathedral"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">City / Municipality *</Label>
                  <Input
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Lipa City"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Province *</Label>
                    <Input
                      required
                      value={province}
                      onChange={(e) => setProvince(e.target.value)}
                      placeholder="Batangas"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Postal Code *</Label>
                    <Input
                      required
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="4217"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="text-xs">Delivery Instructions (Optional)</Label>
                  <Input
                    value={deliveryInstructions}
                    onChange={(e) => setDeliveryInstructions(e.target.value)}
                    placeholder="Gate code, preferred drop-off time, courier note..."
                  />
                </div>
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="size-7 rounded-full bg-[#111111] text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h2 className="text-lg font-bold tracking-tight">Shipping Method</h2>
            </div>

            <RadioGroup
              value={shippingMethod}
              onValueChange={(v) => setShippingMethod(v as typeof shippingMethod)}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              {[
                {
                  id: 'Standard',
                  title: 'Standard Delivery',
                  desc: '3–5 business days',
                  fee:
                    subtotal >= settings.freeShippingThreshold
                      ? 'FREE'
                      : formatPHP(settings.standardShippingFee),
                },
                {
                  id: 'Express',
                  title: 'Express Courier',
                  desc: '1–2 business days',
                  fee: formatPHP(settings.expressShippingFee),
                },
                {
                  id: 'Store Pickup',
                  title: 'Studio Pickup',
                  desc: `${settings.city} Flagship`,
                  fee: 'FREE',
                },
              ].map((opt) => (
                <Label
                  key={opt.id}
                  htmlFor={`ship-${opt.id}`}
                  className={cn(
                    'p-4 rounded-xl border cursor-pointer transition-all flex flex-col justify-between gap-2',
                    shippingMethod === opt.id
                      ? 'border-[#111111] bg-[#F5F5F3]'
                      : 'border-[#111111]/10 hover:border-[#111111]/40'
                  )}
                >
                  <RadioGroupItem value={opt.id} id={`ship-${opt.id}`} className="sr-only" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold">{opt.title}</span>
                    <span className="text-xs font-bold text-[#9B8463]">{opt.fee}</span>
                  </div>
                  <span className="text-[11px] text-[#292929]/65">{opt.desc}</span>
                </Label>
              ))}
            </RadioGroup>
          </section>

          <section className="space-y-4">
            <div className="flex items-center gap-3">
              <span className="size-7 rounded-full bg-[#111111] text-white text-xs font-bold flex items-center justify-center">
                3
              </span>
              <h2 className="text-lg font-bold tracking-tight">Payment Method</h2>
            </div>

            <RadioGroup
              value={paymentMethod}
              onValueChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
              className="grid grid-cols-1 sm:grid-cols-2 gap-3"
            >
              {settings.paymentMethods.codEnabled && (
                <Label
                  htmlFor="pay-cod"
                  className={cn(
                    'p-4 rounded-xl border cursor-pointer flex items-center gap-4 transition-all',
                    paymentMethod === 'COD'
                      ? 'border-[#111111] bg-[#111111] text-white'
                      : 'border-[#111111]/10 hover:border-[#111111]/40'
                  )}
                >
                  <RadioGroupItem value="COD" id="pay-cod" className="sr-only" />
                  <Banknote className="size-5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider">Cash on Delivery</p>
                    <p className="text-[11px] opacity-70">Pay cash upon delivery</p>
                  </div>
                </Label>
              )}

              {settings.paymentMethods.gcashEnabled && (
                <Label
                  htmlFor="pay-gcash"
                  className={cn(
                    'p-4 rounded-xl border cursor-pointer flex items-center gap-4 transition-all',
                    paymentMethod === 'GCash'
                      ? 'border-[#0051C3] bg-[#0051C3] text-white'
                      : 'border-[#111111]/10 hover:border-[#111111]/40'
                  )}
                >
                  <RadioGroupItem value="GCash" id="pay-gcash" className="sr-only" />
                  <Smartphone className="size-5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider">GCash Transfer</p>
                    <p className="text-[11px] opacity-70">Reference # &amp; proof upload</p>
                  </div>
                </Label>
              )}

              {settings.paymentMethods.bankTransferEnabled && (
                <Label
                  htmlFor="pay-bank"
                  className={cn(
                    'p-4 rounded-xl border cursor-pointer flex items-center gap-4 transition-all',
                    paymentMethod === 'Bank Transfer'
                      ? 'border-emerald-700 bg-emerald-700 text-white'
                      : 'border-[#111111]/10 hover:border-[#111111]/40'
                  )}
                >
                  <RadioGroupItem value="Bank Transfer" id="pay-bank" className="sr-only" />
                  <Building2 className="size-5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider">Bank Transfer</p>
                    <p className="text-[11px] opacity-70">Manual verification required</p>
                  </div>
                </Label>
              )}

              {settings.paymentMethods.mayaEnabled && (
                <Label
                  htmlFor="pay-maya"
                  className={cn(
                    'p-4 rounded-xl border cursor-pointer flex items-center gap-4 transition-all',
                    paymentMethod === 'Maya'
                      ? 'border-emerald-800 bg-emerald-800 text-white'
                      : 'border-[#111111]/10 hover:border-[#111111]/40'
                  )}
                >
                  <RadioGroupItem value="Maya" id="pay-maya" className="sr-only" />
                  <Smartphone className="size-5 shrink-0" />
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider">Maya Transfer</p>
                    <p className="text-[11px] opacity-70">Reference # &amp; proof upload</p>
                  </div>
                </Label>
              )}
            </RadioGroup>

            {paymentMethod !== 'COD' && (
              <div className="p-5 rounded-2xl bg-[#F5F5F3] border border-[#111111]/10 space-y-4">
                <div className="flex items-start gap-3">
                  <ShieldAlert className="size-5 text-[#9B8463] shrink-0 mt-0.5" />
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-[#111111]">Manual Payment Verification Required</p>
                    <p className="text-[#292929]/75">
                      {paymentMethod === 'Bank Transfer'
                        ? `Send ${formatPHP(grandTotal)} to ${settings.paymentMethods.bankName} · ${settings.paymentMethods.bankAccountName} (${settings.paymentMethods.bankAccountNumber}).`
                        : `Send ${formatPHP(grandTotal)} via ${paymentMethod} to ${settings.paymentMethods.gcashAccountName} (${settings.paymentMethods.gcashNumber}).`}
                    </p>
                    <p className="text-[11px] text-[#292929]/60">
                      Orders remain in <strong>Payment Verification</strong> or{' '}
                      <strong>Awaiting Payment</strong> until verified by staff.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Reference Number</Label>
                    <Input
                      value={referenceNumber}
                      onChange={(e) => setReferenceNumber(e.target.value)}
                      placeholder="e.g. 1029384756"
                      className="bg-white font-mono"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Upload Proof of Payment</Label>
                    <label className="flex items-center justify-center gap-2 h-10 px-4 rounded-md border border-dashed border-[#111111]/25 bg-white cursor-pointer hover:bg-white/80 text-xs font-medium">
                      <Upload className="size-4 text-[#9B8463]" />
                      {proofImageDataUrl ? 'Screenshot Attached (Replace)' : 'Choose Receipt Image'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleProofUpload}
                      />
                    </label>
                  </div>
                </div>

                {proofImageDataUrl && (
                  <div className="flex items-center gap-3 p-2 rounded-lg bg-white border border-[#111111]/10">
                    <img
                      src={proofImageDataUrl}
                      alt="Payment proof"
                      className="size-12 rounded object-cover"
                    />
                    <div className="flex-1 text-xs">
                      <p className="font-semibold flex items-center gap-1 text-emerald-700">
                        <Check className="size-3.5" /> Receipt attached
                      </p>
                      <p className="text-[11px] text-[#292929]/60">Ready for staff verification</p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => setProofImageDataUrl('')}
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Payment Note (Optional)</Label>
                  <Textarea
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Sender name or transfer remarks..."
                    className="bg-white min-h-[60px]"
                  />
                </div>
              </div>
            )}
          </section>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-[#111111]/15 bg-[#F5F5F3]/60 p-6 sm:p-8 space-y-6 sticky top-24">
            <div className="flex items-center justify-between pb-4 border-b border-[#111111]/10">
              <h2 className="text-lg font-bold tracking-tight">Order Summary</h2>
              <Lock className="size-4 text-[#9B8463]" />
            </div>

            <div className="space-y-4 max-h-72 overflow-y-auto pr-1">
              {items.map((item) => (
                <div key={item.cartItemId} className="flex gap-3 items-center">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    loading="lazy"
                    className="size-16 rounded-lg object-cover bg-white shrink-0 border border-[#111111]/5"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold truncate">{item.name}</p>
                    <p className="text-[11px] text-[#292929]/65">
                      Qty {item.quantity} · Size {item.size}
                      {item.color ? ` · ${item.color}` : ''}
                    </p>
                  </div>
                  <span className="text-xs font-bold shrink-0">
                    {formatPHP(item.price * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#111111]/10">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                <Tag className="size-3.5 text-[#9B8463]" /> Voucher Code
              </Label>
              {appliedDiscount ? (
                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-emerald-200 text-xs">
                  <span className="font-semibold text-emerald-700">
                    {appliedDiscount.discount.code} (-{formatPHP(appliedDiscount.amount)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedDiscount(null);
                      setPromoCode('');
                    }}
                    className="text-[#292929]/50 hover:text-red-600"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <Input
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="PROMO CODE"
                    className="bg-white h-9 text-xs uppercase font-mono"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleApplyPromo}
                    disabled={checkingPromo}
                    className="h-9 text-xs border-[#111111]"
                  >
                    Apply
                  </Button>
                </div>
              )}
            </div>

            <Separator />

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-[#292929]/75">
                <span>Subtotal</span>
                <span>{formatPHP(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatPHP(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#292929]/75">
                <span>Shipping ({shippingMethod})</span>
                <span>{shippingFee === 0 ? 'Complimentary' : formatPHP(shippingFee)}</span>
              </div>
              {taxAmount > 0 && (
                <div className="flex justify-between text-[#292929]/75">
                  <span>Tax ({settings.taxRate}%)</span>
                  <span>{formatPHP(taxAmount)}</span>
                </div>
              )}
              <Separator />
              <div className="flex justify-between items-baseline pt-1">
                <span className="font-bold">Grand Total</span>
                <span className="text-2xl font-bold text-[#111111]">{formatPHP(grandTotal)}</span>
              </div>
            </div>

            <Button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-full bg-[#111111] text-white hover:bg-[#292929] uppercase text-xs tracking-[0.2em] font-semibold"
            >
              {submitting ? (
                <>
                  <Loader2 className="size-4 animate-spin mr-2" /> Processing Order...
                </>
              ) : (
                'Place Order'
              )}
            </Button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-[#292929]/60">
              <ShieldCheck className="size-4 text-[#9B8463]" />
              <span>Real-time stock validation &amp; atomic reservation</span>
            </div>
          </div>
        </div>
      </form>
    </main>
  );
}
