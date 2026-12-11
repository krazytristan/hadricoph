"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  SearchIcon,
  Loader2,
  ImageIcon,
  ArrowLeft,
  Menu,
  Filter,
  ArrowUpDown,
  Sparkles,
  Plus
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, orderBy, where } from 'firebase/firestore';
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
import { Navbar } from '@/components/layout/Navbar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];

type SortOption = 'newest' | 'price-low' | 'price-high' | 'popular';

export default function CollectionsPage() {
  const db = useFirestore();
  const searchParams = useSearchParams();
  
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>(
    (searchParams.get('category') as ProductCategory) || 'All'
  );
  const [sort, setSort] = useState<SortOption>(
    (searchParams.get('sort') as SortOption) || 'newest'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const cat = searchParams.get('category');
    if (cat && CATEGORIES.includes(cat as ProductCategory)) {
      setActiveCategory(cat as ProductCategory);
    }
  }, [searchParams]);

  const productsQuery = useMemoFirebase(() => {
    return collection(db, 'products');
  }, [db]);

  const { data: products, isLoading } = useCollection<Product>(productsQuery);

  const filteredProducts = useMemo(() => {
    if (!products) return [];
    
    let result = products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            p.sku?.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
      return matchesSearch && matchesCategory;
    });

    if (sort === 'price-low') result.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') result.sort((a, b) => b.price - a.price);
    if (sort === 'popular') result.sort((a, b) => (b.bestSeller ? 1 : 0) - (a.bestSeller ? 1 : 0));
    if (sort === 'newest') result.sort((a, b) => (b.newArrival ? 1 : 0) - (a.newArrival ? 1 : 0));

    return result;
  }, [products, searchQuery, activeCategory, sort]);

  if (!mounted) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background"><Loader2 className="size-6 animate-spin text-primary" /></div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <Navbar />

      <main className="flex-1 pt-24 pb-24">
        <section className="bg-black py-20 mb-12">
          <div className="container px-6 mx-auto text-center space-y-6">
            <Badge variant="outline" className="border-primary/30 text-primary uppercase text-[8px] tracking-[0.6em] px-6 py-1 rounded-none">The Permanent Collection</Badge>
            <h1 className="text-4xl md:text-6xl font-bold uppercase tracking-tighter text-white">Boutique <br />Catalog</h1>
            <p className="text-[10px] text-white/40 uppercase tracking-[0.4em] max-w-sm mx-auto leading-loose">Curated Minimalism • Artisanal Integrity • Lipa City Studio</p>
          </div>
        </section>

        <section className="container px-6 mx-auto space-y-12">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-8 border-b pb-8">
             <div className="flex items-center gap-8 w-full lg:w-auto overflow-x-auto scrollbar-hide pb-4 lg:pb-0">
                <button 
                  onClick={() => setActiveCategory('All')}
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-widest whitespace-nowrap transition-all",
                    activeCategory === 'All' ? "text-primary border-b-2 border-primary pb-1" : "text-muted-foreground hover:text-black"
                  )}
                >
                  All Fragments
                </button>
                {CATEGORIES.map(cat => (
                  <button 
                    key={cat}
                    onClick={() => setActiveCategory(cat)}
                    className={cn(
                      "text-[10px] font-bold uppercase tracking-widest whitespace-nowrap transition-all",
                      activeCategory === cat ? "text-primary border-b-2 border-primary pb-1" : "text-muted-foreground hover:text-black"
                    )}
                  >
                    {cat}
                  </button>
                ))}
             </div>

             <div className="flex w-full lg:w-auto items-center gap-4">
                <div className="relative flex-1 lg:w-80 group">
                   <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground transition-colors group-focus-within:text-primary" />
                   <input 
                      placeholder="SEARCH THE LEDGER..." 
                      className="w-full bg-muted/20 border-none h-12 pl-12 pr-6 text-[10px] font-bold uppercase tracking-widest focus:ring-1 focus:ring-primary/20 transition-all outline-none"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                   />
                </div>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="h-12 rounded-none px-6 text-[10px] font-bold uppercase tracking-widest border-black/5 gap-3">
                       <ArrowUpDown className="size-3.5" /> 
                       <span className="hidden sm:inline">Sort: {sort.replace('-', ' ')}</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="rounded-none border-none shadow-2xl p-2 min-w-[180px]">
                     <DropdownMenuItem onClick={() => setSort('newest')} className="text-[10px] font-bold uppercase py-3 cursor-pointer">Newest Arrivals</DropdownMenuItem>
                     <DropdownMenuItem onClick={() => setSort('popular')} className="text-[10px] font-bold uppercase py-3 cursor-pointer">Best Sellers</DropdownMenuItem>
                     <DropdownMenuItem onClick={() => setSort('price-low')} className="text-[10px] font-bold uppercase py-3 cursor-pointer">Price: Low to High</DropdownMenuItem>
                     <DropdownMenuItem onClick={() => setSort('price-high')} className="text-[10px] font-bold uppercase py-3 cursor-pointer">Price: High to Low</DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
             </div>
          </div>

          {isLoading ? (
            <div className="py-48 flex flex-col items-center gap-6">
               <Loader2 className="size-10 animate-spin text-primary" />
               <p className="text-[10px] font-bold uppercase tracking-[0.4em] text-muted-foreground animate-pulse">Syncing Boutique Records...</p>
            </div>
          ) : filteredProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-12 md:gap-16">
               {filteredProducts.map((product) => {
                 const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                 return (
                   <Link key={product.id} href={`/products/${product.id}`} className="group flex flex-col gap-6">
                      <div className="relative aspect-[3/4] bg-muted overflow-hidden border border-black/5 shadow-2xl shadow-black/[0.02] rounded-[2rem]">
                         {product.imageUrl ? (
                           <img 
                             src={product.imageUrl} 
                             alt={product.name} 
                             className="object-cover w-full h-full transition-transform duration-1000 group-hover:scale-110" 
                           />
                         ) : (
                           <div className="w-full h-full flex items-center justify-center">
                             <ImageIcon className="size-10 text-muted-foreground/20" />
                           </div>
                         )}
                         
                         <div className="absolute top-4 left-4 flex flex-col gap-2">
                            {product.newArrival && <Badge className="bg-primary text-white text-[7px] uppercase tracking-widest rounded-none border-none shadow-xl px-3 py-1">New Drop</Badge>}
                            {product.bestSeller && <Badge className="bg-black text-white text-[7px] uppercase tracking-widest rounded-none border-none shadow-xl px-3 py-1">Best Seller</Badge>}
                            {hasDiscount && <Badge className="bg-destructive text-white text-[7px] uppercase tracking-widest rounded-none border-none shadow-xl px-3 py-1">Studio Sale</Badge>}
                         </div>

                         {product.stock <= 0 && (
                            <div className="absolute inset-0 bg-white/60 backdrop-blur-sm flex items-center justify-center">
                               <span className="text-[11px] font-bold uppercase tracking-[0.4em] text-black border-2 border-black px-6 py-2">Sold Out</span>
                            </div>
                         )}

                         <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all duration-500 flex flex-col items-center justify-center p-12 text-center">
                            <Plus className="size-8 text-primary mb-4" />
                            <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-white">Inspect Piece</span>
                         </div>
                      </div>
                      
                      <div className="space-y-3 px-1">
                         <div className="flex justify-between items-start gap-4">
                            <h3 className="text-[11px] font-bold uppercase tracking-widest text-black flex-1 line-clamp-1">{product.name}</h3>
                            <p className="text-[9px] font-bold uppercase text-muted-foreground tracking-tighter shrink-0">{product.category}</p>
                         </div>
                         <div className="flex items-center gap-3">
                            <span className={cn("text-lg font-bold tracking-tighter", hasDiscount ? "text-primary" : "text-black")}>₱{product.price.toLocaleString()}</span>
                            {hasDiscount && <span className="text-[10px] text-muted-foreground line-through opacity-40">₱{product.compareAtPrice?.toLocaleString()}</span>}
                         </div>
                      </div>
                   </Link>
                 );
               })}
            </div>
          ) : (
            <div className="py-48 text-center space-y-8 border-2 border-dashed border-black/5">
               <ShoppingBag className="size-16 mx-auto text-muted-foreground/20" />
               <div className="space-y-2">
                 <p className="text-[11px] font-bold uppercase tracking-[0.4em] text-black">No Fragments Found</p>
                 <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Adjust your filters or search criteria</p>
               </div>
               <Button variant="outline" onClick={() => {setActiveCategory('All'); setSearchQuery('');}} className="rounded-none uppercase text-[10px] font-bold tracking-widest border-black">Reset Audit</Button>
            </div>
          )}
        </section>
      </main>

      <footer className="py-32 bg-black text-white border-t border-white/5">
        <div className="container px-6 mx-auto text-center space-y-12">
          <div className="flex items-center justify-center gap-4 mb-12">
             <div className="h-px w-20 bg-white/10" />
             <div className="w-12 h-12 rounded bg-primary flex items-center justify-center text-black font-bold text-xl">H</div>
             <div className="h-px w-20 bg-white/10" />
          </div>
          <h2 className="text-3xl font-bold uppercase tracking-[0.3em]">Join the Society</h2>
          <p className="text-[11px] text-white/40 uppercase tracking-[0.5em] max-w-sm mx-auto leading-loose">Access restricted drops and studio events.</p>
          <div className="flex flex-col sm:flex-row gap-4 max-w-lg mx-auto pt-8">
             <input className="w-full bg-white/5 border-none h-14 px-8 text-white placeholder:text-white/20 text-[10px] font-bold uppercase tracking-widest focus:bg-white/10 outline-none" placeholder="EMAIL ADDRESS" />
             <Button className="h-14 px-12 bg-primary text-white hover:bg-white hover:text-black font-bold uppercase text-[10px] tracking-[0.3em] rounded-none">Verify</Button>
          </div>
          <div className="pt-24 flex justify-center gap-12 text-[10px] font-bold uppercase tracking-[0.3em] text-white/20">
             <Link href="/" className="hover:text-primary transition-colors">Home</Link>
             <Link href="/collections" className="hover:text-primary transition-colors">Archive</Link>
             <Link href="/login" className="hover:text-primary transition-colors">Portal</Link>
          </div>
          <p className="pt-12 text-[8px] font-bold uppercase tracking-[0.6em] text-white/10">© 2024 HADRICO PH • LIPA CITY</p>
        </div>
      </footer>
    </div>
  );
}