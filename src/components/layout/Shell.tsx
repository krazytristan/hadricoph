"use client";

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  LayoutDashboard, 
  Package, 
  History, 
  LogOut,
  Loader2,
  Lock,
  ShoppingBag,
  FileText,
  Sparkles,
  Menu,
  Shield,
  BarChart2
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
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
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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

  const staffOnlyPaths = ['/dashboard', '/inventory', '/history', '/reports', '/staff', '/generate-reports', '/testimonials'];
  const isStaffPath = useMemo(() => staffOnlyPaths.some(p => pathname?.startsWith(p)), [pathname]);
  
  const isAuthorized = useMemo(() => {
    if (isUserLoading || (user && isProfileLoading)) return false;
    if (isStaffPath) return isStaff;
    return true;
  }, [isStaffPath, isStaff, isUserLoading, user, isProfileLoading]);

  useEffect(() => {
    async function verifyAccess() {
      if (!mounted || isUserLoading) return;
      const currentPath = pathname?.replace(/\/$/, '') || '/';
      const publicPaths = ['', '/', '/login', '/collections'];

      if (!user) {
        if (!publicPaths.includes(currentPath)) {
          router.push('/login');
        }
      } else if (isStaffPath && !isAuthorized && !isProfileLoading) {
        toast({ variant: "destructive", title: "Access Restricted", description: "This area is for authorized staff only." });
        router.push('/collections');
      }
      setIsCheckingAuth(false);
    }
    verifyAccess();
  }, [mounted, isUserLoading, isProfileLoading, user, isAuthorized, router, toast, pathname, isStaffPath]);

  const NAV_ITEMS = useMemo(() => {
    if (!isStaff && !isMasterAdmin) {
      return [{ name: 'Catalog', href: '/collections', icon: ShoppingBag }];
    }

    const items = [
      { name: 'POS Checkout', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Sales History', href: '/history', icon: History },
      { name: 'Testimonials', href: '/testimonials', icon: Sparkles },
    ];

    if (isAdmin) {
      items.push(
        { name: 'Team Registry', href: '/staff', icon: Shield },
        { name: 'Analytics', href: '/reports', icon: BarChart2 },
        { name: 'Generate Reports', href: '/generate-reports', icon: FileText }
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
      toast({ title: "Success", description: "Account security updated." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: "Password update failed." });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  if (isUserLoading || (user && isProfileLoading) || isCheckingAuth || !mounted) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background gap-3">
        <Loader2 className="size-6 animate-spin text-primary" />
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-widest">Loading Portal</p>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-8">
        <Link href="/" className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded bg-black flex items-center justify-center text-primary font-bold text-xl">H</div>
          <div>
            <h1 className="font-bold text-base leading-none text-foreground uppercase tracking-tight">HadriCo</h1>
            <p className="text-[9px] text-primary uppercase tracking-widest font-bold mt-1">Staff Portal</p>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-1 overflow-y-auto scrollbar-hide">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon as any;
          const isActive = pathname === item.href;
          return (
            <Link 
              key={item.href} href={item.href}
              className={cn(
                "flex items-center px-4 py-3 rounded-lg text-xs font-semibold tracking-wide transition-colors group",
                isActive ? "bg-black text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                staffProfile?.requiresPasswordReset && "opacity-50 pointer-events-none"
              )}
            >
              <Icon className={cn("size-4 mr-4 transition-colors", isActive ? "text-primary" : "text-primary/40 group-hover:text-primary")} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="p-6 border-t space-y-4 bg-muted/20">
        <div className="flex items-center gap-3 p-3 bg-white rounded-lg border shadow-sm">
          <Avatar className="size-8">
            <AvatarFallback className="bg-black text-primary font-bold text-xs">{user?.email?.[0].toUpperCase()}</AvatarFallback>
          </Avatar>
          <div className="overflow-hidden">
            <p className="text-[10px] font-bold text-foreground truncate uppercase">{staffProfile?.firstName || user?.email?.split('@')[0]}</p>
            <p className="text-[8px] text-muted-foreground uppercase tracking-widest font-bold">{staffProfile?.role || 'Staff'}</p>
          </div>
        </div>
        <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive text-[10px] font-bold uppercase tracking-widest h-10" onClick={handleLogout}>
          <LogOut className="size-4 mr-3" /> Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      <aside className="hidden lg:flex w-64 flex-col bg-card border-r shadow-sm no-print">{sidebarContent}</aside>

      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-white border-b z-50 flex items-center justify-between px-6 no-print">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-black flex items-center justify-center text-primary font-bold text-lg">H</div>
          <span className="font-bold text-sm text-foreground uppercase">HadriCo</span>
        </Link>
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger asChild><Button variant="ghost" size="icon"><Menu className="size-5" /></Button></SheetTrigger>
          <SheetContent side="left" className="p-0 w-64">{sidebarContent}</SheetContent>
        </Sheet>
      </div>

      <main className="flex-1 overflow-auto bg-muted/10 pt-16 lg:pt-0">
        <div className="p-4 md:p-8 lg:p-12 max-w-7xl mx-auto print-section">{children}</div>
      </main>

      <Dialog open={!!staffProfile?.requiresPasswordReset}>
        <DialogContent className="sm:max-w-md [&>button]:hidden">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 uppercase tracking-tight"><Lock className="size-5 text-primary" /> Setup Security Key</DialogTitle>
            <DialogDescription className="text-xs">Your identity is confirmed. Please set a private password for your next login.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest">New Password</Label>
              <Input type="password" placeholder="Min. 6 characters" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest">Confirm Password</Label>
              <Input type="password" placeholder="Verify password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full bg-black text-white hover:bg-primary transition-all uppercase text-[10px] font-bold" disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword} onClick={handleSetupPassword}>
              {isUpdatingPass ? <Loader2 className="size-4 animate-spin" /> : "Secure Account"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}