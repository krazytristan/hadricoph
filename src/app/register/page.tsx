'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { ArrowRight, Loader2, Lock, Mail, Phone, UserPlus } from 'lucide-react';
import { useAuth, useFirestore } from '@/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { PageTransition } from '@/components/ui/page-transition';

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
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast({
        variant: 'destructive',
        title: 'Weak Password',
        description: 'Password must be at least 6 characters.',
      });
      return;
    }
    if (password !== confirmPassword) {
      toast({
        variant: 'destructive',
        title: 'Mismatch',
        description: 'Passwords do not match.',
      });
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    setIsLoading(true);
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const displayName = `${firstName.trim()} ${lastName.trim()}`.trim();
      await updateProfile(cred.user, { displayName });

      const nowIso = new Date().toISOString();
      await setDoc(
        doc(db, 'customers', cleanEmail),
        {
          id: cleanEmail,
          uid: cred.user.uid,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: cleanEmail,
          phoneNumber: phoneNumber.trim(),
          totalSpent: 0,
          orderCount: 0,
          addresses: [],
          status: 'Active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );

      await setDoc(
        doc(db, 'users', cred.user.uid),
        {
          id: cred.user.uid,
          uid: cred.user.uid,
          email: cleanEmail,
          displayName,
          role: 'Customer',
          customerId: cleanEmail,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );

      toast({
        title: 'Account Created',
        description: 'Welcome to HadriCo Clothing Ph.',
      });
      router.push('/account');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to register account.';
      toast({ variant: 'destructive', title: 'Registration Failed', description: msg });
    } finally {
      setIsLoading(false);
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
        <div className="w-full max-w-md space-y-7">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-bold tracking-tight">Create Account</h1>
            <p className="text-sm text-[#292929]/65">Join HadriCo Clothing Ph for seamless checkout &amp; order tracking.</p>
          </div>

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

            <Button
              type="submit"
              disabled={isLoading}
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
