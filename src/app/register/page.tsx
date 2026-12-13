'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { User, updateProfile } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignUp, initiateGoogleSignIn } from '@/firebase/non-blocking-login';
import {
  mapFirebaseAuthError,
  syncCustomerProfileAfterAuth,
} from '@/lib/customer-auth';
import { ShippingInfo } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { PageTransition } from '@/components/ui/page-transition';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function RegisterPage() {
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Optional shipping address collected cleanly at registration
  const [showAddressFields, setShowAddressFields] = useState(false);
  const [addressLine1, setAddressLine1] = useState('');
  const [city, setCity] = useState('');
  const [province, setProvince] = useState('');
  const [postalCode, setPostalCode] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [pendingRecoveryUser, setPendingRecoveryUser] = useState<User | null>(null);

  const buildOptionalAddress = (): ShippingInfo | null => {
    if (!addressLine1.trim() || !city.trim() || !province.trim() || !postalCode.trim()) {
      return null;
    }
    return {
      id: `addr-${Date.now()}`,
      label: 'Primary',
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      addressLine1: addressLine1.trim(),
      city: city.trim(),
      province: province.trim(),
      postalCode: postalCode.trim(),
      phoneNumber: phoneNumber.trim(),
      isDefault: true,
    };
  };

  const completeProfileSync = async (authUser: User) => {
    const syncResult = await syncCustomerProfileAfterAuth(db, authUser, {
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phoneNumber: phoneNumber.trim(),
      address: buildOptionalAddress(),
    });

    if (syncResult.status === 'blocked') {
      await auth.signOut();
      setPendingRecoveryUser(null);
      const blockedMsg =
        syncResult.reason ||
        'This customer account is currently suspended or disabled.';
      setFormError(blockedMsg);
      toast({
        variant: 'destructive',
        title: 'Account Restricted',
        description: blockedMsg,
      });
      return;
    }

    setPendingRecoveryUser(null);
    setFormError(null);
    toast({
      title: 'Account Created',
      description: 'Welcome to HadriCo Clothing Ph.',
    });
    router.push('/account');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phoneNumber.trim();

    if (!cleanFirst || !cleanLast || !cleanEmail || !cleanPhone) {
      const msg = 'Please complete all required personal details.';
      setFormError(msg);
      toast({ variant: 'destructive', title: 'Missing Fields', description: msg });
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      const msg = 'Please enter a valid email address.';
      setFormError(msg);
      toast({ variant: 'destructive', title: 'Invalid Email', description: msg });
      return;
    }

    // Resume profile write safely without re-creating duplicate Firebase Auth user
    if (
      pendingRecoveryUser &&
      (pendingRecoveryUser.email || '').toLowerCase() === cleanEmail
    ) {
      setIsLoading(true);
      try {
        await completeProfileSync(pendingRecoveryUser);
      } catch (err: unknown) {
        const msg = mapFirebaseAuthError(err);
        setFormError(
          `${msg} Your login account exists; click "Retry Profile Setup" below to finish.`
        );
        toast({ variant: 'destructive', title: 'Profile Sync Failed', description: msg });
      } finally {
        setIsLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      const msg = 'Password must be at least 6 characters.';
      setFormError(msg);
      toast({ variant: 'destructive', title: 'Weak Password', description: msg });
      return;
    }
    if (password !== confirmPassword) {
      const msg = 'Passwords do not match.';
      setFormError(msg);
      toast({ variant: 'destructive', title: 'Mismatch', description: msg });
      return;
    }

    setIsLoading(true);
    let createdAuthUser: User | null = null;
    try {
      const cred = await initiateEmailSignUp(auth, cleanEmail, password);
      createdAuthUser = cred.user;
      const displayName = `${cleanFirst} ${cleanLast}`.trim();
      await updateProfile(cred.user, { displayName }).catch(() => {});

      await completeProfileSync(cred.user);
    } catch (err: unknown) {
      const safeMsg = mapFirebaseAuthError(err);
      if (createdAuthUser) {
        // Firebase Auth account exists, only Firestore profile write failed -> preserve safe retry state
        setPendingRecoveryUser(createdAuthUser);
        setFormError(
          'Your login credentials were created, but saving your customer profile encountered a connection issue. Click "Retry Profile Setup" below to finish.'
        );
        toast({
          variant: 'destructive',
          title: 'Finish Account Setup',
          description: 'Credentials saved. Retry saving your profile details below.',
        });
      } else {
        setFormError(safeMsg);
        toast({ variant: 'destructive', title: 'Registration Failed', description: safeMsg });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetryProfileSetup = async () => {
    const activeUser = pendingRecoveryUser || auth.currentUser;
    if (!activeUser) return;
    setIsLoading(true);
    setFormError(null);
    try {
      await completeProfileSync(activeUser);
    } catch (err: unknown) {
      const safeMsg = mapFirebaseAuthError(err);
      setFormError(safeMsg);
      toast({ variant: 'destructive', title: 'Retry Failed', description: safeMsg });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    setFormError(null);
    setIsGoogleLoading(true);
    try {
      const cred = await initiateGoogleSignIn(auth);
      await completeProfileSync(cred.user);
    } catch (err: unknown) {
      const safeMsg = mapFirebaseAuthError(err);
      setFormError(safeMsg);
      toast({ variant: 'destructive', title: 'Google Sign-Up Failed', description: safeMsg });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <PageTransition>
      <div className="min-h-screen flex bg-white text-[#111111]">
        <div className="hidden lg:flex lg:w-1/2 relative bg-[#111111] overflow-hidden">
          <img
            src="https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=1200&q=85"
            alt="HadriCo Membership"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/30 to-transparent" />
          <div className="relative z-10 flex flex-col justify-between p-14 w-full text-white">
            <Link href="/" className="flex items-center gap-3 w-fit">
              <div className="w-11 h-11 bg-[#C6B293] text-[#111111] flex items-center justify-center font-bold text-xl rounded">
                H
              </div>
              <span className="font-bold text-base uppercase tracking-[0.2em]">HadriCo Ph</span>
            </Link>
            <div className="space-y-4 max-w-md">
              <h2 className="text-4xl font-bold tracking-tight leading-tight">
                Create Your Client Profile
              </h2>
              <p className="text-sm text-white/75 leading-relaxed">
                Save shipping addresses, track every online order from payment verification to delivery, and curate your personal wishlist.
              </p>
            </div>
            <p className="text-xs uppercase tracking-[0.25em] text-white/50">
              HadriCo Clothing Studio · PH
            </p>
          </div>
        </div>

        <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 sm:p-12">
          <div className="w-full max-w-md space-y-6">
            <div className="space-y-1.5">
              <h1 className="text-3xl font-bold tracking-tight">Create Account</h1>
              <p className="text-sm text-[#292929]/65">
                Join HadriCo Clothing Ph for seamless checkout &amp; order tracking.
              </p>
            </div>

            {formError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800 space-y-2">
                <p className="flex items-start gap-2 font-medium">
                  <AlertTriangle className="size-4 shrink-0 mt-0.5 text-red-600" />
                  <span>{formError}</span>
                </p>
                {pendingRecoveryUser && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleRetryProfileSetup}
                    disabled={isLoading}
                    className="rounded-full bg-[#111111] text-white text-[11px]"
                  >
                    <RefreshCw className="size-3.5 mr-1.5" /> Retry Profile Setup
                  </Button>
                )}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">First Name</Label>
                  <Input
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Juan"
                    className="bg-[#F5F5F3] border-none h-11"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Last Name</Label>
                  <Input
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    placeholder="Dela Cruz"
                    className="bg-[#F5F5F3] border-none h-11"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="pl-10 bg-[#F5F5F3] border-none h-11"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Mobile Number</Label>
                <div className="relative">
                  <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
                  <Input
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+63 9XX XXX XXXX"
                    className="pl-10 bg-[#F5F5F3] border-none h-11"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Password</Label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
                    <Input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      className="pl-10 bg-[#F5F5F3] border-none h-11"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Confirm Password</Label>
                  <Input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="bg-[#F5F5F3] border-none h-11"
                  />
                </div>
              </div>

              {/* Optional Default Shipping Address */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddressFields((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9B8463] hover:text-[#111111]"
                >
                  <MapPin className="size-3.5" />
                  {showAddressFields
                    ? 'Hide Shipping Address (Optional)'
                    : 'Add Shipping Address Now (Optional)'}
                  {showAddressFields ? (
                    <ChevronUp className="size-3.5" />
                  ) : (
                    <ChevronDown className="size-3.5" />
                  )}
                </button>
                {showAddressFields && (
                  <div className="mt-3 space-y-3 rounded-xl bg-[#F5F5F3]/70 p-3.5 border border-[#111111]/10">
                    <div className="space-y-1">
                      <Label className="text-xs font-semibold">Street Address</Label>
                      <Input
                        value={addressLine1}
                        onChange={(e) => setAddressLine1(e.target.value)}
                        placeholder="House No., Street, Barangay"
                        className="bg-white h-10"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">City</Label>
                        <Input
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Lipa City"
                          className="bg-white h-10"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Province</Label>
                        <Input
                          value={province}
                          onChange={(e) => setProvince(e.target.value)}
                          placeholder="Batangas"
                          className="bg-white h-10"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs font-semibold">Postal Code</Label>
                        <Input
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="4217"
                          className="bg-white h-10"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Button
                type="submit"
                disabled={isLoading || isGoogleLoading}
                className="w-full h-11 rounded-full bg-[#111111] text-white hover:bg-[#292929] uppercase text-xs tracking-[0.2em] font-semibold mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin mr-2" /> Creating Account...
                  </>
                ) : (
                  <>
                    <UserPlus className="size-4 mr-2" /> Create Account
                  </>
                )}
              </Button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#111111]/10" />
              <span className="mx-3 shrink text-[10px] font-semibold uppercase tracking-[0.2em] text-[#292929]/50">
                Or continue with
              </span>
              <div className="flex-grow border-t border-[#111111]/10" />
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={isLoading || isGoogleLoading}
              onClick={handleGoogleRegister}
              className="w-full h-11 rounded-full border-[#111111]/15 text-xs font-semibold tracking-wide"
            >
              {isGoogleLoading ? (
                <Loader2 className="size-4 animate-spin mr-2" />
              ) : null}
              Continue with Google
            </Button>

            <div className="pt-4 border-t border-[#F5F5F3] flex items-center justify-between text-xs text-[#292929]/70">
              <span>
                Already registered?{' '}
                <Link href="/login" className="font-semibold text-[#111111] underline">
                  Sign In
                </Link>
              </span>
              <Link href="/" className="hover:text-[#111111] inline-flex items-center gap-1">
                Storefront <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
