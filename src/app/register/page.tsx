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
      toast({ variant: "destructive", title: "Incomplete Form", description: "Provide all identity details to join." });
      return;
    }
    
    if (password !== confirmPassword) {
      toast({ variant: "destructive", title: "Logic Error", description: "The secret keys do not match." });
      return;
    }

    setIsLoading(true);
    try {
      const userCredential = await initiateEmailSignUp(auth, email.toLowerCase().trim(), password);
      const user = userCredential.user;
      const userEmail = user.email!.toLowerCase();

      const customerRef = doc(db, 'customers', userEmail);

      // Initialize Customer profile in Firestore immediately
      setDocumentNonBlocking(customerRef, {
        id: userEmail,
        firstName,
        lastName,
        email: userEmail,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      toast({
        title: "Identity Verified",
        description: "Welcome to the Society. Your profile is being synchronized.",
      });
      
      router.push('/collections');
    } catch (error: any) {
      let message = "Registration sequence failed. Please check your connection.";
      
      if (error.code === 'auth/email-already-in-use') {
        message = "This email is already part of the Society. Please sign in instead.";
        // Logic: Redirect to login after a short delay so the user can read the toast
        setTimeout(() => router.push('/login'), 2000);
      } else if (error.code === 'auth/invalid-email') {
        message = "The provided email address is formatted incorrectly.";
      } else if (error.code === 'auth/weak-password') {
        message = "The secret key is too short. Use at least 6 characters.";
      }
      
      toast({ 
        variant: "destructive", 
        title: "Onboarding Error", 
        description: message 
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background text-foreground">
      <div className="hidden lg:flex relative bg-black items-center justify-center p-12 overflow-hidden border-r border-white/5">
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
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-3xl shadow-[0_0_30px_rgba(212,175,55,0.3)] transition-transform group-hover:scale-105">
              H
            </div>
            <span className="font-headline font-bold text-4xl tracking-tight text-white uppercase">HadriCo</span>
          </Link>
          
          <div className="space-y-4">
            <h2 className="text-5xl font-bold font-headline leading-tight text-white uppercase tracking-tighter">
              Join the <br /> <span className="text-primary">Society.</span>
            </h2>
            <p className="text-xl text-muted-foreground leading-relaxed font-medium">
              Unlock exclusive access to artisanal pieces and personalized boutique experiences.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 md:p-12 bg-background">
        <div className="w-full max-w-[400px] space-y-8">
          <Link href="/login" className="inline-flex items-center gap-2 text-muted-foreground hover:text-white transition-colors text-[10px] font-bold uppercase tracking-[0.2em]">
            <ArrowLeft className="size-3.5" /> Return to Login
          </Link>

          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-white font-headline uppercase flex items-center gap-3">
              Apply for Membership <UserCircle className="size-7 text-primary" />
            </h1>
            <p className="text-muted-foreground text-sm font-medium opacity-60 uppercase tracking-widest">Start your premium shopping journey today.</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Given Name</Label>
                  <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="bg-card border-white/5 h-12 rounded-xl" placeholder="Juan" required />
                </div>
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Surname</Label>
                  <Input value={lastName} onChange={(e) => setLastName(e.target.value)} className="bg-card border-white/5 h-12 rounded-xl" placeholder="Dela Cruz" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input type="email" placeholder="name@example.ph" className="pl-10 h-12 bg-card border-white/5 rounded-xl" value={email} onChange={(e) => setEmail(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Secret Key</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input type="password" placeholder="••••••••" className="pl-10 h-12 bg-card border-white/5 rounded-xl" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Confirm Key</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input type="password" placeholder="••••••••" className="pl-10 h-12 bg-card border-white/5 rounded-xl" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                </div>
              </div>
            </div>

            <Button className="w-full h-14 text-xs font-bold bg-primary text-black hover:bg-primary/90 shadow-[0_4px_20px_rgba(212,175,55,0.2)] uppercase tracking-widest rounded-xl transition-transform hover:scale-[1.01]" type="submit" disabled={isLoading}>
              {isLoading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Processing...</>
              ) : (
                <><UserPlus className="mr-2 h-4 w-4" /> Register Identity</>
              )}
            </Button>
          </form>

          <div className="text-center text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Already a member? <Link href="/login" className="text-primary hover:underline">Sign in to portal</Link>
          </div>
        </div>
      </div>
    </div>
  );
}