
"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignUp } from '@/firebase/non-blocking-login';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { Mail, Lock, Loader2, UserPlus, ArrowLeft, ShieldCheck } from 'lucide-react';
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

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    
    if (password !== confirmPassword) {
      toast({
        variant: "destructive",
        title: "Registration Error",
        description: "Passwords do not match.",
      });
      return;
    }

    if (password.length < 6) {
      toast({
        variant: "destructive",
        title: "Registration Error",
        description: "Password must be at least 6 characters.",
      });
      return;
    }

    setIsLoading(true);
    try {
      const userCredential = await initiateEmailSignUp(auth, email.toLowerCase().trim(), password);
      const user = userCredential.user;

      // Determine if this is the Master Admin
      const isMasterAdmin = email.toLowerCase().trim() === 'admin@hadrico.ph';
      const staffEmail = email.toLowerCase().trim();
      const staffRef = doc(db, 'staffMembers', staffEmail);

      // Create/Update the Firestore profile immediately upon registration
      setDocumentNonBlocking(staffRef, {
        id: staffEmail,
        firstName: isMasterAdmin ? 'System' : email.split('@')[0],
        lastName: isMasterAdmin ? 'Administrator' : 'Staff',
        email: staffEmail,
        role: isMasterAdmin ? 'Admin' : 'Sales Associate', // Default for self-reg if not pre-invited
        status: 'Active',
        requiresPasswordReset: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }, { merge: true });

      toast({
        title: "Account Created",
        description: isMasterAdmin 
          ? "Welcome, Administrator. Your portal is ready." 
          : "Welcome to the team! Redirecting to dashboard...",
      });
      
      router.push('/dashboard');
    } catch (error: any) {
      console.error(error);
      let message = error.message || "An error occurred during sign up.";
      if (error.code === 'auth/email-already-in-use') {
        message = "This email is already registered. Please go to the login page.";
      }
      
      toast({
        variant: "destructive",
        title: "Registration failed",
        description: message,
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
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
              Join the <br /> <span className="text-primary">Inner Circle.</span>
            </h2>
            <p className="text-xl text-muted-foreground leading-relaxed">
              Create your staff account and start managing the HadriCo Ph premium checkout experience.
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
              Staff Registration <ShieldCheck className="size-6 text-primary" />
            </h1>
            <p className="text-muted-foreground">Enter your details to activate your portal access.</p>
          </div>

          <form onSubmit={handleRegister} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-white">Professional Email</Label>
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
                <Label htmlFor="password" title="password123" className="text-white">Create Password</Label>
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
              <div className="space-y-2">
                <Label htmlFor="confirm-password" title="password123" className="text-white">Confirm Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    id="confirm-password" 
                    type="password" 
                    className="pl-10 h-11 bg-card border-none text-white focus:ring-1 focus:ring-primary/50 transition-all"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <Button className="w-full h-11 text-base font-bold bg-primary text-black hover:bg-primary/90 shadow-[0_4px_15px_rgba(212,175,55,0.2)]" type="submit" disabled={isLoading}>
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating Account...
                </>
              ) : (
                <>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Register Account
                </>
              )}
            </Button>
          </form>

          <div className="pt-8 border-t border-white/10 text-center">
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">
              Authorized Personnel Only • HadriCo Ph
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
