"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  SearchIcon,
  Loader2,
  ImageIcon,
  ArrowLeft,
  Menu
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import { Product, ProductCategory } from '../types';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];

export default function CollectionsPage() {
  const db = useFirestore();
  
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [mounted, setMounted] = useState(false);
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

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
      <div className="flex h-screen w-screen items-center justify-center bg-background"><Loader2 className="size-6 animate-spin text-primary" /></div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <header className="px-6 lg:px-12 h-20 flex items-center border-b sticky top-0 bg-white/90 backdrop-blur-md z-50">
        <Link className="flex items-center gap-3" href="/">
          <div className="w-8 h-8 rounded bg-black flex items-center justify-center text-primary font-bold text-lg shrink-0">H</div>
          <span className="font-bold text-xs sm:text-base uppercase tracking-tight">HadriCo Catalog</span>
        </Link>
        <Link href="/" className="ml-auto text-[9px] sm:text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-black flex items-center gap-2">
          <ArrowLeft className="size-3" /> <span className="hidden sm:inline">Back to Home</span>
        </Link>
      </header>

      <main className="flex-1 pb-24">
        <section className="bg-muted/30 py-12 md:py-16 border-b">
          <div className="container px-6 mx-auto text-center space-y-4">
            <h1 className="text-2xl md:text-3xl font-bold uppercase tracking-tight">Product Catalog</h1>
            <p className="text-[8px] md:text-[10px] text-muted-foreground uppercase tracking-[0.3em]">Premium Selection • Lipa City</p>
          </div>
        </section>

        <section className="py-8 md:py-12">
          <div className="container px-6 mx-auto space-y-8 md:space-y-12">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
              {/* Category Filter - Desktop */}
              <div className="hidden lg:flex gap-2 w-full lg:w-auto overflow-x-auto pb-2 lg:pb-0 scrollbar-hide">
                <Button 
                  variant={activeCategory === 'All' ? 'default' : 'outline'} 
                  size="sm"
                  onClick={() => setActiveCategory('All')}
                  className="rounded px-6 uppercase text-[10px] font-bold tracking-widest"
                >
                  All
                </Button>
                {CATEGORIES.map(cat => (
                  <Button 
                    key={cat}
                    variant={activeCategory === cat ? 'default' : 'outline'} 
                    size="sm"
                    onClick={() => setActiveCategory(cat)}
                    className="rounded px-6 whitespace-nowrap uppercase text-[10px] font-bold tracking-widest"
                  >
                    {cat}
                  </Button>
                ))}
              </div>

              {/* Mobile Filter & Search Area */}
              <div className="flex w-full lg:w-auto items-center gap-3">
                <Sheet open={isMobileFiltersOpen} onOpenChange={setIsMobileFiltersOpen}>
                  <SheetTrigger asChild>
                    <Button variant="outline" size="icon" className="lg:hidden shrink-0 h-10 w-10">
                      <Menu className="size-4" />
                    </Button>
                  </SheetTrigger>
                  <SheetContent side="bottom" className="h-[60vh] bg-white rounded-t-3xl p-8">
                    <SheetHeader className="mb-8">
                      <SheetTitle className="text-left font-bold uppercase tracking-widest text-sm">Filter by Category</SheetTitle>
                    </SheetHeader>
                    <div className="grid grid-cols-2 gap-3">
                      <Button 
                        variant={activeCategory === 'All' ? 'default' : 'outline'} 
                        className="rounded uppercase text-[10px] font-bold h-12"
                        onClick={() => { setActiveCategory('All'); setIsMobileFiltersOpen(false); }}
                      >
                        All Pieces
                      </Button>
                      {CATEGORIES.map(cat => (
                        <Button 
                          key={cat}
                          variant={activeCategory === cat ? 'default' : 'outline'} 
                          className="rounded uppercase text-[10px] font-bold h-12"
                          onClick={() => { setActiveCategory(cat); setIsMobileFiltersOpen(false); }}
                        >
                          {cat}
                        </Button>
                      ))}
                    </div>
                  </SheetContent>
                </Sheet>

                <div className="relative w-full lg:w-80">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <input 
                    placeholder="Search piece..." 
                    className="w-full bg-white border rounded h-10 px-10 text-[10px] sm:text-xs focus:ring-1 focus:ring-primary/20 transition-all outline-none uppercase font-medium"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">Syncing Catalog...</p>
              </div>
            ) : filteredProducts && filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 md:gap-8">
                {filteredProducts.map((product) => {
                  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                  return (
                    <div key={product.id} className="flex flex-col gap-3 md:gap-4 group">
                      <div className="relative aspect-square rounded bg-muted overflow-hidden border shadow-sm">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-10 text-muted-foreground/20" /></div>
                        )}
                        <div className="absolute top-3 left-3 flex flex-col gap-1">
                          <Badge className="bg-black text-white text-[7px] md:text-[8px] uppercase tracking-widest rounded-sm border-none px-2 py-0.5">{product.category}</Badge>
                          {hasDiscount && <Badge className="bg-primary text-white text-[7px] md:text-[8px] uppercase tracking-widest rounded-sm border-none px-2 py-0.5">Sale</Badge>}
                        </div>
                        {product.stock <= 0 && (
                          <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-black">Out of Stock</span>
                          </div>
                        )}
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between items-start gap-3 px-1">
                          <h3 className="text-[10px] md:text-[11px] font-bold uppercase truncate min-w-0 flex-1">{product.name}</h3>
                          <div className="text-right shrink-0">
                            <span className={cn("font-bold text-xs", hasDiscount ? "text-primary" : "text-black")}>₱{product.price.toLocaleString()}</span>
                            {hasDiscount && <p className="text-[8px] md:text-[9px] text-muted-foreground line-through">₱{product.compareAtPrice?.toLocaleString()}</p>}
                          </div>
                        </div>
                        <p className="text-[8px] md:text-[9px] text-muted-foreground uppercase tracking-widest px-1">Size {product.size} • {product.color || 'Standard'}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-24 text-center space-y-4 border rounded border-dashed bg-muted/20 px-6">
                <ShoppingBag className="size-10 mx-auto text-muted-foreground/20" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">No matching pieces found</p>
                <Button variant="link" size="sm" onClick={() => {setActiveCategory('All'); setSearchQuery('');}} className="text-primary uppercase text-[9px] font-bold tracking-widest p-0 h-auto">Reset Filters</Button>
              </div>
            )}
          </div>
        </section>
      </main>

      <footer className="py-12 border-t border-border bg-black text-white text-center space-y-4 px-6">
        <div className="flex items-center justify-center gap-2">
          <div className="w-6 h-6 rounded bg-primary flex items-center justify-center text-black font-bold text-xs">H</div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em]">HadriCo Ph</p>
        </div>
        <p className="text-[8px] sm:text-[9px] text-muted-foreground uppercase tracking-widest">© 2024 HADRICO PH • LIPA CITY, BATANGAS</p>
      </footer>
    </div>
  );
}
