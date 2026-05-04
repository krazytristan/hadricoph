
"use client";

import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { 
  ShoppingBag, 
  ShieldCheck, 
  ChevronRight, 
  Star, 
  ArrowRight, 
  Zap, 
  CheckCircle2, 
  MapPin,
  Facebook,
  Instagram,
  Loader2,
  Sparkles,
  Mail
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, query, where, limit } from 'firebase/firestore';
import { Product } from './types';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';

export default function LandingPage() {
  const db = useFirestore();

  // Fetch Featured Products for the Showcase
  const featuredQuery = useMemoFirebase(() => {
    return query(
      collection(db, 'products'),
      where('featured', '==', true),
      limit(6)
    );
  }, [db]);

  const { data: featuredProducts, isLoading } = useCollection<Product>(featuredQuery);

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
        <nav className="ml-auto flex gap-4 sm:gap-8 items-center">
          <Link className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden md:block" href="/collections">
            Collections
          </Link>
          <Link className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden md:block" href="/login">
            Store Locator
          </Link>
          <div className="h-4 w-px bg-white/10 hidden md:block" />
          <Button asChild variant="ghost" className="text-white hover:text-primary hover:bg-white/5 text-xs font-bold uppercase tracking-widest">
            <Link href="/login">Staff Login</Link>
          </Button>
          <Button asChild className="bg-primary text-black font-bold text-xs uppercase tracking-widest px-6 h-10 rounded-full shadow-[0_4px_20px_rgba(212,175,55,0.2)]">
            <Link href="/collections">Shop Now</Link>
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
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-[10px] font-bold uppercase tracking-widest mb-4">
              <Sparkles className="size-3" /> New Season Showcase
            </div>
            <h1 className="text-5xl md:text-8xl font-bold tracking-tighter text-white font-headline leading-[0.9]">
              DEFINING <br /> <span className="text-primary">MODERN</span> LUXE
            </h1>
            <p className="max-w-[700px] mx-auto text-muted-foreground md:text-xl font-medium leading-relaxed">
              Premium minimalist essentials curated for the modern Filipino lifestyle. Experience HadriCo Ph quality.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Button asChild size="lg" className="px-12 rounded-full h-14 text-base font-bold bg-primary text-black hover:bg-primary/90">
                <Link href="/collections">
                  View Collection <ArrowRight className="ml-2 size-5" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" className="px-12 rounded-full h-14 border-white/10 text-white hover:bg-white/5">
                <Link href="/collections#all">Shop All Pieces</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Featured Showcase Section */}
        <section id="featured" className="w-full py-24 bg-card border-b border-white/5 scroll-mt-20">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-16 gap-6">
              <div className="space-y-4">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-white font-headline uppercase leading-none">Signature Collection</h2>
                <div className="h-1 w-24 bg-primary rounded-full" />
                <p className="text-muted-foreground text-lg font-medium opacity-60">Hand-selected highlights from our Lipa City studio.</p>
              </div>
              <Link href="/collections" className="text-primary font-bold text-xs uppercase tracking-widest hover:underline flex items-center gap-2 border border-primary/20 px-4 py-2 rounded-full">
                Full Collection <ChevronRight className="size-4" />
              </Link>
            </div>

            {isLoading ? (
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
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Button asChild variant="outline" className="border-primary text-primary hover:bg-primary hover:text-black rounded-full px-8 font-bold">
                          <Link href="/collections">Order Piece</Link>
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
                      <p className="text-xs text-muted-foreground font-medium uppercase tracking-widest opacity-60">
                         Size {product.size} {product.color ? `• ${product.color}` : ''}
                      </p>
                      <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed opacity-80 pt-2">
                        {product.description || 'Premium apparel designed for the discerning individual.'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-24 text-center space-y-6 bg-white/5 rounded-3xl border border-dashed border-white/10">
                <ShoppingBag className="size-12 mx-auto text-muted-foreground opacity-20" />
                <div className="space-y-2">
                  <p className="text-white font-bold font-headline uppercase tracking-widest">New Collection Arriving Soon</p>
                  <p className="text-xs text-muted-foreground">Our artisans are currently curating the next signature showcase.</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Philosophy / Features */}
        <section className="w-full py-24 border-b border-white/5">
          <div className="container px-6 mx-auto">
            <div className="grid md:grid-cols-3 gap-12">
              <div className="space-y-4">
                <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                  <CheckCircle2 className="size-6" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline uppercase tracking-tight">Premium Materials</h3>
                <p className="text-muted-foreground leading-relaxed text-sm opacity-80">
                  We source only the finest Egyptian cottons and sustainable linens to ensure every garment feels like a second skin.
                </p>
              </div>
              <div className="space-y-4 border-l border-white/5 md:pl-12">
                <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                  <Star className="size-6" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline uppercase tracking-tight">Bespoke Fit</h3>
                <p className="text-muted-foreground leading-relaxed text-sm opacity-80">
                  Our patterns are engineered in Lipa City to provide a silhouette that is both contemporary and comfortable for the tropical lifestyle.
                </p>
              </div>
              <div className="space-y-4 border-l border-white/5 md:pl-12">
                <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                  <MapPin className="size-6" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline uppercase tracking-tight">Lipa Heritage</h3>
                <p className="text-muted-foreground leading-relaxed text-sm opacity-80">
                  Proudly rooted in the Philippines. Every piece supports our local artisans and reflects our commitment to home-grown quality.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Newsletter Section */}
        <section className="w-full py-24 bg-black overflow-hidden relative border-b border-white/5">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-full bg-primary/5 blur-[120px] rounded-full pointer-events-none" />
          <div className="container px-6 mx-auto relative z-10 text-center space-y-8">
            <div className="max-w-2xl mx-auto space-y-4">
              <h2 className="text-3xl md:text-5xl font-bold text-white font-headline uppercase tracking-tighter">Stay Connected</h2>
              <p className="text-muted-foreground font-medium text-sm md:text-base opacity-70">
                Join our exclusive mailing list for early access to new collections and seasonal looks.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
              <div className="relative flex-1">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input 
                  placeholder="Enter your email" 
                  className="pl-12 h-14 bg-white/5 border-white/10 rounded-full focus:ring-primary/20 text-white"
                />
              </div>
              <Button className="h-14 px-10 rounded-full bg-primary text-black font-bold uppercase tracking-widest text-[10px]">
                Subscribe
              </Button>
            </div>
          </div>
        </section>

        {/* Staff / Professional Section */}
        <section className="w-full py-24 bg-primary text-black">
          <div className="container px-6 mx-auto">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              <div className="space-y-6">
                <h2 className="text-4xl md:text-6xl font-bold font-headline leading-none uppercase tracking-tighter">JOIN THE <br /> TEAM PORTAL.</h2>
                <p className="text-xl font-medium opacity-80 max-w-[500px] leading-relaxed">
                  Authorized HadriCo personnel can access our premium inventory and POS management systems.
                </p>
                <div className="flex gap-4">
                  <Button asChild size="lg" className="bg-black text-white hover:bg-black/80 rounded-full px-12 font-bold uppercase tracking-widest text-xs h-14">
                    <Link href="/login">Enter Staff Portal</Link>
                  </Button>
                </div>
              </div>
              <div className="relative group">
                <div className="aspect-video rounded-3xl bg-black/10 overflow-hidden border border-black/10 shadow-2xl transition-transform duration-700 group-hover:scale-[1.02]">
                   <img 
                    src="https://picsum.photos/seed/staff-pos/800/450" 
                    alt="POS System" 
                    className="w-full h-full object-cover grayscale mix-blend-overlay opacity-60"
                   />
                </div>
                <div className="absolute -bottom-6 -right-6 bg-white p-8 rounded-2xl shadow-2xl flex items-center gap-6 border border-black/5">
                   <ShieldCheck className="size-10 text-primary" />
                   <div>
                     <p className="font-bold text-xs uppercase tracking-widest text-black">Secure Access</p>
                     <p className="text-[10px] font-bold text-muted-foreground uppercase">End-to-end encrypted ledger</p>
                   </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-background border-t border-white/5 py-24">
        <div className="container px-6 mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16">
          <div className="space-y-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl">
                H
              </div>
              <span className="font-headline font-bold text-xl text-white uppercase tracking-tight">HadriCo Ph</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed opacity-60">
              Premium apparel company based in Lipa City, Philippines. We define modern comfort through a minimalist, luxe perspective.
            </p>
            <div className="flex gap-4">
               <a href="#" className="p-3 rounded-full bg-white/5 text-muted-foreground hover:text-primary transition-colors border border-white/5">
                  <Facebook className="size-4" />
               </a>
               <a href="#" className="p-3 rounded-full bg-white/5 text-muted-foreground hover:text-primary transition-colors border border-white/5">
                  <Instagram className="size-4" />
               </a>
            </div>
          </div>
          
          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Shopping</h4>
            <ul className="space-y-4 text-sm text-muted-foreground font-bold uppercase tracking-widest text-[10px]">
              <li><Link href="/collections" className="hover:text-primary transition-colors">Signature Tops</Link></li>
              <li><Link href="/collections" className="hover:text-primary transition-colors">Tailored Bottoms</Link></li>
              <li><Link href="/collections" className="hover:text-primary transition-colors">Luxe Accessories</Link></li>
              <li><Link href="/collections" className="hover:text-primary transition-colors">New Season</Link></li>
            </ul>
          </div>

          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Information</h4>
            <ul className="space-y-4 text-sm text-muted-foreground font-bold uppercase tracking-widest text-[10px]">
              <li><Link href="#" className="hover:text-primary transition-colors">Our Heritage</Link></li>
              <li><Link href="#" className="hover:text-primary transition-colors">Lipa Studio</Link></li>
              <li><Link href="#" className="hover:text-primary transition-colors">Sustainability</Link></li>
              <li><Link href="#" className="hover:text-primary transition-colors">Bespoke Guide</Link></li>
            </ul>
          </div>

          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Headquarters</h4>
            <div className="space-y-4 text-sm text-muted-foreground">
              <div className="flex items-start gap-4">
                <MapPin className="size-5 text-primary shrink-0" />
                <p className="text-[10px] font-bold uppercase tracking-widest leading-relaxed">Lipa City, Batangas <br /> Philippines 4217</p>
              </div>
              <div className="inline-block px-4 py-2 rounded-full bg-white/5 border border-white/5 text-[9px] font-bold uppercase tracking-[0.2em] text-primary">
                Open Daily • 10AM - 9PM
              </div>
            </div>
          </div>
        </div>

        <div className="container px-6 mx-auto mt-24 pt-8 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest opacity-40">
            © 2024 HADRICO CLOTHING SHOP • LIPA CITY PH
          </p>
          <div className="flex gap-8">
            <Link className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-white transition-colors" href="#">Privacy Policy</Link>
            <Link className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-white transition-colors" href="#">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
