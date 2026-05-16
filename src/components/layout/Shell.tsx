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
  FileText,
  Sparkles,
  Menu,
  BarChart2,
  User,
  Users2,
  ChevronRight,
  Calendar
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useUser, useAuth, useFirestore, useMemoFirebase, useDoc } from '@/firebase';
import { signOut, updatePassword } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import { StaffMember } from '@/app/types';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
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
  const [sessionDate, setSessionDate] = useState<string>('');

  useEffect(() => {
    setMounted(true);
    setSessionDate(format(new Date(), 'EEEE, MMM dd, yyyy'));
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
    const items = [
      { name: 'POS Terminal', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Sales History', href: '/history', icon: History },
      { name: 'Testimonials', href: '/testimonials', icon: Sparkles },
    ];

    if (isAdmin) {
      items.push(
        { name: 'Staff Registry', href: '/staff', icon: Users2 },
        { name: 'Business Analytics', href: '/reports', icon: BarChart2 },
        { name: 'Store Reports', href: '/generate-reports', icon: FileText }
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
    <div className="flex flex-col h-full bg-black text-white">
      <div className="p-8 border-b border-white/5 space-y-4">
        <Link href="/" className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary text-black flex items-center justify-center font-bold text-xl rounded shadow-lg shadow-primary/20">H</div>
          <div>
            <h1 className="font-bold text-sm leading-none uppercase tracking-tighter">HadriCo</h1>
            <p className="text-[8px] text-primary uppercase tracking-[0.3em] font-bold mt-1">Portal</p>
          </div>
        </Link>
        <div className="flex items-center gap-2 px-1 text-[9px] font-bold text-white/40 uppercase tracking-widest">
          <Calendar className="size-3 text-primary/60" />
          {sessionDate}
        </div>
      </div>

      <nav className="flex-1 px-4 py-8 space-y-1.5 overflow-y-auto scrollbar-hide">
        <p className="px-4 text-[9px] font-bold text-white/30 uppercase tracking-[0.2em] mb-4">Operations</p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon as any;
          const isActive = pathname === item.href;
          return (
            <Link 
              key={item.href} href={item.href}
              onClick={() => setIsMobileMenuOpen(false)}
              className={cn(
                "group flex items-center px-4 py-3 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-all duration-200",
                isActive 
                  ? "bg-primary text-black shadow-lg shadow-primary/10" 
                  : "text-white/60 hover:bg-white/5 hover:text-white",
                staffProfile?.requiresPasswordReset && "opacity-50 pointer-events-none"
              )}
            >
              <Icon className={cn("size-4 mr-4 transition-colors", isActive ? "text-black" : "text-primary/40 group-hover:text-primary")} />
              {item.name}
              {isActive && <ChevronRight className="size-3 ml-auto opacity-50" />}
            </Link>
          );
        })}
      </nav>

      <div className="p-6 border-t border-white/5 bg-white/[0.02]">
        <div className="p-4 rounded-xl border border-white/10 mb-6 flex items-center gap-3 bg-black/50">
          <div className="size-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs shrink-0 border border-primary/20">
            {user?.email?.[0].toUpperCase() || <User className="size-4" />}
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-white truncate uppercase tracking-tight">{staffProfile?.firstName || 'Master'} {staffProfile?.lastName || 'Admin'}</p>
            <p className="text-[8px] text-primary uppercase tracking-widest font-bold opacity-60">{staffProfile?.role || 'Administrator'}</p>
          </div>
        </div>
        <Button variant="ghost" className="w-full justify-start text-white/40 hover:text-destructive hover:bg-destructive/5 text-[10px] font-bold uppercase tracking-widest h-11 px-4 rounded-xl" onClick={handleLogout}>
          <LogOut className="size-4 mr-4" /> Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-[#FDFDFD]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 flex-col no-print shrink-0 shadow-2xl z-50">
        {sidebarContent}
      </aside>

      {/* Main Layout Content */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Mobile Header */}
        <header className="lg:hidden h-20 bg-black text-white border-b border-white/10 z-50 flex items-center justify-between px-6 no-print shrink-0 shadow-lg">
          <Link href="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-primary flex items-center justify-center text-black font-bold text-lg">H</div>
            <div className="flex flex-col">
              <span className="font-bold text-[10px] uppercase tracking-tighter">HadriCo Ph</span>
              <span className="text-[7px] text-primary font-bold uppercase tracking-widest">{sessionDate}</span>
            </div>
          </Link>
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="h-10 w-10 text-primary">
                <Menu className="size-6" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="p-0 w-72 border-none">
              <SheetHeader className="sr-only"><SheetTitle>Navigation Menu</SheetTitle></SheetHeader>
              {sidebarContent}
            </SheetContent>
          </Sheet>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto scrollbar-hide relative bg-[#fcfcfc]">
          <div className="w-full h-full p-6 lg:p-10 no-print">
            {children}
          </div>
          {/* Print Section for receipts/reports */}
          <div className="hidden print:block print:p-0 absolute inset-0 bg-white">
            {children}
          </div>
        </main>
      </div>

      {/* Mandatory Password Update Overlay */}
      <Dialog open={!!staffProfile?.requiresPasswordReset}>
        <DialogContent className="sm:max-w-md [&>button]:hidden bg-white border-none shadow-2xl rounded-none">
          <DialogHeader>
            <DialogTitle className="uppercase font-bold tracking-[0.2em] text-lg flex items-center gap-3 text-black">
              <Lock className="size-5 text-primary" /> Security Provision
            </DialogTitle>
            <DialogDescription className="text-[10px] font-bold uppercase tracking-widest opacity-60">Initialize your private secure key to continue.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-8">
            <div className="space-y-2">
              <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">New Private Key</Label>
              <Input type="password" placeholder="••••••••" className="h-14 bg-muted/20 border-none rounded-none text-lg" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Verify Key</Label>
              <Input type="password" placeholder="••••••••" className="h-14 bg-muted/20 border-none rounded-none text-lg" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button className="w-full bg-black text-white hover:bg-primary hover:text-black uppercase text-[10px] font-bold h-14 rounded-none transition-all shadow-xl" disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword} onClick={handleSetupPassword}>
              {isUpdatingPass ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
              Initialize Security Key
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
