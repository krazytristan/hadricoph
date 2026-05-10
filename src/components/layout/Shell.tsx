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
  Users,
  FileText,
  Sparkles,
  Menu,
  X,
  User,
  Shield,
  ReceiptText
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useUser, useAuth, useFirestore, useMemoFirebase, useDoc } from '@/firebase';
import { signOut, updatePassword } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import { StaffMember, Customer } from '@/app/types';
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

  // Fetch Staff Profile
  const staffDocRef = useMemoFirebase(() => {
    return userEmail ? doc(db, 'staffMembers', userEmail) : null;
  }, [db, userEmail]);
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  // Fetch Customer Profile (Society)
  const customerDocRef = useMemoFirebase(() => {
    return userEmail ? doc(db, 'customers', userEmail) : null;
  }, [db, userEmail]);
  const { data: customerProfile, isLoading: isCustomerLoading } = useDoc<Customer>(customerDocRef);

  const isMasterAdmin = useMemo(() => userEmail === 'admin@hadrico.ph', [userEmail]);

  const isAdmin = useMemo(() => {
    if (isMasterAdmin) return true;
    return staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [isMasterAdmin, staffProfile?.role]);

  const isStaff = useMemo(() => {
    if (isMasterAdmin) return true;
    return !!staffProfile;
  }, [isMasterAdmin, staffProfile]);

  const isSocietyMember = useMemo(() => !!customerProfile, [customerProfile]);

  const staffOnlyPaths = ['/dashboard', '/inventory', '/history', '/reports', '/staff', '/generate-reports', '/customers', '/testimonials'];
  const customerOnlyPaths = ['/orders'];
  
  const isStaffPath = staffOnlyPaths.some(p => pathname?.startsWith(p));
  const isCustomerPath = customerOnlyPaths.some(p => pathname?.startsWith(p));
  
  const isAuthorized = useMemo(() => {
    if (isUserLoading || (user && (isProfileLoading || isCustomerLoading))) return false;
    if (isStaffPath) return isStaff;
    if (isCustomerPath) return isSocietyMember;
    return true;
  }, [isStaffPath, isCustomerPath, isStaff, isSocietyMember, isUserLoading, user, isProfileLoading, isCustomerLoading]);

  useEffect(() => {
    async function verifyAccess() {
      if (!mounted || isUserLoading || (user && (isProfileLoading || isCustomerLoading))) return;

      if (!user) {
        const publicPaths = ['/', '/login', '/collections'];
        if (!publicPaths.includes(pathname || '')) {
          router.push('/login');
        }
      } else if ((isStaffPath || isCustomerPath) && !isAuthorized) {
        toast({ variant: "destructive", title: "Access Restricted", description: "Identity verification required for this registry." });
        router.push('/collections');
      }
      setIsCheckingAuth(false);
    }
    verifyAccess();
  }, [mounted, isUserLoading, isProfileLoading, isCustomerLoading, user, isAuthorized, router, toast, pathname, isStaffPath, isCustomerPath]);

  const NAV_ITEMS = useMemo(() => {
    if (!isStaff && !isMasterAdmin) {
      const items = [{ name: 'Collections', href: '/collections', icon: ShoppingBag }];
      if (isSocietyMember) {
        items.push({ name: 'My Orders', href: '/orders', icon: ReceiptText });
      }
      return items;
    }

    const items = [
      { name: 'POS Terminal', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Inventory', href: '/inventory', icon: Package },
      { name: 'Transactions', href: '/history', icon: History },
      { name: 'Society Registry', href: '/customers', icon: Users },
      { name: 'Client Reflections', href: '/testimonials', icon: Sparkles },
    ];

    if (isAdmin) {
      items.push(
        { name: 'Team Registry', href: '/staff', icon: Shield },
        { name: 'Studio Intelligence', href: '/reports', icon: Sparkles },
        { name: 'Generate Reports', href: '/generate-reports', icon: FileText }
      );
    }
    return items;
  }, [isAdmin, isStaff, isMasterAdmin, isSocietyMember]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/');
  };

  const handleSetupPassword = async () => {
    if (!auth.currentUser || !staffProfile) return;
    if (newPassword.length < 6) {
      toast({ variant: "destructive", title: "Insecure Key", description: "Password must be at least 6 characters." });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ variant: "destructive", title: "Logic Mismatch", description: "Password confirmation does not match." });
      return;
    }

    setIsUpdatingPass(true);
    try {
      await updatePassword(auth.currentUser, newPassword);
      const staffRef = doc(db, 'staffMembers', staffProfile.id);
      setDocumentNonBlocking(staffRef, { requiresPasswordReset: false, updatedAt: new Date().toISOString() }, { merge: true });
      toast({ title: "Authorized", description: "Identity confirmed. Access granted." });
    } catch (err: any) {
      toast({ variant: "destructive", title: "Setup Failed", description: "Authentication layer error." });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  if (isUserLoading || (user && (isProfileLoading || isCustomerLoading)) || isCheckingAuth || !mounted) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background gap-4">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Initializing Studio Portal...</p>
      </div>
    );
  }

  const shouldHideProtectedContent = (isStaffPath || isCustomerPath) && !isAuthorized;

  return (
    <div className="flex h-screen overflow-hidden bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-72 flex-col bg-card border-r border-white/5 shadow-2xl no-print">
        <div className="p-8 flex flex-col gap-1">
          <Link href="/" className="flex items-center gap-3 mb-8 group">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-2xl transition-transform group-hover:scale-105 shadow-[0_0_25px_rgba(212,175,55,0.2)]">H</div>
            <div>
              <h1 className="font-headline font-bold text-lg leading-none text-white uppercase tracking-tighter">HadriCo</h1>
              <p className="text-[9px] text-primary uppercase tracking-[0.4em] font-bold mt-1">Studio Portal</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 px-4 py-2 space-y-2 overflow-y-auto scrollbar-hide">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon as any;
            const isActive = pathname === item.href;
            return (
              <Link 
                key={item.href} href={item.href}
                className={cn(
                  "flex items-center px-5 py-4 rounded-xl text-[10px] font-bold uppercase tracking-[0.25em] transition-all group",
                  isActive ? "bg-primary text-black shadow-lg" : "text-muted-foreground hover:bg-white/5 hover:text-white",
                  staffProfile?.requiresPasswordReset && "opacity-50 pointer-events-none"
                )}
              >
                <Icon className={cn("size-4 mr-4 transition-colors", isActive ? "text-black" : "text-primary group-hover:text-primary")} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        <div className="p-6 border-t border-white/5 space-y-4">
          <div className="flex items-center gap-4 p-4 bg-white/[0.03] rounded-2xl border border-white/5">
            <Avatar className="size-10 border-2 border-primary/20">
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-sm">{user?.email?.[0].toUpperCase() || '?'}</AvatarFallback>
            </Avatar>
            <div className="overflow-hidden">
              <p className="text-[11px] font-bold text-white truncate uppercase tracking-tight">
                {staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : (customerProfile ? `${customerProfile.firstName} ${customerProfile.lastName}` : user?.email?.split('@')[0])}
              </p>
              <p className="text-[9px] text-primary font-bold uppercase tracking-[0.3em] opacity-60">
                {staffProfile?.role || (customerProfile ? 'Society Member' : (isMasterAdmin ? 'Administrator' : 'Authorized'))}
              </p>
            </div>
          </div>
          <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/5 text-[10px] font-bold uppercase tracking-widest h-12 rounded-xl" size="sm" onClick={handleLogout}>
            <LogOut className="size-4 mr-3" /> End Session
          </Button>
        </div>
      </aside>

      {/* Mobile Nav Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-16 bg-card border-b border-white/5 z-50 flex items-center justify-between px-6 no-print">
        <Link href="/" className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-base shadow-lg">H</div>
          <span className="font-headline font-bold text-sm text-white uppercase tracking-tighter">HadriCo</span>
        </Link>
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="text-white">
              <Menu className="size-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="bg-card border-white/5 p-0 w-[280px]">
            <SheetHeader className="p-6 text-left border-b border-white/5">
              <SheetTitle className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl shadow-lg">H</div>
                <div className="flex flex-col">
                  <span className="font-headline font-bold text-white uppercase tracking-tighter text-base">HadriCo Ph</span>
                  <span className="text-[8px] text-primary font-bold uppercase tracking-[0.3em]">Studio Management</span>
                </div>
              </SheetTitle>
            </SheetHeader>
            <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon as any;
                const isActive = pathname === item.href;
                return (
                  <Link 
                    key={item.href} 
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "flex items-center px-5 py-4 rounded-xl text-[10px] font-bold uppercase tracking-[0.2em] transition-all",
                      isActive ? "bg-primary text-black shadow-lg" : "text-muted-foreground hover:bg-white/5 hover:text-white"
                    )}
                  >
                    <Icon className={cn("size-4 mr-4", isActive ? "text-black" : "text-primary")} />
                    {item.name}
                  </Link>
                );
              })}
            </nav>
            <div className="absolute bottom-0 left-0 right-0 p-6 border-t border-white/5 bg-white/[0.01]">
              <div className="flex items-center gap-3 mb-6">
                <Avatar className="size-10 border-2 border-primary/20">
                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-sm">{user?.email?.[0].toUpperCase() || '?'}</AvatarFallback>
                </Avatar>
                <div className="overflow-hidden">
                  <p className="text-[10px] font-bold text-white truncate uppercase tracking-tight">
                    {staffProfile?.firstName || customerProfile?.firstName || user?.email?.split('@')[0]}
                  </p>
                  <p className="text-[8px] text-primary font-bold uppercase tracking-widest opacity-60">
                    {staffProfile?.role || (customerProfile ? 'Society Member' : 'Authorized')}
                  </p>
                </div>
              </div>
              <Button variant="ghost" className="w-full justify-start text-muted-foreground hover:text-destructive h-12 rounded-xl text-[10px] font-bold uppercase tracking-widest" size="sm" onClick={handleLogout}>
                <LogOut className="size-4 mr-3" /> End Session
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>

      {/* Main Content Area */}
      <main className={cn(
        "flex-1 overflow-auto bg-[radial-gradient(circle_at_top_right,rgba(212,175,55,0.03),transparent_50%)] scrollbar-hide transition-all",
        "pt-16 lg:pt-0"
      )}>
        <div className="p-4 md:p-8 lg:p-12 max-w-[1600px] mx-auto print-section">
          {shouldHideProtectedContent ? null : children}
        </div>
      </main>

      {/* Password Reset Modal */}
      <Dialog open={!!staffProfile?.requiresPasswordReset}>
        <DialogContent className="sm:max-w-[425px] bg-card border-white/10 [&>button]:hidden shadow-2xl rounded-3xl p-8">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center gap-3 font-headline uppercase tracking-tighter text-xl">
              <Lock className="size-6 text-primary" /> Secure Access Required
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-sm italic mt-2">
              Identity confirmation is required to access the boutique portal. Please set your private session key.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-6 py-8">
            <div className="space-y-3">
              <Label className="text-[10px] font-bold uppercase text-white tracking-[0.2em]">New Secret Key</Label>
              <Input type="password" placeholder="Minimum 6 characters" className="bg-background border-white/10 h-14 rounded-xl text-white px-5" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
            </div>
            <div className="space-y-3">
              <Label className="text-[10px] font-bold uppercase text-white tracking-[0.2em]">Confirm Secret Key</Label>
              <Input type="password" placeholder="Verify your key" className="bg-background border-white/10 h-14 rounded-xl text-white px-5" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button 
              className="w-full bg-primary text-black font-bold h-14 uppercase tracking-widest text-xs rounded-full shadow-xl" 
              disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword} 
              onClick={handleSetupPassword}
            >
              {isUpdatingPass ? <Loader2 className="size-5 animate-spin" /> : "Authorize Studio Entry"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
