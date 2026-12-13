'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Heart,
  Loader2,
  Lock,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldAlert,
  Trash2,
  User,
} from 'lucide-react';
import { signOut, updatePassword, updateProfile } from 'firebase/auth';
import { collection, doc, orderBy, query, updateDoc, where } from 'firebase/firestore';
import { useAuth, useCollection, useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { Customer, Product, SalesTransaction, ShippingInfo } from '@/app/types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { QuickViewModal } from '@/components/storefront/QuickViewModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useCart } from '@/context/CartContext';
import { useStorefrontData } from '@/context/StorefrontDataContext';
import { useToast } from '@/hooks/use-toast';
import {
  isSuspendedOrDisabledStatus,
  mapFirebaseAuthError,
  syncCustomerProfileAfterAuth,
} from '@/lib/customer-auth';
import { ORDER_STATUS_META } from '@/lib/constants';
import { formatManilaDate, formatPHP } from '@/lib/format';
import { cn } from '@/lib/utils';

function AccountContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || 'profile';

  const auth = useAuth();
  const db = useFirestore();
  const { user, isUserLoading } = useUser();
  const { wishlistIds } = useCart();
  const { products } = useStorefrontData();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState(initialTab);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t) setActiveTab(t);
  }, [searchParams]);

  const userEmail = user?.email?.toLowerCase().trim() || '';

  const customerRef = useMemoFirebase(
    () => (userEmail ? doc(db, 'customers', userEmail) : null),
    [db, userEmail]
  );
  const { data: customer } = useDoc<Customer>(customerRef);

  const ordersQuery = useMemoFirebase(
    () =>
      userEmail
        ? query(
            collection(db, 'orders'),
            where('customerEmail', '==', userEmail),
            orderBy('transactionDateTime', 'desc')
          )
        : null,
    [db, userEmail]
  );
  const { data: orders } = useCollection<SalesTransaction>(ordersQuery);

  const wishlistedProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id)),
    [products, wishlistIds]
  );

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newAddress, setNewAddress] = useState<ShippingInfo>({
    label: 'Home',
    firstName: '',
    lastName: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    province: '',
    postalCode: '',
    phoneNumber: '',
    isDefault: true,
  });
  const [savingAddress, setSavingAddress] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  useEffect(() => {
    if (customer) {
      setFirstName(customer.firstName || '');
      setLastName(customer.lastName || '');
      setPhoneNumber(customer.phoneNumber || '');
      setNewAddress((prev) => ({
        ...prev,
        firstName: prev.firstName || customer.firstName || '',
        lastName: prev.lastName || customer.lastName || '',
        phoneNumber: prev.phoneNumber || customer.phoneNumber || '',
      }));
    }
  }, [customer]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userEmail) return;
    setSavingProfile(true);
    try {
      const syncResult = await syncCustomerProfileAfterAuth(db, user, {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phoneNumber: phoneNumber.trim(),
      });
      if (syncResult.status === 'blocked') {
        toast({
          variant: 'destructive',
          title: 'Account Restricted',
          description: syncResult.reason || 'Account status restricts profile edits.',
        });
        return;
      }
      if (auth.currentUser) {
        await updateProfile(auth.currentUser, {
          displayName: `${firstName.trim()} ${lastName.trim()}`.trim(),
        }).catch(() => {});
      }
      toast({ title: 'Profile Updated', description: 'Your personal details have been saved.' });
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: mapFirebaseAuthError(err),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !userEmail) return;
    setSavingAddress(true);
    try {
      const nowIso = new Date().toISOString();
      const addrEntry: ShippingInfo = { ...newAddress, id: `addr-${Date.now()}` };
      if (!customer) {
        await syncCustomerProfileAfterAuth(db, user, {
          firstName: firstName.trim() || newAddress.firstName.trim(),
          lastName: lastName.trim() || newAddress.lastName.trim(),
          phoneNumber: phoneNumber.trim() || newAddress.phoneNumber.trim(),
          address: addrEntry,
        });
      } else {
        const existing = customer.addresses || [];
        const updated = [
          ...(newAddress.isDefault ? existing.map((a) => ({ ...a, isDefault: false })) : existing),
          addrEntry,
        ];
        await updateDoc(doc(db, 'customers', userEmail), {
          addresses: updated,
          updatedAt: nowIso,
        });
        const defaultAddr = updated.find((a) => a.isDefault) || updated[0] || null;
        await updateDoc(doc(db, 'users', user.uid), {
          address: defaultAddr,
          addresses: updated,
          updatedAt: nowIso,
        }).catch(() => {});
      }
      setNewAddress({
        label: 'Home',
        firstName,
        lastName,
        addressLine1: '',
        addressLine2: '',
        city: '',
        province: '',
        postalCode: '',
        phoneNumber,
        isDefault: false,
      });
      toast({ title: 'Address Saved', description: 'Shipping address added to your account.' });
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save address.' });
    } finally {
      setSavingAddress(false);
    }
  };

  const handleRemoveAddress = async (idx: number) => {
    if (!user || !userEmail || !customer?.addresses) return;
    const nowIso = new Date().toISOString();
    const updated = customer.addresses.filter((_, i) => i !== idx);
    await updateDoc(doc(db, 'customers', userEmail), {
      addresses: updated,
      updatedAt: nowIso,
    });
    const defaultAddr = updated.find((a) => a.isDefault) || updated[0] || null;
    await updateDoc(doc(db, 'users', user.uid), {
      address: defaultAddr,
      addresses: updated,
      updatedAt: nowIso,
    }).catch(() => {});
    toast({ title: 'Address Removed' });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) return;
    if (newPassword.length < 6) {
      toast({ variant: 'destructive', title: 'Too Short', description: 'Minimum 6 characters required.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ variant: 'destructive', title: 'Mismatch', description: 'Passwords do not match.' });
      return;
    }
    setUpdatingPassword(true);
    try {
      await updatePassword(auth.currentUser, newPassword);
      setNewPassword('');
      setConfirmPassword('');
      toast({ title: 'Password Updated', description: 'Your login password has been changed.' });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Reauthentication Required',
        description: 'For security, please sign out and sign back in before changing your password.',
      });
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/');
  };

  if (isUserLoading) {
    return (
      <main className="flex-1 flex items-center justify-center pt-28 pb-20">
        <Loader2 className="size-8 animate-spin text-[#9B8463]" />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4 pt-28 pb-20 text-center space-y-5">
        <User className="size-12 text-[#9B8463]" />
        <h1 className="text-2xl font-bold">Sign In to View Your Account</h1>
        <p className="text-sm text-[#292929]/65 max-w-sm">
          Manage your profile, saved addresses, wishlist, and order tracking in one place.
        </p>
        <div className="flex gap-3">
          <Button asChild className="rounded-full bg-[#111111] text-white px-7">
            <Link href="/login?redirect=/account">Sign In</Link>
          </Button>
          <Button asChild variant="outline" className="rounded-full px-7">
            <Link href="/register">Create Account</Link>
          </Button>
        </div>
      </main>
    );
  }

  if (isSuspendedOrDisabledStatus(customer?.status)) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center px-4 pt-28 pb-20 text-center space-y-5">
        <ShieldAlert className="size-12 text-red-600" />
        <h1 className="text-2xl font-bold">Account {customer?.status || 'Restricted'}</h1>
        <p className="text-sm text-[#292929]/70 max-w-md">
          Your customer profile has been set to {customer?.status?.toLowerCase()} by store administration. Protected customer actions are disabled. Please contact store support for assistance.
        </p>
        <Button onClick={handleLogout} className="rounded-full bg-[#111111] text-white px-7">
          Sign Out
        </Button>
      </main>
    );
  }

  return (
    <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-24 pb-20">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-[#111111]/10 mb-8">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#9B8463]">
            Client Portal
          </p>
          <h1 className="text-3xl font-bold tracking-tight mt-1">
            {customer ? `${customer.firstName} ${customer.lastName}` : user.email}
          </h1>
          <p className="text-xs text-[#292929]/60 mt-1">{user.email}</p>
        </div>
        <Button
          variant="outline"
          onClick={handleLogout}
          className="rounded-full border-[#111111]/20 text-xs font-semibold w-fit"
        >
          <LogOut className="size-3.5 mr-2" /> Sign Out
        </Button>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-8">
        <TabsList className="bg-[#F5F5F3] p-1 rounded-full h-auto flex flex-wrap w-fit">
          <TabsTrigger value="profile" className="rounded-full text-xs px-5 py-2">
            <User className="size-3.5 mr-2" /> Profile
          </TabsTrigger>
          <TabsTrigger value="addresses" className="rounded-full text-xs px-5 py-2">
            <MapPin className="size-3.5 mr-2" /> Addresses
          </TabsTrigger>
          <TabsTrigger value="orders" className="rounded-full text-xs px-5 py-2">
            <Package className="size-3.5 mr-2" /> Orders ({orders?.length || 0})
          </TabsTrigger>
          <TabsTrigger value="wishlist" className="rounded-full text-xs px-5 py-2">
            <Heart className="size-3.5 mr-2" /> Wishlist ({wishlistedProducts.length})
          </TabsTrigger>
          <TabsTrigger value="security" className="rounded-full text-xs px-5 py-2">
            <Lock className="size-3.5 mr-2" /> Password
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl rounded-2xl border border-[#111111]/10 p-6 sm:p-8 space-y-5"
          >
            <h2 className="text-lg font-bold">Personal Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs">First Name</Label>
                <Input required value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Last Name</Label>
                <Input required value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Email Address</Label>
              <Input disabled value={userEmail} className="bg-[#F5F5F3]" />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Phone Number</Label>
              <Input
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+63 9XX XXX XXXX"
              />
            </div>
            <Button
              type="submit"
              disabled={savingProfile}
              className="rounded-full bg-[#111111] text-white px-7"
            >
              {savingProfile ? <Loader2 className="size-4 animate-spin" /> : 'Save Changes'}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="addresses" className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-lg font-bold">Saved Shipping Addresses</h2>
            {customer?.addresses && customer.addresses.length > 0 ? (
              customer.addresses.map((addr, idx) => (
                <div
                  key={addr.id || idx}
                  className="p-5 rounded-2xl border border-[#111111]/10 flex items-start justify-between gap-4"
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="font-bold">{addr.label || 'Address'}</span>
                      {addr.isDefault && (
                        <Badge className="bg-[#C6B293] text-[#111111] text-[10px]">Default</Badge>
                      )}
                    </div>
                    <p className="text-xs font-medium">
                      {addr.firstName} {addr.lastName} · {addr.phoneNumber}
                    </p>
                    <p className="text-xs text-[#292929]/70">
                      {addr.addressLine1}
                      {addr.addressLine2 ? `, ${addr.addressLine2}` : ''}, {addr.city},{' '}
                      {addr.province} {addr.postalCode}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveAddress(idx)}
                    className="text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-sm text-[#292929]/60 p-6 rounded-2xl border border-dashed">
                No saved addresses yet.
              </p>
            )}
          </div>

          <form
            onSubmit={handleAddAddress}
            className="lg:col-span-6 rounded-2xl border border-[#111111]/10 bg-[#F5F5F3]/50 p-6 space-y-4"
          >
            <h3 className="text-base font-bold flex items-center gap-2">
              <Plus className="size-4" /> Add New Address
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <Input
                placeholder="Label (e.g. Home, Office)"
                value={newAddress.label || ''}
                onChange={(e) => setNewAddress({ ...newAddress, label: e.target.value })}
                className="bg-white col-span-2"
              />
              <Input
                required
                placeholder="First Name"
                value={newAddress.firstName}
                onChange={(e) => setNewAddress({ ...newAddress, firstName: e.target.value })}
                className="bg-white"
              />
              <Input
                required
                placeholder="Last Name"
                value={newAddress.lastName}
                onChange={(e) => setNewAddress({ ...newAddress, lastName: e.target.value })}
                className="bg-white"
              />
              <Input
                required
                placeholder="Street, House No., Barangay"
                value={newAddress.addressLine1}
                onChange={(e) => setNewAddress({ ...newAddress, addressLine1: e.target.value })}
                className="bg-white col-span-2"
              />
              <Input
                required
                placeholder="City"
                value={newAddress.city}
                onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                className="bg-white"
              />
              <Input
                required
                placeholder="Province"
                value={newAddress.province}
                onChange={(e) => setNewAddress({ ...newAddress, province: e.target.value })}
                className="bg-white"
              />
              <Input
                required
                placeholder="Postal Code"
                value={newAddress.postalCode}
                onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                className="bg-white"
              />
              <Input
                required
                placeholder="Phone Number"
                value={newAddress.phoneNumber}
                onChange={(e) => setNewAddress({ ...newAddress, phoneNumber: e.target.value })}
                className="bg-white"
              />
            </div>
            <Button
              type="submit"
              disabled={savingAddress}
              className="rounded-full bg-[#111111] text-white px-6"
            >
              {savingAddress ? <Loader2 className="size-4 animate-spin" /> : 'Save Address'}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="orders" className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold">Order History</h2>
            <Button asChild variant="outline" className="rounded-full text-xs">
              <Link href="/orders">Open Full Order Tracker</Link>
            </Button>
          </div>

          {orders && orders.length > 0 ? (
            <div className="space-y-3">
              {orders.map((ord) => {
                const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.Pending;
                return (
                  <div
                    key={ord.id}
                    className="p-5 rounded-2xl border border-[#111111]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-bold text-sm">
                          {ord.orderNumber || ord.id}
                        </span>
                        <Badge className={cn('border text-[10px]', meta.badgeClass)}>
                          {meta.label}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#292929]/65">
                        {formatManilaDate(ord.transactionDateTime)} · {ord.totalQuantity} item(s) ·{' '}
                        {ord.paymentType}
                      </p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-bold text-base">{formatPHP(ord.totalAmount)}</span>
                      <Button asChild size="sm" variant="outline" className="rounded-full text-xs">
                        <Link href={`/orders?track=${encodeURIComponent(ord.orderNumber || ord.id)}`}>
                          Track
                        </Link>
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-12 rounded-2xl border border-dashed text-center space-y-3">
              <p className="text-sm font-medium">You haven&apos;t placed an order yet.</p>
              <Button asChild className="rounded-full bg-[#111111] text-white">
                <Link href="/collections">Shop Collection</Link>
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="wishlist">
          {wishlistedProducts.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              {wishlistedProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
          ) : (
            <div className="p-12 rounded-2xl border border-dashed text-center space-y-3">
              <Heart className="size-8 mx-auto text-[#292929]/30" />
              <p className="text-sm font-medium">Your wishlist is empty.</p>
              <Button asChild variant="outline" className="rounded-full">
                <Link href="/collections">Discover Pieces</Link>
              </Button>
            </div>
          )}
        </TabsContent>

        <TabsContent value="security">
          <form
            onSubmit={handlePasswordChange}
            className="max-w-md rounded-2xl border border-[#111111]/10 p-6 sm:p-8 space-y-4"
          >
            <h2 className="text-lg font-bold">Change Password</h2>
            <div className="space-y-1.5">
              <Label className="text-xs">New Password</Label>
              <Input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 6 characters"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Confirm New Password</Label>
              <Input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
              />
            </div>
            <Button
              type="submit"
              disabled={updatingPassword}
              className="rounded-full bg-[#111111] text-white px-7"
            >
              {updatingPassword ? <Loader2 className="size-4 animate-spin" /> : 'Update Password'}
            </Button>
          </form>
        </TabsContent>
      </Tabs>

      <QuickViewModal
        product={quickViewProduct}
        open={Boolean(quickViewProduct)}
        onOpenChange={(open) => !open && setQuickViewProduct(null)}
      />
    </main>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center pt-28 pb-20">
          <Loader2 className="size-8 animate-spin text-[#9B8463]" />
        </div>
      }
    >
      <AccountContent />
    </Suspense>
  );
}
