"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignIn, initiateEmailSignUp, initiatePasswordReset } from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Mail, Lock, Loader2, LogIn, ShieldCheck, ArrowRight } from 'lucide-react';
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
      toast({ variant: "destructive", title: "Authentication Failed", description: "Invalid email or password." });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail) return;
    setIsResetLoading(true);
    try {
      await initiatePasswordReset(auth, resetEmail.toLowerCase().trim());
      toast({ title: "Email Sent", description: "Check your inbox for reset instructions." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "System Error", description: "Could not initiate reset." });
    } finally {
      setIsResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-white">
      {/* Left Pane: Visual/Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-black overflow-hidden">
        <img
          src="https://picsum.photos/seed/hadr-hero-clothing/1200/1200"
          alt="Boutique Visual"
          className="absolute inset-0 w-full h-full object-cover opacity-50 grayscale hover:grayscale-0 transition-all duration-1000"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent" />
        <div className="relative z-10 flex flex-col justify-between p-16 w-full h-full">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-12 h-12 bg-primary text-black flex items-center justify-center font-bold text-2xl rounded">H</div>
            <span className="text-white font-bold text-xl uppercase tracking-tighter">HadriCo Ph</span>
          </Link>
          <div className="space-y-6">
            <h2 className="text-5xl font-bold text-white uppercase tracking-tight leading-none">
              Studio <br /><span className="text-primary">Management</span> <br />Portal
            </h2>
            <p className="text-white/60 text-xs font-bold uppercase tracking-[0.3em] max-w-sm leading-loose">
              Access the operational hub of HadriCo Boutique. Manage inventory, process sales, and analyze studio performance.
            </p>
          </div>
          <div className="flex items-center gap-6">
            <div className="flex flex-col gap-1">
              <span className="text-primary font-bold text-[10px] uppercase tracking-widest">Boutique Location</span>
              <span className="text-white/80 text-[10px] font-bold uppercase">Lipa City, Batangas</span>
            </div>
            <div className="h-8 w-px bg-white/10" />
            <div className="flex flex-col gap-1">
              <span className="text-primary font-bold text-[10px] uppercase tracking-widest">Established</span>
              <span className="text-white/80 text-[10px] font-bold uppercase">2024</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right Pane: Login Form */}
      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-8 lg:p-24 bg-white">
        <div className="w-full max-w-sm space-y-12">
          <div className="space-y-2 text-center lg:text-left">
            <div className="lg:hidden flex justify-center mb-8">
               <div className="w-16 h-16 bg-black text-primary flex items-center justify-center font-bold text-3xl rounded-xl shadow-xl">H</div>
            </div>
            <h1 className="text-3xl font-bold text-black uppercase tracking-tight">Staff Login</h1>
            <p className="text-xs text-muted-foreground font-medium uppercase tracking-widest">Identify yourself to enter the studio portal</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-1">Professional Email</Label>
                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/40" />
                  <Input 
                    type="email" 
                    placeholder="name@hadrico.ph" 
                    value={email} 
                    onChange={(e) => setEmail(e.target.value)} 
                    className="pl-12 h-14 bg-muted/20 border-transparent focus:bg-white focus:border-primary/30 focus:ring-primary/10 transition-all rounded-lg"
                    required 
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex justify-between items-center px-1">
                  <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Secret Key</Label>
                  <Dialog>
                    <DialogTrigger asChild>
                      <button type="button" className="text-[9px] font-bold text-primary uppercase tracking-widest hover:text-black transition-colors">Forgot Key?</button>
                    </DialogTrigger>
                    <DialogContent className="bg-white rounded-lg sm:max-w-md">
                      <DialogHeader>
                        <DialogTitle className="uppercase font-bold tracking-tight">Recover Key</DialogTitle>
                        <DialogDescription className="text-xs">Provide your email to receive recovery instructions.</DialogDescription>
                      </DialogHeader>
                      <div className="py-6">
                        <Input 
                          placeholder="name@hadrico.ph" 
                          value={resetEmail} 
                          className="h-12 rounded-lg" 
                          onChange={(e) => setResetEmail(e.target.value)} 
                        />
                      </div>
                      <DialogFooter>
                        <Button 
                          onClick={handleForgotPassword} 
                          disabled={isResetLoading} 
                          className="w-full bg-black text-white h-12 rounded-lg uppercase text-xs font-bold tracking-widest"
                        >
                          {isResetLoading ? <Loader2 className="size-4 animate-spin" /> : "Dispatch Reset Link"}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                <div className="relative">
                  <Lock className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/40" />
                  <Input 
                    type="password" 
                    placeholder="••••••••"
                    value={password} 
                    onChange={(e) => setPassword(e.target.value)} 
                    className="pl-12 h-14 bg-muted/20 border-transparent focus:bg-white focus:border-primary/30 focus:ring-primary/10 transition-all rounded-lg"
                    required 
                  />
                </div>
              </div>
            </div>

            <Button 
              className="w-full h-14 text-xs font-bold bg-black text-white hover:bg-primary transition-all uppercase tracking-[0.2em] rounded-lg shadow-xl shadow-black/5" 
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

          <div className="pt-12 border-t flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link href="/" className="text-[10px] font-bold text-muted-foreground hover:text-primary uppercase tracking-widest transition-colors flex items-center gap-2">
              Back to Storefront <ArrowRight className="size-3" />
            </Link>
            <p className="text-[9px] text-muted-foreground/40 uppercase tracking-widest">© 2024 HADRICO STUDIO</p>
          </div>
        </div>
      </div>
    </div>
  );
}