
"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  ChevronRight, 
  ArrowLeft,
  Filter,
  Loader2,
  Sparkles,
  SearchIcon
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection } from 'firebase/firestore';
import { Product, ProductCategory } from '../types';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

const CATEGORIES: ProductCategory[] = ['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'];

export default function CollectionsPage() {
  const db = useFirestore();
  const [activeCategory, setActiveCategory] = useState<ProductCategory | 'All'>('All');
  const [searchQuery, setSearchQuery] = useState('');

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
            <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] mt-1">Luxe Ph</span>
          </div>
        </Link>
        <nav className="ml-auto flex gap-4 items-center">
          <Button asChild variant="ghost" className="text-white hover:text-primary hover:bg-white/5 text-xs font-bold uppercase tracking-widest hidden md:flex">
            <Link href="/">Back to Home</Link>
          </Button>
          <Button asChild className="bg-primary text-black font-bold text-xs uppercase tracking-widest px-6 h-10 rounded-full shadow-[0_4px_20px_rgba(212,175,55,0.2)]">
            <Link href="/login">Portal Login</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Banner Section */}
        <section className="relative w-full py-16 lg:py-24 flex items-center justify-center overflow-hidden border-b border-white/5">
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
            <h1 className="text-4xl md:text-6xl font-bold tracking-tighter text-white font-headline uppercase">
              Full <span className="text-primary">Collection</span>
            </h1>
            <p className="max-w-[600px] mx-auto text-muted-foreground font-medium text-sm md:text-base opacity-80 uppercase tracking-widest">
              Explore our curated selection of premium minimalist apparel.
            </p>
          </div>
        </section>

        {/* Browser Section */}
        <section id="all" className="w-full py-12 lg:py-24">
          <div className="container px-6 mx-auto">
            {/* Toolbar */}
            <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-12">
              <div className="flex gap-2 w-full lg:w-auto overflow-x-auto pb-4 lg:pb-0 scrollbar-hide">
                <Button 
                  variant={activeCategory === 'All' ? 'default' : 'outline'} 
                  size="sm"
                  onClick={() => setActiveCategory('All')}
                  className="rounded-full h-10 px-6 border-white/10"
                >
                  All Items
                </Button>
                {CATEGORIES.map(cat => (
                  <Button 
                    key={cat}
                    variant={activeCategory === cat ? 'default' : 'outline'} 
                    size="sm"
                    onClick={() => setActiveCategory(cat)}
                    className="rounded-full h-10 px-6 border-white/10 whitespace-nowrap"
                  >
                    {cat}
                  </Button>
                ))}
              </div>

              <div className="relative w-full lg:w-96">
                <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input 
                  placeholder="Search products..." 
                  className="pl-12 h-12 bg-card border-white/5 rounded-full focus:ring-primary/20"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-48 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Boutique Database...</p>
              </div>
            ) : filteredProducts && filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
                {filteredProducts.map((product) => (
                  <div key={product.id} className="group flex flex-col gap-6 bg-card/30 rounded-3xl p-4 border border-white/5 hover:border-primary/20 transition-all duration-500">
                    <div className="relative aspect-square rounded-2xl overflow-hidden bg-secondary">
                      <img 
                        src={product.imageUrl} 
                        alt={product.name} 
                        className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-700 group-hover:scale-105"
                      />
                      <div className="absolute top-4 left-4">
                        <Badge className="bg-primary text-black font-bold text-[9px] uppercase tracking-widest rounded-md border-none px-2.5 py-1">
                          {product.category}
                        </Badge>
                      </div>
                      {product.featured && (
                        <div className="absolute top-4 right-4">
                          <div className="bg-white/90 backdrop-blur-sm p-1.5 rounded-full shadow-lg">
                            <Star className="size-3 text-primary fill-current" />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1 px-2 pb-2">
                      <div className="flex justify-between items-start gap-4">
                        <h3 className="text-lg font-bold text-white font-headline tracking-tight group-hover:text-primary transition-colors truncate">
                          {product.name}
                        </h3>
                        <span className="text-primary font-bold text-lg font-headline tracking-tighter whitespace-nowrap">₱{product.price.toLocaleString()}</span>
                      </div>
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">
                         Size {product.size} {product.color ? `• ${product.color}` : ''}
                      </p>
                      <div className="pt-4 flex items-center justify-between">
                         <span className={product.stock > 0 ? "text-[10px] text-emerald-500 font-bold uppercase" : "text-[10px] text-destructive font-bold uppercase"}>
                           {product.stock > 0 ? `In Stock (${product.stock})` : "Sold Out"}
                         </span>
                         <Button asChild size="sm" variant="ghost" className="h-8 text-[10px] font-bold uppercase tracking-widest gap-2 text-white hover:text-primary p-0">
                           <Link href="/login">
                             Order <ChevronRight className="size-3" />
                           </Link>
                         </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-48 text-center space-y-6 bg-white/[0.02] rounded-3xl border border-dashed border-white/10">
                <ShoppingBag className="size-12 mx-auto text-muted-foreground opacity-20" />
                <div className="space-y-2">
                  <p className="text-white font-bold font-headline uppercase tracking-widest">No Pieces Found</p>
                  <p className="text-xs text-muted-foreground">Adjust your filters or try a different search term.</p>
                </div>
                <Button variant="outline" onClick={() => {setActiveCategory('All'); setSearchQuery('');}} className="mt-4 rounded-full border-white/10 text-white text-xs uppercase font-bold px-8">
                  Reset Browsing
                </Button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Footer Minimal */}
      <footer className="border-t border-white/5 py-12 bg-background">
        <div className="container px-6 mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-base">H</div>
            <span className="text-xs font-bold text-white uppercase tracking-widest">HadriCo Ph</span>
          </div>
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-40">
            © 2024 HADRICO CLOTHING SHOP • LIPA CITY PH
          </p>
          <div className="flex gap-6">
             <Link href="/" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors">Home</Link>
             <Link href="/login" className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors">Staff Access</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Star({ className }: { className?: string }) {
  return (
    <svg 
      className={className} 
      xmlns="http://www.w3.org/2000/svg" 
      viewBox="0 0 24 24" 
      fill="currentColor" 
      stroke="none"
    >
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}
