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
  Menu,
  Sparkles,
  Search,
  ArrowUpRight,
  Mail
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
    <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
      {/* Header */}
      <header className="px-6 lg:px-12 h-20 flex items-center border-b border-border bg-background/90 backdrop-blur-md sticky top-0 z-50">
        <Link className="flex items-center gap-3" href="/">
          <div className="w-10 h-10 rounded bg-black flex items-center justify-center text-primary font-bold text-xl shrink-0">H</div>
          <div className="flex flex-col">
            <span className="font-bold text-sm sm:text-lg tracking-tight leading-none uppercase text-black">HadriCo Ph</span>
            <span className="text-[8px] sm:text-[10px] text-muted-foreground uppercase tracking-widest mt-1 font-bold">Premium Apparel</span>
          </div>
        </Link>
        
        <nav className="ml-auto flex gap-4 items-center">
          <div className="hidden lg:flex gap-8 items-center mr-8">
            <button onClick={() => scrollToSection('featured')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-black">Collections</button>
            <button onClick={() => scrollToSection('philosophy')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-black">Philosophy</button>
            <button onClick={() => scrollToSection('studio')} className="text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-black">Studio</button>
            <Link href="/login" className="flex items-center gap-2 text-[10px] font-bold hover:text-primary transition-colors uppercase tracking-[0.2em] text-muted-foreground border-l pl-8 h-4 border-border">
              <User className="size-3" />
              Portal
            </Link>
          </div>

          <Button asChild size="sm" className="rounded-full bg-black text-white hover:bg-primary transition-all font-bold uppercase tracking-widest px-8 h-10 border-none shadow-xl shadow-black/10">
            <Link href="/collections">Shop Catalog</Link>
          </Button>

          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden h-10 w-10">
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="flex flex-col gap-8 pt-20 bg-white">
              <SheetHeader className="sr-only"><SheetTitle>Menu</SheetTitle></SheetHeader>
              <button onClick={() => scrollToSection('featured')} className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Featured Pieces</button>
              <button onClick={() => scrollToSection('philosophy')} className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Our Story</button>
              <button onClick={() => scrollToSection('studio')} className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Boutique Location</button>
              <Link href="/collections" className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b text-primary">Shop All</Link>
              <Link href="/login" className="text-left text-xs font-bold uppercase tracking-widest px-4 py-2 border-b">Staff Entry</Link>
            </SheetContent>
          </Sheet>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative w-full py-32 md:py-48 lg:py-72 flex items-center justify-center overflow-hidden bg-black text-white">
          <div className="absolute inset-0 z-0 scale-110">
            <img
              alt="Clothing Shop"
              className="object-cover w-full h-full opacity-50 grayscale hover:grayscale-0 transition-all duration-3000"
              src="https://picsum.photos/seed/hadr-hero-clothing/1920/1080"
              data-ai-hint="clothing shop"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-12">
            <div className="space-y-6">
              <Badge variant="outline" className="border-primary/50 text-primary uppercase text-[10px] tracking-[0.5em] px-6 py-1.5 rounded-full bg-primary/5 backdrop-blur-sm animate-pulse">New Arrivals 2024</Badge>
              <h1 className="text-5xl sm:text-7xl md:text-9xl font-bold tracking-tighter uppercase leading-[0.85] text-white">
                Artisanal <br /><span className="text-primary italic font-serif lowercase tracking-normal">minimalist</span> <br />Studio
              </h1>
              <p className="max-w-[700px] mx-auto text-white/60 text-[9px] sm:text-[11px] font-bold uppercase tracking-[0.4em] leading-loose">
                Premium Curated Essentials • Tailored for the Modern Lifestyle <br /> Lipa City, Batangas
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6">
              <Button asChild size="lg" className="w-full sm:w-auto px-16 rounded-none bg-primary text-white hover:bg-white hover:text-black font-bold uppercase tracking-[0.2em] h-14 md:h-16 shadow-2xl transition-all duration-500">
                <Link href="/collections">Explore Pieces <ArrowRight className="ml-3 size-4" /></Link>
              </Button>
              <Button variant="outline" size="lg" onClick={() => scrollToSection('studio')} className="w-full sm:w-auto px-16 rounded-none border-white/20 text-white hover:bg-white/10 font-bold uppercase tracking-[0.2em] h-14 md:h-16">
                Visit Studio
              </Button>
            </div>
          </div>
        </section>

        {/* Categories Grid */}
        <section className="py-24 bg-white border-b overflow-hidden">
          <div className="container px-6 mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <Link href="/collections" className="group relative aspect-[4/5] bg-muted overflow-hidden">
                <img src="https://picsum.photos/seed/hadr-tops-coll/600/800" className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-110" data-ai-hint="fashion tops" />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors" />
                <div className="absolute bottom-10 left-10 text-white space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-70">Collection</p>
                  <h3 className="text-3xl font-bold uppercase tracking-tight">Artisanal Tops</h3>
                  <div className="w-0 group-hover:w-full h-0.5 bg-primary transition-all duration-500" />
                </div>
              </Link>
              <Link href="/collections" className="group relative aspect-[4/5] bg-muted overflow-hidden mt-12 md:mt-0">
                <img src="https://picsum.photos/seed/hadr-pants-coll/600/800" className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-110" data-ai-hint="tailored pants" />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors" />
                <div className="absolute bottom-10 left-10 text-white space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-70">Selection</p>
                  <h3 className="text-3xl font-bold uppercase tracking-tight">Tailored Bottoms</h3>
                  <div className="w-0 group-hover:w-full h-0.5 bg-primary transition-all duration-500" />
                </div>
              </Link>
              <Link href="/collections" className="group relative aspect-[4/5] bg-muted overflow-hidden mt-12 md:mt-0">
                <img src="https://picsum.photos/seed/hadr-minimal/1200/1200" className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-110" data-ai-hint="minimalist fashion" />
                <div className="absolute inset-0 bg-black/20 group-hover:bg-black/40 transition-colors" />
                <div className="absolute bottom-10 left-10 text-white space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-70">Essentials</p>
                  <h3 className="text-3xl font-bold uppercase tracking-tight">Studio Objects</h3>
                  <div className="w-0 group-hover:w-full h-0.5 bg-primary transition-all duration-500" />
                </div>
              </Link>
            </div>
          </div>
        </section>

        {/* Featured Items */}
        <section id="featured" className="py-24 md:py-32 bg-[#FDFDFD]">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-24 gap-8">
              <div className="space-y-6">
                <div className="flex items-center gap-4">
                  <div className="h-px w-12 bg-primary" />
                  <p className="text-primary font-bold text-[10px] uppercase tracking-[0.5em]">The Selection</p>
                </div>
                <h2 className="text-4xl md:text-5xl font-bold text-black uppercase tracking-tighter leading-none">Curated <br />Featured Pieces</h2>
              </div>
              <Link href="/collections" className="group text-black font-bold text-[10px] uppercase tracking-widest hover:text-primary transition-colors flex items-center gap-3 border-b-2 border-black/5 pb-2">
                View Full Catalog <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
              </Link>
            </div>

            {isProductsLoading ? (
              <div className="flex flex-col items-center justify-center py-48 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Studio Catalog...</p>
              </div>
            ) : featuredProducts && featuredProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-12 md:gap-16">
                {featuredProducts.map((product) => {
                  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                  return (
                    <div key={product.id} className="group flex flex-col gap-8">
                      <div className="relative aspect-[3/4] bg-muted overflow-hidden border border-black/5 shadow-2xl shadow-black/5">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full transition-transform duration-1000 group-hover:scale-105" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-10 text-muted-foreground/20" /></div>
                        )}
                        <div className="absolute top-6 left-6 flex flex-col gap-3">
                          <Badge className="bg-black text-white uppercase text-[8px] tracking-[0.3em] rounded-none px-5 py-2 border-none font-bold shadow-xl">{product.category}</Badge>
                          {hasDiscount && <Badge className="bg-primary text-white uppercase text-[8px] tracking-[0.3em] rounded-none px-5 py-2 border-none font-bold shadow-xl">Exclusive Offer</Badge>}
                        </div>
                        <div className="absolute inset-0 bg-black/80 opacity-0 group-hover:opacity-100 transition-all duration-500 flex flex-col items-center justify-center backdrop-blur-sm p-12 text-center space-y-6">
                           <p className="text-white/60 text-[10px] uppercase font-bold tracking-[0.3em]">Quick Overview</p>
                           <h4 className="text-white text-xl font-bold uppercase tracking-tight">{product.name}</h4>
                           <Button onClick={() => setSelectedProduct(product)} variant="outline" className="rounded-none border-primary text-primary hover:bg-primary hover:text-black font-bold uppercase text-[10px] tracking-widest h-14 px-12">View Piece</Button>
                        </div>
                      </div>
                      <div className="flex justify-between items-start px-2">
                        <div className="space-y-2 min-w-0">
                          <h3 className="text-[12px] font-bold text-black uppercase tracking-widest leading-tight truncate pr-4">{product.name}</h3>
                          <p className="text-[9px] text-muted-foreground uppercase font-bold tracking-widest opacity-60">Verified Artisanal Fragment</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={cn("font-bold text-lg tracking-tighter", hasDiscount ? "text-primary" : "text-black")}>₱{product.price.toLocaleString()}</p>
                          {hasDiscount && <p className="text-[10px] text-muted-foreground line-through opacity-40">₱{product.compareAtPrice?.toLocaleString()}</p>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-48 text-center border-2 border-dashed border-black/5 rounded-3xl bg-muted/10 space-y-6">
                <ShoppingBag className="size-16 mx-auto text-muted-foreground/20" />
                <p className="text-muted-foreground text-[11px] font-bold uppercase tracking-[0.4em]">New Arrivals in Provision</p>
              </div>
            )}
          </div>
        </section>

        {/* Philosophy Section */}
        <section id="philosophy" className="py-32 bg-black text-white overflow-hidden">
          <div className="container px-6 mx-auto">
            <div className="grid lg:grid-cols-2 gap-24 items-center">
               <div className="relative aspect-square">
                  <img src="https://picsum.photos/seed/hadr-studio-edit/1200/1600" className="object-cover w-full h-full grayscale opacity-80" data-ai-hint="fashion garments" />
                  <div className="absolute -bottom-12 -right-12 size-64 bg-primary/10 backdrop-blur-3xl rounded-full blur-3xl" />
                  <div className="absolute top-12 left-12 p-8 border border-white/10 bg-black/40 backdrop-blur-md hidden md:block">
                     <p className="text-primary font-bold text-[10px] uppercase tracking-[0.5em] mb-4">Established</p>
                     <p className="text-4xl font-bold tracking-tighter">2024</p>
                  </div>
               </div>
               <div className="space-y-12">
                  <div className="space-y-6">
                    <p className="text-primary font-bold text-[10px] uppercase tracking-[0.6em]">Our Philosophy</p>
                    <h2 className="text-5xl md:text-7xl font-bold uppercase tracking-tighter leading-none">The Art of <br />Premium <br />Restraint</h2>
                  </div>
                  <p className="text-white/60 text-lg md:text-xl font-medium leading-relaxed italic border-l-2 border-primary pl-10 py-2">
                    "HadriCo Ph is not just a boutique; it's a reflection of intentional living. We curate pieces that celebrate craftsmanship and the quiet power of minimalist aesthetics."
                  </p>
                  <div className="space-y-6 text-white/40 text-xs font-bold uppercase tracking-[0.3em] leading-loose">
                     <p>Rooted in the vibrant culture of Lipa City, Batangas, we bridge the gap between contemporary global fashion and local artisanal dedication.</p>
                     <p>Every piece in our studio is hand-selected to ensure it meets our rigorous standards of quality, longevity, and timeless style.</p>
                  </div>
                  <Button asChild variant="outline" className="rounded-none border-white/20 text-white hover:bg-white hover:text-black h-16 px-16 uppercase text-[10px] font-bold tracking-[0.3em]">
                    <Link href="/collections">Discover the Ethos</Link>
                  </Button>
               </div>
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section id="reflections" className="py-32 bg-[#F9F9F9]">
          <div className="container px-6 mx-auto text-center space-y-24">
            <div className="space-y-6">
              <p className="text-primary font-bold text-[10px] uppercase tracking-[0.6em]">Voices of the Society</p>
              <h2 className="text-4xl md:text-6xl font-bold uppercase tracking-tighter text-black">Client Reflections</h2>
              <div className="h-1.5 w-32 bg-black mx-auto" />
            </div>

            {isTestimonialsLoading ? (
              <div className="flex justify-center py-24"><Loader2 className="size-10 animate-spin text-primary" /></div>
            ) : testimonials && testimonials.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12 md:gap-16">
                {testimonials.map((t) => (
                  <div key={t.id} className="p-12 md:p-16 bg-white rounded-none border border-black/5 shadow-2xl shadow-black/[0.03] text-left space-y-10 relative group hover:border-primary transition-colors duration-500">
                    <Quote className="size-12 text-primary/10 absolute top-12 right-12 group-hover:text-primary/20 transition-colors" />
                    <p className="text-sm md:text-base font-medium text-muted-foreground leading-loose italic relative z-10">"{t.quote}"</p>
                    <div className="flex items-center gap-6 pt-10 border-t border-black/5">
                      <div className="size-14 rounded-full bg-black text-primary flex items-center justify-center font-bold text-sm uppercase shrink-0 border-2 border-primary/20">{t.author?.[0]}</div>
                      <div className="min-w-0">
                        <p className="text-[12px] font-bold uppercase tracking-[0.2em] text-black truncate">{t.author}</p>
                        <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60 truncate mt-1">{t.location}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-[11px] font-bold uppercase tracking-[0.4em] opacity-30 italic">Registry of reflections currently empty.</p>
            )}
          </div>
        </section>

        {/* Newsletter Section */}
        <section className="py-32 bg-primary text-white">
           <div className="container px-6 mx-auto max-w-4xl text-center space-y-12">
              <div className="space-y-6">
                <Sparkles className="size-10 mx-auto opacity-50" />
                <h2 className="text-4xl md:text-6xl font-bold uppercase tracking-tighter leading-none">Join the Society</h2>
                <p className="text-white/80 text-[10px] md:text-[12px] font-bold uppercase tracking-[0.4em] leading-relaxed">Early access to new drops, studio events, and premium fragments.</p>
              </div>
              <div className="flex flex-col sm:flex-row gap-4 max-w-2xl mx-auto">
                 <div className="relative flex-1">
                    <Mail className="absolute left-6 top-1/2 -translate-y-1/2 size-5 text-white/50" />
                    <input className="w-full bg-white/10 border-2 border-white/20 h-16 px-16 text-white placeholder:text-white/40 focus:bg-white/20 focus:border-white outline-none font-bold text-xs uppercase tracking-widest transition-all" placeholder="EMAIL ADDRESS" />
                 </div>
                 <Button className="h-16 px-16 bg-black text-white hover:bg-white hover:text-black font-bold uppercase text-[11px] tracking-[0.3em] transition-all duration-500 rounded-none border-none">Authorize</Button>
              </div>
           </div>
        </section>

        {/* Studio Info */}
        <section id="studio" className="py-32 bg-white">
          <div className="container px-6 mx-auto grid lg:grid-cols-2 gap-24 items-center">
            <div className="space-y-16">
              <div className="space-y-8">
                <div className="flex items-center gap-4">
                  <div className="h-px w-12 bg-primary" />
                  <p className="text-primary font-bold text-[10px] uppercase tracking-[0.6em]">Visit Us</p>
                </div>
                <h2 className="text-5xl md:text-6xl font-bold uppercase tracking-tighter text-black">The Boutique Studio</h2>
                <p className="text-muted-foreground text-xs md:text-sm font-bold uppercase tracking-[0.3em] leading-loose max-w-md">
                  Experience our curated fragments in person at our minimalist physical sanctuary.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-16 border-l-2 border-black/5 pl-12">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 font-bold text-xs uppercase tracking-[0.4em] text-black">
                    <MapPin className="size-5 text-primary" /> Sanctuary
                  </div>
                  <p className="text-[10px] md:text-[11px] text-muted-foreground leading-loose uppercase font-bold tracking-[0.2em] opacity-80">
                    61 A. Mabini St. Brgy 5<br />
                    Lipa City, Batangas<br />
                    Philippines
                  </p>
                </div>
                <div className="space-y-6">
                  <div className="flex items-center gap-4 font-bold text-xs uppercase tracking-[0.4em] text-black">
                    <Clock className="size-5 text-primary" /> Availability
                  </div>
                  <p className="text-[10px] md:text-[11px] text-muted-foreground leading-loose uppercase font-bold tracking-[0.2em] opacity-80">
                    Monday - Sunday<br />
                    9:00 AM - 7:00 PM
                  </p>
                </div>
              </div>

              <div className="pt-12 flex flex-wrap gap-12 border-t border-black/5">
                <a href="https://facebook.com/hadricoph" target="_blank" className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-[0.4em] hover:text-primary transition-colors text-black"><Facebook className="size-5" /> FB</a>
                <a href="https://instagram.com/hadricoph" target="_blank" className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-[0.4em] hover:text-primary transition-colors text-black"><Instagram className="size-5" /> IG</a>
                <a href="https://vt.tiktok.com/ZS9cmR9oW/" target="_blank" className="flex items-center gap-4 text-[10px] font-bold uppercase tracking-[0.4em] hover:text-primary transition-colors text-black"><Smartphone className="size-5" /> TT</a>
              </div>
            </div>

            <div className="aspect-[4/5] bg-muted overflow-hidden border border-black/5 shadow-2xl relative group w-full max-w-lg mx-auto lg:max-w-none">
              <img 
                src="https://picsum.photos/seed/hadr-studio-interior/1200/1200" 
                className="object-cover w-full h-full grayscale transition-all duration-3000 group-hover:grayscale-0 scale-105" 
                alt="HadriCo Studio Interior" 
                data-ai-hint="clothing boutique" 
              />
              <div className="absolute inset-0 border-[40px] border-white/5 pointer-events-none" />
              <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-all duration-1000" />
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="py-32 bg-black text-white border-t border-white/5">
        <div className="container px-6 mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-24 items-start mb-32">
            <div className="space-y-10 col-span-1 md:col-span-2">
              <Link className="flex items-center gap-4" href="/">
                <div className="w-12 h-12 rounded bg-primary flex items-center justify-center text-black font-bold text-2xl">H</div>
                <div className="flex flex-col">
                  <span className="font-bold text-xl tracking-tighter uppercase">HadriCo Ph</span>
                  <span className="text-[8px] text-primary uppercase tracking-[0.5em] font-bold">Premium Fragments</span>
                </div>
              </Link>
              <p className="text-[10px] md:text-[11px] text-white/40 uppercase tracking-[0.3em] font-bold leading-loose max-w-md">
                Curating contemporary essentials and artisanal garments for those who value intentionality and premium aesthetics since 2024. Lipa City's destination for the modern minimalist.
              </p>
            </div>
            
            <div className="flex flex-col gap-10">
              <h4 className="text-[10px] font-bold uppercase tracking-[0.6em] text-primary">Discover</h4>
              <div className="flex flex-col gap-6">
                <Link href="/collections" className="text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-all w-fit border-b border-transparent hover:border-primary">Studio Catalog</Link>
                <Link href="/login" className="text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-all w-fit border-b border-transparent hover:border-primary">Operational Hub</Link>
                <Link href="/collections" className="text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-all w-fit border-b border-transparent hover:border-primary">New Provision</Link>
              </div>
            </div>

            <div className="space-y-10 md:text-right">
              <h4 className="text-[10px] font-bold uppercase tracking-[0.6em] text-primary">Location</h4>
              <div className="space-y-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-white/80">Lipa City, Batangas</p>
                <p className="text-[9px] text-white/30 uppercase tracking-[0.4em] font-bold">© 2024 HADRICO PH STUDIO <br /> ALL FRAGMENTS RESERVED</p>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col md:flex-row justify-between items-center gap-8 pt-16 border-t border-white/10 text-white/20 text-[9px] font-bold uppercase tracking-[0.5em]">
             <div className="flex gap-12">
                <span>Terms of Service</span>
                <span>Privacy Registry</span>
                <span>Cookie Audit</span>
             </div>
             <div className="flex items-center gap-3">
                <span>Designed & Verified for the Modern Age</span>
             </div>
          </div>
        </div>
      </footer>

      {/* Detail Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={(o) => !o && setSelectedProduct(null)}>
        <DialogContent className="sm:max-w-4xl bg-white p-0 overflow-hidden border-none shadow-3xl rounded-none">
          <DialogHeader className="sr-only"><DialogTitle>{selectedProduct?.name}</DialogTitle></DialogHeader>
          {selectedProduct && (
            <div className="grid grid-cols-1 md:grid-cols-2 h-full max-h-[90vh]">
              <div className="bg-muted aspect-square md:aspect-auto h-full">
                {selectedProduct.imageUrl ? (
                  <img src={selectedProduct.imageUrl} alt={selectedProduct.name} className="object-cover w-full h-full" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center"><ImageIcon className="size-16 text-muted-foreground/10" /></div>
                )}
              </div>
              <div className="p-12 md:p-20 space-y-12 flex flex-col justify-center bg-white overflow-y-auto">
                <div className="space-y-6">
                  <Badge className="bg-black text-white uppercase text-[9px] tracking-[0.5em] rounded-none px-6 py-2 border-none font-bold mb-6">{selectedProduct.category}</Badge>
                  <h2 className="text-4xl font-bold uppercase tracking-tighter text-black leading-none">{selectedProduct.name}</h2>
                  <p className="text-3xl font-bold text-primary tracking-tighter">₱{selectedProduct.price.toLocaleString()}</p>
                </div>
                
                <Separator className="bg-black/5" />
                
                <div className="space-y-6">
                  <p className="text-[10px] font-bold uppercase tracking-[0.5em] text-muted-foreground">The Narrative</p>
                  <p className="text-xs md:text-sm text-black/70 leading-relaxed italic pr-8">
                    {selectedProduct.description || "A masterfully crafted fragment, selected for its superior material integrity and minimalist silhouette. Designed to exist as a timeless staple within a curated wardrobe."}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-12">
                  <div className="space-y-2">
                    <p className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted-foreground">Studio Status</p>
                    <p className={cn("text-xs font-bold uppercase tracking-widest", selectedProduct.stock > 0 ? "text-emerald-600" : "text-destructive")}>
                      {selectedProduct.stock > 0 ? `Available (${selectedProduct.stock})` : 'Provision Depleted'}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[9px] font-bold uppercase tracking-[0.4em] text-muted-foreground">Standard Spec</p>
                    <p className="text-xs font-bold uppercase tracking-widest text-black">Size {selectedProduct.size}</p>
                  </div>
                </div>

                <div className="pt-8 space-y-4">
                  <Button asChild className="w-full rounded-none bg-black text-white uppercase text-[11px] font-bold tracking-[0.4em] h-16 hover:bg-primary hover:text-black transition-all shadow-2xl">
                    <Link href="/collections">Enter Catalog to Purchase</Link>
                  </Button>
                  <button onClick={() => setSelectedProduct(null)} className="w-full text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-black transition-colors">Return to Showcase</button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

