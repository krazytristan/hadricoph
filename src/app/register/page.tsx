"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignUp } from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Mail, Lock, Loader2, UserPlus, ArrowLeft, UserCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { doc } from 'firebase/firestore';

export default function RegisterPage() {
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !firstName || !lastName) {
      toast({ variant: "destructive", title: "Incomplete Form", description: "Please fill in all details." });
      return;
    }
    
    if (password !== confirmPassword) {
      toast({ variant: "destructive", title: "Error", description: "Passwords do not match." });
      return;
    }

    setIsLoading(true);
    try {
      const userCredential = await initiateEmailSignUp(auth, email.toLowerCase().trim(), password);
      const user = userCredential.user;

      const customerRef = doc(db, 'customers', user.email!.toLowerCase());

      // Create Customer profile in Firestore
      setDocumentNonBlocking(customerRef, {
        id: user.email!.toLowerCase(),
        firstName,
        lastName,
        email: user.email!.toLowerCase(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      toast({
        title: "Account Created",
        description: "Welcome to HadriCo Ph. Start browsing our collections now.",
      });
      
      router.push('/collections');
    } catch (error: any) {
      // Filter out known user-facing errors from the console to prevent DevTools from popping up
      const knownAuthErrors = ['auth/email-already-in-use', 'auth/invalid-email', 'auth/weak-password'];
      if (!knownAuthErrors.includes(error.code)) {
        console.error('Registration Error:', error);
      }

      let message = "Registration failed. Please try again.";
      if (error.code === 'auth/email-already-in-use') {
        message = "This email is already registered. Please login to your account instead.";
      } else if (error.code === 'auth/invalid-email') {
        message = "The email address entered is not valid.";
      } else if (error.code === 'auth/weak-password') {
        message = "Password is too weak. Please use at least 6 characters.";
      }
      
      toast({ 
        variant: "destructive", 
        title: "Registration Failed", 
        description: message 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background text-foreground">
      <div className="hidden lg:flex relative bg-black items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://picsum.photos/seed/hadrico-reg/1200/1200" 
            alt="HadriCo Lifestyle" 
            className="object-cover w-full h-full opacity-30 grayscale"
            data-ai-hint="fashion lifestyle"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black via-black/80 to-transparent" />
        </div>
        
        <div className="relative z-10 max-w-lg text-primary space-y-8">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-3xl shadow-[0_0_20px_rgba(212,175,55,0.3)] transition-transform group-hover:scale-105">
              H
            </div>
            <span className="font-headline font-bold text-4xl tracking-tight text-white">HadriCo</span>
          </Link>
          
          <div className="space-y-4">
            <h2 className="text-5xl font-bold font-headline leading-tight text-white">
              Join the <br /> <span className="text-primary">Society.</span>
            </h2>
            <p className="text-xl text-muted-foreground leading-relaxed">
              Unlock early access to artisanal pieces and personalized fashion recommendations.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-[400px] space-y-8">
          <Link href="/login" className="inline-flex items-center gap-2 text-muted-foreground hover:text-white transition-colors text-xs font-bold uppercase tracking-widest">
            <ArrowLeft className="size-3.5" /> Back to Login
          </Link>

          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-white flex items-center gap-2">
              Create Account <UserCircle className="size-6 text-primary" />
            </h1>
            <p className="text-muted-foreground">Start your premium shopping journey today.</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white">First Name</Label>
                  <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="bg-card border-none" required />
                </div>
                <div className="space-y-2">
                  <Label className="text-white">Last Name</Label>
                  <Input value={lastName} onChange={(e) => setLastName(e.target.value)} className="bg-card border-none" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-white">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input type="email" placeholder="name@example.com" className="pl-10 h-11 bg-card border-none" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-white">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input type="password" className="pl-10 h-11 bg-card border-none" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-white">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input type="password" className="pl-10 h-11 bg-card border-none" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                </div>
              </div>
            </div>

            <Button className="w-full h-11 text-base font-bold bg-primary text-black hover:bg-primary/90 shadow-[0_4px_15px_rgba(212,175,55,0.2)]" type="submit" disabled={isLoading}>
              {isLoading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating Society Profile...</>
              ) : (
                <><UserPlus className="mr-2 h-4 w-4" /> Register Shopper</>
              )}
            </Button>
          </form>

          <div className="text-center text-xs text-muted-foreground">
            Already have an account? <Link href="/login" className="text-primary font-bold hover:underline">Log in here</Link>
          </div>
        </div>
      </div>
    </div>
  );
}