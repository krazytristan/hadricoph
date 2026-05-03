
"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  LayoutDashboard, 
  Package, 
  History, 
  BarChart3, 
  LogOut,
  MapPin,
  Menu,
  X,
  User as UserIcon,
  Loader2,
  Users,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useUser, useAuth, useFirestore, useMemoFirebase, useDoc } from '@/firebase';
import { signOut, updatePassword } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import { StaffMember } from '@/app/types';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [mounted, setMounted] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  useEffect(() => {
    if (mounted && !isUserLoading && !isProfileLoading && user) {
      const userEmail = user.email?.toLowerCase();
      if (!staffProfile && userEmail !== 'admin@hadrico.ph') {
        toast({
          variant: "destructive",
          title: "Access Denied",
          description: "Your account is not authorized. Please contact an Administrator.",
        });
        signOut(auth);
        router.push('/login');
      }
    }
  }, [mounted, isUserLoading, isProfileLoading, user, staffProfile, auth, router, toast]);

  const isAdmin = useMemo(() => {
    const userEmail = user?.email?.toLowerCase();
    if (userEmail === 'admin@hadrico.ph') return true;
    return staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const NAV_ITEMS = useMemo(() => {
    const items = [
      { name: 'POS Checkout', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Sales History', href: '/history', icon: History },
    ];

    if (isAdmin) {
      items.push(
        { name: 'Staff Management', href: '/staff', icon: Users },
        { name: 'Reports', href: '/reports', icon: BarChart3 }
      );
    }
    return items;
  }, [isAdmin]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/');
  };

  const handleSetupPassword = async () => {
    if (!auth.currentUser || !staffProfile) return;
    if (newPassword.length < 6) {
      toast({ variant: "destructive", title: "Error", description: "Password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ variant: "destructive", title: "Error", description: "Passwords do not match." });
      return;
    }

    setIsUpdatingPass(true);
    try {
      await updatePassword(auth.currentUser, newPassword);
      
      const staffRef = doc(db, 'staffMembers', staffProfile.id);
      setDocumentNonBlocking(staffRef, {
        requiresPasswordReset: false,
        updatedAt: new Date().toISOString()
      }, { merge: true });

      toast({ title: "Account Secured", description: "Your new password has been saved successfully." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Setup Failed", description: err.message });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  if (isUserLoading || (user && isProfileLoading) || !mounted) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background gap-4">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground">Syncing credentials...</p>
      </div>
    );
  }

  if (!user && pathname !== '/' && pathname !== '/login' && pathname !== '/register') {
    return null; 
  }

  const requiresReset = staffProfile?.requiresPasswordReset;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="hidden md:flex w-64 flex-col bg-card border-r border-white/5 shadow-xl">
        <div className="p-6 flex flex-col gap-1">
          <Link href="/" className="flex items-center gap-3 mb-4 group">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-xl transition-transform group-hover:scale-105 shadow-[0_0_15px_rgba(212,175,55,0.2)]">
              H
            </div>
            <div>
              <h1 className="font-headline font-bold text-lg leading-tight text-white">HadriCo</h1>
              <p className="text-[10px] text-primary uppercase tracking-[0.2em] font-bold">Luxe Portal</p>
            </div>
          </Link>
          <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-medium uppercase tracking-wider">
            <MapPin className="size-3 text-primary" />
            <span>HQ • Lipa City</span>
          </div>
        </div>

        <nav className="flex-1 px-4 py-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex items-center justify-between px-3 py-3 rounded-md text-xs font-bold uppercase tracking-widest transition-all",
                  isActive 
                    ? "bg-primary text-black shadow-[0_0_15px_rgba(212,175,55,0.2)]" 
                    : "text-muted-foreground hover:bg-white/5 hover:text-white",
                  requiresReset && "opacity-50 pointer-events-none"
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon className={cn("size-4", isActive ? "text-black" : "text-primary")} />
                  {item.name}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/5 space-y-2">
          <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg border border-white/5">
            <Avatar className="size-9 border-2 border-primary/20">
              <AvatarImage src={user?.photoURL || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary font-bold">
                {user?.email?.[0].toUpperCase() || <UserIcon className="size-4" />}
              </AvatarFallback>
            </Avatar>
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-white truncate leading-none mb-1">
                {staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : (user?.email?.toLowerCase() === 'admin@hadrico.ph' ? 'Master Admin' : 'System User')}
              </p>
              <p className="text-[10px] text-primary font-bold uppercase tracking-tighter truncate opacity-80">
                {staffProfile?.role || (user?.email?.toLowerCase() === 'admin@hadrico.ph' ? 'Admin' : 'Guest')}
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/5 text-xs font-bold" 
            size="sm"
            onClick={handleLogout}
          >
            <LogOut className="size-4 mr-2" />
            Logout Session
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto pt-16 md:pt-0">
        <div className="p-4 md:p-8 max-w-[1600px] mx-auto">
          {children}
        </div>
      </main>

      {/* Forced Password Reset Modal */}
      <Dialog open={!!requiresReset}>
        <DialogContent className="sm:max-w-[425px] bg-card border-white/10 [&>button]:hidden">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2">
              <Lock className="size-5 text-primary" /> Secure Your Account
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              You are using a default password. For security, please set up a new professional password to continue.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label className="text-white">New Password</Label>
              <div className="relative">
                <Input 
                  type={showPassword ? "text" : "password"} 
                  className="bg-background border-white/10 pr-10" 
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min. 6 characters"
                />
                <button 
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label className="text-white">Confirm Password</Label>
              <Input 
                type="password" 
                className="bg-background border-white/10" 
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              className="w-full bg-primary text-black font-bold h-11 shadow-[0_0_15px_rgba(212,175,55,0.2)]"
              disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword}
              onClick={handleSetupPassword}
            >
              {isUpdatingPass ? <Loader2 className="size-4 animate-spin" /> : "Update Password & Enter Portal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
