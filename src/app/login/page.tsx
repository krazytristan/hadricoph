"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignIn, initiateAdminSetup } from '@/firebase/non-blocking-login';
import { Mail, Lock, Loader2, LogIn, ChevronLeft, ShieldCheck, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';

export default function LoginPage() {
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) return;
    
    setIsLoading(true);
    try {
      await initiateEmailSignIn(auth, email, password);
      toast({
        title: "Success",
        description: "Welcome back!",
      });
      router.push('/dashboard');
    } catch (error: any) {
      // We don't log to console.error to avoid triggering the Next.js dev overlay
      toast({
        variant: "destructive",
        title: "Login failed",
        description: "Invalid email or password. Please try again or initialize the admin account.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSeedAdmin = async () => {
    setIsSeeding(true);
    try {
      await initiateAdminSetup(auth, db, 'admin@hadrico.ph', 'password123');
      toast({
        title: "Admin seeded!",
        description: "Credentials: admin@hadrico.ph / password123",
      });
      router.push('/dashboard');
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Setup failed",
        description: error.message,
      });
    } finally {
      setIsSeeding(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      <div className="hidden lg:flex relative bg-primary items-center justify-center p-12 overflow-hidden">
        <div className="absolute inset-0 z-0">
          <img 
            src="https://picsum.photos/seed/hadrico-login/1200/1200" 
            alt="HadriCo Lifestyle" 
            className="object-cover w-full h-full opacity-40 mix-blend-overlay"
            data-ai-hint="fashion lifestyle"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-primary via-primary/80 to-transparent" />
        </div>
        
        <div className="relative z-10 max-w-lg text-primary-foreground space-y-8">
          <Link href="/" className="inline-flex items-center gap-3 group">
            <div className="w-12 h-12 rounded-xl bg-white flex items-center justify-center text-primary font-bold text-3xl shadow-lg transition-transform group-hover:scale-105">
              H
            </div>
            <span className="font-headline font-bold text-4xl tracking-tight">HadriCo</span>
          </Link>
          
          <div className="space-y-4">
            <h2 className="text-5xl font-bold font-headline leading-tight">
              Manage your shop <br /> with precision.
            </h2>
            <p className="text-xl text-primary-foreground/80 leading-relaxed">
              The premium POS and inventory management system designed specifically for the HadriCo Ph fashion workflow.
            </p>
          </div>

          <div className="flex items-center gap-6 pt-8 border-t border-white/20">
            <div className="flex flex-col">
              <span className="text-2xl font-bold">100%</span>
              <span className="text-xs uppercase tracking-widest font-semibold opacity-70">Secure</span>
            </div>
            <div className="flex flex-col">
              <span className="text-2xl font-bold">Lipa City</span>
              <span className="text-xs uppercase tracking-widest font-semibold opacity-70">Headquarters</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 md:p-12 bg-background">
        <div className="w-full max-w-[400px] space-y-8">
          <div className="lg:hidden flex justify-center mb-8">
            <Link href="/" className="inline-flex items-center gap-2">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-2xl">
                H
              </div>
              <span className="font-headline font-bold text-2xl tracking-tight">HadriCo</span>
            </Link>
          </div>

          <div className="space-y-2">
            <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground hover:text-foreground">
              <Link href="/">
                <ChevronLeft className="mr-2 h-4 w-4" />
                Back to Home
              </Link>
            </Button>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              Sign In <ShieldCheck className="size-6 text-primary" />
            </h1>
            <p className="text-muted-foreground">Access the staff portal and inventory systems.</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    id="email" 
                    type="email" 
                    placeholder="name@hadrico.ph" 
                    className="pl-10 h-11"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link href="#" className="text-xs text-primary font-medium hover:underline">Forgot password?</Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    id="password" 
                    type="password" 
                    className="pl-10 h-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <Button className="w-full h-11 text-base font-semibold" type="submit" disabled={isLoading || isSeeding}>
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

          <div className="bg-secondary/50 p-4 rounded-xl border border-dashed border-primary/30 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <Sparkles className="size-3 text-primary" />
              Developer Helper
            </div>
            <p className="text-xs text-muted-foreground">
              Don't have an admin account? Click below to create a demo admin.
            </p>
            <Button 
              variant="outline" 
              className="w-full text-xs h-8 border-primary/30 hover:bg-primary/5" 
              onClick={handleSeedAdmin}
              disabled={isSeeding}
            >
              {isSeeding ? <Loader2 className="size-3 animate-spin mr-2" /> : null}
              Initialize admin@hadrico.ph
            </Button>
          </div>

          <div className="pt-8 border-t text-center space-y-4">
            <p className="text-sm text-muted-foreground">
              New staff member? <span className="font-semibold text-foreground">Contact your Administrator</span> for account setup.
            </p>
            <div className="flex justify-center gap-4 text-xs text-muted-foreground font-medium">
              <Link href="#" className="hover:text-primary transition-colors">Privacy Policy</Link>
              <span>•</span>
              <Link href="#" className="hover:text-primary transition-colors">Terms of Service</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
