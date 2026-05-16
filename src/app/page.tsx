
"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  ArrowRight, 
  Loader2,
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
      {/* Header */}
      <header className="px-6 lg:px-12 h-20 flex items-center border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-50">
        <Link className="flex items-center gap-3" href="/">
          <div className="w-10 h-10 rounded bg-black flex items-center justify-center text-primary font-bold text-xl">H</div>
          <div className="flex flex-col">
            <span className="font-bold text-lg tracking-tight leading-none uppercase">HadriCo Ph</span>
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Premium Apparel</span>
          </div>
        </Link>
        <nav className="ml-auto flex gap-8 items-center">
          <div className="hidden lg:flex gap-8">
            <button onClick={() => scrollToSection('featured')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em]">Products</button>
            <button onClick={() => scrollToSection('reflections')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em]">Feedback</button>
            <button onClick={() => scrollToSection('studio')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em]">Contact</button>
          </div>
          <div className="h-4 w-px bg-border hidden md:block" />
          <Button asChild size="sm" className="rounded-full bg-black text-white hover:bg-primary transition-all font-bold uppercase tracking-widest px-8 h-10">
            <Link href="/collections">Shop Now</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative w-full py-32 lg:py-56 flex items-center justify-center overflow-hidden bg-black text-white">
          <div className="absolute inset-0 z-0">
            <img
              alt="Clothing Shop"
              className="object-cover w-full h-full opacity-60"
              src="https://picsum.photos/seed/hadr-hero-clothing/1920/1080"
              data-ai-hint="clothing shop"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/40 to-black/80" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-10">
            <div className="space-y-4">
              <h1 className="text-4xl md:text-7xl font-bold tracking-tight uppercase leading-[1.1]">
                Simple. <span className="text-primary">Premium.</span><br />Professional.
              </h1>
              <p className="max-w-[600px] mx-auto text-muted-foreground text-xs md:text-sm font-bold uppercase tracking-[0.3em] leading-relaxed">
                Premium Apparel for the Contemporary Lifestyle
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <Button asChild size="lg" className="w-full sm:w-auto px-12 rounded-full bg-primary text-white hover:opacity-90 font-bold uppercase tracking-widest h-14">
                <Link href="/collections">Explore Catalog <ArrowRight className="ml-2 size-4" /></Link>
              </Button>
              <Button variant="outline" size="lg" onClick={() => scrollToSection('studio')} className="w-full sm:w-auto px-12 rounded-full border-white/20 text-white hover:bg-white/10 font-bold uppercase tracking-widest h-14">
                Find Our Studio
              </Button>
            </div>
          </div>
        </section>

        {/* Featured Items */}
        <section id="featured" className="py-24 bg-white border-b border-border">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-20 gap-6">
              <div className="space-y-3">
                <h2 className="text-3xl font-bold text-black uppercase tracking-tight">Featured Collections</h2>
                <div className="h-1 w-20 bg-primary" />
                <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-widest">Selected artisanal pieces for the current season.</p>
              </div>
              <Link href="/collections" className="text-primary font-bold text-[10px] uppercase tracking-widest hover:underline flex items-center gap-2 mb-1">
                View Full Catalog <ChevronRight className="size-4" />
              </Link>
            </div>

            {isProductsLoading ? (
              <div className="flex justify-center py-24"><Loader2 className="size-8 animate-spin text-primary" /></div>
            ) : featuredProducts && featuredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
                {featuredProducts.map((product) => {
                  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                  return (
                    <div key={product.id} className="group flex flex-col gap-5">
                      <div className="relative aspect-[4/5] rounded bg-muted overflow-hidden border border-border shadow-sm">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-10 text-muted-foreground/20" /></div>
                        )}
                        <div className="absolute top-4 left-4 flex flex-col gap-2">
                          <Badge className="bg-black text-white uppercase text-[8px] tracking-[0.2em] rounded-sm px-3 py-1 border-none font-bold">{product.category}</Badge>
                          {hasDiscount && <Badge className="bg-primary text-white uppercase text-[8px] tracking-[0.2em] rounded-sm px-3 py-1 border-none font-bold">Offer</Badge>}
                        </div>
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[2px]">
                          <Button onClick={() => setSelectedProduct(product)} variant="secondary" size="sm" className="rounded-full shadow-xl font-bold uppercase text-[9px] tracking-widest h-10 px-6">Quick View</Button>
                        </div>
                      </div>
                      <div className="flex justify-between items-start px-1">
                        <div className="space-y-1">
                          <h3 className="text-xs font-bold text-black uppercase tracking-tight leading-none">{product.name}</h3>
                          <p className="text-[9px] text-muted-foreground uppercase font-bold tracking-widest">Premium Collection</p>
                        </div>
                        <div className="text-right">
                          <p className={cn("font-bold text-sm", hasDiscount ? "text-primary" : "text-black")}>₱{product.price.toLocaleString()}</p>
                          {hasDiscount && <p className="text-[10px] text-muted-foreground line-through opacity-60">₱{product.compareAtPrice?.toLocaleString()}</p>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-24 text-center border border-dashed rounded-lg bg-muted/20">
                <ShoppingBag className="size-10 mx-auto text-muted-foreground/20 mb-4" />
                <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-widest">New selections arriving soon</p>
              </div>
            )}
          </div>
        </section>

        {/* Testimonials */}
        <section id="reflections" className="py-24 bg-muted/20">
          <div className="container px-6 mx-auto text-center space-y-20">
            <div className="space-y-4">
              <h2 className="text-3xl font-bold uppercase tracking-tight">Client Feedback</h2>
              <div className="h-1 w-20 bg-primary mx-auto" />
              <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-widest">Experiences from the HadriCo community.</p>
            </div>

            {isTestimonialsLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-primary" /></div>
            ) : testimonials && testimonials.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                {testimonials.map((t) => (
                  <div key={t.id} className="p-10 bg-white rounded border border-border shadow-sm text-left space-y-6 relative">
                    <Quote className="size-8 text-primary/10 absolute top-6 right-6" />
                    <p className="text-xs font-medium text-muted-foreground leading-relaxed italic">"{t.quote}"</p>
                    <div className="flex items-center gap-4 pt-6 border-t border-muted">
                      <div className="size-10 rounded-full bg-black text-primary flex items-center justify-center font-bold text-[11px] uppercase">{t.author?.[0]}</div>
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-tight text-black">{t.author}</p>
                        <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">{t.location}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-widest opacity-30 italic">No reviews recorded yet.</p>
            )}
          </div>
        </section>

        {/* Studio Info */}
        <section id="studio" className="py-24 bg-white">
          <div className="container px-6 mx-auto grid lg:grid-cols-2 gap-20 items-center">
            <div className="space-y-12">
              <div className="space-y-4">
                <h2 className="text-3xl font-bold uppercase tracking-tight">Boutique <span className="text-primary">Studio</span></h2>
                <div className="h-1 w-20 bg-primary" />
                <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-widest">Visit our physical space in Lipa City.</p>
              </div>

              <div className="grid sm:grid-cols-2 gap-10">
                <div className="space-y-4">
                  <div className="flex items-center gap-3 font-bold text-[11px] uppercase tracking-[0.2em] text-black">
                    <MapPin className="size-5 text-primary" /> Location
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-loose uppercase font-medium">
                    61 A. Mabini St. Brgy 5<br />
                    Lipa City, Batangas<br />
                    Philippines
                  </p>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center gap-3 font-bold text-[11px] uppercase tracking-[0.2em] text-black">
                    <Clock className="size-5 text-primary" /> Schedule
                  </div>
                  <p className="text-[11px] text-muted-foreground leading-loose uppercase font-medium">
                    Monday - Sunday<br />
                    9:00 AM - 7:00 PM
                  </p>
                </div>
              </div>

              <div className="pt-10 border-t border-border flex flex-wrap gap-10">
                <a href="https://facebook.com/hadricoph" target="_blank" className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:text-primary transition-colors"><Facebook className="size-5" /> Facebook</a>
                <a href="https://instagram.com/hadricoph" target="_blank" className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:text-primary transition-colors"><Instagram className="size-5" /> Instagram</a>
                <a href="https://vt.tiktok.com/ZS9cmR9oW/" target="_blank" className="flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] hover:text-primary transition-colors"><Smartphone className="size-5" /> TikTok</a>
              </div>
            </div>

            <div className="aspect-square bg-muted rounded overflow-hidden border border-border shadow-2xl relative group">
              <img 
                src="https://picsum.photos/seed/hadr-studio-interior/1200/1200" 
                className="object-cover w-full h-full grayscale transition-all duration-700 group-hover:grayscale-0" 
                alt="HadriCo Studio Interior" 
                data-ai-hint="clothing shop" 
              />
              <div className="absolute inset-0 border-[20px] border-white/10 pointer-events-none" />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-16 bg-black text-white border-t border-white/5">
        <div className="container px-6 mx-auto grid grid-cols-1 md:grid-cols-3 gap-16 items-start">
          <div className="space-y-6">
            <Link className="flex items-center gap-3" href="/">
              <div className="w-10 h-10 rounded bg-primary flex items-center justify-center text-black font-bold text-xl">H</div>
              <span className="font-bold text-base tracking-tight uppercase">HadriCo Ph</span>
            </Link>
            <p className="text-[10px] text-muted-foreground uppercase tracking-[0.3em] leading-loose max-w-[240px]">
              Curating contemporary essentials and artisanal garments since 2024.
            </p>
          </div>
          
          <div className="flex flex-col gap-6">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.3em] text-primary">Explore</h4>
            <div className="flex flex-col gap-4">
              <Link href="/collections" className="text-[10px] font-bold uppercase tracking-widest hover:text-primary transition-colors w-fit">Catalog</Link>
              <Link href="/login" className="text-[10px] font-bold uppercase tracking-widest hover:text-primary transition-colors w-fit">Staff Login</Link>
            </div>
          </div>

          <div className="space-y-6 md:text-right">
            <h4 className="text-[11px] font-bold uppercase tracking-[0.3em] text-primary">Headquarters</h4>
            <div className="space-y-1">
              <p className="text-[10px] font-bold uppercase tracking-widest">Lipa City, Batangas</p>
              <p className="text-[9px] text-muted-foreground uppercase tracking-widest">© 2024 HADRICO PH STUDIO</p>
            </div>
          </div>
        </div>
      </footer>

      {/* Detail Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={(o) => !o && setSelectedProduct(null)}>
        <DialogContent className="sm:max-w-2xl bg-white p-0 overflow-hidden border-none shadow-2xl">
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
              <div className="p-10 space-y-8 flex flex-col justify-center">
                <div className="space-y-2">
                  <Badge variant="outline" className="rounded-none text-[8px] uppercase tracking-[0.3em] bg-black text-white border-none px-4 py-1.5 font-bold mb-2">{selectedProduct.category}</Badge>
                  <h2 className="text-2xl font-bold uppercase tracking-tight text-black leading-tight">{selectedProduct.name}</h2>
                  <p className="text-xl font-bold text-primary">₱{selectedProduct.price.toLocaleString()}</p>
                </div>
                <Separator className="bg-muted" />
                <p className="text-xs text-muted-foreground leading-relaxed italic">
                  {selectedProduct.description || "A premium artisanal piece curated for the modern minimalist."}
                </p>
                <div className="space-y-4">
                  <div className="flex justify-between text-[10px] font-bold uppercase border-b pb-3 tracking-widest">
                    <span className="text-muted-foreground">Availability</span>
                    <span className={cn(selectedProduct.stock > 0 ? "text-emerald-600" : "text-destructive")}>
                      {selectedProduct.stock > 0 ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </div>
                  <div className="flex justify-between text-[10px] font-bold uppercase border-b pb-3 tracking-widest">
                    <span className="text-muted-foreground">Size Selection</span>
                    <span className="text-black">{selectedProduct.size}</span>
                  </div>
                </div>
                <Button onClick={() => setSelectedProduct(null)} className="w-full rounded-full bg-black text-white uppercase text-[10px] font-bold tracking-widest h-12 hover:bg-primary transition-all shadow-lg">Close Catalog</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
