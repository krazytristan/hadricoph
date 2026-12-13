'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ChevronRight,
  Heart,
  LogOut,
  Menu,
  Minus,
  Package,
  Plus,
  Search,
  Shield,
  ShoppingBag,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { signOut } from 'firebase/auth';
import { collection, doc, query, where } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth, useCollection, useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { Product, StaffMember } from '@/app/types';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useOptionalStorefrontData } from '@/context/StorefrontDataContext';
import { useDebounce } from '@/hooks/use-debounce';
import { formatPHP } from '@/lib/format';
import { isProductVisible } from '@/lib/product-utils';
import { cn } from '@/lib/utils';

interface NavbarProps {
  variant?: 'overlay' | 'solid';
}

export function Navbar({ variant = 'solid' }: NavbarProps) {
  const router = useRouter();
  const auth = useAuth();
  const db = useFirestore();
  const { user } = useUser();
  const { settings } = useStoreSettings();
  const storefrontData = useOptionalStorefrontData();
  const {
    items,
    itemCount,
    subtotal,
    wishlistIds,
    isCartDrawerOpen,
    setIsCartDrawerOpen,
    updateQuantity,
    removeItem,
  } = useCart();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 150);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const userEmail = user?.email?.toLowerCase().trim();
  const staffRef = useMemoFirebase(
    () => (userEmail ? doc(db, 'staffMembers', userEmail) : null),
    [db, userEmail]
  );
  const { data: staffProfile } = useDoc<StaffMember>(staffRef);

  const isStaff = useMemo(() => {
    if (!userEmail) return false;
    if (userEmail === 'admin@hadrico.ph') return true;
    return Boolean(staffProfile && staffProfile.status === 'Active');
  }, [userEmail, staffProfile]);

  const productsQuery = useMemoFirebase(
    () =>
      isSearchOpen && !storefrontData
        ? query(
            collection(db, 'products'),
            where('isVisible', '==', true),
            where('status', '==', 'Active')
          )
        : null,
    [db, isSearchOpen, storefrontData]
  );
  const { data: fallbackSearchCatalog } = useCollection<Product>(productsQuery);

  const searchResults = useMemo(() => {
    const source = storefrontData?.visibleProducts || (fallbackSearchCatalog || []).filter(isProductVisible);
    if (!debouncedSearch.trim()) return [];
    const q = debouncedSearch.toLowerCase().trim();
    return source
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.color || '').toLowerCase().includes(q)
      )
      .slice(0, 6);
  }, [storefrontData?.visibleProducts, fallbackSearchCatalog, debouncedSearch]);

  const isTransparent = variant === 'overlay' && !isScrolled;
  const freeShippingRemaining = Math.max(
    0,
    (settings.freeShippingThreshold || 2500) - subtotal
  );

  const navLinks = [
    { name: 'Shop All', href: '/collections' },
    { name: 'Lookbook', href: '/lookbook' },
    { name: 'New Arrivals', href: '/collections?filter=new' },
    { name: 'Best Sellers', href: '/collections?filter=bestseller' },
    { name: 'Track Order', href: '/orders' },
  ];

  const handleLogout = async () => {
    await signOut(auth);
    router.push('/');
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setIsSearchOpen(false);
    router.push(`/collections?q=${encodeURIComponent(searchTerm.trim())}`);
  };

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 z-50 transition-all duration-300',
          isTransparent
            ? 'bg-gradient-to-b from-[#111111]/70 to-transparent text-white h-20'
            : 'bg-white/95 backdrop-blur-md text-[#111111] border-b border-[#111111]/10 h-16 shadow-sm'
        )}
      >
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-6 lg:px-10 flex items-center justify-between gap-2 sm:gap-4">
          {/* Mobile menu trigger */}
          <div className="flex items-center gap-2 lg:hidden">
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open menu"
                  className={cn(
                    'h-10 w-10',
                    isTransparent ? 'text-white hover:bg-white/10' : 'text-[#111111] hover:bg-[#F5F5F3]'
                  )}
                >
                  <Menu className="size-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[85vw] sm:max-w-sm bg-white p-0 border-r border-[#111111]/10">
                <SheetHeader className="p-6 border-b border-[#111111]/10">
                  <SheetTitle className="text-left text-sm font-bold uppercase tracking-[0.25em] text-[#111111]">
                    {settings.storeName}
                  </SheetTitle>
                </SheetHeader>
                <div className="flex flex-col p-6 gap-5">
                  {navLinks.map((link) => (
                    <Link
                      key={link.name}
                      href={link.href}
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="text-lg font-semibold tracking-tight text-[#111111] flex items-center justify-between py-2 border-b border-[#F5F5F3]"
                    >
                      {link.name}
                      <ChevronRight className="size-4 text-[#292929]/50" />
                    </Link>
                  ))}
                  <div className="pt-2 space-y-3">
                    {user ? (
                      <>
                        <Link
                          href="/account"
                          onClick={() => setIsMobileMenuOpen(false)}
                          className="flex items-center gap-3 text-sm font-medium text-[#111111] py-2"
                        >
                          <User className="size-4" /> My Account ({user.email})
                        </Link>
                        {isStaff && (
                          <Link
                            href="/dashboard"
                            onClick={() => setIsMobileMenuOpen(false)}
                            className="flex items-center gap-3 text-sm font-medium text-[#9B8463] py-2"
                          >
                            <Shield className="size-4" /> Admin & POS Portal
                          </Link>
                        )}
                        <button
                          onClick={() => {
                            setIsMobileMenuOpen(false);
                            handleLogout();
                          }}
                          className="flex items-center gap-3 text-sm font-medium text-red-600 py-2"
                        >
                          <LogOut className="size-4" /> Sign Out
                        </button>
                      </>
                    ) : (
                      <div className="grid grid-cols-2 gap-3 pt-2">
                        <Button asChild variant="outline" className="border-[#111111] text-[#111111]">
                          <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>
                            Sign In
                          </Link>
                        </Button>
                        <Button asChild className="bg-[#111111] text-white">
                          <Link href="/register" onClick={() => setIsMobileMenuOpen(false)}>
                            Join
                          </Link>
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>

          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2 sm:gap-3 shrink-0">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.storeName}
                className="h-8 w-8 sm:h-9 sm:w-9 rounded object-cover border border-black/10"
              />
            ) : (
              <div
                className={cn(
                  'w-8 h-8 sm:w-9 sm:h-9 rounded flex items-center justify-center font-bold text-base sm:text-lg transition-colors',
                  isTransparent ? 'bg-[#C6B293] text-[#111111]' : 'bg-[#111111] text-[#C6B293]'
                )}
              >
                H
              </div>
            )}
            <div className="flex flex-col">
              <span className="font-bold text-xs sm:text-sm tracking-[0.16em] sm:tracking-[0.18em] uppercase leading-none">
                HADRICO
              </span>
              <span
                className={cn(
                  'hidden sm:block text-[9px] uppercase tracking-[0.26em] mt-1 font-medium',
                  isTransparent ? 'text-white/70' : 'text-[#292929]/60'
                )}
              >
                Clothing Ph
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-10">
            {navLinks.map((link) => (
              <Link
                key={link.name}
                href={link.href}
                className={cn(
                  'text-[11px] font-semibold uppercase tracking-[0.2em] transition-colors relative group py-1',
                  isTransparent
                    ? 'text-white/90 hover:text-[#C6B293]'
                    : 'text-[#292929] hover:text-[#111111]'
                )}
              >
                {link.name}
                <span className="absolute bottom-0 left-0 w-0 h-[1.5px] bg-[#C6B293] transition-all duration-300 group-hover:w-full" />
              </Link>
            ))}
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search products"
              onClick={() => setIsSearchOpen(true)}
              className={cn(
                'h-9 w-9 sm:h-10 sm:w-10',
                isTransparent ? 'text-white hover:bg-white/10' : 'text-[#111111] hover:bg-[#F5F5F3]'
              )}
            >
              <Search className="size-4" />
            </Button>

            <Link
              href="/account?tab=wishlist"
              aria-label="Wishlist"
              className={cn(
                'relative hidden sm:inline-flex items-center justify-center h-10 w-10 rounded-md transition-colors',
                isTransparent ? 'text-white hover:bg-white/10' : 'text-[#111111] hover:bg-[#F5F5F3]'
              )}
            >
              <Heart className="size-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1.5 right-1.5 size-4 rounded-full bg-[#C6B293] text-[#111111] text-[9px] font-bold flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {user ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Account menu"
                    className={cn(
                      'h-10 w-10',
                      isTransparent ? 'text-white hover:bg-white/10' : 'text-[#111111] hover:bg-[#F5F5F3]'
                    )}
                  >
                    <User className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-white border border-[#111111]/10 shadow-xl">
                  <DropdownMenuLabel className="text-xs font-normal">
                    <p className="font-semibold text-[#111111] truncate">{user.email}</p>
                    <p className="text-[10px] uppercase tracking-widest text-[#9B8463] mt-0.5">
                      {isStaff ? staffProfile?.role || 'Staff' : 'Customer Member'}
                    </p>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="cursor-pointer text-xs">
                    <Link href="/account">My Account & Wishlist</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer text-xs">
                    <Link href="/orders">My Orders & Tracking</Link>
                  </DropdownMenuItem>
                  {isStaff && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem asChild className="cursor-pointer text-xs font-semibold text-[#111111]">
                        <Link href="/dashboard">Admin Dashboard</Link>
                      </DropdownMenuItem>
                      <DropdownMenuItem asChild className="cursor-pointer text-xs font-semibold text-[#111111]">
                        <Link href="/pos">Open POS Terminal</Link>
                      </DropdownMenuItem>
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="cursor-pointer text-xs text-red-600">
                    Sign Out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <Link
                href="/login"
                aria-label="Sign In"
                className={cn(
                  'inline-flex items-center justify-center h-10 w-10 rounded-md transition-colors',
                  isTransparent ? 'text-white hover:bg-white/10' : 'text-[#111111] hover:bg-[#F5F5F3]'
                )}
              >
                <User className="size-4" />
              </Link>
            )}

            {/* Cart Drawer Trigger */}
            <Button
              onClick={() => setIsCartDrawerOpen(true)}
              size="sm"
              className={cn(
                'relative rounded-full h-9 px-3 sm:px-4 text-[11px] font-semibold uppercase tracking-[0.16em] transition-all shrink-0',
                isTransparent
                  ? 'bg-white text-[#111111] hover:bg-[#C6B293]'
                  : 'bg-[#111111] text-white hover:bg-[#292929]'
              )}
            >
              <ShoppingBag className="size-3.5 sm:mr-2" />
              <span className="hidden sm:inline">Bag</span>
              <span className="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-[#C6B293] text-[#111111] text-[10px] font-bold">
                {itemCount}
              </span>
            </Button>
          </div>
        </div>
      </header>

      {/* Search Modal */}
      <Dialog open={isSearchOpen} onOpenChange={setIsSearchOpen}>
        <DialogContent className="sm:max-w-2xl bg-white p-6 border border-[#111111]/10">
          <DialogHeader>
            <DialogTitle className="text-xs font-bold uppercase tracking-[0.25em] text-[#292929]">
              Search Catalog
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSearchSubmit} className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/50" />
              <Input
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search tees, trousers, SKU, or color..."
                className="pl-10 h-11 bg-[#F5F5F3] border-none text-sm"
              />
            </div>
            <Button type="submit" className="h-11 px-6 bg-[#111111] text-white hover:bg-[#292929]">
              Search
            </Button>
          </form>

          {searchTerm.trim() && (
            <div className="mt-4 space-y-2 max-h-80 overflow-y-auto">
              {searchResults.length > 0 ? (
                searchResults.map((p) => (
                  <Link
                    key={p.id}
                    href={`/products/${p.id}`}
                    onClick={() => setIsSearchOpen(false)}
                    className="flex items-center gap-4 p-2.5 rounded-lg hover:bg-[#F5F5F3] transition-colors"
                  >
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="size-14 rounded object-cover bg-[#F5F5F3] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#111111] truncate">{p.name}</p>
                      <p className="text-xs text-[#292929]/60">
                        {p.category} {p.sku ? `· ${p.sku}` : ''}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold text-[#111111]">{formatPHP(p.price)}</p>
                      {p.stock <= 0 && (
                        <Badge variant="secondary" className="text-[10px]">
                          Sold Out
                        </Badge>
                      )}
                    </div>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-center py-8 text-[#292929]/60">
                  No pieces match &ldquo;{searchTerm}&rdquo;.
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Slide-out Shopping Bag Drawer */}
      <Sheet open={isCartDrawerOpen} onOpenChange={setIsCartDrawerOpen}>
        <SheetContent side="right" className="w-full sm:max-w-md bg-white p-0 flex flex-col border-l border-[#111111]/10">
          <SheetHeader className="p-6 border-b border-[#111111]/10 flex flex-row items-center justify-between space-y-0">
            <SheetTitle className="text-sm font-bold uppercase tracking-[0.2em] text-[#111111]">
              Shopping Bag ({itemCount})
            </SheetTitle>
          </SheetHeader>

          {items.length > 0 && (
            <div className="px-6 py-3 bg-[#F5F5F3] text-xs text-[#292929] border-b border-[#111111]/5">
              {freeShippingRemaining === 0 ? (
                <p className="font-medium text-[#111111]">
                  You&apos;ve unlocked complimentary standard shipping.
                </p>
              ) : (
                <p>
                  Add <span className="font-semibold">{formatPHP(freeShippingRemaining)}</span> more for complimentary standard shipping.
                </p>
              )}
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-16 space-y-4">
                <div className="size-16 rounded-full bg-[#F5F5F3] flex items-center justify-center">
                  <ShoppingBag className="size-7 text-[#292929]/40" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#111111]">Your bag is empty</p>
                  <p className="text-xs text-[#292929]/60">
                    Explore our contemporary essentials to begin.
                  </p>
                </div>
                <Button
                  asChild
                  onClick={() => setIsCartDrawerOpen(false)}
                  className="bg-[#111111] text-white hover:bg-[#292929] rounded-full px-6"
                >
                  <Link href="/collections">Shop Collection</Link>
                </Button>
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.cartItemId}
                  className="flex gap-4 pb-5 border-b border-[#F5F5F3] last:border-none"
                >
                  <Link
                    href={`/products/${item.productId}`}
                    onClick={() => setIsCartDrawerOpen(false)}
                    className="w-20 h-24 rounded-lg overflow-hidden bg-[#F5F5F3] shrink-0"
                  >
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </Link>
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div className="flex justify-between gap-2">
                      <div>
                        <Link
                          href={`/products/${item.productId}`}
                          onClick={() => setIsCartDrawerOpen(false)}
                          className="text-xs font-semibold text-[#111111] hover:underline line-clamp-1"
                        >
                          {item.name}
                        </Link>
                        <p className="text-[11px] text-[#292929]/60 mt-0.5">
                          Size {item.size}
                          {item.color ? ` · ${item.color}` : ''}
                        </p>
                      </div>
                      <button
                        onClick={() => removeItem(item.cartItemId)}
                        aria-label="Remove item"
                        className="text-[#292929]/40 hover:text-red-600 transition-colors"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between mt-3">
                      <div className="flex items-center border border-[#111111]/15 rounded-full">
                        <button
                          onClick={() => updateQuantity(item.cartItemId, item.quantity - 1)}
                          className="size-7 flex items-center justify-center text-[#111111] hover:bg-[#F5F5F3] rounded-l-full"
                        >
                          <Minus className="size-3" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.cartItemId, item.quantity + 1)}
                          disabled={item.quantity >= item.stock}
                          className="size-7 flex items-center justify-center text-[#111111] hover:bg-[#F5F5F3] rounded-r-full disabled:opacity-30"
                        >
                          <Plus className="size-3" />
                        </button>
                      </div>
                      <span className="text-xs font-bold text-[#111111]">
                        {formatPHP(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {items.length > 0 && (
            <div className="p-6 border-t border-[#111111]/10 bg-[#F5F5F3]/50 space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-[#292929]/70 font-medium">Subtotal</span>
                <span className="text-lg font-bold text-[#111111]">{formatPHP(subtotal)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  asChild
                  variant="outline"
                  onClick={() => setIsCartDrawerOpen(false)}
                  className="h-11 border-[#111111] text-[#111111] rounded-full text-xs uppercase tracking-widest font-semibold"
                >
                  <Link href="/cart">View Bag</Link>
                </Button>
                <Button
                  asChild
                  onClick={() => setIsCartDrawerOpen(false)}
                  className="h-11 bg-[#111111] text-white hover:bg-[#292929] rounded-full text-xs uppercase tracking-widest font-semibold"
                >
                  <Link href="/checkout" className="flex items-center gap-1.5">
                    Checkout <ArrowRight className="size-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>
    </>
  );
}
