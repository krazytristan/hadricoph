
"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignIn, initiateEmailSignUp, initiatePasswordReset } from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Mail, Lock, Loader2, LogIn, ShieldCheck, MapPin, AlertCircle } from 'lucide-react';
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

    // Domain verification hint
    if (targetEmail.includes('@hadrico.com')) {
      toast({
        variant: "destructive",
        title: "Check Email Domain",
        description: "Your official identifier uses @hadrico.ph. Please verify your entry.",
      });
      setIsLoading(false);
      return;
    }

    try {
      let userCredential;
      
      try {
        // Step 1: Attempt standard sign-in
        userCredential = await initiateEmailSignIn(auth, targetEmail, password);
      } catch (signInError: any) {
        console.error("Sign-in Error Code:", signInError.code);
        
        const isMasterAdmin = targetEmail === 'admin@hadrico.ph';
        const isDefaultPassword = password === 'password123';

        // Check if the provider is disabled in Firebase Console
        if (signInError.code === 'auth/operation-not-allowed') {
          throw new Error("AUTH_DISABLED");
        }

        // Step 2: If sign-in fails but it's the master admin with default password, try to create the account (First Login)
        const isCredentialError = 
          signInError.code === 'auth/invalid-credential' || 
          signInError.code === 'auth/user-not-found' ||
          signInError.code === 'auth/wrong-password' ||
          signInError.code === 'auth/invalid-email';

        if (isCredentialError && isMasterAdmin && isDefaultPassword) {
          try {
            userCredential = await initiateEmailSignUp(auth, targetEmail, password);
          } catch (signUpError: any) {
            if (signUpError.code === 'auth/operation-not-allowed') {
              throw new Error("AUTH_DISABLED");
            }
            throw signUpError;
          }
        } else {
          throw signInError;
        }
      }

      const user = userCredential.user;
      const userEmail = (user.email || targetEmail).toLowerCase().trim();

      // Step 3: Handle Master Admin record initialization
      if (userEmail === 'admin@hadrico.ph') {
        const staffRef = doc(db, 'staffMembers', userEmail);
        setDocumentNonBlocking(staffRef, {
          id: userEmail,
          firstName: 'System',
          lastName: 'Administrator',
          email: userEmail,
          role: 'Admin',
          status: 'Active',
          requiresPasswordReset: password === 'password123',
          updatedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        }, { merge: true });
        
        toast({ title: "Authorized", description: "Identity confirmed. Accessing Studio Portal..." });
        router.push('/dashboard');
        return;
      }

      // Step 4: Verify staff access for other users
      const staffDocRef = doc(db, 'staffMembers', userEmail);
      const staffDoc = await getDoc(staffDocRef);

      if (!staffDoc.exists() && !userEmail.endsWith('@hadrico.ph')) {
        toast({
          variant: "destructive",
          title: "Access Restricted",
          description: "This portal is restricted to authorized credentials in the staff registry.",
        });
        return;
      }

      toast({
        title: "Session Initialized",
        description: "Welcome back to the Studio Portal.",
      });

      router.push('/dashboard');
    } catch (error: any) {
      console.error("Final Auth Error:", error);
      
      let errorMessage = "Incorrect credentials. Please verify your identity.";
      let errorTitle = "Authentication Failed";

      if (error.message === "AUTH_DISABLED") {
        errorTitle = "System Configuration Required";
        errorMessage = "Email/Password sign-in is disabled. Please go to your Firebase Console > Authentication > Sign-in method and enable 'Email/Password'.";
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = "Account temporarily locked due to many failed attempts. Try again later.";
      }

      toast({
        variant: "destructive",
        title: errorTitle,
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail) {
      toast({ variant: "destructive", title: "Email Required", description: "Provide your registered email identifier." });
      return;
    }
    setIsResetLoading(true);
    try {
      await initiatePasswordReset(auth, resetEmail.toLowerCase().trim());
      toast({ title: "Audit Link Dispatched", description: "Check your inbox for reset instructions." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Transmission Error", description: "Could not send reset link." });
    } finally {
      setIsResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background text-foreground">
      <div className="hidden lg:flex relative bg-black items-center justify-center p-12 overflow-hidden border-r border-white/5">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://picsum.photos/seed/hadr-studio-racks/1200/1200" 
            alt="HadriCo Editorial" 
            className="object-cover w-full h-full opacity-30 grayscale"
            data-ai-hint="clothing racks"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-black via-black/80 to-transparent" />
        </div>
        
        <div className="relative z-10 max-w-[480px] text-primary space-y-8">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-3xl shadow-[0_0_30px_rgba(212,175,55,0.3)] transition-transform group-hover:scale-105">
              H
            </div>
            <span className="font-headline font-bold text-4xl tracking-tight text-white uppercase">HadriCo</span>
          </Link>
          
          <div className="space-y-4">
            <h2 className="text-5xl font-bold font-headline leading-tight text-white uppercase tracking-tighter">
              Private <br /> <span className="text-primary">Studio</span> Access.
            </h2>
            <p className="text-xl text-muted-foreground leading-relaxed font-medium">
              Authorized access for boutique operations and in-studio management.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 md:p-12 relative bg-background">
        <div className="w-full max-w-[400px] space-y-8">
          <div className="space-y-2 text-center lg:text-left">
            <h1 className="text-3xl font-bold tracking-tight text-white font-headline uppercase flex items-center justify-center lg:justify-start gap-3">
              Secure Access <ShieldCheck className="size-6 text-primary" />
            </h1>
            <p className="text-muted-foreground text-sm font-medium uppercase tracking-widest opacity-60">Authorize your session to manage operations.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-white text-[10px] font-bold uppercase tracking-widest">Authorized Identifier</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    id="email" 
                    type="email" 
                    placeholder="name@hadrico.ph" 
                    className="pl-10 h-12 bg-card border-white/5 text-white focus:ring-1 focus:ring-primary/50 transition-all rounded-xl"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" title="Auth Secret" className="text-white text-[10px] font-bold uppercase tracking-widest">Secret Key</Label>
                  <Dialog>
                    <DialogTrigger asChild>
                      <button type="button" className="text-[9px] font-bold text-primary hover:underline uppercase tracking-[0.2em]">
                        Reset Key
                      </button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px] bg-card border-white/10 text-white">
                      <DialogHeader>
                        <DialogTitle className="text-white font-headline uppercase">Credential Reset</DialogTitle>
                        <DialogDescription className="text-muted-foreground text-xs italic">
                          Provide your authorized identifier to receive reset instructions.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="py-4">
                        <Input 
                          placeholder="name@hadrico.ph" 
                          value={resetEmail} 
                          className="bg-background border-white/10 h-12 rounded-xl"
                          onChange={(e) => setResetEmail(e.target.value)}
                        />
                      </div>
                      <DialogFooter>
                        <Button onClick={handleForgotPassword} disabled={isResetLoading} className="bg-primary text-black font-bold h-12 w-full uppercase tracking-widest text-[10px]">
                          {isResetLoading ? <Loader2 className="size-4 animate-spin" /> : "Dispatch Reset"}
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
                    className="pl-10 h-12 bg-card border-white/5 text-white focus:ring-1 focus:ring-primary/50 transition-all rounded-xl"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <Button className="w-full h-14 text-xs font-bold bg-primary text-black hover:bg-primary/90 shadow-[0_4px_20px_rgba(212,175,55,0.2)] uppercase tracking-widest rounded-xl transition-all hover:scale-[1.01]" type="submit" disabled={isLoading}>
              {isLoading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Syncing...</>
              ) : (
                <><LogIn className="mr-2 h-4 w-4" /> Enter Portal</>
              )}
            </Button>
          </form>

          <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5 flex gap-3">
            <AlertCircle className="size-5 text-primary shrink-0" />
            <div className="space-y-1">
              <p className="text-[10px] font-bold text-white uppercase tracking-widest">Master Admin Identity</p>
              <p className="text-[9px] text-muted-foreground leading-relaxed">
                Use <b>admin@hadrico.ph</b> with the default key <b>password123</b>. 
                <br /><br />
                <b>Important:</b> If you receive a configuration error, ensure <b>Email/Password</b> sign-in is enabled in your Firebase Console (Authentication &gt; Sign-in method).
              </p>
            </div>
          </div>
        </div>

        <div className="mt-12 lg:absolute lg:bottom-12 flex flex-col items-center lg:items-start gap-4">
          <div className="flex items-center gap-3 text-muted-foreground">
             <MapPin className="size-4 text-primary opacity-50" />
             <div className="flex flex-col">
               <span className="text-[10px] font-bold uppercase tracking-widest text-white">61 A.Mabini St. Brgy 5 • Lipa City</span>
               <span className="text-[8px] font-bold uppercase tracking-tighter opacity-40">HadriCo Clothing Studio</span>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
