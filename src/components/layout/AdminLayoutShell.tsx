'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  BookOpen,
  Boxes,
  ChevronDown,
  CreditCard,
  Crosshair,
  ExternalLink,
  FolderTree,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Tag,
  User,
  Users,
  Users2,
} from 'lucide-react';
import { signOut, updatePassword } from 'firebase/auth';
import { doc } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { PageTransition } from '@/components/ui/page-transition';
import { useAuth, useFirestore, useUser } from '@/firebase';
import { setDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { AdminDataProvider } from '@/context/AdminDataContext';
import { useToast } from '@/hooks/use-toast';
import { formatManilaDate } from '@/lib/format';

interface NavEntry {
  name: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
}

const SIDEBAR_COLLAPSED_KEY = 'hadrico_admin_sidebar_collapsed';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Overview Dashboard',
  '/admin/products': 'Products Catalog',
  '/admin/categories': 'Categories',
  '/inventory': 'Inventory Control',
  '/pos': 'POS / Cashier Terminal',
  '/admin/orders': 'Unified Orders',
  '/history': 'Transaction History',
  '/customers': 'Customer Directory',
  '/reports': 'Sales & Financial Reports',
  '/generate-reports': 'Audit Documents',
  '/admin/discounts': 'Discounts & Promotions',
  '/admin/expenses': 'Operating Expenses',
  '/staff': 'Staff & Role Management',
  '/admin/settings': 'Store Settings',
  '/admin/logs': 'Activity Audit Logs',
  '/testimonials': 'Customer Testimonials',
  '/admin/lookbook': 'Studio Lookbook · Overview',
  '/admin/lookbook/campaigns': 'Studio Lookbook · Campaigns',
  '/admin/lookbook/collections': 'Studio Lookbook · Collections',
  '/admin/lookbook/looks': 'Studio Lookbook · Looks',
  '/admin/lookbook/media': 'Studio Lookbook · Media Library',
  '/admin/lookbook/hotspots': 'Studio Lookbook · Hotspot Editor',
  '/admin/lookbook/settings': 'Studio Lookbook · Display Settings',
  '/admin/homepage': 'Homepage & Hero CMS',
};

const LOOKBOOK_SUB_LINKS = [
  { name: 'Overview', href: '/admin/lookbook', icon: Sparkles },
  { name: 'Campaigns', href: '/admin/lookbook/campaigns', icon: Megaphone },
  { name: 'Collections', href: '/admin/lookbook/collections', icon: Layers },
  { name: 'Looks', href: '/admin/lookbook/looks', icon: BookOpen },
  { name: 'Media Library', href: '/admin/lookbook/media', icon: ImageIcon },
  { name: 'Product Hotspots', href: '/admin/lookbook/hotspots', icon: Crosshair },
  { name: 'Display Settings', href: '/admin/lookbook/settings', icon: SlidersHorizontal },
];

export function AdminLayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const auth = useAuth();
  const db = useFirestore();
  const { user, isUserLoading } = useUser();
  const { settings } = useStoreSettings();
  const { staffProfile, role, isStaff, permissions, isLoading: accessLoading } = useStaffAccess();
  const { toast } = useToast();

  const [collapsed, setCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isLookbookRoute = Boolean(pathname?.startsWith('/admin/lookbook'));
  const [lookbookExpanded, setLookbookExpanded] = useState(isLookbookRoute);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);

  // Restore desktop sidebar preference once without flickering
  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSED_KEY);
      if (saved === 'true') setCollapsed(true);
    } catch {
      // ignore
    }
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Auth / RBAC protection
  useEffect(() => {
    if (isUserLoading || accessLoading) return;
    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(pathname || '/dashboard')}`);
      return;
    }
    if (!isStaff) {
      toast({
        variant: 'destructive',
        title: 'Access Restricted',
        description: 'This workspace is restricted to authorized HadriCo staff.',
      });
      router.replace('/account');
    }
  }, [isUserLoading, accessLoading, user, isStaff, pathname, router, toast]);

  // Close mobile drawer automatically on route change and keep Lookbook group synced
  useEffect(() => {
    setIsMobileMenuOpen(false);
    if (pathname?.startsWith('/admin/lookbook')) {
      setLookbookExpanded(true);
    }
  }, [pathname]);

  const navItems = useMemo<NavEntry[]>(() => {
    return [
      {
        name: 'Dashboard',
        href: '/dashboard',
        icon: LayoutDashboard,
        visible: permissions.canViewDashboard,
      },
      {
        name: 'Products',
        href: '/admin/products',
        icon: ShoppingBag,
        visible: permissions.canManageProducts,
      },
      {
        name: 'Categories',
        href: '/admin/categories',
        icon: FolderTree,
        visible: permissions.canManageCategories,
      },
      {
        name: 'Inventory',
        href: '/inventory',
        icon: Boxes,
        visible: permissions.canManageInventory,
      },
      {
        name: 'POS / Cashier',
        href: '/pos',
        icon: CreditCard,
        visible: permissions.canAccessPOS,
      },
      {
        name: 'Orders',
        href: '/admin/orders',
        icon: Package,
        visible: permissions.canManageOrders,
      },
      {
        name: 'Customers',
        href: '/customers',
        icon: Users,
        visible: permissions.canViewCustomers,
      },
      {
        name: 'Sales Reports',
        href: '/reports',
        icon: BarChart3,
        visible: permissions.canViewReports,
      },
      {
        name: 'Discounts & Promos',
        href: '/admin/discounts',
        icon: Tag,
        visible: permissions.canManageDiscounts,
      },
      {
        name: 'Expenses',
        href: '/admin/expenses',
        icon: Receipt,
        visible: permissions.canManageExpenses,
      },
      {
        name: 'Staff Management',
        href: '/staff',
        icon: Users2,
        visible: permissions.canManageStaff,
      },
      {
        name: 'Store Settings',
        href: '/admin/settings',
        icon: Settings,
        visible: permissions.canManageSettings,
      },
      {
        name: 'Activity Logs',
        href: '/admin/logs',
        icon: Activity,
        visible: permissions.canViewLogs,
      },
      {
        name: 'Testimonials',
        href: '/testimonials',
        icon: Sparkles,
        visible: permissions.canManageProducts || permissions.canManageOrders,
      },
      {
        name: 'Homepage & Hero',
        href: '/admin/homepage',
        icon: LayoutTemplate,
        visible: permissions.canManageLookbook || permissions.canManageSettings,
      },
    ].filter((item) => item.visible);
  }, [permissions]);

  const handleLogout = useCallback(async () => {
    await signOut(auth);
    router.push('/login');
  }, [auth, router]);

  const handleSetupPassword = async () => {
    if (!auth.currentUser || !staffProfile) return;
    if (newPassword.length < 6) {
      toast({
        variant: 'destructive',
        title: 'Invalid Password',
        description: 'Password must be at least 6 characters.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        variant: 'destructive',
        title: 'Mismatch',
        description: 'Passwords do not match.',
      });
      return;
    }

    setIsUpdatingPass(true);
    try {
      await updatePassword(auth.currentUser, newPassword);
      setDocumentNonBlocking(
        doc(db, 'staffMembers', staffProfile.id),
        { requiresPasswordReset: false, updatedAt: new Date().toISOString() },
        { merge: true }
      );
      toast({ title: 'Password Updated', description: 'Your staff password is now configured.' });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'Please sign in again and retry.',
      });
    } finally {
      setIsUpdatingPass(false);
    }
  };

  const todayLabel = useMemo(
    () =>
      formatManilaDate(new Date(), {
        weekday: 'short',
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
    []
  );

  const pageTitle = PAGE_TITLES[pathname || ''] || 'Admin Portal';

  if (isUserLoading || accessLoading || !user || !isStaff) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#F5F5F3] gap-3">
        <Loader2 className="size-7 animate-spin text-[#9B8463]" />
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#292929]/60">
          Authorizing Studio Workspace...
        </p>
      </div>
    );
  }

  const renderSidebarNav = (isCompact: boolean, onNavigate?: () => void) => (
    <div className="flex flex-col h-full bg-[#111111] text-white select-none">
      {/* Brand Header */}
      <div
        className={cn(
          'h-16 border-b border-white/10 flex items-center shrink-0 transition-all duration-200',
          isCompact ? 'justify-center px-2' : 'justify-between px-5'
        )}
      >
        <Link href="/dashboard" onClick={onNavigate} className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 bg-[#C6B293] text-[#111111] flex items-center justify-center font-bold text-lg rounded shrink-0">
            H
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="font-bold text-xs leading-none uppercase tracking-wider truncate">
                {settings.storeName}
              </p>
              <p className="text-[9px] text-[#C6B293] uppercase tracking-[0.22em] font-semibold mt-1">
                Admin &amp; POS
              </p>
            </div>
          )}
        </Link>
      </div>

      {/* Navigation Links */}
      <nav
        aria-label="Admin Navigation"
        className="flex-1 px-2.5 py-4 space-y-1 overflow-y-auto scrollbar-hide"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            pathname === item.href ||
            (item.href === '/reports' && pathname === '/generate-reports') ||
            (item.href === '/admin/orders' && pathname === '/history');

          const linkEl = (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex items-center rounded-lg text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293]',
                isCompact ? 'justify-center h-10 w-10 mx-auto' : 'gap-3 px-3 py-2.5',
                isActive
                  ? 'bg-[#C6B293] text-[#111111] font-semibold'
                  : 'text-white/75 hover:bg-white/10 hover:text-white',
                staffProfile?.requiresPasswordReset && 'opacity-50 pointer-events-none'
              )}
            >
              <Icon
                className={cn(
                  'size-4 shrink-0',
                  isActive ? 'text-[#111111]' : 'text-[#C6B293]'
                )}
              />
              {!isCompact && <span className="truncate">{item.name}</span>}
            </Link>
          );

          if (isCompact) {
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                <TooltipContent side="right" className="bg-[#111111] text-white border-white/15 text-xs">
                  {item.name}
                </TooltipContent>
              </Tooltip>
            );
          }
          return linkEl;
        })}

        {/* Collapsible Studio Lookbook Module */}
        {permissions.canManageLookbook && (
          <div className="pt-2 mt-2 border-t border-white/10">
            {isCompact ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href="/admin/lookbook"
                    onClick={onNavigate}
                    aria-current={isLookbookRoute ? 'page' : undefined}
                    className={cn(
                      'flex items-center justify-center h-10 w-10 mx-auto rounded-lg text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293]',
                      isLookbookRoute
                        ? 'bg-[#C6B293] text-[#111111] font-semibold'
                        : 'text-white/75 hover:bg-white/10 hover:text-white',
                      staffProfile?.requiresPasswordReset && 'opacity-50 pointer-events-none'
                    )}
                  >
                    <BookOpen
                      className={cn('size-4 shrink-0', isLookbookRoute ? 'text-[#111111]' : 'text-[#C6B293]')}
                    />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right" className="bg-[#111111] text-white border-white/15 text-xs">
                  Studio Lookbook
                </TooltipContent>
              </Tooltip>
            ) : (
              <div>
                <button
                  type="button"
                  onClick={() => setLookbookExpanded((prev) => !prev)}
                  aria-expanded={lookbookExpanded}
                  className={cn(
                    'w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293]',
                    isLookbookRoute
                      ? 'bg-white/10 text-white font-semibold'
                      : 'text-white/75 hover:bg-white/10 hover:text-white'
                  )}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <BookOpen className="size-4 shrink-0 text-[#C6B293]" />
                    <span className="truncate">Studio Lookbook</span>
                  </span>
                  <ChevronDown
                    className={cn(
                      'size-3.5 text-white/55 transition-transform duration-200',
                      lookbookExpanded && 'rotate-180'
                    )}
                  />
                </button>

                <div
                  className={cn(
                    'grid transition-all duration-200 ease-out overflow-hidden',
                    lookbookExpanded ? 'grid-rows-[1fr] opacity-100 mt-1' : 'grid-rows-[0fr] opacity-0'
                  )}
                >
                  <div className="min-h-0 space-y-0.5 pl-4 border-l border-white/10 ml-5">
                    {LOOKBOOK_SUB_LINKS.map((sub) => {
                      const SubIcon = sub.icon;
                      const isSubActive = pathname === sub.href;
                      return (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          onClick={onNavigate}
                          aria-current={isSubActive ? 'page' : undefined}
                          className={cn(
                            'flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293]',
                            isSubActive
                              ? 'bg-[#C6B293] text-[#111111] font-semibold'
                              : 'text-white/70 hover:bg-white/10 hover:text-white',
                            staffProfile?.requiresPasswordReset && 'opacity-50 pointer-events-none'
                          )}
                        >
                          <SubIcon
                            className={cn(
                              'size-3.5 shrink-0',
                              isSubActive ? 'text-[#111111]' : 'text-[#C6B293]'
                            )}
                          />
                          <span className="truncate">{sub.name}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </nav>

      {/* Footer User Card */}
      <div className="p-3 border-t border-white/10 bg-[#191919] space-y-2 shrink-0">
        {!isCompact ? (
          <div className="flex items-center gap-2.5 p-2 rounded-xl bg-white/5 border border-white/10">
            <div className="size-8 rounded-lg bg-[#C6B293]/20 text-[#C6B293] flex items-center justify-center font-bold text-xs shrink-0">
              {user.email?.[0]?.toUpperCase() || <User className="size-4" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-white truncate">
                {staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'Master Admin'}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-[#C6B293] font-medium">
                {role}
              </p>
            </div>
          </div>
        ) : null}

        <Button
          variant="ghost"
          onClick={handleLogout}
          aria-label="Sign Out"
          className={cn(
            'text-white/65 hover:text-red-400 hover:bg-red-500/10 text-xs h-9',
            isCompact ? 'w-10 mx-auto px-0 justify-center' : 'w-full justify-start px-3'
          )}
        >
          <LogOut className={cn('size-4', !isCompact && 'mr-2.5')} />
          {!isCompact && 'Sign Out'}
        </Button>
      </div>
    </div>
  );

  return (
    <TooltipProvider delayDuration={150}>
      <AdminDataProvider>
        <div className="flex h-screen print:h-auto overflow-hidden print:overflow-visible bg-[#F5F5F3] text-[#111111]">
          {/* Persistent Desktop / Tablet Sidebar */}
          <aside
            className={cn(
              'hidden md:flex flex-col no-print shrink-0 border-r border-[#111111]/10 transition-[width] duration-200 ease-out overflow-hidden',
              collapsed ? 'w-[68px]' : 'w-64'
            )}
          >
            {renderSidebarNav(collapsed)}
          </aside>

          {/* Persistent Workspace Column */}
          <div className="flex-1 flex flex-col min-w-0 print:block print:w-full">
            {/* Persistent TopNavbar */}
            <header className="h-16 bg-white border-b border-[#111111]/10 px-4 sm:px-6 flex items-center justify-between gap-4 no-print shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                {/* Mobile Slide-In Drawer Trigger */}
                <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
                  <SheetTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Open admin navigation"
                      className="md:hidden h-9 w-9 text-[#111111]"
                    >
                      <Menu className="size-5" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="left" className="p-0 w-64 border-none">
                    <SheetHeader className="sr-only">
                      <SheetTitle>Admin Navigation</SheetTitle>
                    </SheetHeader>
                    {renderSidebarNav(false, () => setIsMobileMenuOpen(false))}
                  </SheetContent>
                </Sheet>

                {/* Desktop Collapse Toggle */}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={toggleCollapsed}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  className="hidden md:inline-flex h-9 w-9 text-[#292929] hover:bg-[#F5F5F3]"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="size-4" />
                  ) : (
                    <PanelLeftClose className="size-4" />
                  )}
                </Button>

                <div className="min-w-0">
                  <h2 className="text-sm font-bold text-[#111111] truncate">{pageTitle}</h2>
                  <p className="text-[11px] text-[#292929]/55 hidden sm:block">{todayLabel}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                <Badge variant="outline" className="hidden sm:inline-flex text-[10px] font-semibold">
                  {role}
                </Badge>
                {permissions.canAccessPOS && pathname !== '/pos' && (
                  <Button
                    asChild
                    size="sm"
                    className="h-8 rounded-full bg-[#111111] text-white hover:bg-[#292929] text-xs px-3.5"
                  >
                    <Link href="/pos">
                      <CreditCard className="size-3.5 mr-1.5" /> POS
                    </Link>
                  </Button>
                )}
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 rounded-full border-[#111111]/15 text-xs px-3"
                >
                  <Link href="/" target="_blank" className="inline-flex items-center gap-1.5">
                    <span className="hidden sm:inline">Storefront</span>
                    <ExternalLink className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </header>

            {/* Animated Child Content Outlet ONLY */}
            <main className="flex-1 overflow-y-auto print:overflow-visible p-4 sm:p-6 lg:p-8 print:p-0">
              <PageTransition key={pathname}>{children}</PageTransition>
            </main>
          </div>

          {/* Mandatory First-Login Password Setup Dialog */}
          <Dialog open={Boolean(staffProfile?.requiresPasswordReset)}>
            <DialogContent className="sm:max-w-md [&>button]:hidden bg-white">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Lock className="size-5 text-[#9B8463]" /> Initialize Private Password
                </DialogTitle>
                <DialogDescription className="text-xs">
                  Replace your temporary staff password before continuing.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">New Password</Label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Confirm Password</Label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  onClick={handleSetupPassword}
                  disabled={isUpdatingPass || !newPassword || newPassword !== confirmPassword}
                  className="w-full bg-[#111111] text-white"
                >
                  {isUpdatingPass ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                  Save Password
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </AdminDataProvider>
    </TooltipProvider>
  );
}
