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
  Loader2,
  Users,
  Lock,
  UserCircle,
  MessageSquare,
  ShoppingBag,
  ClipboardList
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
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
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  useEffect(() => {
    setMounted(true);
  }, []);

  const userEmail = user?.email?.toLowerCase();

  const staffDocRef = useMemoFirebase(() => {
    return userEmail ? doc(db, 'staffMembers', userEmail) : null;
  }, [db, userEmail]);
  
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  const isMasterAdmin = useMemo(() => userEmail === 'admin@hadrico.ph', [userEmail]);

  const isAdmin = useMemo(() => {
    if (isMasterAdmin) return true;
    return staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [isMasterAdmin, staffProfile?.role]);

  const isStaff = useMemo(() => {
    if (isMasterAdmin) return true;
    return !!staffProfile;
  }, [isMasterAdmin, staffProfile]);

  // Determine if current path is a staff-only path
  const staffOnlyPaths = ['/dashboard', '/inventory', '/history', '/staff', '/customers', '/testimonials', '/reports'];
  const isStaffPath = staffOnlyPaths.some(p => pathname.startsWith(p));
  
  // Authorization status
  const isAuthorized = useMemo(() => {
    // If auth state is still loading, assume not authorized to prevent leakage
    if (isUserLoading || (user && isProfileLoading)) return false;
    
    // If it's a staff path, user MUST be staff.
    if (isStaffPath) {
      return isMasterAdmin || isStaff;
    }
    
    // Non-staff paths are accessible to everyone once auth is settled
    return true;
  }, [isStaffPath, isMasterAdmin, isStaff, isUserLoading, user, isProfileLoading]);

  useEffect(() => {
    async function verifyAccess() {
      if (!mounted || isUserLoading || (user && isProfileLoading)) return;

      if (!user) {
        // Unauthenticated users can only see public pages
        const publicPaths = ['/', '/login', '/register', '/collections'];
        if (!publicPaths.includes(pathname)) {
          router.push('/login');
        }
      } else if (isStaffPath && !isAuthorized) {
        // Authenticated but unauthorized for staff dashboard
        toast({ variant: "destructive", title: "Access Restricted", description: "Authorized personnel only." });
        router.push('/collections');
      }
      setIsCheckingAuth(false);
    }
    verifyAccess();
  }, [mounted, isUserLoading, isProfileLoading, user, isAuthorized, router, toast, pathname, isStaffPath]);

  const NAV_ITEMS = useMemo(() => {
    if (!isStaff && !isMasterAdmin) {
      return [
        { name: 'Boutique Shop', href: '/collections', icon: ShoppingBag },
        { name: 'My Orders', href: '/orders', icon: ClipboardList },
      ];
    }

    const items = [
      { name: 'POS Terminal', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Order History', href: '/history', icon: History },
    ];

    if (isAdmin || isMasterAdmin) {
      items.push(
        { name: 'Staff Members', href: '/staff', icon: Users },
        { name: 'Customer Database', href: '/customers', icon: UserCircle },
        { name: 'Client Feedback', href: '/testimonials', icon: MessageSquare },
        { name: 'Reports', href: '/reports', icon: BarChart3 }
      );
    }
    return items;
  }, [isAdmin, isStaff, isMasterAdmin]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/');
  };

  const handleSetupPassword = async () => {
    if (!auth.currentUser || !staffProfile) return;
    if (newPassword.length < 6) {
      toast({ variant: "destructive", title: "Insecure", description: "Password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ variant: "destructive", title: "Mismatch", description: "Confirmation does not match." });
      return;
    }

    setIsUpdatingPass(true);
    try {
      await updatePassword(auth.currentUser, newPassword);
      const staffRef = doc(db, 'staffMembers', staffProfile.id);
      setDocumentNonBlocking(staffRef, { requiresPasswordReset: false, updatedAt: new Date().toISOString() }, { merge: true });
      toast({ title: "Portal Activated", description: "Identity secured successfully." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Setup Error", description: err.message });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  // Critical Guard: Do not render anything if auth is still being determined
  if (isUserLoading || (user && isProfileLoading) || isCheckingAuth || !mounted) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background gap-4">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Initializing Society Portal...</p>
      </div>
    );
  }

  // Final check: if user is logged in but not authorized for this staff path, return null to block data queries
  if (user && isStaffPath && !isAuthorized) {
    return null;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="hidden md:flex w-64 flex-col bg-card border-r border-white/5 shadow-2xl">
        <div className="p-6 flex flex-col gap-1">
          <Link href="/" className="flex items-center gap-3 mb-6 group">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl transition-transform group-hover:scale-105 shadow-[0_0_20px_rgba(212,175,55,0.2)]">H</div>
            <div>
              <h1 className="font-headline font-bold text-base leading-none text-white uppercase tracking-tighter">HadriCo</h1>
              <p className="text-[8px] text-primary uppercase tracking-[0.3em] font-bold mt-1">Luxe Society</p>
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
                  "flex items-center px-4 py-3 rounded-lg text-[10px] font-bold uppercase tracking-[0.2em] transition-all",
                  isActive ? "bg-primary text-black shadow-[0_0_20px_rgba(212,175,55,0.1)]" : "text-muted-foreground hover:bg-white/5 hover:text-white",
                  staffProfile?.requiresPasswordReset && "opacity-50 pointer-events-none"
                )}
              >
                <Icon className={cn("size-4 mr-3", isActive ? "text-black" : "text-primary")} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/5 space-y-3">
          <div className="flex items-center gap-3 p-3 bg-white/[0.03] rounded-xl border border-white/5">
            <Avatar className="size-9 border border-primary/20">
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">{user?.email?.[0].toUpperCase() || '?'}</AvatarFallback>
            </Avatar>
            <div className="overflow-hidden">
              <p className="text-[10px] font-bold text-white truncate uppercase tracking-tight">
                {staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : (user?.email?.split('@')[0])}
              </p>
              <p className="text-[8px] text-primary font-bold uppercase tracking-widest opacity-60">
                {staffProfile?.role || (isMasterAdmin ? 'System Admin' : 'Valued Member')}
              </p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/5 text-[9px] font-bold uppercase tracking-widest" size="sm" onClick={handleLogout}>
            <LogOut className="size-3.5 mr-2" /> End Session
          </Button>
        </div>
      </aside>

      <main className="flex-1 overflow-auto bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.03),transparent_50%)] scrollbar-hide">
        <div className="p-4 md:p-8 max-w-[1600px] mx-auto">{children}</div>
      </main>

      <Dialog open={!!staffProfile?.requiresPasswordReset}>
        <DialogContent className="sm:max-w-[425px] bg-card border-white/10 [&>button]:hidden">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-2 font-headline uppercase tracking-tighter"><Lock className="size-5 text-primary" /> Secure Account</DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs italic">A one-time password update is required for new boutique personnel.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase text-white tracking-widest">Set Personal Password</Label>
              <Input type="password" title="password123" className="bg-background border-white/10 h-11" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase text-white tracking-widest">Confirm Password</Label>
              <Input type="password" reconcile-password="true" className="bg-background border-white/10 h-11" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full bg-primary text-black font-bold h-12 uppercase tracking-widest text-[10px]" disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword} onClick={handleSetupPassword}>
              {isUpdatingPass ? <Loader2 className="size-4 animate-spin" /> : "Activate Portal Access"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}