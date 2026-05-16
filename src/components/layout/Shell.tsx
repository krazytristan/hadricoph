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
  BarChart2,
  User
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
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
        toast({ variant: "destructive", title: "Access Restricted", description: "Authorized personnel only." });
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
      { name: 'POS Terminal', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Sales History', href: '/history', icon: History },
      { name: 'Testimonials', href: '/testimonials', icon: Sparkles },
    ];

    if (isAdmin) {
      items.push(
        { name: 'Staff Registry', href: '/staff', icon: Shield },
        { name: 'Business Analytics', href: '/reports', icon: BarChart2 },
        { name: 'Store Reports', href: '/generate-reports', icon: FileText }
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
      toast({ title: "Success", description: "Password updated." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Error", description: "Update failed." });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  if (isUserLoading || (user && isProfileLoading) || isCheckingAuth || !mounted) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-white gap-4">
        <Loader2 className="size-6 animate-spin text-primary" />
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">HadriCo Ph</p>
      </div>
    );
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white">
      <div className="p-6 md:p-8">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-black text-primary flex items-center justify-center font-bold text-xl rounded shadow-sm">H</div>
          <div>
            <h1 className="font-bold text-sm leading-none text-black uppercase tracking-tight">HadriCo</h1>
            <p className="text-[9px] text-muted-foreground uppercase tracking-widest font-bold mt-1">Portal</p>
          </div>
        </Link>
      </div>

      <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon as any;
          const isActive = pathname === item.href;
          return (
            <Link 
              key={item.href} href={item.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className={cn(
                "flex items-center px-4 py-3 rounded text-[11px] font-bold uppercase tracking-widest transition-all",
                isActive ? "bg-black text-white" : "text-muted-foreground hover:bg-muted hover:text-black",
                staffProfile?.requiresPasswordReset && "opacity-50 pointer-events-none"
              )}
            >
              <Icon className={cn("size-4 mr-4", isActive ? "text-primary" : "text-primary/40")} />
              {item.name}
            </Link>
          );
        })}
      </nav>

      <div className="p-6 border-t bg-muted/20">
        <div className="flex items-center gap-3 p-3 bg-white rounded border border-border shadow-sm mb-4">
          <div className="size-8 rounded bg-black text-primary flex items-center justify-center font-bold text-xs shrink-0">
            {user?.email?.[0].toUpperCase() || <User className="size-4" />}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-black truncate uppercase">{staffProfile?.firstName || 'Staff'}</p>
            <p className="text-[8px] text-muted-foreground uppercase tracking-widest truncate">{staffProfile?.role || 'Authorized'}</p>
          </div>
        </div>
        <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive text-[10px] font-bold uppercase tracking-widest h-10 px-3" onClick={handleLogout}>
          <LogOut className="size-4 mr-3" /> Logout
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row h-screen overflow-hidden bg-muted/10 text-black">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col bg-white border-r no-print shrink-0">
        {sidebarContent}
      </aside>

      {/* Mobile Header */}
      <div className="lg:hidden h-16 bg-white border-b z-50 flex items-center justify-between px-6 no-print shrink-0">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded bg-black flex items-center justify-center text-primary font-bold text-lg">H</div>
          <span className="font-bold text-xs uppercase">HadriCo</span>
        </Link>
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-10 w-10">
              <Menu className="size-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="p-0 w-64 border-r">
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation Menu</SheetTitle>
            </SheetHeader>
            {sidebarContent}
          </SheetContent>
        </Sheet>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto overflow-x-hidden relative">
        <div className="p-4 md:p-8 lg:p-10 max-w-7xl mx-auto print-section">
          {children}
        </div>
      </main>

      {/* Mandatory Password Update Overlay */}
      <Dialog open={!!staffProfile?.requiresPasswordReset}>
        <DialogContent className="sm:max-w-md [&>button]:hidden">
          <DialogHeader>
            <DialogTitle className="uppercase font-bold tracking-tight flex items-center gap-2">
              <Lock className="size-5 text-primary" /> Initial Security Setup
            </DialogTitle>
            <DialogDescription className="text-xs">Please update your secret key to continue.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest opacity-50">New Password</Label>
              <Input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest opacity-50">Confirm Password</Label>
              <Input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full bg-black text-white hover:bg-primary uppercase text-[10px] font-bold h-12" disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword} onClick={handleSetupPassword}>
              {isUpdatingPass ? <Loader2 className="size-4 animate-spin" /> : "Confirm Security Update"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
