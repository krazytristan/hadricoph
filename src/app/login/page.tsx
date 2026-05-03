
"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignIn, initiatePasswordReset } from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Mail, Lock, Loader2, LogIn, ShieldCheck, UserPlus, Info, KeyRound } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { doc } from 'firebase/firestore';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
    
    setIsLoading(true);
    try {
      const userCredential = await initiateEmailSignIn(auth, email.toLowerCase().trim(), password);
      const user = userCredential.user;

      // Ensure Admin profile exists for the master email upon every successful login
      if (user.email === 'admin@hadrico.ph') {
        const staffRef = doc(db, 'staffMembers', user.email);
        setDocumentNonBlocking(staffRef, {
          id: user.email,
          firstName: 'System',
          lastName: 'Administrator',
          email: user.email,
          role: 'Admin',
          status: 'Active',
          requiresPasswordReset: false,
          updatedAt: new Date().toISOString(),
        }, { merge: true });
      }
      
      toast({
        title: "Success",
        description: "Welcome back to HadriCo!",
      });
      router.push('/dashboard');
    } catch (error: any) {
      console.error('Login Error:', error);
      let message = "Invalid email or password. Please try again.";
      
      if (error.code === 'auth/invalid-credential' || error.code === 'auth/user-not-found' || error.code === 'auth/wrong-password') {
        message = "Login failed. If you forgot your password, use the 'Forgot Password' link.";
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
      toast({ title: "Reset link sent", description: "Check your email for instructions to reset your password." });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message || "Could not send reset link." });
    } finally {
      setIsResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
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
              Premium POS <br /> <span className="text-primary">Management.</span>
            </h2>
            <p className="text-xl text-muted-foreground leading-relaxed">
              Precision inventory and checkout systems tailored for the HadriCo Ph fashion workflow.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-[400px] space-y-8">
          <div className="space-y-2 text-center lg:text-left">
            <h1 className="text-3xl font-bold tracking-tight text-white flex items-center justify-center lg:justify-start gap-2">
              Portal Sign In <ShieldCheck className="size-6 text-primary" />
            </h1>
            <p className="text-muted-foreground">Access your staff account or management dashboard.</p>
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
                    placeholder="name@hadrico.ph" 
                    className="pl-10 h-11 bg-card border-none text-white focus:ring-1 focus:ring-primary/50 transition-all"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" title="password123" className="text-white">Password</Label>
                  <Dialog>
                    <DialogTrigger asChild>
                      <button type="button" className="text-[10px] font-bold text-primary hover:underline uppercase tracking-widest">
                        Forgot Password?
                      </button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                      <DialogHeader>
                        <DialogTitle>Reset Password</DialogTitle>
                        <DialogDescription>
                          Enter your email address and we'll send you a link to reset your password.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="py-4">
                        <Input 
                          placeholder="name@hadrico.ph" 
                          value={resetEmail} 
                          onChange={(e) => setResetEmail(e.target.value)}
                        />
                      </div>
                      <DialogFooter>
                        <Button onClick={handleForgotPassword} disabled={isResetLoading}>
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
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Authenticating...
                </>
              ) : (
                <>
                  <LogIn className="mr-2 h-4 w-4" />
                  Enter Portal
                </>
              )}
            </Button>
          </form>

          <Alert className="bg-primary/5 border-primary/20 border-dashed">
            <Info className="size-4 text-primary" />
            <AlertTitle className="text-primary font-bold text-xs uppercase tracking-widest">Login issues?</AlertTitle>
            <AlertDescription className="text-muted-foreground text-[11px] leading-relaxed">
              If registration says your email is already registered but your password doesn't work, use the <b>Forgot Password</b> link above.
            </AlertDescription>
          </Alert>

          <div className="pt-2 text-center space-y-4">
            <Link href="/register" className="inline-flex items-center gap-2 text-xs font-bold text-primary hover:text-primary/80 transition-colors uppercase tracking-widest">
              <UserPlus className="size-3.5" />
              First Time? Register Staff Account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
