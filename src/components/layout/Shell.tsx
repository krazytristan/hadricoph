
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
  EyeOff,
  UserCircle,
  MessageSquare,
  ShoppingBag,
  ClipboardList
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useUser, useAuth, useFirestore, useMemoFirebase, useDoc } from '@/firebase';
import { signOut, updatePassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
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
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    const userEmail = user?.email?.toLowerCase();
    if (userEmail === 'admin@hadrico.ph') return true;
    return staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const isStaff = !!staffProfile || user?.email?.toLowerCase() === 'admin@hadrico.ph';

  useEffect(() => {
    async function verifyAccess() {
      if (!mounted || isUserLoading || isProfileLoading) return;

      if (user) {
        const userEmail = user.email?.toLowerCase();
        
        // If they are on a staff-only page but aren't staff, redirect them
        const staffOnlyPaths = ['/dashboard', '/inventory', '/history', '/staff', '/customers', '/testimonials', '/reports'];
        const isStaffPath = staffOnlyPaths.some(p => pathname.startsWith(p));
        
        if (isStaffPath && !isStaff) {
          toast({ variant: "destructive", title: "Access Restricted", description: "You are not authorized to view management portals." });
          router.push('/collections');
          return;
        }

        // Basic check for customers
        if (!isStaff) {
          const customerRef = doc(db, 'customers', userEmail!);
          const customerSnap = await getDoc(customerRef);
          if (!customerSnap.exists() && userEmail !== 'admin@hadrico.ph') {
            // Not staff and not a registered customer? Sign out for security
            toast({ variant: "destructive", title: "Access Denied", description: "Account not authorized for portal." });
            signOut(auth);
            router.push('/login');
            return;
          }
        }
      } else if (pathname !== '/' && pathname !== '/login' && pathname !== '/register' && pathname !== '/collections') {
        router.push('/login');
      }
      setIsCheckingAuth(false);
    }
    verifyAccess();
  }, [mounted, isUserLoading, isProfileLoading, user, staffProfile, isStaff, auth, router, toast, pathname, db]);

  const NAV_ITEMS = useMemo(() => {
    if (!isStaff) {
      return [
        { name: 'Boutique Shop', href: '/collections', icon: ShoppingBag },
        { name: 'My Orders', href: '/orders', icon: ClipboardList },
      ];
    }

    const items = [
      { name: 'POS Checkout', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Order History', href: '/history', icon: History },
    ];

    if (isAdmin) {
      items.push(
        { name: 'Staff Members', href: '/staff', icon: Users },
        { name: 'Customers', href: '/customers', icon: UserCircle },
        { name: 'Client Feedback', href: '/testimonials', icon: MessageSquare },
        { name: 'Business Reports', href: '/reports', icon: BarChart3 }
      );
    }
    return items;
  }, [isAdmin, isStaff]);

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
      setDocumentNonBlocking(staffRef, { requiresPasswordReset: false, updatedAt: new Date().toISOString() }, { merge: true });
      toast({ title: "Account Secured", description: "New password saved." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Setup Failed", description: err.message });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  if (isUserLoading || (user && isProfileLoading) || isCheckingAuth || !mounted) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background gap-4">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground">Syncing Luxe Experience...</p>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="hidden md:flex w-64 flex-col bg-card border-r border-white/5 shadow-xl">
        <div className="p-6 flex flex-col gap-1">
          <Link href="/" className="flex items-center gap-3 mb-4 group">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-xl transition-transform group-hover:scale-105 shadow-[0_0_15px_rgba(212,175,55,0.2)]">H</div>
            <div>
              <h1 className="font-headline font-bold text-lg leading-tight text-white">HadriCo</h1>
              <p className="text-[10px] text-primary uppercase tracking-[0.2em] font-bold">Luxe Society</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-4 py-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;
            return (
              <Link 
                key={item.href} href={item.href}
                className={cn(
                  "flex items-center justify-between px-3 py-3 rounded-md text-xs font-bold uppercase tracking-widest transition-all",
                  isActive ? "bg-primary text-black shadow-[0_0_15px_rgba(212,175,55,0.2)]" : "text-muted-foreground hover:bg-white/5 hover:text-white",
                  staffProfile?.requiresPasswordReset && "opacity-50 pointer-events-none"
                )}
              >
                <div className="flex items-center gap-3"><Icon className={cn("size-4", isActive ? "text-black" : "text-primary")} />{item.name}</div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/5 space-y-2">
          <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg border border-white/5">
            <Avatar className="size-9 border-2 border-primary/20">
              <AvatarFallback className="bg-primary/10 text-primary font-bold">{user?.email?.[0].toUpperCase()}</AvatarFallback>
            </Avatar>
            <div className="overflow-hidden">
              <p className="text-xs font-bold text-white truncate leading-none mb-1">
                {staffProfile ? `${staffProfile.firstName}` : (user?.email?.split('@')[0])}
              </p>
              <p className="text-[10px] text-primary font-bold uppercase tracking-tighter truncate opacity-80">
                {staffProfile?.role || 'Customer Society'}
              </p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/5 text-xs font-bold" size="sm" onClick={handleLogout}>
            <LogOut className="size-4 mr-2" /> Logout
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto">
        <div className="p-4 md:p-8 max-w-[1600px] mx-auto">{children}</div>
      </main>

      <Dialog open={!!staffProfile?.requiresPasswordReset}>
        <DialogContent className="sm:max-w-[425px] bg-card border-white/10 [&>button]:hidden">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2"><Lock className="size-5 text-primary" /> Secure Account</DialogTitle>
            <DialogDescription className="text-muted-foreground">Please set up a new password to activate your portal session.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label className="text-white">New Password</Label>
              <Input type={showPassword ? "text" : "password"} className="bg-background border-white/10" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-white">Confirm Password</Label>
              <Input type="password" className="bg-background border-white/10" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full bg-primary text-black font-bold h-11" disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword} onClick={handleSetupPassword}>
              {isUpdatingPass ? <Loader2 className="size-4 animate-spin" /> : "Update Password & Activate Portal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
