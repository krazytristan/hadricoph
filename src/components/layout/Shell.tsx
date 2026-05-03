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
  Users
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { useUser, useAuth, useFirestore, useDoc, useMemoFirebase, useCollection } from '@/firebase';
import { signOut } from 'firebase/auth';
import { doc, collection, query, where } from 'firebase/firestore';
import { StaffMember } from '@/app/types';

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isUserLoading } = useUser();
  const auth = useAuth();
  const db = useFirestore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Fetch staff profile to check role
  const staffRef = useMemoFirebase(() => user ? doc(db, 'staffMembers', user.uid) : null, [db, user]);
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffRef);

  const isAdmin = staffProfile?.role === 'Admin';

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

  // Real-time Data for Sidebar Badges (Admin only usually)
  const productsQuery = useMemoFirebase(() => isAdmin ? collection(db, 'products') : null, [db, isAdmin]);
  const { data: products } = useCollection(productsQuery);
  
  const todayStart = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }, []);

  const salesQuery = useMemoFirebase(() => isAdmin ? query(
    collection(db, 'salesTransactions'),
    where('transactionDateTime', '>=', todayStart)
  ) : null, [db, todayStart, isAdmin]);
  const { data: todaySales } = useCollection(salesQuery);

  const lowStockCount = products?.filter(p => p.stock < 10).length || 0;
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

  if (isUserLoading || isProfileLoading || !mounted) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-background gap-4">
        <Loader2 className="size-8 animate-spin text-primary" />
        <p className="text-sm font-medium text-muted-foreground">Authenticating session...</p>
      </div>
    );
  }

  if (!user && pathname !== '/' && pathname !== '/login') {
    return null; 
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar Desktop */}
      <aside className="hidden md:flex w-64 flex-col bg-card border-r shadow-sm">
        <div className="p-6 flex flex-col gap-1">
          <Link href="/" className="flex items-center gap-2 mb-2 group">
            <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-xl transition-transform group-hover:scale-105">
              H
            </div>
            <div>
              <h1 className="font-headline font-bold text-lg leading-tight">HadriCo</h1>
              <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium">Portal</p>
            </div>
          </Link>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="size-3" />
            <span>Lipa City, PH</span>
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
                  "flex items-center justify-between px-3 py-2.5 rounded-md text-sm font-medium transition-all",
                  isActive 
                    ? "bg-primary text-primary-foreground shadow-sm" 
                    : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                )}
              >
                <div className="flex items-center gap-3">
                  <Icon className="size-4" />
                  {item.name}
                </div>
                {badge && (
                  <Badge variant={item.badgeKey === 'lowStock' ? 'destructive' : 'secondary'} className="h-5 min-w-5 px-1 flex items-center justify-center text-[10px] rounded-full">
                    {badge}
                  </Badge>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t space-y-2">
          <div className="flex items-center gap-3 p-2 bg-secondary/50 rounded-lg">
            <Avatar className="size-8 border border-primary/20">
              <AvatarImage src={user?.photoURL || undefined} />
              <AvatarFallback className="bg-primary/10 text-primary font-bold">
                {user?.email?.[0].toUpperCase() || <UserIcon className="size-4" />}
              </AvatarFallback>
            </Avatar>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate leading-none mb-1">
                {staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : (user?.isAnonymous ? 'Guest' : 'Staff')}
              </p>
              <p className="text-[10px] text-muted-foreground truncate italic">
                {staffProfile?.role || 'Active Session'}
              </p>
            </div>
          </div>
          <Button 
            variant="ghost" 
            className="w-full justify-start text-muted-foreground hover:text-destructive hover:bg-destructive/5" 
            size="sm"
            onClick={handleLogout}
          >
            <LogOut className="size-4 mr-2" />
            Logout
          </Button>
        </div>
      </aside>

      {/* Mobile Top Nav */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-card border-b z-50 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg">
            H
          </div>
          <span className="font-headline font-bold">HadriCo</span>
        </div>
        <Button variant="ghost" size="icon" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          {mobileMenuOpen ? <X /> : <Menu />}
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
                  "flex items-center gap-3 px-4 py-3 rounded-lg text-lg font-medium",
                  pathname === item.href ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                )}
              >
                <item.icon className="size-5" />
                {item.name}
              </Link>
            ))}
            <div className="pt-4 mt-4 border-t">
              <Button variant="ghost" className="w-full justify-start text-destructive" onClick={handleLogout}>
                <LogOut className="mr-3 size-5" /> Logout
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
