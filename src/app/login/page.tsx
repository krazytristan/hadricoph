
"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth, useFirestore } from '@/firebase';
import { initiateEmailSignIn, initiateAdminSetup } from '@/firebase/non-blocking-login';
import { Mail, Lock, Loader2, LogIn, ShieldCheck, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';

export default function LoginPage() {
  const auth = useAuth();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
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
      toast({
        variant: "destructive",
        title: "Login failed",
        description: "Invalid email or password. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleBootstrapAdmin = async () => {
    setIsBootstrapping(true);
    try {
      // Convention for prototype: admin@hadrico.ph / password123
      await initiateAdminSetup(auth, db, 'admin@hadrico.ph', 'password123');
      toast({
        title: "Admin Initialized",
        description: "Account admin@hadrico.ph is now an Admin. Log in with password123.",
      });
      setEmail('admin@hadrico.ph');
      setPassword('password123');
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Setup Failed",
        description: error.message,
      });
    } finally {
      setIsBootstrapping(false);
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

          <div className="flex items-center gap-6 pt-8 border-t border-white/10">
            <div className="flex flex-col">
              <span className="text-2xl font-bold text-primary">100%</span>
              <span className="text-xs uppercase tracking-widest font-semibold opacity-50 text-white">Secure</span>
            </div>
            <div className="flex flex-col">
              <span className="text-2xl font-bold text-primary">Lipa City</span>
              <span className="text-xs uppercase tracking-widest font-semibold opacity-50 text-white">Operations</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col items-center justify-center p-6 md:p-12">
        <div className="w-full max-w-[400px] space-y-8">
          <div className="lg:hidden flex justify-center mb-8">
            <Link href="/" className="inline-flex items-center gap-2">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-2xl">
                H
              </div>
              <span className="font-headline font-bold text-2xl tracking-tight text-white">HadriCo</span>
            </Link>
          </div>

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
                    className="pl-10 h-11 bg-card border-none text-white"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" title="password123" className="text-white">Password</Label>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input 
                    id="password" 
                    type="password" 
                    className="pl-10 h-11 bg-card border-none text-white"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
              </div>
            </div>

            <Button className="w-full h-11 text-base font-bold bg-primary text-black hover:bg-primary/90" type="submit" disabled={isLoading}>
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

          <div className="pt-8 border-t border-white/10 text-center space-y-4">
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full h-11 gap-2 border-primary/20 hover:bg-primary/5 text-primary font-bold"
              onClick={handleBootstrapAdmin}
              disabled={isBootstrapping}
            >
              {isBootstrapping ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              Bootstrap System Admin
            </Button>
            
            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-semibold">
              New staff member? Use the UID linking flow in the dashboard.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
