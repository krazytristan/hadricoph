"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignIn, initiateEmailSignUp, initiatePasswordReset } from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Mail, Lock, Loader2, LogIn, ShieldCheck, MapPin, UserPlus } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { doc, getDoc } from 'firebase/firestore';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function LoginPage() {
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isResetLoading, setIsResetLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    
    const targetEmail = email.toLowerCase().trim();
    setIsLoading(true);

    try {
      let userCredential;
      
      try {
        userCredential = await initiateEmailSignIn(auth, targetEmail, password);
      } catch (signInError: any) {
        // Special Master Admin Auto-Setup
        const isMasterAdmin = targetEmail === 'admin@hadrico.ph';
        const isDefaultPassword = password === 'password123';

        // auth/invalid-credential is the generic error for wrong email or password in newer SDKs
        const isCredentialError = signInError.code === 'auth/invalid-credential' || 
                                 signInError.code === 'auth/user-not-found' ||
                                 signInError.code === 'auth/wrong-password';

        if (isCredentialError && isMasterAdmin && isDefaultPassword) {
          userCredential = await initiateEmailSignUp(auth, targetEmail, password);
        } else {
          throw signInError;
        }
      }

      const user = userCredential.user;
      const userEmail = (user.email || targetEmail).toLowerCase();

      // Handle Master Admin Identity First
      if (userEmail === 'admin@hadrico.ph') {
        const staffRef = doc(db, 'staffMembers', userEmail);
        setDocumentNonBlocking(staffRef, {
          id: userEmail,
          firstName: 'System',
          lastName: 'Administrator',
          email: userEmail,
          role: 'Admin',
          status: 'Active',
          // Force reset if using the default bootstrap password
          requiresPasswordReset: password === 'password123',
          updatedAt: new Date().toISOString(),
        }, { merge: true });
        
        toast({ title: "Admin Identity Verified", description: "Accessing boutique management tools..." });
        router.push('/dashboard');
        return;
      }

      // Check if user is staff or customer
      const staffDoc = await getDoc(doc(db, 'staffMembers', userEmail));
      
      toast({
        title: "Success",
        description: "Welcome to the HadriCo Luxe Portal.",
      });

      if (staffDoc.exists()) {
        router.push('/dashboard');
      } else {
        router.push('/collections');
      }
    } catch (error: any) {
      console.error('Login Error:', error);
      let message = "Invalid email or password. Please check your credentials.";
      
      if (error.code === 'auth/network-request-failed') {
        message = "Connection failed. Please check your internet or retry.";
      } else if (error.code === 'auth/too-many-requests') {
        message = "Too many failed attempts. Please try again later.";
      }
      
      toast({
        variant: "destructive",
        title: "Login failed",
        description: message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail) {
      toast({ variant: "destructive", title: "Email required", description: "Please enter your email address." });
      return;
    }
    setIsResetLoading(true);
    try {
      await initiatePasswordReset(auth, resetEmail.toLowerCase().trim());
      toast({ title: "Reset link sent", description: "Check your email for reset instructions." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message || "Could not send reset link." });
    } finally {
      setIsResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background text-foreground">
      <div className="hidden lg:flex relative bg-black items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://picsum.photos/seed/hadrico-login/1200/1200" 
            alt="HadriCo Lifestyle" 
            className="object-cover w-full h-full opacity-30 grayscale"
            data-ai-hint="luxury fashion"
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
              Luxury <br /> <span className="text-primary">Experience.</span>
            </h2>
            <p className="text-xl text-muted-foreground leading-relaxed">
              Sign in to manage your premium orders or access the artisanal boutique inventory.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 md:p-12 relative">
        <div className="w-full max-w-[400px] space-y-8">
          <div className="space-y-2 text-center lg:text-left">
            <h1 className="text-3xl font-bold tracking-tight text-white flex items-center justify-center lg:justify-start gap-2">
              Luxe Portal Sign In <ShieldCheck className="size-6 text-primary" />
            </h1>
            <p className="text-muted-foreground">Welcome back to the boutique experience.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-white">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    id="email" 
                    type="email" 
                    placeholder="name@example.com" 
                    className="pl-10 h-11 bg-card border-none text-white focus:ring-1 focus:ring-primary/50 transition-all"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" title="default: password123" className="text-white">Password</Label>
                  <Dialog>
                    <DialogTrigger asChild>
                      <button type="button" className="text-[10px] font-bold text-primary hover:underline uppercase tracking-widest">
                        Forgot Password?
                      </button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px] bg-card border-white/10">
                      <DialogHeader>
                        <DialogTitle className="text-white">Reset Password</DialogTitle>
                        <DialogDescription className="text-muted-foreground text-xs">
                          Enter your email address and we'll send you a link to reset your password.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="py-4">
                        <Input 
                          placeholder="name@example.com" 
                          value={resetEmail} 
                          className="bg-background border-white/10 text-white"
                          onChange={(e) => setResetEmail(e.target.value)}
                        />
                      </div>
                      <DialogFooter>
                        <Button onClick={handleForgotPassword} disabled={isResetLoading} className="bg-primary text-black font-bold">
                          {isResetLoading ? <Loader2 className="size-4 animate-spin" /> : "Send Reset Link"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    id="password" 
                    type="password" 
                    className="pl-10 h-11 bg-card border-none text-white focus:ring-1 focus:ring-primary/50 transition-all"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <Button className="w-full h-11 text-base font-bold bg-primary text-black hover:bg-primary/90 shadow-[0_4px_15px_rgba(212,175,55,0.2)]" type="submit" disabled={isLoading}>
              {isLoading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Authenticating...</>
              ) : (
                <><LogIn className="mr-2 h-4 w-4" />Enter Portal</>
              )}
            </Button>
          </form>

          <div className="flex flex-col gap-4 items-center justify-center pt-4">
            <div className="flex items-center gap-4 w-full">
              <div className="h-px bg-white/10 flex-1" />
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">New to HadriCo?</span>
              <div className="h-px bg-white/10 flex-1" />
            </div>
            <Button asChild variant="outline" className="w-full h-11 border-white/10 text-white hover:bg-white/5 gap-2 font-bold uppercase tracking-widest text-xs">
              <Link href="/register">
                <UserPlus className="size-4 text-primary" /> Create Shopper Account
              </Link>
            </Button>
          </div>
        </div>

        <div className="mt-12 lg:absolute lg:bottom-12 flex flex-col items-center lg:items-start gap-4">
          <div className="flex items-center gap-2 text-muted-foreground">
             <MapPin className="size-3 text-primary" />
             <div className="flex flex-col">
               <span className="text-[10px] font-bold uppercase tracking-widest">61 A.Mabini St. Brgy 5 • Lipa City</span>
               <span className="text-[8px] font-bold uppercase tracking-tighter opacity-60">Google Maps: HadriCo Clothing</span>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}