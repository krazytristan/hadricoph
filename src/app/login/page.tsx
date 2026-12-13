'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowRight, Loader2, Lock, LogIn, Mail } from 'lucide-react';
import { User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useAuth, useFirestore } from '@/firebase';
import {
  initiateEmailSignIn,
  initiateEmailSignUp,
  initiateGoogleSignIn,
  initiatePasswordReset,
} from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import {
  mapFirebaseAuthError,
  syncCustomerProfileAfterAuth,
} from '@/lib/customer-auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { PageTransition } from '@/components/ui/page-transition';

function LoginFormContent() {
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get('redirect');
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [isResetLoading, setIsResetLoading] = useState(false);

  const routeAuthenticatedUser = async (signedUser: User, usedTempPassword = false) => {
    const userEmail = (signedUser.email || '').toLowerCase().trim();
    if (!userEmail) {
      await auth.signOut();
      throw new Error('Verified email address is required.');
    }

    // 1. Check Master Admin
    if (userEmail === 'admin@hadrico.ph') {
      const staffRef = doc(db, 'staffMembers', userEmail);
      const adminDoc = await getDoc(staffRef);
      if (!adminDoc.exists()) {
        setDocumentNonBlocking(
          staffRef,
          {
            id: userEmail,
            firstName: 'Master',
            lastName: 'Admin',
            email: userEmail,
            role: 'Admin',
            status: 'Active',
            requiresPasswordReset: usedTempPassword,
            updatedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
          { merge: true }
        );
      }
      router.push(redirectTarget || '/dashboard');
      return;
    }

    // 2. Check Staff Registry
    const staffDocRef = doc(db, 'staffMembers', userEmail);
    const staffDoc = await getDoc(staffDocRef);

    if (staffDoc.exists()) {
      const data = staffDoc.data();
      if (data.status === 'Inactive') {
        await auth.signOut();
        toast({
          variant: 'destructive',
          title: 'Access Revoked',
          description: 'This staff account is currently inactive.',
        });
        return;
      }
      const role = data.role as string;
      const defaultStaffDest =
        role === 'Cashier' || role === 'Sales Associate' ? '/pos' : '/dashboard';
      router.push(redirectTarget || defaultStaffDest);
      return;
    }

    // 3. Customer Sign-in: safely sync customer profile & check suspended/disabled status
    const syncResult = await syncCustomerProfileAfterAuth(db, signedUser);
    if (syncResult.status === 'blocked') {
      await auth.signOut();
      toast({
        variant: 'destructive',
        title: 'Account Restricted',
        description:
          syncResult.reason ||
          'Your customer account is suspended or disabled. Contact support.',
      });
      return;
    }

    toast({ title: 'Signed In', description: `Welcome back, ${userEmail}.` });
    router.push(redirectTarget || '/account');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;

    const targetEmail = email.toLowerCase().trim();
    setIsLoading(true);

    try {
      let userCredential;
      try {
        userCredential = await initiateEmailSignIn(auth, targetEmail, password);
      } catch (signInError) {
        // First-time staff activation flow with temporary key 'password123'
        if (password === 'password123') {
          try {
            userCredential = await initiateEmailSignUp(auth, targetEmail, password);
          } catch {
            throw signInError;
          }
        } else {
          throw signInError;
        }
      }

      await routeAuthenticatedUser(userCredential.user, password === 'password123');
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Authentication Failed',
        description: mapFirebaseAuthError(err),
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsGoogleLoading(true);
    try {
      const cred = await initiateGoogleSignIn(auth);
      await routeAuthenticatedUser(cred.user, false);
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Google Sign-In Failed',
        description: mapFirebaseAuthError(err),
      });
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail.trim()) return;
    setIsResetLoading(true);
    try {
      await initiatePasswordReset(auth, resetEmail.toLowerCase().trim());
      toast({
        title: 'Reset Link Sent',
        description: 'Check your email inbox for password reset instructions.',
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Reset Failed',
        description: 'Could not send reset email. Verify your address.',
      });
    } finally {
      setIsResetLoading(false);
    }
  };

  return (
    <PageTransition>
    <div className="min-h-screen flex bg-white text-[#111111]">
      {/* Left Visual */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-[#111111] overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85"
          alt="HadriCo Studio"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/30 to-transparent" />
        <div className="relative z-10 flex flex-col justify-between p-14 w-full text-white">
          <Link href="/" className="flex items-center gap-3 w-fit">
            <div className="w-11 h-11 bg-[#C6B293] text-[#111111] flex items-center justify-center font-bold text-xl rounded">
              H
            </div>
            <div>
              <span className="font-bold text-base uppercase tracking-[0.2em] block">HadriCo Ph</span>
              <span className="text-[10px] text-[#C6B293] uppercase tracking-[0.28em]">
                Clothing Studio
              </span>
            </div>
          </Link>

          <div className="space-y-4 max-w-md">
            <h2 className="text-4xl font-bold tracking-tight leading-tight">
              One Unified Portal for Clients &amp; Studio Team.
            </h2>
            <p className="text-sm text-white/75 leading-relaxed">
              Customers can manage orders, saved addresses, and wishlists. Authorized staff gain access to POS, inventory, and analytics according to role.
            </p>
          </div>

          <p className="text-xs uppercase tracking-[0.25em] text-white/50">
            Lipa City, Batangas · Philippines
          </p>
        </div>
      </div>

      {/* Right Form */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2">
            <Link href="/" className="lg:hidden flex items-center gap-2.5 mb-6">
              <div className="w-9 h-9 bg-[#111111] text-[#C6B293] flex items-center justify-center font-bold text-lg rounded">
                H
              </div>
              <span className="font-bold uppercase tracking-widest text-sm">HadriCo Ph</span>
            </Link>
            <h1 className="text-3xl font-bold tracking-tight">Sign In</h1>
            <p className="text-sm text-[#292929]/65">
              Access your customer account or authorized staff workspace.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Email Address</Label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="pl-10 h-11 bg-[#F5F5F3] border-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Password</Label>
                <Dialog>
                  <DialogTrigger asChild>
                    <button
                      type="button"
                      className="text-xs font-semibold text-[#9B8463] hover:text-[#111111]"
                    >
                      Forgot password?
                    </button>
                  </DialogTrigger>
                  <DialogContent className="bg-white sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>Reset Password</DialogTitle>
                      <DialogDescription className="text-xs">
                        Enter your registered email to receive a password reset link.
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-3">
                      <Input
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </div>
                    <DialogFooter>
                      <Button
                        type="button"
                        onClick={handleForgotPassword}
                        disabled={isResetLoading}
                        className="w-full bg-[#111111] text-white"
                      >
                        {isResetLoading ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          'Send Reset Email'
                        )}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </div>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10 h-11 bg-[#F5F5F3] border-none"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={isLoading || isGoogleLoading}
              className="w-full h-11 rounded-full bg-[#111111] text-white hover:bg-[#292929] uppercase text-xs tracking-[0.2em] font-semibold"
            >
              {isLoading ? (
                <>
                  <Loader2 className="size-4 animate-spin mr-2" /> Signing In...
                </>
              ) : (
                <>
                  <LogIn className="size-4 mr-2" /> Sign In
                </>
              )}
            </Button>
          </form>

          <div className="relative flex items-center">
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
            onClick={handleGoogleLogin}
            className="w-full h-11 rounded-full border-[#111111]/15 text-xs font-semibold tracking-wide"
          >
            {isGoogleLoading ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
            Continue with Google
          </Button>

          <div className="space-y-4 pt-4 border-t border-[#F5F5F3] text-sm">
            <p className="text-center text-[#292929]/70">
              New customer?{' '}
              <Link href="/register" className="font-semibold text-[#111111] underline">
                Create an Account
              </Link>
            </p>
            <div className="flex items-center justify-between text-xs text-[#292929]/60 pt-2">
              <Link href="/" className="hover:text-[#111111] inline-flex items-center gap-1">
                Back to Storefront <ArrowRight className="size-3.5" />
              </Link>
              <Link href="/orders" className="hover:text-[#111111]">
                Guest Order Tracking
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
    </PageTransition>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-white">
          <Loader2 className="size-8 animate-spin text-[#9B8463]" />
        </div>
      }
    >
      <LoginFormContent />
    </Suspense>
  );
}
