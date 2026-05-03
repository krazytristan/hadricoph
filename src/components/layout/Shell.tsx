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
  ShieldAlert,
  KeyRound
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useUser, useAuth, useFirestore, useMemoFirebase, useCollection } from '@/firebase';
import { signOut, updatePassword } from 'firebase/auth';
import { collection, query, where, doc } from 'firebase/firestore';
import { updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { StaffMember } from '@/app/types';
import { useToast } from '@/hooks/use-toast';

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const { toast } = useToast();
  
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  
  // Password Reset State
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch staff profile by matching authenticated email
  const staffQueryByEmail = useMemoFirebase(() => 
    user?.email ? query(collection(db, 'staffMembers'), where('email', '==', user.email.toLowerCase())) : null,
    [db, user?.email]
  );
  const { data: staffDocs, isLoading: isProfileLoading } = useCollection<StaffMember>(staffQueryByEmail);
  const staffProfile = staffDocs?.[0] || null;

  // Determine admin status based on role or master admin email
  const isAdmin = useMemo(() => {
    if (user?.email === 'admin@hadrico.ph') return true;
    return staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  // Navigation Items based on role
  const NAV_ITEMS = useMemo(() => {
    const items = [
      { name: 'POS Checkout', href: '/dashboard', icon: LayoutDashboard },
    ];

    if (isAdmin) {
      items.push(
        { name: 'Inventory', href: '/inventory', icon: Package, badgeKey: 'lowStock' },
        { name: 'Sales History', href: '/history', icon: History, badgeKey: 'todaySales' },
        { name: 'Reports', href: '/reports', icon: BarChart3 },
        { name: 'Staff Management', href: '/staff', icon: Users }
      );
    }
    return items;
  }, [isAdmin]);

  // Real-time Data for Sidebar Badges (Admin only)
  const productsQuery = useMemoFirebase(() => isAdmin ? collection(db, 'products') : null, [db, isAdmin]);
  const { data: products } = useCollection(productsQuery);
  
  const todayStart = useMemo(() => {
    if (!mounted) return new Date().toISOString();
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, [mounted]);

  const salesQuery = useMemoFirebase(() => isAdmin ? query(
    collection(db, 'salesTransactions'),
    where('transactionDateTime', '>=', todayStart)
  ) : null, [db, todayStart, isAdmin]);
  const { data: todaySales } = useCollection(salesQuery);

  const lowStockCount = products?.filter(p => (p as any).stock < 10).length || 0;
  const todaySalesCount = todaySales?.length || 0;

  useEffect(() => {
    if (!isUserLoading && !user && pathname !== '/' && pathname !== '/login') {
      router.push('/login');
    }
  }, [user, isUserLoading, pathname, router]);

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/');
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !staffProfile) return;
    
    if (newPassword !== confirmPassword) {
      toast({ variant: "destructive", title: "Error", description: "Passwords do not match." });
      return;
    }

    if (newPassword.length < 6) {
      toast({ variant: "destructive", title: "Error", description: "Password must be at least 6 characters." });
      return;
    }

    setIsResetting(true);
    try {
      await updatePassword(user, newPassword);
      
      // Update database flag
      const staffRef = doc(db, 'staffMembers', staffProfile.id);
      updateDocumentNonBlocking(staffRef, {
        requiresPasswordReset: false,
        updatedAt: new Date().toISOString()
      });

      toast({ title: "Success", description: "Your password has been updated. Welcome to HadriCo!" });
    } catch (error: any) {
      toast({ variant: "destructive", title: "Update Failed", description: error.message || "Could not update password. Please re-login and try again." });
    } finally {
      setIsResetting(false);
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

  if (!user && pathname !== '/' && pathname !== '/login') {
    return null; 
  }

  // Force Password Reset Modal
  if (user && staffProfile?.requiresPasswordReset) {
    return (
      <div className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-md flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-card border border-primary/20 rounded-2xl shadow-2xl overflow-hidden p-8 space-y-6">
          <div className="flex flex-col items-center text-center gap-4">
            <div className="size-16 rounded-full bg-primary/10 flex items-center justify-center text-primary shadow-[0_0_20px_rgba(212,175,55,0.2)]">
              <KeyRound className="size-8" />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-headline font-bold text-white">Secure Your Account</h1>
              <p className="text-sm text-muted-foreground">This is your first login. Please set a new password to continue accessing the portal.</p>
            </div>
          </div>

          <form onSubmit={handlePasswordReset} className="space-y-4">
            <div className="space-y-2">
              <Label className="text-white text-xs uppercase tracking-widest font-bold">New Password</Label>
              <Input 
                type="password" 
                className="bg-background border-white/10 h-11"
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white text-xs uppercase tracking-widest font-bold">Confirm New Password</Label>
              <Input 
                type="password" 
                className="bg-background border-white/10 h-11"
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
            <Button className="w-full h-12 bg-primary text-black font-bold text-base mt-2" type="submit" disabled={isResetting}>
              {isResetting ? <Loader2 className="size-5 animate-spin" /> : "Set New Password"}
            </Button>
            <Button variant="ghost" className="w-full text-muted-foreground hover:text-white" type="button" onClick={handleLogout}>
              Cancel and Logout
            </Button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar Desktop */}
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
            const badge = item.badgeKey === 'lowStock' && lowStockCount > 0 
              ? lowStockCount 
              : item.badgeKey === 'todaySales' && todaySalesCount > 0 
              ? todaySalesCount 
              : null;

            return (
              <Link 
                key={item.href} 
                href={item.href}
                className={cn(
                  "flex items-center justify-between px-3 py-3 rounded-md text-xs font-bold uppercase tracking-widest transition-all",
                  isActive 
                    ? "bg-primary text-black shadow-[0_0_15px_rgba(212,175,55,0.2)]" 
                    : "text-muted-foreground hover:bg-white/5 hover:text-white"
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon className={cn("size-4", isActive ? "text-black" : "text-primary")} />
                  {item.name}
                </div>
                {badge && (
                  <Badge variant={item.badgeKey === 'lowStock' ? 'destructive' : 'default'} className="h-5 min-w-5 px-1 flex items-center justify-center text-[10px] rounded-full font-bold">
                    {badge}
                  </Badge>
                )}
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
                {staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : (user?.email === 'admin@hadrico.ph' ? 'Master Admin' : 'System User')}
              </p>
              <p className="text-[10px] text-primary font-bold uppercase tracking-tighter truncate opacity-80">
                {staffProfile?.role || (user?.email === 'admin@hadrico.ph' ? 'Admin' : 'Guest')}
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

      {/* Mobile Top Nav */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-card border-b border-white/5 z-50 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-lg">
            H
          </div>
          <span className="font-headline font-bold text-white">HadriCo</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          {mobileMenuOpen ? <X className="text-white" /> : <Menu className="text-white" />}
        </Button>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 bg-background z-40 pt-20 px-4 animate-in fade-in slide-in-from-top-4">
          <nav className="space-y-2">
            {NAV_ITEMS.map((item) => (
              <Link 
                key={item.href} 
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-4 py-4 rounded-lg text-sm font-bold uppercase tracking-widest",
                  pathname === item.href ? "bg-primary text-black" : "text-muted-foreground"
                )}
              >
                <item.icon className="size-5" />
                {item.name}
              </Link>
            ))}
            <div className="pt-6 mt-6 border-t border-white/5">
              <Button variant="ghost" className="w-full justify-start text-destructive text-sm font-bold" onClick={handleLogout}>
                <LogOut className="mr-3 size-5" /> Logout Session
              </Button>
            </div>
          </nav>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 overflow-auto pt-16 md:pt-0">
        <div className="p-4 md:p-8 max-w-[1600px] mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
