
"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  ChevronRight, 
  Star, 
  ArrowRight, 
  CheckCircle2, 
  MapPin,
  Loader2,
  Sparkles,
  Mail,
  LogIn,
  Info,
  Maximize2,
  Camera,
  Shirt,
  Quote
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, where, limit, orderBy } from 'firebase/firestore';
import { Product, Testimonial } from './types';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export default function LandingPage() {
  const db = useFirestore();
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const featuredQuery = useMemoFirebase(() => {
    return query(
      collection(db, 'products'),
      where('featured', '==', true),
      limit(6)
    );
  }, [db]);

  const { data: featuredProducts, isLoading: isProductsLoading } = useCollection<Product>(featuredQuery);

  const testimonialsQuery = useMemoFirebase(() => {
    return query(
      collection(db, 'testimonials'),
      orderBy('createdAt', 'desc'),
      limit(3)
    );
  }, [db]);

  const { data: testimonials, isLoading: isTestimonialsLoading } = useCollection<Testimonial>(testimonialsQuery);

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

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
            <span className="text-[10px] text-primary font-bold uppercase tracking-[0.2em] font-body mt-1">Luxe Ph</span>
          </div>
        </Link>
        <nav className="ml-auto flex gap-4 sm:gap-8 items-center">
          <button 
            onClick={() => scrollToSection('featured')}
            className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden lg:block"
          >
            Signature Pieces
          </button>
          <button 
            onClick={() => scrollToSection('philosophy')}
            className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden lg:block"
          >
            Philosophy
          </button>
          <button 
            onClick={() => scrollToSection('testimonials')}
            className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden lg:block"
          >
            Reflections
          </button>
          <div className="h-4 w-px bg-white/10 hidden md:block" />
          <Button asChild variant="ghost" className="text-white hover:text-primary hover:bg-white/5 text-xs font-bold uppercase tracking-widest gap-2">
            <Link href="/login"><LogIn className="size-3" /> Login</Link>
          </Button>
          <Button asChild className="bg-primary text-black font-bold text-xs uppercase tracking-widest px-6 h-10 rounded-full shadow-[0_4px_20px_rgba(212,175,55,0.2)]">
            <Link href="/collections">Shop Online</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative w-full py-24 lg:py-48 flex items-center justify-center overflow-hidden border-b border-white/5">
          <div className="absolute inset-0 z-0">
            <img
              alt="HadriCo Editorial"
              className="object-cover w-full h-full opacity-40 grayscale"
              src="https://picsum.photos/seed/hadr-hero-luxe/1920/1080"
              data-ai-hint="luxury fashion"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-background via-background/60 to-transparent" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-widest mb-4 animate-in fade-in slide-in-from-bottom-4 duration-1000">
              <Sparkles className="size-3" /> New Season Showcase
            </div>
            
            <h1 className="text-5xl md:text-8xl font-bold tracking-tighter text-white font-headline leading-[0.9] animate-in fade-in slide-in-from-bottom-8 duration-1000">
              DEFINING <br /> <span className="text-primary">MODERN</span> LUXE
            </h1>

            <div className="space-y-6 max-w-[800px] mx-auto pt-6">
              <p className="text-muted-foreground md:text-xl font-medium leading-relaxed animate-in fade-in slide-in-from-bottom-12 duration-1000">
                Premium minimalist essentials curated for the modern Filipino lifestyle. Experience the intersection of artisanal craft and contemporary design.
              </p>
              <p className="text-muted-foreground/60 text-sm md:text-base font-medium leading-relaxed animate-in fade-in slide-in-from-bottom-14 duration-1000">
                From our Lipa City studio to your wardrobe, we redefine everyday elegance through superior materials and a commitment to timeless silhouettes that transcend seasons.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-8 animate-in fade-in slide-in-from-bottom-16 duration-1000">
              <Button asChild size="lg" className="px-12 rounded-full h-14 text-base font-bold bg-primary text-black hover:bg-primary/90 transition-all hover:scale-105">
                <Link href="/collections">
                  Shop Full Boutique <ArrowRight className="ml-2 size-5" />
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="px-12 rounded-full h-14 border-white/10 text-white hover:bg-white/5 backdrop-blur-sm">
                <Link href="/register">Join Luxe Society</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Categories Grid */}
        <section className="w-full py-16 border-b border-white/5 bg-background">
          <div className="container px-6 mx-auto">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { name: 'Tops', id: 'tops', img: 'https://picsum.photos/seed/hadr-cat-1/600/800' },
                { name: 'Bottoms', id: 'bottoms', img: 'https://picsum.photos/seed/hadr-cat-2/600/800' },
                { name: 'Accessories', id: 'accessories', img: 'https://picsum.photos/seed/hadr-5/600/800' },
                { name: 'Outerwear', id: 'outerwear', img: 'https://picsum.photos/seed/hadr-4/600/800' }
              ].map((cat) => (
                <Link 
                  key={cat.id} 
                  href={`/collections?cat=${cat.name}`}
                  className="group relative aspect-[3/4] overflow-hidden rounded-2xl bg-secondary border border-white/5"
                >
                  <img 
                    src={cat.img} 
                    alt={cat.name} 
                    className="object-cover w-full h-full grayscale group-hover:grayscale-0 group-hover:scale-110 transition-all duration-700"
                    data-ai-hint={`fashion ${cat.id}`}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 group-hover:opacity-100 transition-opacity" />
                  <div className="absolute bottom-6 left-6">
                    <h4 className="text-xl font-headline font-bold text-white uppercase tracking-tight group-hover:text-primary transition-colors">
                      {cat.name}
                    </h4>
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-all translate-y-2 group-hover:translate-y-0">
                      Browse Pieces
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* Signature Pieces Showcase Section */}
        <section id="featured" className="w-auto py-24 bg-card border-b border-white/5 scroll-mt-20">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-16 gap-6">
              <div className="space-y-4">
                <div className="flex items-center gap-3 text-primary font-bold text-[10px] uppercase tracking-[0.3em]">
                  <div className="h-px w-8 bg-primary" /> Signature Series
                </div>
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-white font-headline uppercase leading-none">The Artisan <span className="text-primary">Edit</span></h2>
                <p className="text-muted-foreground text-lg font-medium opacity-60 max-w-lg">Hand-selected highlights from our Lipa City studio, representing the pinnacle of our seasonal craft.</p>
              </div>
              <Link href="/collections" className="text-primary font-bold text-xs uppercase tracking-widest hover:underline flex items-center gap-2 border border-primary/20 px-6 py-3 rounded-full hover:bg-primary/5 transition-all">
                Browse Full Catalog <ChevronRight className="size-4" />
              </Link>
            </div>

            {isProductsLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Boutique Showcase...</p>
              </div>
            ) : featuredProducts && featuredProducts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-10">
                {featuredProducts.map((product) => (
                  <div key={product.id} className="group flex flex-col gap-6 bg-background/50 rounded-3xl p-6 border border-white/5 hover:border-primary/20 transition-all duration-500 hover:shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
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
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center gap-3">
                        <Button 
                          onClick={() => setSelectedProduct(product)} 
                          variant="outline" 
                          className="border-primary text-primary hover:bg-primary hover:text-black rounded-full px-8 font-bold gap-2"
                        >
                          <Maximize2 className="size-4" /> View Details
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex justify-between items-start">
                        <h3 className="text-xl font-bold text-white font-headline tracking-tight group-hover:text-primary transition-colors">
                          {product.name}
                        </h3>
                        <span className="text-primary font-bold text-lg font-headline tracking-tighter">₱{product.price.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground font-medium uppercase tracking-widest opacity-60">
                         <span>{product.size}</span>
                         {product.color && <span>• {product.color}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-24 text-center space-y-6 bg-white/5 rounded-3xl border border-dashed border-white/10">
                <ShoppingBag className="size-12 mx-auto text-muted-foreground opacity-20" />
                <div className="space-y-2">
                  <p className="text-white font-bold font-headline uppercase tracking-widest">New Pieces Arriving Soon</p>
                  <p className="text-xs text-muted-foreground">Our artisans are currently curating the next signature showcase.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Editorial Narrative Section */}
        <section className="w-full py-24 bg-background overflow-hidden">
          <div className="container px-6 mx-auto grid lg:grid-cols-2 gap-16 items-center">
            <div className="relative group">
              <div className="absolute -inset-4 bg-primary/5 blur-3xl rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
              <img 
                src="https://picsum.photos/seed/hadr-edit-1/1200/1600" 
                alt="HadriCo Editorial" 
                className="relative rounded-3xl object-cover aspect-[3/4] w-full grayscale shadow-2xl transition-transform duration-1000 group-hover:scale-105"
                data-ai-hint="editorial fashion"
              />
              <div className="absolute bottom-12 -right-8 bg-primary p-8 rounded-3xl text-black shadow-2xl hidden md:block">
                <Camera className="size-8 mb-4" />
                <p className="font-headline font-bold text-2xl leading-tight">Editorial <br /> <span className="uppercase">Volume I</span></p>
              </div>
            </div>
            <div className="space-y-8">
              <div className="space-y-4">
                <h3 className="text-4xl md:text-6xl font-bold font-headline text-white leading-none uppercase tracking-tighter">Artisanal <br /> <span className="text-primary">Expression.</span></h3>
                <p className="text-muted-foreground text-lg leading-relaxed max-w-md">
                  We believe clothing should be a reflection of identity. Our Lipa City studio is dedicated to creating pieces that balance avant-garde silhouettes with everyday comfort.
                </p>
              </div>
              <div className="space-y-6">
                {[
                  { title: 'Zero Waste Commitment', desc: 'Sustainable patterns that minimize fabric loss.' },
                  { title: 'Bespoke Sourcing', desc: 'Working directly with local Batangas textile suppliers.' },
                  { title: 'Lifetime Quality', desc: 'Double-stitched seams designed for longevity.' }
                ].map((item, idx) => (
                  <div key={idx} className="flex gap-4 p-4 rounded-2xl hover:bg-white/5 transition-colors border border-transparent hover:border-white/10">
                    <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold shrink-0">{idx + 1}</div>
                    <div>
                      <h4 className="text-white font-bold text-sm uppercase tracking-widest">{item.title}</h4>
                      <p className="text-muted-foreground text-xs">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <Button variant="ghost" className="group text-primary font-bold uppercase tracking-widest text-xs gap-3 p-0 hover:bg-transparent">
                 Explore our craft narrative <ArrowRight className="size-4 group-hover:translate-x-2 transition-transform" />
              </Button>
            </div>
          </div>
        </section>

        {/* Philosophy Section */}
        <section id="philosophy" className="w-auto py-24 border-y border-white/5 bg-card/30 scroll-mt-20">
          <div className="container px-6 mx-auto">
            <div className="text-center space-y-4 mb-16">
              <h2 className="text-3xl md:text-5xl font-bold text-white font-headline uppercase">The Philosophy</h2>
              <p className="text-muted-foreground uppercase tracking-widest text-xs font-bold">Standard of Excellence</p>
            </div>
            <div className="grid md:grid-cols-3 gap-12">
              <div className="group space-y-6 text-center">
                <div className="size-16 mx-auto rounded-3xl bg-primary/10 flex items-center justify-center text-primary mb-6 group-hover:bg-primary group-hover:text-black transition-all duration-500">
                  <Shirt className="size-8" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline uppercase tracking-tight">Premium Materials</h3>
                <p className="text-muted-foreground leading-relaxed text-sm opacity-80">
                  We source only the finest Egyptian cottons and sustainable linens to ensure every garment feels like a second skin.
                </p>
              </div>
              <div className="group space-y-6 text-center border-x border-white/5 px-6">
                <div className="size-16 mx-auto rounded-3xl bg-primary/10 flex items-center justify-center text-primary mb-6 group-hover:bg-primary group-hover:text-black transition-all duration-500">
                  <Star className="size-8" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline uppercase tracking-tight">Bespoke Fit</h3>
                <p className="text-muted-foreground leading-relaxed text-sm opacity-80">
                  Our patterns are engineered in Lipa City to provide a silhouette that is both contemporary and comfortable for the tropical lifestyle.
                </p>
              </div>
              <div className="group space-y-6 text-center">
                <div className="size-16 mx-auto rounded-3xl bg-primary/10 flex items-center justify-center text-primary mb-6 group-hover:bg-primary group-hover:text-black transition-all duration-500">
                  <MapPin className="size-8" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline uppercase tracking-tight">Lipa Heritage</h3>
                <p className="text-muted-foreground leading-relaxed text-sm opacity-80">
                  Proudly rooted in Lipa City Batangas. Every piece supports our local artisans and reflects our commitment to home-grown quality.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Customer Testimonials Section */}
        <section id="testimonials" className="w-auto py-24 bg-black overflow-hidden relative border-b border-white/5 scroll-mt-20">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-full bg-primary/5 blur-[120px] rounded-full pointer-events-none" />
          <div className="container px-6 mx-auto relative z-10 space-y-16">
            <div className="text-center space-y-4">
              <h2 className="text-3xl md:text-5xl font-bold text-white font-headline uppercase tracking-tighter">Client <span className="text-primary">Reflections.</span></h2>
              <p className="text-muted-foreground font-medium text-sm md:text-base opacity-70 uppercase tracking-[0.2em]">Authentic feedback from our society</p>
            </div>
            
            {isTestimonialsLoading ? (
               <div className="flex flex-col items-center justify-center py-24 gap-4">
                 <Loader2 className="size-10 animate-spin text-primary" />
                 <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Fetching reflections...</p>
               </div>
            ) : testimonials && testimonials.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                {testimonials.map((t) => (
                  <div key={t.id} className="bg-card/30 border border-white/5 p-8 rounded-3xl flex flex-col gap-6 relative group hover:border-primary/20 transition-all duration-500">
                    <Quote className="size-8 text-primary opacity-20 absolute top-8 right-8 group-hover:opacity-40 transition-opacity" />
                    <p className="text-muted-foreground italic leading-relaxed text-sm relative z-10 pt-4">"{t.quote}"</p>
                    <div className="mt-auto pt-6 border-t border-white/5">
                      <p className="text-white font-bold text-sm uppercase tracking-widest">{t.author}</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[10px] text-primary font-bold uppercase tracking-tighter opacity-80">{t.role}</span>
                        <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-40">{t.location}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-24 text-center space-y-4 opacity-40 italic">
                <p className="text-muted-foreground text-sm uppercase tracking-widest">Awaiting new society reflections.</p>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Product Detail Dialog */}
      <Dialog open={!!selectedProduct} onOpenChange={(open) => !open && setSelectedProduct(null)}>
        <DialogContent className="sm:max-w-[800px] p-0 bg-card border-white/10 overflow-hidden shadow-2xl">
          {selectedProduct && (
            <div className="grid md:grid-cols-2 gap-0 h-full max-h-[90vh] overflow-y-auto md:overflow-hidden">
              <div className="relative aspect-square md:aspect-auto bg-secondary">
                <img src={selectedProduct.imageUrl} alt={selectedProduct.name} className="object-cover w-full h-full grayscale" />
                <Badge className="absolute top-6 left-6 bg-primary text-black font-bold uppercase tracking-widest shadow-xl">
                  {selectedProduct.category}
                </Badge>
              </div>
              <div className="p-8 md:p-12 flex flex-col gap-8 bg-card relative">
                <div className="space-y-4">
                  <div className="space-y-1">
                    <p className="text-primary font-bold text-xs uppercase tracking-widest">HadriCo Luxe Piece</p>
                    <DialogTitle className="text-3xl md:text-4xl font-headline font-bold text-white tracking-tight leading-none uppercase">
                      {selectedProduct.name}
                    </DialogTitle>
                  </div>
                  <p className="text-2xl font-headline font-bold text-primary">₱{selectedProduct.price.toLocaleString()}</p>
                </div>

                <div className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Available Size</p>
                      <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white font-bold text-sm">{selectedProduct.size}</div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">Colorway</p>
                      <div className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white font-bold text-sm">{selectedProduct.color || 'Standard'}</div>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">The Narrative</p>
                    <p className="text-sm text-muted-foreground leading-relaxed opacity-90">
                      {selectedProduct.description || 'Premium apparel designed for longevity and timeless style. Hand-finished in our Lipa City Batangas studio.'}
                    </p>
                  </div>
                </div>

                <div className="mt-auto pt-8 border-t border-white/5 flex flex-col gap-4">
                  <Button asChild className="w-full h-14 rounded-full bg-primary text-black font-bold text-xs uppercase tracking-widest shadow-lg transition-transform hover:scale-105 active:scale-95">
                    <Link href="/login">Order Piece Online</Link>
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <footer id="footer" className="bg-background border-t border-white/5 py-24 scroll-mt-20">
        <div className="container px-6 mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16">
          <div className="space-y-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl">H</div>
              <span className="font-headline font-bold text-xl text-white uppercase tracking-tight">HadriCo Ph</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed opacity-60">
              Premium apparel company based in Lipa City Batangas, Philippines. Dedicated to minimalist aesthetics and artisanal quality.
            </p>
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Follow the Craft</h4>
              <div className="flex flex-col gap-2">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors cursor-pointer">Fb: HadriCo Ph</span>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors cursor-pointer">IG: HadriCo Ph</span>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-primary transition-colors cursor-pointer">Tiktok: HadriCo</span>
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">The Boutique</h4>
            <ul className="space-y-4 text-sm text-muted-foreground font-bold uppercase tracking-widest text-[10px]">
              <li><Link href="/collections" className="hover:text-primary transition-colors">Shop Full Catalog</Link></li>
              <li><button onClick={() => scrollToSection('featured')} className="hover:text-primary transition-colors">Signature Pieces</button></li>
              <li><Link href="/register" className="hover:text-primary transition-colors">Join Luxe Society</Link></li>
            </ul>
          </div>
          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Information</h4>
            <ul className="space-y-4 text-sm text-muted-foreground font-bold uppercase tracking-widest text-[10px]">
              <li><Link href="/login" className="hover:text-primary transition-colors">Member Sign In</Link></li>
              <li><button onClick={() => scrollToSection('philosophy')} className="hover:text-primary transition-colors">Our Philosophy</button></li>
              <li><span className="opacity-40">Privacy Policy</span></li>
            </ul>
          </div>
          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Lipa City Studio</h4>
            <div className="space-y-4 text-sm text-muted-foreground">
              <div className="flex items-start gap-4 p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                <MapPin className="size-5 text-primary shrink-0" />
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-widest leading-relaxed text-white">
                    61 A.Mabini St. Brgy 5 <br /> Lipa City, Batangas 4217
                  </p>
                  <p className="text-[8px] text-muted-foreground font-bold uppercase tracking-tighter">Google Maps: HadriCo Clothing</p>
                </div>
              </div>
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest text-center mt-4">
                © 2024 HADRICO CLOTHING SHOP • LIPA CITY PH
              </p>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
