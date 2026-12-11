"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  User, 
  Menu, 
  X,
  Search,
  ChevronRight,
  LogOut
} from 'lucide-react';
import { useUser, useAuth } from '@/firebase';
import { signOut } from 'firebase/auth';
import { cn } from '@/lib/utils';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function Navbar() {
  const pathname = usePathname();
  const { user } = useUser();
  const auth = useAuth();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { name: 'Collections', href: '/collections' },
    { name: 'New Arrivals', href: '/collections?sort=newest' },
    { name: 'Best Sellers', href: '/collections?sort=popular' },
  ];

  const handleLogout = async () => {
    await signOut(auth);
  };

  return (
    <header 
      className={cn(
        "fixed top-0 left-0 right-0 z-[100] transition-all duration-500 h-20 flex items-center px-6 lg:px-12",
        isScrolled 
          ? "bg-white/90 backdrop-blur-xl border-b border-black/5 h-16 shadow-sm" 
          : "bg-transparent text-white"
      )}
    >
      <div className="container mx-auto flex items-center justify-between">
        {/* Mobile Menu Trigger */}
        <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="lg:hidden h-10 w-10">
              <Menu className="size-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[85vw] sm:max-w-sm bg-white p-0 border-none">
            <SheetHeader className="p-8 border-b">
              <SheetTitle className="text-left font-bold uppercase tracking-widest text-lg">Menu</SheetTitle>
            </SheetHeader>
            <div className="flex flex-col p-8 gap-8">
               {navLinks.map((link) => (
                 <Link 
                   key={link.name} 
                   href={link.href}
                   onClick={() => setIsMobileMenuOpen(false)}
                   className="text-2xl font-bold uppercase tracking-tighter flex items-center justify-between group"
                 >
                   {link.name} <ChevronRight className="size-5 opacity-0 group-hover:opacity-100 transition-all" />
                 </Link>
               ))}
               <div className="h-px bg-black/5 my-4" />
               <Link href="/login" className="text-sm font-bold uppercase tracking-widest flex items-center gap-4">
                 <User className="size-4" /> {user ? 'My Portal' : 'Member Login'}
               </Link>
            </div>
          </SheetContent>
        </Sheet>

        {/* Logo */}
        <Link href="/" className="flex items-center gap-3">
          <div className={cn(
            "w-10 h-10 rounded flex items-center justify-center font-bold text-xl transition-all shadow-xl",
            isScrolled ? "bg-black text-primary" : "bg-primary text-black"
          )}>H</div>
          <div className="flex flex-col">
            <span className={cn(
              "font-bold text-sm tracking-tight uppercase leading-none",
              isScrolled ? "text-black" : "text-white"
            )}>HadriCo Ph</span>
            <span className={cn(
              "text-[8px] uppercase tracking-widest mt-1 font-bold",
              isScrolled ? "text-muted-foreground" : "text-white/60"
            )}>Artisanal Studio</span>
          </div>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-12">
           {navLinks.map((link) => (
             <Link 
               key={link.name} 
               href={link.href}
               className={cn(
                 "text-[10px] font-bold uppercase tracking-[0.25em] transition-all relative group",
                 isScrolled ? "text-black hover:text-primary" : "text-white/80 hover:text-white"
               )}
             >
               {link.name}
               <span className="absolute -bottom-1 left-0 w-0 h-[1.5px] bg-primary transition-all duration-500 group-hover:w-full" />
             </Link>
           ))}
        </nav>

        {/* Icons */}
        <div className="flex items-center gap-3 sm:gap-6">
          <Button variant="ghost" size="icon" className={cn("h-10 w-10 hover:bg-black/5", isScrolled ? "text-black" : "text-white")}>
            <Search className="size-5" />
          </Button>
          
          <div className="h-4 w-px bg-current opacity-20 hidden sm:block" />

          {user ? (
            <Link href="/dashboard" title="Admin Portal">
               <Button variant="ghost" size="icon" className={cn("h-10 w-10 hover:bg-black/5", isScrolled ? "text-black" : "text-white")}>
                 <User className="size-5" />
               </Button>
            </Link>
          ) : (
            <Link href="/login">
               <Button variant="ghost" size="icon" className={cn("h-10 w-10 hover:bg-black/5", isScrolled ? "text-black" : "text-white")}>
                 <User className="size-5" />
               </Button>
            </Link>
          )}

          <Button asChild size="sm" className={cn(
            "rounded-full font-bold uppercase tracking-widest px-6 h-10 border-none transition-all",
            isScrolled ? "bg-black text-white hover:bg-primary hover:text-black" : "bg-white text-black hover:bg-primary hover:text-black"
          )}>
            <Link href="/collections" className="flex items-center gap-2">
               <ShoppingBag className="size-4" />
               <span className="hidden sm:inline">Shop</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
