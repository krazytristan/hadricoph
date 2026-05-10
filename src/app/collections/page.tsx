"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  SearchIcon,
  Loader2,
  LayoutDashboard,
  LogIn,
  ImageIcon
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { Product, ProductCategory, StaffMember } from '../types';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];

export default function CollectionsPage() {
  const db = useFirestore();
  const { user } = useUser();
  
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Check user role
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);
  const isStaff = !!staffProfile || user?.email?.toLowerCase() === 'admin@hadrico.ph';

  const productsQuery = useMemoFirebase(() => {
    return collection(db, 'products');
  }, [db]);

  const { data: products, isLoading } = useCollection<Product>(productsQuery);

  const filteredProducts = products?.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          p.sku?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  if (!mounted) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Navigation */}
      <header className="px-6 lg:px-12 h-20 flex items-center border-b border-white/5 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <Link className="flex items-center justify-center gap-3" href="/">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl shadow-[0_0_20px_rgba(212,175,55,0.2)]">
            H
          </div>
          <div className="flex flex-col">
            <span className="font-headline font-bold text-xl tracking-tight text-white leading-none">HadriCo</span>
            <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-1">Boutique Ph</span>
          </div>
        </Link>
        <nav className="ml-auto flex gap-4 items-center">
          {user && isStaff ? (
            <Button asChild variant="ghost" className="text-white hover:text-primary text-xs font-bold uppercase tracking-widest flex gap-2">
              <Link href="/dashboard"><LayoutDashboard className="size-3" /> <span className="hidden sm:inline">Management</span></Link>
            </Button>
          ) : (
            <Button asChild className="bg-primary text-black font-bold text-xs uppercase tracking-widest px-4 sm:px-6 h-10 rounded-full shadow-[0_4px_20px_rgba(212,175,55,0.2)]">
              <Link href="/login"><LogIn className="size-3 mr-2" /> <span className="hidden sm:inline">Staff Portal</span><span className="sm:hidden">Staff</span></Link>
            </Button>
          )}
        </nav>
      </header>

      <main className="flex-1">
        {/* Banner Section */}
        <section className="relative w-full py-16 md:py-24 flex items-center justify-center overflow-hidden border-b border-white/5">
          <div className="absolute inset-0 z-0">
            <img
              alt="HadriCo Editorial"
              className="object-cover w-full h-full opacity-20 grayscale"
              src="https://picsum.photos/seed/hadr-col-banner/1920/600"
              data-ai-hint="fashion studio"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-4">
            <h1 className="text-3xl md:text-6xl font-bold tracking-tighter text-white font-headline uppercase leading-none">
              The <span className="text-primary">Boutique</span> Catalog
            </h1>
            <p className="max-w-[600px] mx-auto text-muted-foreground font-medium text-[10px] md:text-sm uppercase tracking-[0.3em] leading-relaxed">
              Premium Minimalist Essentials • Lipa City Ph
            </p>
          </div>
        </section>

        {/* Browser Section */}
        <section className="w-full py-8 md:py-24">
          <div className="container px-6 mx-auto">
            {/* Toolbar */}
            <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-12">
              <div className="flex gap-2 w-full lg:w-auto overflow-x-auto pb-4 lg:pb-0 scrollbar-hide">
                <Button 
                  variant={activeCategory === 'All' ? 'default' : 'outline'} 
                  size="sm"
                  onClick={() => setActiveCategory('All')}
                  className="rounded-full h-10 px-6 border-white/10 uppercase text-[10px] font-bold tracking-widest"
                >
                  All Items
                </Button>
                {CATEGORIES.map(cat => (
                  <Button 
                    key={cat}
                    variant={activeCategory === cat ? 'default' : 'outline'} 
                    size="sm"
                    onClick={() => setActiveCategory(cat)}
                    className="rounded-full h-10 px-6 border-white/10 whitespace-nowrap uppercase text-[10px] font-bold tracking-widest"
                  >
                    {cat}
                  </Button>
                ))}
              </div>

              <div className="relative w-full lg:w-96">
                <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <input 
                  placeholder="Search artisanal pieces..." 
                  className="w-full bg-card border border-white/5 rounded-full px-12 h-12 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary/20 transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-32 md:py-48 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Boutique Database...</p>
              </div>
            ) : filteredProducts && filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8">
                {filteredProducts.map((product) => {
                  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                  return (
                    <div key={product.id} className="group flex flex-col gap-6 bg-card/30 rounded-3xl p-4 border border-white/5 hover:border-primary/20 transition-all duration-500 hover:shadow-2xl">
                      <div className="relative aspect-square rounded-2xl overflow-hidden bg-secondary flex items-center justify-center">
                        {product.imageUrl ? (
                          <img 
                            src={product.imageUrl} 
                            alt={product.name} 
                            className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
                            data-ai-hint="fashion apparel"
                          />
                        ) : (
                          <ImageIcon className="size-12 text-white/5" />
                        )}
                        <div className="absolute top-4 left-4 flex flex-col gap-2">
                          <Badge className="bg-primary text-black font-bold text-[9px] uppercase tracking-widest rounded-md border-none px-2.5 py-1">
                            {product.category}
                          </Badge>
                          {hasDiscount && (
                            <Badge className="bg-red-600 text-white font-bold text-[9px] uppercase tracking-widest rounded-md border-none px-2.5 py-1">
                              Sale
                            </Badge>
                          )}
                        </div>
                        {product.stock <= 0 && (
                          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center">
                            <span className="text-[10px] font-bold text-white uppercase tracking-[0.3em]">Sold Out</span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-1 px-2 pb-2">
                        <div className="flex justify-between items-start gap-4">
                          <h3 className="text-base font-bold text-white font-headline tracking-tight group-hover:text-primary transition-colors truncate uppercase">
                            {product.name}
                          </h3>
                          <div className="flex flex-col items-end">
                            <span className={cn("font-bold text-base font-headline tracking-tighter whitespace-nowrap", hasDiscount ? "text-primary" : "text-white")}>
                              ₱{product.price.toLocaleString()}
                            </span>
                            {hasDiscount && (
                              <span className="text-[10px] text-muted-foreground line-through opacity-50">
                                ₱{product.compareAtPrice?.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">
                           Size {product.size} {product.color ? `• ${product.color}` : ''}
                        </p>
                        <div className="pt-4 flex items-center justify-between">
                           <span className={product.stock > 0 ? "text-[9px] text-emerald-500 font-bold uppercase tracking-tighter" : "text-[9px] text-destructive font-bold uppercase tracking-tighter"}>
                             {product.stock > 0 ? `In Stock (${product.stock})` : "Archived Piece"}
                           </span>
                           <Badge variant="outline" className="h-8 border-primary/20 text-[9px] uppercase font-bold text-primary px-3 rounded-full">
                             Studio Piece
                           </Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-24 md:py-48 text-center space-y-6 bg-white/[0.02] rounded-3xl border border-dashed border-white/10 px-6">
                <ShoppingBag className="size-12 mx-auto text-muted-foreground opacity-20" />
                <div className="space-y-2">
                  <p className="text-white font-bold font-headline uppercase tracking-widest">No Pieces Found</p>
                  <p className="text-xs text-muted-foreground">Adjust your filters or try a different search term.</p>
                </div>
                <Button variant="outline" onClick={() => {setActiveCategory('All'); setSearchQuery('');}} className="mt-4 rounded-full border-white/10 text-white text-[10px] uppercase font-bold px-8 h-10 tracking-widest">
                  Reset Browsing
                </Button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer Minimal */}
      <footer className="border-t border-white/5 py-12 bg-background">
        <div className="container px-6 mx-auto flex flex-col md:flex-row justify-between items-center gap-8 text-center md:text-left">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-base">H</div>
            <div className="flex flex-col">
              <span className="text-xs font-bold text-white uppercase tracking-widest">HadriCo Ph</span>
              <span className="text-[8px] text-muted-foreground font-bold uppercase">61 A.Mabini St. Brgy 5, Lipa City</span>
            </div>
          </div>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-40">
            © 2024 HADRICO CLOTHING SHOP • LIPA CITY PH
          </p>
          <div className="flex gap-6">
             <a href="https://vt.tiktok.com/ZS9cmR9oW/?page=TikTokShop" target="_blank" rel="noopener noreferrer" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors">TikTok Shop</a>
             <Link href="/login" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors">Portal Access</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
