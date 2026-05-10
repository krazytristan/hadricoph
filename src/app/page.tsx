"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  ChevronRight, 
  ArrowRight, 
  Loader2,
  Sparkles,
  LogIn,
  Maximize2,
  Shirt,
  MapPin,
  Clock,
  Instagram,
  Facebook,
  Smartphone,
  CheckCircle2,
  ImageIcon,
  Quote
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

  // Fetch Testimonials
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
    <div className="flex flex-col min-h-screen bg-background selection:bg-primary selection:text-black">
      {/* Premium Header */}
      <header className="px-6 lg:px-12 h-20 flex items-center border-b border-white/5 bg-background/80 backdrop-blur-xl sticky top-0 z-50">
        <Link className="flex items-center justify-center gap-3" href="/">
          <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl shadow-[0_0_20px_rgba(212,175,55,0.2)]">
            H
          </div>
          <div className="flex flex-col">
            <span className="font-headline font-bold text-xl tracking-tight text-white leading-none">HadriCo</span>
            <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] font-body mt-1">Premium Ph</span>
          </div>
        </Link>
        <nav className="ml-auto flex gap-4 sm:gap-8 items-center">
          <button onClick={() => scrollToSection('featured')} className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden lg:block">Signature Edit</button>
          <button onClick={() => scrollToSection('philosophy')} className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden lg:block">Philosophy</button>
          <button onClick={() => scrollToSection('reflections')} className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden lg:block">Reflections</button>
          <button onClick={() => scrollToSection('studio')} className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden lg:block">The Studio</button>
          <div className="h-4 w-px bg-white/10 hidden md:block" />
          <Button asChild variant="ghost" className="text-white hover:text-primary hover:bg-white/5 text-[10px] font-bold uppercase tracking-widest gap-2">
            <Link href="/login"><LogIn className="size-3" /> Staff Portal</Link>
          </Button>
          <Button asChild className="bg-primary text-black font-bold text-[10px] uppercase tracking-widest px-6 h-10 rounded-full shadow-[0_4px_20px_rgba(212,175,55,0.2)] transition-all hover:scale-105 active:scale-95">
            <Link href="/collections">Shop Catalog</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Cinematic Hero */}
        <section className="relative w-full py-24 md:py-32 lg:py-64 flex items-center justify-center overflow-hidden border-b border-white/5">
          <div className="absolute inset-0 z-0">
            <img
              alt="HadriCo Premium Apparel Display"
              className="object-cover w-full h-full opacity-30 grayscale"
              src="https://picsum.photos/seed/hadr-hero-clothing/1920/1080"
              data-ai-hint="clothing display"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-8 md:space-y-10">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-widest mb-4">
              <Sparkles className="size-3 animate-pulse" /> Established in Lipa City
            </div>
            
            <div className="space-y-4">
              <h1 className="text-4xl sm:text-6xl md:text-9xl font-bold tracking-tighter text-white font-headline leading-[1] sm:leading-[0.85] uppercase">
                THE ART OF <br /> <span className="text-primary italic">PREMIUM</span> APPAREL
              </h1>
              <p className="max-w-[700px] mx-auto text-muted-foreground text-xs sm:text-sm md:text-xl font-medium leading-relaxed uppercase tracking-widest opacity-60">
                Contemporary Minimalist Essentials • Curated for the Modern Lifestyle
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-8 md:pt-12">
              <Button asChild size="lg" className="w-full sm:w-auto px-12 rounded-full h-16 text-base font-bold bg-primary text-black hover:bg-primary/90 transition-all hover:scale-105 shadow-[0_10px_40px_rgba(212,175,55,0.2)]">
                <Link href="/collections">
                  View Signature Pieces <ArrowRight className="ml-2 size-5" />
                </Link>
              </Button>
              <button onClick={() => scrollToSection('studio')} className="text-white font-bold text-xs sm:text-sm uppercase tracking-[0.3em] hover:text-primary transition-colors flex items-center gap-2 group">
                Visit Our Studio <ChevronRight className="size-4 transition-transform group-hover:translate-x-1" />
              </button>
            </div>
          </div>
        </section>

        {/* Featured Showcase */}
        <section id="featured" className="w-auto py-24 md:py-32 bg-card border-b border-white/5 scroll-mt-20">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-16 md:mb-24 gap-8">
              <div className="space-y-6">
                <div className="flex items-center gap-3 text-primary font-bold text-[10px] uppercase tracking-[0.4em]">
                  <div className="h-px w-12 bg-primary" /> Signature Edit
                </div>
                <h2 className="text-3xl md:text-6xl font-bold tracking-tight text-white font-headline uppercase leading-none tracking-tighter">The Artisan <span className="text-primary">Narrative</span></h2>
                <p className="text-muted-foreground text-sm md:text-lg font-medium opacity-60 max-w-lg">Hand-finished garments that balance contemporary silhouettes with a timeless artisanal heritage.</p>
              </div>
              <Link href="/collections" className="w-full md:w-auto text-center text-primary font-bold text-xs uppercase tracking-widest hover:underline flex items-center justify-center gap-2 border border-primary/20 px-8 py-4 rounded-full hover:bg-primary/5 transition-all shadow-lg">
                Explore Full Catalog <ChevronRight className="size-4" />
              </Link>
            </div>

            {isProductsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Boutique Showcase...</p>
              </div>
            ) : featuredProducts && featuredProducts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 md:gap-12">
                {featuredProducts.map((product) => {
                  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;
                  return (
                    <div key={product.id} className="group flex flex-col gap-6 md:gap-8 bg-background/50 rounded-[2rem] md:rounded-[2.5rem] p-5 md:p-6 border border-white/5 hover:border-primary/20 transition-all duration-700 hover:shadow-[0_30px_70px_rgba(0,0,0,0.6)]">
                      <div className="relative aspect-[4/5] rounded-2xl md:rounded-3xl overflow-hidden bg-secondary flex items-center justify-center">
                        {product.imageUrl ? (
                          <img src={product.imageUrl} alt={product.name} className="object-cover w-full h-full grayscale group-hover:grayscale-0 transition-all duration-1000 group-hover:scale-110" data-ai-hint="fashion item" />
                        ) : (
                          <ImageIcon className="size-16 text-white/5" />
                        )}
                        <div className="absolute top-4 left-4 md:top-6 md:left-6 flex flex-col gap-2">
                          <Badge className="bg-primary text-black font-bold text-[9px] md:text-[10px] uppercase tracking-widest rounded-lg border-none px-3 py-1.5 shadow-xl">{product.category}</Badge>
                          {hasDiscount && (
                            <Badge className="bg-red-600 text-white font-bold text-[9px] md:text-[10px] uppercase tracking-widest rounded-lg border-none px-3 py-1.5 shadow-xl">Special Selection</Badge>
                          )}
                        </div>
                        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-all duration-500 flex flex-col items-center justify-center gap-4">
                          <Button onClick={() => setSelectedProduct(product)} className="bg-white text-black hover:bg-primary hover:text-black rounded-full px-8 md:px-10 h-10 md:h-12 font-bold uppercase tracking-widest text-[10px] md:text-xs shadow-2xl">
                            <Maximize2 className="size-4 mr-2" /> Detail Archive
                          </Button>
                        </div>
                      </div>
                      <div className="space-y-2 md:space-y-3 px-2">
                        <div className="flex justify-between items-start gap-4">
                          <h3 className="text-xl md:text-2xl font-bold text-white font-headline tracking-tight group-hover:text-primary transition-colors uppercase truncate">{product.name}</h3>
                          <div className="flex flex-col items-end">
                            <span className={cn("font-bold text-lg md:text-xl font-headline tracking-tighter whitespace-nowrap", hasDiscount ? "text-primary" : "text-white")}>
                              ₱{product.price.toLocaleString()}
                            </span>
                            {hasDiscount && (
                              <span className="text-[10px] md:text-[12px] text-muted-foreground line-through opacity-40">
                                ₱{product.compareAtPrice?.toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                        <p className="text-[9px] md:text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] opacity-40">Limited Studio Release • Premium Edition</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="py-24 md:py-32 text-center space-y-8 bg-white/[0.02] rounded-[3rem] border border-dashed border-white/10 px-6">
                <ShoppingBag className="size-12 md:size-16 mx-auto text-muted-foreground opacity-10" />
                <div className="space-y-2">
                   <p className="text-white font-bold font-headline uppercase tracking-widest text-lg md:text-xl">New Volumes Arriving Soon</p>
                   <p className="text-xs text-muted-foreground">Follow @hadrico.ph for seasonal drop updates.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Philosophy Section */}
        <section id="philosophy" className="w-auto py-24 md:py-32 border-b border-white/5 bg-background scroll-mt-20">
          <div className="container px-6 mx-auto">
            <div className="grid lg:grid-cols-2 gap-16 md:gap-24 items-center">
               <div className="space-y-10 md:space-y-12">
                  <div className="space-y-6">
                    <div className="flex items-center gap-3 text-primary font-bold text-[10px] uppercase tracking-[0.4em]">
                      <div className="h-px w-12 bg-primary" /> Our Ethos
                    </div>
                    <h2 className="text-3xl md:text-6xl font-bold text-white font-headline uppercase leading-none tracking-tighter">Defining the <br /><span className="text-primary">Standard</span></h2>
                  </div>
                  
                  <div className="grid gap-8 md:gap-10">
                    <div className="flex gap-4 md:gap-6 group">
                       <div className="size-12 md:size-14 rounded-2xl bg-white/5 flex items-center justify-center text-primary shrink-0 transition-colors group-hover:bg-primary group-hover:text-black">
                          <Shirt className="size-6 md:size-7" />
                       </div>
                       <div className="space-y-2">
                          <h3 className="text-base md:text-lg font-bold text-white uppercase tracking-tight">Artisanal Materials</h3>
                          <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">We source ethically produced, high-thread-count fabrics designed to provide a premium feel and long-term durability.</p>
                       </div>
                    </div>
                    <div className="flex gap-4 md:gap-6 group">
                       <div className="size-12 md:size-14 rounded-2xl bg-white/5 flex items-center justify-center text-primary shrink-0 transition-colors group-hover:bg-primary group-hover:text-black">
                          <Sparkles className="size-6 md:size-7" />
                       </div>
                       <div className="space-y-2">
                          <h3 className="text-base md:text-lg font-bold text-white uppercase tracking-tight">Signature Fit</h3>
                          <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">Our patterns are meticulously engineered in-studio to ensure a silhouette that is contemporary yet comfortable.</p>
                       </div>
                    </div>
                    <div className="flex gap-4 md:gap-6 group">
                       <div className="size-12 md:size-14 rounded-2xl bg-white/5 flex items-center justify-center text-primary shrink-0 transition-colors group-hover:bg-primary group-hover:text-black">
                          <MapPin className="size-6 md:size-7" />
                       </div>
                       <div className="space-y-2">
                          <h3 className="text-base md:text-lg font-bold text-white uppercase tracking-tight">Boutique Heritage</h3>
                          <p className="text-xs md:text-sm text-muted-foreground leading-relaxed">Rooted in Lipa City, HadriCo is a testament to local artisanal craft blended with global fashion standards.</p>
                       </div>
                    </div>
                  </div>
               </div>

               <div className="relative">
                  <div className="absolute -top-10 -left-10 size-48 bg-primary/20 blur-[100px] rounded-full hidden md:block" />
                  <div className="relative rounded-[2rem] md:rounded-[3rem] overflow-hidden border border-white/5 shadow-2xl">
                    <img 
                      src="https://picsum.photos/seed/hadr-studio-edit/1200/1600" 
                      alt="HadriCo Editorial" 
                      className="object-cover w-full aspect-[4/5] grayscale hover:grayscale-0 transition-all duration-1000"
                      data-ai-hint="fashion detail"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                    <div className="absolute bottom-8 left-8 right-8 md:bottom-12 md:left-12 md:right-12">
                       <p className="text-primary font-bold text-[9px] md:text-[10px] uppercase tracking-[0.4em] mb-2">Editorial Volume I</p>
                       <h4 className="text-xl md:text-2xl font-headline font-bold text-white uppercase leading-none">Minimalist <br /> Essentials</h4>
                    </div>
                  </div>
               </div>
            </div>
          </div>
        </section>

        {/* Client Reflections (Testimonials) */}
        <section id="reflections" className="w-auto py-24 md:py-32 bg-card border-b border-white/5 scroll-mt-20">
          <div className="container px-6 mx-auto">
             <div className="text-center space-y-6 mb-16 md:mb-24">
                <div className="inline-flex items-center gap-3 text-primary font-bold text-[10px] uppercase tracking-[0.4em]">
                  <div className="h-px w-8 bg-primary" /> Client Reflections
                </div>
                <h2 className="text-3xl md:text-6xl font-bold text-white font-headline uppercase leading-none tracking-tighter">Voices of the <span className="text-primary">Studio</span></h2>
                <p className="max-w-2xl mx-auto text-muted-foreground text-sm md:text-lg font-medium opacity-60">Experiences curated from our Lipa City boutique patrons.</p>
             </div>

             {isTestimonialsLoading ? (
               <div className="flex justify-center py-24">
                  <Loader2 className="size-10 animate-spin text-primary opacity-20" />
               </div>
             ) : testimonials && testimonials.length > 0 ? (
               <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
                  {testimonials.map((t) => (
                    <div key={t.id} className="relative group p-8 rounded-[2rem] bg-background/50 border border-white/5 hover:border-primary/20 transition-all duration-500">
                       <Quote className="absolute top-8 right-8 size-10 text-primary/10 group-hover:text-primary/20 transition-colors" />
                       <div className="space-y-6 relative z-10">
                          <p className="text-white text-sm md:text-base leading-relaxed font-medium italic opacity-80">
                            "{t.quote}"
                          </p>
                          <div className="pt-4 flex items-center gap-4">
                             <div className="size-12 rounded-2xl bg-white/5 flex items-center justify-center text-primary font-bold text-sm uppercase border border-white/5 shadow-inner">
                                {t.author?.[0]}
                             </div>
                             <div className="flex flex-col">
                                <span className="text-sm font-bold text-white uppercase tracking-tight">{t.author}</span>
                                <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">{t.location || 'Patron'}</span>
                             </div>
                          </div>
                       </div>
                    </div>
                  ))}
               </div>
             ) : (
               <div className="py-24 text-center border border-dashed border-white/10 rounded-[2rem] opacity-30">
                  <p className="text-[10px] font-bold uppercase tracking-[0.3em]">Reflections Arriving Soon</p>
               </div>
             )}
          </div>
        </section>

        {/* Visit Us Section */}
        <section id="studio" className="w-full py-24 md:py-32 bg-card/30 scroll-mt-20">
          <div className="container px-6 mx-auto">
             <div className="bg-background rounded-[2.5rem] md:rounded-[4rem] overflow-hidden border border-white/5 shadow-2xl grid lg:grid-cols-12">
                <div className="lg:col-span-7 p-8 md:p-16 lg:p-24 space-y-10 md:space-y-12">
                   <div className="space-y-6">
                      <div className="flex items-center gap-3 text-primary font-bold text-[10px] uppercase tracking-[0.4em]">
                        <div className="h-px w-12 bg-primary" /> The Studio
                      </div>
                      <h2 className="text-3xl md:text-6xl font-bold text-white font-headline uppercase leading-none tracking-tighter">Visit the <br /> <span className="text-primary">Home</span> of Style</h2>
                      <p className="text-muted-foreground text-base md:text-lg leading-relaxed max-w-md">Experience the textures and fit of our signature pieces in person at our Lipa City studio.</p>
                   </div>

                   <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-12">
                      <div className="space-y-4">
                         <div className="flex items-center gap-3 text-white font-bold text-xs uppercase tracking-widest">
                            <MapPin className="size-5 text-primary" /> Location
                         </div>
                         <div className="text-muted-foreground text-xs md:text-sm space-y-1 ml-8">
                            <p className="font-bold text-white">61 A. Mabini St. Brgy 5</p>
                            <p>Lipa City, Batangas</p>
                            <p>Philippines</p>
                         </div>
                      </div>
                      <div className="space-y-4">
                         <div className="flex items-center gap-3 text-white font-bold text-xs uppercase tracking-widest">
                            <Clock className="size-5 text-primary" /> Studio Hours
                         </div>
                         <div className="text-muted-foreground text-xs md:text-sm space-y-1 ml-8">
                            <p className="font-bold text-white">Daily Operations</p>
                            <p>9:00 AM to 7:00 PM</p>
                         </div>
                      </div>
                   </div>

                   <Separator className="bg-white/5" />

                   <div className="flex flex-wrap gap-8 md:gap-10">
                      <div className="space-y-4">
                        <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-[0.3em]">Follow the Society</p>
                        <div className="flex flex-wrap gap-6 md:gap-8">
                           <a href="https://facebook.com/hadricoph" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                              <Facebook className="size-4" /> HadriCo Ph
                           </a>
                           <a href="https://instagram.com/hadricoph" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                              <Instagram className="size-4" /> @hadricoph
                           </a>
                           <a href="https://vt.tiktok.com/ZS9cmR9oW/?page=TikTokShop" target="_blank" rel="noopener noreferrer" className="text-white hover:text-primary transition-colors flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
                              <Smartphone className="size-4" /> TikTok Shop
                           </a>
                        </div>
                      </div>
                   </div>
                </div>
                <div className="lg:col-span-5 relative hidden lg:block">
                   <img 
                    src="https://picsum.photos/seed/hadr-studio-interior/1200/1600" 
                    className="object-cover w-full h-full grayscale" 
                    alt="Studio Interior"
                    data-ai-hint="boutique interior"
                   />
                   <div className="absolute inset-0 bg-primary/10 mix-blend-overlay" />
                   <div className="absolute inset-0 bg-gradient-to-r from-background to-transparent" />
                </div>
             </div>
          </div>
        </section>

        {/* Closing CTA */}
        <section className="w-full py-32 md:py-48 text-center bg-background relative overflow-hidden">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[300px] md:size-[600px] bg-primary/5 blur-[100px] md:blur-[150px] rounded-full pointer-events-none" />
          <div className="container px-6 mx-auto space-y-8 md:space-y-12 relative z-10">
             <h2 className="text-4xl sm:text-5xl md:text-8xl font-headline font-bold text-white uppercase tracking-tighter leading-none">
                Experience <br /> <span className="text-primary italic">HadriCo</span> Ph.
             </h2>
             <p className="max-w-2xl mx-auto text-muted-foreground text-sm md:text-lg font-medium opacity-60 uppercase tracking-[0.2em] px-4">
                Elevate your everyday with HadriCo Ph artisanal minimalist essentials.
             </p>
             <div className="pt-8">
                <Button asChild size="lg" className="w-full sm:w-auto bg-primary text-black font-bold h-16 px-16 rounded-full text-base uppercase tracking-widest shadow-[0_10px_40px_rgba(212,175,55,0.3)] hover:scale-105 transition-all">
                   <Link href="/collections">Explore Catalog</Link>
                </Button>
             </div>
          </div>
        </section>
      </main>

      {/* Product Narrative Modal */}
      <Dialog open={!!selectedProduct} onOpenChange={(open) => !open && setSelectedProduct(null)}>
        <DialogContent className="sm:max-w-[900px] p-0 bg-card border-white/10 overflow-hidden shadow-2xl rounded-3xl">
          <DialogHeader className="sr-only">
            <DialogTitle>{selectedProduct?.name}</DialogTitle>
          </DialogHeader>
          {selectedProduct && (
            <div className="grid md:grid-cols-2 gap-0 h-full max-h-[90vh] overflow-y-auto md:overflow-hidden">
              <div className="relative aspect-square md:aspect-auto bg-secondary flex items-center justify-center">
                {selectedProduct.imageUrl ? (
                  <img src={selectedProduct.imageUrl} alt={selectedProduct.name} className="object-cover w-full h-full grayscale" />
                ) : (
                  <ImageIcon className="size-20 text-white/5" />
                )}
                <div className="absolute top-6 left-6 md:top-8 md:left-8 flex flex-col gap-2">
                  <Badge className="bg-primary text-black font-bold uppercase tracking-widest shadow-2xl px-4 py-1.5 rounded-lg border-none text-[10px]">{selectedProduct.category}</Badge>
                  {selectedProduct.compareAtPrice && selectedProduct.compareAtPrice > selectedProduct.price && (
                    <Badge className="bg-red-600 text-white font-bold uppercase tracking-widest shadow-2xl px-4 py-1.5 rounded-lg border-none text-[10px]">Limited Collection</Badge>
                  )}
                </div>
              </div>
              <div className="p-8 md:p-16 flex flex-col justify-center gap-8 md:gap-10 bg-card relative">
                <div className="space-y-6">
                  <div className="flex items-center gap-3 text-primary font-bold text-[9px] md:text-[10px] uppercase tracking-[0.4em]">
                    <div className="h-px w-8 bg-primary" /> Studio Archive
                  </div>
                  <h2 className="text-3xl md:text-5xl font-headline font-bold text-white tracking-tighter leading-[0.9] uppercase">{selectedProduct.name}</h2>
                  <div className="flex items-baseline gap-4">
                     <span className="text-2xl md:text-3xl font-headline font-bold text-primary">₱{selectedProduct.price.toLocaleString()}</span>
                     {selectedProduct.compareAtPrice && selectedProduct.compareAtPrice > selectedProduct.price && (
                       <span className="text-base md:text-lg text-muted-foreground font-bold uppercase line-through opacity-40">₱{selectedProduct.compareAtPrice.toLocaleString()}</span>
                     )}
                     <span className="text-[9px] md:text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-40">Tax Included</span>
                  </div>
                </div>

                <Separator className="bg-white/5" />

                <div className="space-y-4">
                  <p className="text-[9px] md:text-[10px] text-primary font-bold uppercase tracking-[0.3em]">The Narrative</p>
                  <p className="text-xs md:text-sm text-muted-foreground leading-relaxed opacity-90 italic">
                    {selectedProduct.description || 'This signature piece balances a contemporary minimalist silhouette with everyday comfort. Hand-finished in our Lipa City studio to ensure every stitch meets the HadriCo standard.'}
                  </p>
                </div>

                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                     <div className="p-4 bg-white/[0.03] border border-white/5 rounded-2xl space-y-1">
                        <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">Available Size</p>
                        <p className="text-xs md:text-sm font-bold text-white uppercase">{selectedProduct.size}</p>
                     </div>
                     <div className="p-4 bg-white/[0.03] border border-white/5 rounded-2xl space-y-1">
                        <p className="text-[8px] font-bold text-muted-foreground uppercase tracking-widest">Status</p>
                        <div className="flex items-center gap-2">
                           <div className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
                           <p className="text-[9px] md:text-[10px] font-bold text-white uppercase">In Stock</p>
                        </div>
                     </div>
                  </div>
                  
                  <div className="p-5 md:p-6 bg-primary/5 border border-primary/20 rounded-[1.5rem] flex items-center gap-4">
                     <CheckCircle2 className="size-5 md:size-6 text-primary shrink-0" />
                     <p className="text-[10px] md:text-[11px] text-white font-medium leading-tight uppercase tracking-tight">
                        Authentic studio piece. Available for in-person fitting and collection at our Lipa City boutique.
                     </p>
                  </div>
                </div>
                
                <Button onClick={() => setSelectedProduct(null)} className="w-full bg-white text-black font-bold h-14 rounded-full uppercase tracking-[0.2em] text-[10px] hover:bg-primary transition-all">
                   Close Narrative
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Footer Luxe */}
      <footer className="bg-background border-t border-white/5 py-24 md:py-32">
        <div className="container px-6 mx-auto grid grid-cols-1 md:grid-cols-4 gap-16">
           <div className="md:col-span-2 space-y-8">
              <Link className="flex items-center gap-4" href="/">
                <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-2xl">H</div>
                <div className="flex flex-col">
                  <span className="font-headline font-bold text-2xl tracking-tighter text-white uppercase">HadriCo Ph</span>
                  <span className="text-[10px] text-primary font-bold uppercase tracking-[0.3em]">Premium Boutique Studio</span>
                </div>
              </Link>
              <p className="text-muted-foreground text-sm max-w-sm leading-relaxed">
                Premium minimalist essentials rooted in Lipa City. Experience the intersection of contemporary garments and artisanal heritage.
              </p>
           </div>
           
           <div className="space-y-6">
              <p className="text-[10px] font-bold text-white uppercase tracking-[0.3em]">Archive</p>
              <ul className="space-y-4">
                <li><Link href="/collections" className="text-muted-foreground text-xs font-medium hover:text-primary transition-colors">Tops Collection</Link></li>
                <li><Link href="/collections" className="text-muted-foreground text-xs font-medium hover:text-primary transition-colors">Tailored Bottoms</Link></li>
                <li><Link href="/collections" className="text-muted-foreground text-xs font-medium hover:text-primary transition-colors">Outerwear Pieces</Link></li>
                <li><Link href="/collections" className="text-muted-foreground text-xs font-medium hover:text-primary transition-colors">Studio Accessories</Link></li>
              </ul>
           </div>

           <div className="space-y-6 text-left">
              <p className="text-[10px] font-bold text-white uppercase tracking-[0.3em]">Connect</p>
              <ul className="space-y-4">
                <li className="flex items-center justify-start gap-3 text-muted-foreground text-xs font-medium">
                  <Facebook className="size-4" /> <a href="https://facebook.com/hadricoph" target="_blank" rel="noopener noreferrer">HadriCo Ph</a>
                </li>
                <li className="flex items-center justify-start gap-3 text-muted-foreground text-xs font-medium">
                  <Instagram className="size-4" /> <a href="https://instagram.com/hadricoph" target="_blank" rel="noopener noreferrer">@hadricoph</a>
                </li>
                <li className="flex items-center justify-start gap-3 text-muted-foreground text-xs font-medium">
                  <Smartphone className="size-4" /> <a href="https://vt.tiktok.com/ZS9cmR9oW/?page=TikTokShop" target="_blank" rel="noopener noreferrer">TikTok Shop</a>
                </li>
                <li className="flex items-center justify-start gap-3 text-muted-foreground text-xs font-medium">
                  <LogIn className="size-4" /> <Link href="/login" className="hover:text-primary transition-colors">Portal Access</Link>
                </li>
              </ul>
           </div>
        </div>
        
        <div className="container px-6 mx-auto pt-24 text-center">
           <Separator className="bg-white/5 mb-8" />
           <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.4em] opacity-30">
             © 2024 HADRICO CLOTHING SHOP • LIPA CITY PH • ALL RIGHTS RESERVED
           </p>
        </div>
      </footer>
    </div>
  );
}
