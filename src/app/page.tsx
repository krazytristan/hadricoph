"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  ArrowRight, 
  Loader2,
  LogIn,
  MapPin,
  Clock,
  Instagram,
  Facebook,
  Smartphone,
  ImageIcon,
  Quote,
  ChevronRight
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, where, limit, orderBy } from 'firebase/firestore';
import { Product, Testimonial } from './types';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

export default function LandingPage() {
  const db = useFirestore();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const featuredQuery = useMemoFirebase(() => {
    if (!mounted) return null;
    return query(
      collection(db, 'products'),
      where('featured', '==', true),
      limit(6)
    );
  }, [db, mounted]);

  const { data: featuredProducts, isLoading: isProductsLoading } = useCollection<Product>(featuredQuery);

  const testimonialsQuery = useMemoFirebase(() => {
    if (!mounted) return null;
    return query(
      collection(db, 'testimonials'),
      orderBy('createdAt', 'desc'),
      limit(3)
    );
  }, [db, mounted]);

  const { data: testimonials, isLoading: isTestimonialsLoading } = useCollection<Testimonial>(testimonialsQuery);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  if (!mounted) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground">
      {/* Professional Header */}
      <header className="px-6 lg:px-12 h-20 flex items-center border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-50">
        <Link className="flex items-center gap-3" href="/">
          <div className="w-10 h-10 rounded bg-black flex items-center justify-center text-primary font-bold text-xl">H</div>
          <div className="flex flex-col">
            <span className="font-bold text-lg tracking-tight leading-none">HadriCo Ph</span>
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Premium Apparel</span>
          </div>
        </Link>
        <nav className="ml-auto flex gap-8 items-center">
          <div className="hidden lg:flex gap-6">
            <button onClick={() => scrollToSection('featured')} className="text-xs font-medium hover:text-primary transition-colors">Collections</button>
            <button onClick={() => scrollToSection('reflections')} className="text-xs font-medium hover:text-primary transition-colors">Testimonials</button>
            <button onClick={() => scrollToSection('studio')} className="text-xs font-medium hover:text-primary transition-colors">Contact</button>
          </div>
          <div className="h-4 w-px bg-border hidden md:block" />
          <Button asChild variant="outline" size="sm" className="hidden sm:flex rounded-full border-primary/20 text-primary hover:bg-primary/5">
            <Link href="/login" className="flex items-center gap-2"><LogIn className="size-3" /> Staff</Link>
          </Button>
          <Button asChild size="sm" className="rounded-full bg-black text-white hover:bg-primary transition-all">
            <Link href="/collections">Shop Now</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Simple Hero */}
        <section className="relative w-full py-24 lg:py-48 flex items-center justify-center overflow-hidden bg-black text-white">
          <div className="absolute inset-0 z-0">
            <img
              alt="Premium Apparel"
              className="object-cover w-full h-full opacity-40 grayscale"
              src="https://picsum.photos/seed/hadr-hero/1920/1080"
            />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-8">
            <div className="space-y-4">
              <h1 className="text-5xl md:text-7xl font-bold tracking-tight uppercase">
                Premium <span className="text-primary">Essentials</span>
              </h1>
              <p className="max-w-[600px] mx-auto text-muted-foreground text-sm md:text-lg font-medium tracking-wide">
                Quality craftsmanship meets minimalist design. <br /> Curated selections for the modern lifestyle.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Button asChild size="lg" className="w-full sm:w-auto px-10 rounded-full bg-primary text-white hover:opacity-90">
                <Link href="/collections">View Collections <ArrowRight className="ml-2 size-4" /></Link>
              </Button>
              <Button variant="outline" size="lg" onClick={() => scrollToSection('studio')} className="w-full sm:w-auto px-10 rounded-full border-white/20 text-white hover:bg-white/5">
                Visit Studio
              </Button>
            </div>
          </div>
        </section>

        {/* Collection Showcase */}
        <section id="featured" className="py-24 bg-white border-b border-border">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-16 gap-6">
              <div className="space-y-2">
                <h2 className="text-3xl md:text-4xl font-bold text-black uppercase tracking-tight">Our Collection</h2>
                <p className="text-muted-foreground text-sm max-w-md">Carefully selected pieces designed for longevity and timeless style.</p>
              </div>
              <Link href="/collections" className="text-primary font-bold text-xs uppercase tracking-widest hover:underline flex items-center gap-2">
                View All Items <ChevronRight className="size-4" />
              </Link>
            </div>

            {isProductsLoading ? (
              <div className="flex justify-center py-24"><Loader2 className="size-8 animate-spin text-primary" /></div>
            ) : featuredProducts && featuredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                {featuredProducts.map((product) => {
                  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                  return (
                    <div key={product.id} className="group flex flex-col gap-4">
                      <div className="relative aspect-[4/5] rounded-lg overflow-hidden bg-muted">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-10 text-muted-foreground/20" /></div>
                        )}
                        <div className="absolute top-4 left-4 flex flex-col gap-2">
                          <Badge className="bg-black text-white uppercase text-[9px] tracking-widest rounded px-2 py-1 border-none">{product.category}</Badge>
                          {hasDiscount && <Badge className="bg-primary text-white uppercase text-[9px] tracking-widest rounded px-2 py-1 border-none">Sale</Badge>}
                        </div>
                        <div className="absolute inset-0 bg-black/5 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                          <Button onClick={() => setSelectedProduct(product)} variant="secondary" size="sm" className="rounded-full shadow-lg">View Details</Button>
                        </div>
                      </div>
                      <div className="flex justify-between items-start px-1">
                        <div>
                          <h3 className="text-sm font-bold text-black uppercase tracking-tight">{product.name}</h3>
                          <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Premium Quality</p>
                        </div>
                        <div className="text-right">
                          <p className={cn("font-bold text-sm", hasDiscount ? "text-primary" : "text-black")}>₱{product.price.toLocaleString()}</p>
                          {hasDiscount && <p className="text-[10px] text-muted-foreground line-through">₱{product.compareAtPrice?.toLocaleString()}</p>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-24 text-center border border-dashed rounded-lg">
                <ShoppingBag className="size-10 mx-auto text-muted-foreground/20 mb-4" />
                <p className="text-muted-foreground text-xs uppercase tracking-widest">New arrivals coming soon</p>
              </div>
            )}
          </div>
        </section>

        {/* Testimonials */}
        <section id="reflections" className="py-24 bg-muted/30">
          <div className="container px-6 mx-auto text-center space-y-16">
            <div className="space-y-4">
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-tight">Client Reflections</h2>
              <p className="text-muted-foreground text-sm max-w-lg mx-auto">Feedback from our boutique clientele in Lipa City.</p>
            </div>

            {isTestimonialsLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-primary" /></div>
            ) : testimonials && testimonials.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {testimonials.map((t) => (
                  <div key={t.id} className="p-8 bg-white rounded-lg border border-border shadow-sm text-left space-y-4">
                    <Quote className="size-6 text-primary/40" />
                    <p className="text-sm italic text-muted-foreground leading-relaxed">"{t.quote}"</p>
                    <div className="flex items-center gap-3 pt-4">
                      <div className="size-8 rounded-full bg-black text-primary flex items-center justify-center font-bold text-xs uppercase">{t.author?.[0]}</div>
                      <div>
                        <p className="text-xs font-bold uppercase">{t.author}</p>
                        <p className="text-[9px] text-muted-foreground uppercase tracking-widest">{t.location}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-xs uppercase tracking-widest opacity-40">Awaiting feedback</p>
            )}
          </div>
        </section>

        {/* Contact/Studio */}
        <section id="studio" className="py-24 bg-white">
          <div className="container px-6 mx-auto grid lg:grid-cols-2 gap-16 items-center">
            <div className="space-y-10">
              <div className="space-y-4">
                <h2 className="text-4xl font-bold uppercase tracking-tight">Visit the <span className="text-primary">Studio</span></h2>
                <p className="text-muted-foreground text-sm max-w-md">Experience our pieces in person at our Lipa City studio.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-8">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 font-bold text-xs uppercase"><MapPin className="size-4 text-primary" /> Location</div>
                  <p className="text-xs text-muted-foreground leading-relaxed">61 A. Mabini St. Brgy 5<br />Lipa City, Batangas</p>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center gap-2 font-bold text-xs uppercase"><Clock className="size-4 text-primary" /> Hours</div>
                  <p className="text-xs text-muted-foreground leading-relaxed">Daily Operations<br />9:00 AM - 7:00 PM</p>
                </div>
              </div>

              <div className="pt-8 border-t border-border flex flex-wrap gap-8">
                <a href="https://facebook.com/hadricoph" target="_blank" className="flex items-center gap-2 text-[10px] font-bold uppercase hover:text-primary transition-colors"><Facebook className="size-4" /> Facebook</a>
                <a href="https://instagram.com/hadricoph" target="_blank" className="flex items-center gap-2 text-[10px] font-bold uppercase hover:text-primary transition-colors"><Instagram className="size-4" /> Instagram</a>
                <a href="https://vt.tiktok.com/ZS9cmR9oW/" target="_blank" className="flex items-center gap-2 text-[10px] font-bold uppercase hover:text-primary transition-colors"><Smartphone className="size-4" /> TikTok Shop</a>
              </div>
            </div>

            <div className="aspect-[16/9] lg:aspect-square bg-muted rounded-lg overflow-hidden border border-border">
              <img src="https://picsum.photos/seed/hadr-studio/1200/1200" className="object-cover w-full h-full grayscale" alt="HadriCo Studio" />
            </div>
          </div>
        </section>
      </main>

      <footer className="py-12 border-t border-border bg-muted/20 text-center">
        <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
          © 2024 HADRICO CLOTHING SHOP • LIPA CITY PH
        </p>
      </footer>

      {/* Detail Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={(o) => !o && setSelectedProduct(null)}>
        <DialogContent className="sm:max-w-2xl bg-white p-0 overflow-hidden">
          <DialogHeader className="sr-only"><DialogTitle>{selectedProduct?.name}</DialogTitle></DialogHeader>
          {selectedProduct && (
            <div className="grid md:grid-cols-2">
              <div className="bg-muted aspect-square">
                {selectedProduct.imageUrl ? (
                  <img src={selectedProduct.imageUrl} alt={selectedProduct.name} className="object-cover w-full h-full" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-12 text-muted-foreground/20" /></div>
                )}
              </div>
              <div className="p-8 space-y-6 flex flex-col justify-center">
                <div className="space-y-1">
                  <Badge variant="outline" className="rounded-none text-[9px] uppercase tracking-widest">{selectedProduct.category}</Badge>
                  <h2 className="text-2xl font-bold uppercase tracking-tight text-black">{selectedProduct.name}</h2>
                  <p className="text-xl font-bold text-primary">₱{selectedProduct.price.toLocaleString()}</p>
                </div>
                <Separator />
                <p className="text-sm text-muted-foreground leading-relaxed italic">{selectedProduct.description || "Standard boutique essential piece."}</p>
                <div className="space-y-4">
                  <div className="flex justify-between text-[10px] font-bold uppercase border-b pb-2">
                    <span className="text-muted-foreground">Size</span>
                    <span>{selectedProduct.size}</span>
                  </div>
                  <div className="flex justify-between text-[10px] font-bold uppercase border-b pb-2">
                    <span className="text-muted-foreground">Status</span>
                    <span className="text-emerald-600">In Stock</span>
                  </div>
                </div>
                <Button onClick={() => setSelectedProduct(null)} className="w-full rounded-full bg-black text-white">Close Details</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}