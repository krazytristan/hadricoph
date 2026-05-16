"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignIn, initiateEmailSignUp, initiatePasswordReset } from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Mail, Lock, Loader2, LogIn, ShieldCheck } from 'lucide-react';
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
        // Fallback for first-time staff entry with default key
        if (password === 'password123') {
          try {
            userCredential = await initiateEmailSignUp(auth, targetEmail, password);
          } catch (signUpError: any) {
            throw signInError;
          }
        } else {
          throw signInError;
        }
      }

      const user = userCredential.user;
      const userEmail = (user.email || targetEmail).toLowerCase().trim();

      // Master Admin bootstrapping
      if (userEmail === 'admin@hadrico.ph') {
        const staffRef = doc(db, 'staffMembers', userEmail);
        const adminDoc = await getDoc(staffRef);
        if (!adminDoc.exists()) {
          setDocumentNonBlocking(staffRef, {
            id: userEmail,
            firstName: 'Master',
            lastName: 'Admin',
            email: userEmail,
            role: 'Admin',
            status: 'Active',
            requiresPasswordReset: password === 'password123',
            updatedAt: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          }, { merge: true });
        }
        router.push('/dashboard');
        return;
      }

      const staffDocRef = doc(db, 'staffMembers', userEmail);
      const staffDoc = await getDoc(staffDocRef);

      if (staffDoc.exists()) {
        if (staffDoc.data().status === 'Inactive') {
          await auth.signOut();
          toast({ variant: "destructive", title: "Access Revoked", description: "This account is currently inactive." });
          return;
        }
        router.push('/dashboard');
        return;
      }

      await auth.signOut();
      toast({ variant: "destructive", title: "Unauthorized", description: "Email not found in authorized records." });

    } catch (error: any) {
      toast({ variant: "destructive", title: "Authentication Failed", description: "Invalid email or password. Please try again." });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail) return;
    setIsResetLoading(true);
    try {
      await initiatePasswordReset(auth, resetEmail.toLowerCase().trim());
      toast({ title: "Email Sent", description: "Please check your inbox for password reset instructions." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "System Error", description: "Could not initiate password reset. Please contact support." });
    } finally {
      setIsResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] flex flex-col items-center justify-center p-6 sm:p-12">
      <div className="w-full max-w-[400px] space-y-8">
        {/* Header Section */}
        <div className="text-center space-y-6">
          <Link href="/" className="inline-flex flex-col items-center gap-4 group">
            <div className="w-20 h-20 rounded-2xl bg-black flex items-center justify-center text-primary font-bold text-4xl shadow-2xl transition-all duration-300 group-hover:scale-105">
              H
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold tracking-tight text-black uppercase">HadriCo Ph</h1>
              <div className="flex items-center justify-center gap-2 text-muted-foreground">
                <ShieldCheck className="size-3 text-primary" />
                <span className="text-[10px] font-bold uppercase tracking-[0.3em]">Staff Administration</span>
              </div>
            </div>
          </Link>
        </div>

        {/* Login Card */}
        <div className="bg-white p-8 rounded-3xl border border-border/50 shadow-[0_8px_30px_rgb(0,0,0,0.04)] space-y-6">
          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-1">Email Address</Label>
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/50 transition-colors group-focus-within:text-primary" />
                  <Input 
                    type="email" 
                    placeholder="name@hadrico.ph" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    className="pl-12 h-14 bg-muted/20 border-transparent focus:border-primary/20 focus:ring-primary/10 rounded-2xl transition-all"
                    required 
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between items-center px-1">
                  <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Password</Label>
                  <Dialog>
                    <DialogTrigger asChild>
                      <button type="button" className="text-[9px] font-bold text-primary uppercase tracking-widest hover:text-black transition-colors">Forgot?</button>
                    </DialogTrigger>
                    <DialogContent className="bg-white rounded-3xl sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle className="uppercase font-bold text-lg">Reset Password</DialogTitle>
                        <DialogDescription className="text-xs">Enter your professional email to receive recovery instructions.</DialogDescription>
                      </DialogHeader>
                      <div className="py-6">
                        <Input 
                          placeholder="name@hadrico.ph" 
                          value={resetEmail} 
                          className="h-14 rounded-2xl bg-muted/20" 
                          onChange={(e) => setResetEmail(e.target.value)} 
                        />
                      </div>
                      <DialogFooter>
                        <Button 
                          onClick={handleForgotPassword} 
                          disabled={isResetLoading} 
                          className="w-full bg-black text-white h-14 rounded-2xl uppercase text-xs font-bold tracking-widest hover:bg-primary transition-all"
                        >
                          {isResetLoading ? <Loader2 className="size-4 animate-spin" /> : "Dispatch Reset Link"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                <div className="relative group">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/50 transition-colors group-focus-within:text-primary" />
                  <Input 
                    type="password" 
                    placeholder="••••••••"
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    className="pl-12 h-14 bg-muted/20 border-transparent focus:border-primary/20 focus:ring-primary/10 rounded-2xl transition-all"
                    required 
                  />
                </div>
              </div>
            </div>

            <Button 
              className="w-full h-14 text-[11px] font-bold bg-black text-white hover:bg-primary transition-all uppercase tracking-[0.2em] rounded-2xl shadow-xl shadow-black/5" 
              type="submit" 
              disabled={isLoading}
            >
              {isLoading ? (
                <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Authorizing...</>
              ) : (
                <><LogIn className="mr-2 h-4 w-4" /> Enter Portal</>
              )}
            </Button>
          </form>
        </div>

        {/* Footer Section */}
        <footer className="text-center space-y-4 pt-4">
          <Link href="/" className="text-[10px] font-bold text-muted-foreground hover:text-primary uppercase tracking-[0.3em] transition-colors">
            Return to Storefront
          </Link>
          <div className="pt-4 border-t border-border/50">
            <p className="text-[9px] text-muted-foreground/50 uppercase tracking-[0.4em]">© 2024 HADRICO PH STUDIO</p>
          </div>
        </footer>
      </div>
    </div>
  );
}
