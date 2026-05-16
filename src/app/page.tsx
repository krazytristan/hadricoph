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
  ChevronRight,
  User,
  Menu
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
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';

export default function LandingPage() {
  const db = useFirestore();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [mounted, setMounted] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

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
    setIsMobileMenuOpen(false);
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
          <div className="w-10 h-10 rounded bg-black flex items-center justify-center text-primary font-bold text-xl shrink-0">H</div>
          <div className="flex flex-col">
            <span className="font-bold text-sm sm:text-lg tracking-tight leading-none uppercase text-black">HadriCo Ph</span>
            <span className="text-[8px] sm:text-[10px] text-muted-foreground uppercase tracking-widest mt-1">Premium Apparel</span>
          </div>
        </Link>
        
        <nav className="ml-auto flex gap-4 items-center">
          {/* Desktop Nav */}
          <div className="hidden lg:flex gap-8 items-center mr-4">
            <button onClick={() => scrollToSection('featured')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-black">Collections</button>
            <button onClick={() => scrollToSection('reflections')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-black">Feedback</button>
            <button onClick={() => scrollToSection('studio')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-black">Contact</button>
            <Link href="/login" className="flex items-center gap-2 text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-muted-foreground border-l pl-8 h-4 border-border">
              <User className="size-3" />
              Staff Portal
            </Link>
          </div>

          <Button asChild size="sm" className="hidden sm:inline-flex rounded-full bg-black text-white hover:bg-primary transition-all font-bold uppercase tracking-widest px-8 h-10">
            <Link href="/collections">Shop Now</Link>
          </Button>

          {/* Mobile Menu Trigger */}
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden h-10 w-10">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex flex-col gap-8 pt-20 bg-white">
              <SheetHeader className="sr-only"><SheetTitle>Menu</SheetTitle></SheetHeader>
              <button onClick={() => scrollToSection('featured')} className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Collections</button>
              <button onClick={() => scrollToSection('reflections')} className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Feedback</button>
              <button onClick={() => scrollToSection('studio')} className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Visit Studio</button>
              <Link href="/collections" className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b text-primary">Shop Catalog</Link>
              <Link href="/login" className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Staff Login</Link>
            </SheetContent>
          </Sheet>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative w-full py-32 md:py-48 lg:py-64 flex items-center justify-center overflow-hidden bg-black text-white">
          <div className="absolute inset-0 z-0">
            <img
              alt="Clothing Shop"
              className="object-cover w-full h-full opacity-60"
              src="https://picsum.photos/seed/hadr-hero-clothing/1920/1080"
              data-ai-hint="clothing shop"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-black/40 to-black/80" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-6 md:space-y-10">
            <div className="space-y-4 md:space-y-6">
              <h1 className="text-4xl sm:text-6xl md:text-8xl font-bold tracking-tight uppercase leading-[0.9]">
                Premium <br /><span className="text-primary">Artisanal</span> <br />Apparel
              </h1>
              <p className="max-w-[600px] mx-auto text-muted-foreground text-[8px] sm:text-[10px] md:text-xs font-bold uppercase tracking-[0.4em] leading-relaxed">
                Curated Contemporary Essentials • Lipa City
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 md:gap-6 pt-4">
              <Button asChild size="lg" className="w-full sm:w-auto px-12 rounded-full bg-primary text-white hover:opacity-90 font-bold uppercase tracking-widest h-12 md:h-14 shadow-2xl">
                <Link href="/collections">Explore Collections <ArrowRight className="ml-2 size-4" /></Link>
              </Button>
              <Button variant="outline" size="lg" onClick={() => scrollToSection('studio')} className="w-full sm:w-auto px-12 rounded-full border-white/20 text-white hover:bg-white/10 font-bold uppercase tracking-widest h-12 md:h-14">
                Visit Studio
              </Button>
            </div>
          </div>
        </section>

        {/* Featured Items */}
        <section id="featured" className="py-20 md:py-32 bg-white">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-16 md:mb-24 gap-6">
              <div className="space-y-4 w-full md:w-auto">
                <p className="text-primary font-bold text-[10px] uppercase tracking-[0.4em]">Selection</p>
                <h2 className="text-3xl md:text-4xl font-bold text-black uppercase tracking-tight">Featured Pieces</h2>
                <div className="h-1 w-24 bg-black" />
              </div>
              <Link href="/collections" className="text-black font-bold text-[10px] uppercase tracking-widest hover:text-primary transition-colors flex items-center gap-2 mb-1">
                Full Catalog <ChevronRight className="size-4" />
              </Link>
            </div>

            {isProductsLoading ? (
              <div className="flex justify-center py-24"><Loader2 className="size-8 animate-spin text-primary" /></div>
            ) : featuredProducts && featuredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
                {featuredProducts.map((product) => {
                  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                  return (
                    <div key={product.id} className="group flex flex-col gap-4 md:gap-6">
                      <div className="relative aspect-[3/4] rounded-sm bg-muted overflow-hidden border border-border shadow-sm">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full transition-transform duration-1000 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-10 text-muted-foreground/20" /></div>
                        )}
                        <div className="absolute top-4 left-4 flex flex-col gap-2">
                          <Badge className="bg-black text-white uppercase text-[7px] md:text-[8px] tracking-[0.2em] rounded-none px-3 md:px-4 py-1.5 border-none font-bold">{product.category}</Badge>
                          {hasDiscount && <Badge className="bg-primary text-white uppercase text-[7px] md:text-[8px] tracking-[0.2em] rounded-none px-3 md:px-4 py-1.5 border-none font-bold">Special Offer</Badge>}
                        </div>
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-all duration-500 flex items-center justify-center backdrop-blur-sm">
                          <Button onClick={() => setSelectedProduct(product)} variant="secondary" size="sm" className="rounded-none shadow-2xl font-bold uppercase text-[9px] tracking-widest h-11 md:h-12 px-8 bg-white text-black hover:bg-primary transition-colors">Quick View</Button>
                        </div>
                      </div>
                      <div className="flex justify-between items-start px-1">
                        <div className="space-y-1 md:space-y-1.5 min-w-0">
                          <h3 className="text-[10px] md:text-[11px] font-bold text-black uppercase tracking-widest leading-none truncate">{product.name}</h3>
                          <p className="text-[8px] md:text-[9px] text-muted-foreground uppercase font-bold tracking-widest opacity-60">Handcrafted Essential</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={cn("font-bold text-xs md:text-sm", hasDiscount ? "text-primary" : "text-black")}>₱{product.price.toLocaleString()}</p>
                          {hasDiscount && <p className="text-[9px] md:text-[10px] text-muted-foreground line-through opacity-40">₱{product.compareAtPrice?.toLocaleString()}</p>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-32 text-center border border-dashed rounded bg-muted/20">
                <ShoppingBag className="size-10 mx-auto text-muted-foreground/20 mb-4" />
                <p className="text-muted-foreground text-[10px] font-bold uppercase tracking-widest">New selections arriving soon</p>
              </div>
            )}
          </div>
        </section>

        {/* Testimonials */}
        <section id="reflections" className="py-20 md:py-32 bg-muted/30">
          <div className="container px-6 mx-auto text-center space-y-16 md:space-y-24">
            <div className="space-y-4">
              <p className="text-primary font-bold text-[10px] uppercase tracking-[0.4em]">Testimonials</p>
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-black">Voices of the Studio</h2>
              <div className="h-1 w-24 bg-black mx-auto" />
            </div>

            {isTestimonialsLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-primary" /></div>
            ) : testimonials && testimonials.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
                {testimonials.map((t) => (
                  <div key={t.id} className="p-8 md:p-12 bg-white rounded-sm border border-border shadow-sm text-left space-y-6 md:space-y-8 relative">
                    <Quote className="size-8 md:size-10 text-primary/10 absolute top-6 md:top-8 right-6 md:right-8" />
                    <p className="text-[11px] md:text-xs font-medium text-muted-foreground leading-relaxed italic">"{t.quote}"</p>
                    <div className="flex items-center gap-4 md:gap-5 pt-6 md:pt-8 border-t border-muted">
                      <div className="size-10 md:size-12 rounded-full bg-black text-primary flex items-center justify-center font-bold text-[10px] md:text-[12px] uppercase shrink-0">{t.author?.[0]}</div>
                      <div className="min-w-0">
                        <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-widest text-black truncate">{t.author}</p>
                        <p className="text-[8px] md:text-[9px] text-muted-foreground font-bold uppercase tracking-[0.2em] opacity-60 truncate">{t.location}</p>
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
        <section id="studio" className="py-20 md:py-32 bg-white">
          <div className="container px-6 mx-auto grid lg:grid-cols-2 gap-16 md:gap-24 items-center">
            <div className="space-y-10 md:space-y-16">
              <div className="space-y-6">
                <p className="text-primary font-bold text-[10px] uppercase tracking-[0.4em]">Visit Us</p>
                <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-black">The Boutique Studio</h2>
                <div className="h-1 w-24 bg-black" />
                <p className="text-muted-foreground text-[10px] md:text-[11px] font-bold uppercase tracking-[0.2em] leading-loose max-w-md">
                  Experience our curated collections in person at our minimalist studio space in Lipa City.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-10 md:gap-12">
                <div className="space-y-4 md:space-y-5">
                  <div className="flex items-center gap-4 font-bold text-[10px] md:text-[12px] uppercase tracking-[0.3em] text-black">
                    <MapPin className="size-4 md:size-5 text-primary" /> Studio
                  </div>
                  <p className="text-[10px] md:text-[11px] text-muted-foreground leading-loose uppercase font-bold tracking-widest opacity-80">
                    61 A. Mabini St. Brgy 5<br />
                    Lipa City, Batangas<br />
                    Philippines
                  </p>
                </div>
                <div className="space-y-4 md:space-y-5">
                  <div className="flex items-center gap-4 font-bold text-[10px] md:text-[12px] uppercase tracking-[0.3em] text-black">
                    <Clock className="size-4 md:size-5 text-primary" /> Hours
                  </div>
                  <p className="text-[10px] md:text-[11px] text-muted-foreground leading-loose uppercase font-bold tracking-widest opacity-80">
                    Monday - Sunday<br />
                    9:00 AM - 7:00 PM
                  </p>
                </div>
              </div>

              <div className="pt-8 md:pt-12 border-t border-border flex flex-wrap gap-8 md:gap-12">
                <a href="https://facebook.com/hadricoph" target="_blank" className="flex items-center gap-3 md:gap-4 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-colors text-black"><Facebook className="size-4 md:size-5" /> Facebook</a>
                <a href="https://instagram.com/hadricoph" target="_blank" className="flex items-center gap-3 md:gap-4 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-colors text-black"><Instagram className="size-4 md:size-5" /> Instagram</a>
                <a href="https://vt.tiktok.com/ZS9cmR9oW/" target="_blank" className="flex items-center gap-3 md:gap-4 text-[9px] md:text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-colors text-black"><Smartphone className="size-4 md:size-5" /> TikTok</a>
              </div>
            </div>

            <div className="aspect-square bg-muted rounded-sm overflow-hidden border border-border shadow-2xl relative group w-full max-w-lg mx-auto lg:max-w-none">
              <img 
                src="https://picsum.photos/seed/hadr-studio-interior/1200/1200" 
                className="object-cover w-full h-full grayscale transition-all duration-1000 group-hover:grayscale-0" 
                alt="HadriCo Studio Interior" 
                data-ai-hint="clothing shop" 
              />
              <div className="absolute inset-0 border-[20px] md:border-[30px] border-white/5 pointer-events-none" />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-20 bg-black text-white">
        <div className="container px-6 mx-auto grid grid-cols-1 md:grid-cols-4 gap-12 md:gap-20 items-start">
          <div className="space-y-6 md:space-y-8 col-span-1 md:col-span-2">
            <Link className="flex items-center gap-3 md:gap-4" href="/">
              <div className="w-10 h-10 md:w-12 md:h-12 rounded bg-primary flex items-center justify-center text-black font-bold text-xl md:text-2xl">H</div>
              <span className="font-bold text-lg md:text-xl tracking-tighter uppercase">HadriCo Ph</span>
            </Link>
            <p className="text-[10px] md:text-[11px] text-muted-foreground uppercase tracking-[0.3em] leading-loose max-w-sm">
              Curating contemporary essentials and artisanal garments since 2024. Lipa City's premium boutique destination.
            </p>
          </div>
          
          <div className="flex flex-col gap-6 md:gap-8">
            <h4 className="text-[10px] md:text-[11px] font-bold uppercase tracking-[0.4em] text-primary">Discover</h4>
            <div className="flex flex-col gap-4 md:gap-6">
              <Link href="/collections" className="text-[9px] md:text-[10px] font-bold uppercase tracking-[0.2em] hover:text-primary transition-colors w-fit">Full Catalog</Link>
              <Link href="/login" className="text-[9px] md:text-[10px] font-bold uppercase tracking-[0.2em] hover:text-primary transition-colors w-fit">Staff Access</Link>
            </div>
          </div>

          <div className="space-y-6 md:space-y-8 md:text-right">
            <h4 className="text-[10px] md:text-[11px] font-bold uppercase tracking-[0.4em] text-primary">Archive</h4>
            <div className="space-y-2">
              <p className="text-[9px] md:text-[10px] font-bold uppercase tracking-[0.2em]">Lipa City, Batangas</p>
              <p className="text-[8px] md:text-[9px] text-muted-foreground uppercase tracking-[0.3em]">© 2024 HADRICO PH STUDIO</p>
            </div>
          </div>
        </div>
      </footer>

      {/* Detail Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={(o) => !o && setSelectedProduct(null)}>
        <DialogContent className="sm:max-w-3xl bg-white p-0 overflow-hidden border-none shadow-2xl rounded-none">
          <DialogHeader className="sr-only"><DialogTitle>{selectedProduct?.name}</DialogTitle></DialogHeader>
          {selectedProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="bg-muted aspect-square md:aspect-auto">
                {selectedProduct.imageUrl ? (
                  <img src={selectedProduct.imageUrl} alt={selectedProduct.name} className="object-cover w-full h-full" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-16 text-muted-foreground/10" /></div>
                )}
              </div>
              <div className="p-8 md:p-12 space-y-8 md:space-y-10 flex flex-col justify-center bg-white">
                <div className="space-y-4">
                  <Badge className="bg-black text-white uppercase text-[7px] md:text-[8px] tracking-[0.4em] rounded-none px-4 md:px-5 py-2 border-none font-bold mb-2 md:mb-4">{selectedProduct.category}</Badge>
                  <h2 className="text-2xl md:text-3xl font-bold uppercase tracking-tight text-black leading-tight">{selectedProduct.name}</h2>
                  <p className="text-xl md:text-2xl font-bold text-primary">₱{selectedProduct.price.toLocaleString()}</p>
                </div>
                <Separator className="bg-muted/50" />
                <div className="space-y-3 md:space-y-4">
                  <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-[0.3em] text-muted-foreground mb-1 md:mb-2">Description</p>
                  <p className="text-[11px] md:text-xs text-black leading-relaxed italic opacity-80">
                    {selectedProduct.description || "A premium artisanal piece curated for the contemporary lifestyle, balancing minimalist aesthetics with superior craftsmanship."}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-6 md:gap-8">
                  <div className="space-y-1">
                    <p className="text-[8px] md:text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Status</p>
                    <p className={cn("text-[10px] md:text-[11px] font-bold uppercase tracking-widest", selectedProduct.stock > 0 ? "text-emerald-600" : "text-destructive")}>
                      {selectedProduct.stock > 0 ? 'In Stock' : 'Out of Stock'}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[8px] md:text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Standard Size</p>
                    <p className="text-[10px] md:text-[11px] font-bold uppercase tracking-widest text-black">{selectedProduct.size}</p>
                  </div>
                </div>
                <Button onClick={() => setSelectedProduct(null)} className="w-full rounded-none bg-black text-white uppercase text-[9px] md:text-[10px] font-bold tracking-[0.3em] h-12 md:h-14 hover:bg-primary transition-all shadow-xl">Close Catalog</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
