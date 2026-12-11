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
  User,
  Menu,
  Sparkles,
  Mail,
  ArrowUpRight,
  ShieldCheck,
  ChevronRight
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, query, where, limit, orderBy } from 'firebase/firestore';
import { Product, Testimonial } from './types';
import { Badge } from '@/components/ui/badge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from '@/lib/utils';
import { Navbar } from '@/components/layout/Navbar';

export default function LandingPage() {
  const db = useFirestore();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const featuredQuery = useMemoFirebase(() => {
    if (!mounted) return null;
    return query(
      collection(db, 'products'),
      where('featured', '==', true),
      limit(4)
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

  const { data: testimonials } = useCollection<Testimonial>(testimonialsQuery);

  if (!mounted) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-body">
      <Navbar />

      <main className="flex-1">
        {/* Hero Section - Editorial Campaign */}
        <section className="relative w-full h-[90vh] flex items-center justify-center overflow-hidden bg-black text-white">
          <div className="absolute inset-0 z-0">
            <img
              alt="HadriCo Editorial Campaign"
              className="object-cover w-full h-full opacity-60 grayscale hover:grayscale-0 transition-all duration-[5000ms] scale-105 hover:scale-100"
              src="https://picsum.photos/seed/hadr-hero-clothing/1920/1080"
              data-ai-hint="fashion model"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/30 to-transparent" />
          </div>

          <div className="container px-6 relative z-10 mx-auto text-center space-y-12">
            <div className="space-y-8 max-w-4xl mx-auto">
              <Badge variant="outline" className="border-primary/50 text-primary uppercase text-[10px] tracking-[0.5em] px-8 py-2 rounded-none bg-primary/5 backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-700">
                SS24 COLLECTION • NOW LIVE
              </Badge>
              <h1 className="text-6xl sm:text-8xl md:text-[10rem] font-bold tracking-tighter uppercase leading-[0.8] text-white mix-blend-difference animate-in fade-in slide-in-from-bottom-8 duration-1000">
                HadriCo <br /><span className="text-primary italic font-serif lowercase tracking-normal">Premium</span>
              </h1>
              <p className="max-w-[600px] mx-auto text-white/50 text-[10px] sm:text-[12px] font-bold uppercase tracking-[0.4em] leading-relaxed animate-in fade-in slide-in-from-bottom-12 duration-1000 delay-300">
                Curating Contemporary Essentials <br /> Designed for the Modern Minimalist
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-6 pt-8 animate-in fade-in slide-in-from-bottom-16 duration-1000 delay-500">
              <Button asChild size="lg" className="w-full sm:w-auto px-20 rounded-none bg-primary text-white hover:bg-white hover:text-black font-bold uppercase tracking-[0.3em] h-16 shadow-2xl transition-all duration-500">
                <Link href="/collections">Shop The Drops <ArrowRight className="ml-4 size-4" /></Link>
              </Button>
              <Button variant="outline" size="lg" className="w-full sm:w-auto px-20 rounded-none border-white/20 text-white hover:bg-white/10 font-bold uppercase tracking-[0.3em] h-16 backdrop-blur-sm">
                The Narrative
              </Button>
            </div>
          </div>
          
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-4 text-white/30">
            <span className="text-[8px] font-bold uppercase tracking-[0.5em]">Scroll to Discover</span>
            <div className="w-px h-16 bg-gradient-to-b from-primary/50 to-transparent" />
          </div>
        </section>

        {/* Brand Philosophy - Text Heavy Editorial */}
        <section className="py-32 bg-white">
           <div className="container px-6 mx-auto grid lg:grid-cols-2 gap-24 items-center">
              <div className="space-y-12">
                 <div className="space-y-6">
                    <p className="text-primary font-bold text-[10px] uppercase tracking-[0.6em]">01 / PHILOSOPHY</p>
                    <h2 className="text-5xl md:text-7xl font-bold uppercase tracking-tighter leading-none text-[#111111]">The Art of <br />Quiet Luxury</h2>
                 </div>
                 <p className="text-[#111111]/60 text-xl font-medium leading-relaxed italic border-l-2 border-primary pl-10 py-2 max-w-lg">
                   "We believe that true style isn't about being noticed, but about being remembered. Every fragment in our studio is a testament to this belief."
                 </p>
                 <div className="space-y-8 text-[#111111]/40 text-xs font-bold uppercase tracking-[0.3em] leading-loose max-w-md">
                    <p>Rooted in Lipa City, HadriCo Ph bridges the gap between high-street global fashion and local artisanal dedication.</p>
                    <Link href="/collections" className="group flex items-center gap-4 text-[#111111] hover:text-primary transition-all">
                       Explore Our Origins <ChevronRight className="size-4 group-hover:translate-x-2 transition-transform" />
                    </Link>
                 </div>
              </div>
              <div className="relative aspect-[4/5] bg-muted overflow-hidden shadow-2xl rounded-[2rem]">
                 <img src="https://picsum.photos/seed/hadr-studio-edit/1200/1600" className="object-cover w-full h-full grayscale hover:grayscale-0 transition-all duration-[2000ms]" data-ai-hint="boutique detail" />
                 <div className="absolute inset-0 border-[30px] border-white/5 pointer-events-none" />
              </div>
           </div>
        </section>

        {/* Category Showcase - Large Visual Blocks */}
        <section className="bg-black py-0 overflow-hidden">
           <div className="grid grid-cols-1 md:grid-cols-3">
              {[
                { title: 'Artisanal Tops', img: 'category-tops', cat: 'Tops' },
                { title: 'Tailored Bottoms', img: 'category-bottoms', cat: 'Bottoms' },
                { title: 'Studio Objects', img: 'studio-minimal', cat: 'Accessories' }
              ].map((c, i) => (
                <Link key={i} href={`/collections?category=${c.cat}`} className="group relative aspect-[3/4] overflow-hidden border-r border-white/5 last:border-none">
                   <img src={`https://picsum.photos/seed/hadr-${c.img}/800/1200`} className="object-cover w-full h-full transition-transform duration-1000 group-hover:scale-110 opacity-70" alt={c.title} />
                   <div className="absolute inset-0 bg-[#111111]/40 group-hover:bg-[#111111]/20 transition-all" />
                   <div className="absolute bottom-16 left-12 text-white space-y-4">
                      <p className="text-[9px] font-bold uppercase tracking-[0.4em] text-primary">Explore Series</p>
                      <h3 className="text-4xl font-bold uppercase tracking-tight">{c.title}</h3>
                      <div className="h-0.5 w-0 group-hover:w-full bg-primary transition-all duration-700" />
                   </div>
                </Link>
              ))}
           </div>
        </section>

        {/* Featured Fragment Grid */}
        <section className="py-32 bg-[#F5F5F3]">
           <div className="container px-6 mx-auto">
              <div className="flex flex-col md:flex-row items-end justify-between mb-24 gap-8">
                 <div className="space-y-6">
                    <p className="text-primary font-bold text-[10px] uppercase tracking-[0.6em]">02 / THE ARCHIVE</p>
                    <h2 className="text-5xl md:text-7xl font-bold text-[#111111] uppercase tracking-tighter leading-none">Curated <br />Highlights</h2>
                 </div>
                 <Link href="/collections" className="group text-[#111111] font-bold text-[10px] uppercase tracking-widest hover:text-primary transition-colors flex items-center gap-3 border-b-2 border-black/5 pb-2">
                    View Full Catalog <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
                 </Link>
              </div>

              {isProductsLoading ? (
                <div className="py-48 flex justify-center"><Loader2 className="size-10 animate-spin text-primary" /></div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
                   {featuredProducts?.map((p) => (
                      <Link key={p.id} href={`/collections`} className="group flex flex-col gap-6">
                         <div className="relative aspect-[3/4] bg-muted overflow-hidden border border-black/5 shadow-xl shadow-black/[0.02] rounded-[2rem]">
                            <img src={p.imageUrl} alt={p.name} className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-105" />
                            <div className="absolute top-4 left-4 flex flex-col gap-2">
                               <Badge className="bg-[#111111] text-white text-[8px] uppercase tracking-widest rounded-none border-none shadow-xl px-4 py-1.5">{p.category}</Badge>
                               {p.newArrival && <Badge className="bg-primary text-white text-[8px] uppercase tracking-widest rounded-none border-none shadow-xl px-4 py-1.5">New Drop</Badge>}
                            </div>
                            <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-[2px]" />
                         </div>
                         <div className="space-y-2 px-1">
                            <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#111111] truncate">{p.name}</h4>
                            <p className="text-lg font-bold tracking-tighter text-[#111111]">₱{p.price.toLocaleString()}</p>
                         </div>
                      </Link>
                   ))}
                </div>
              )}
           </div>
        </section>

        {/* Testimonials - Editorial Quotes */}
        <section className="py-32 bg-white">
           <div className="container px-6 mx-auto text-center max-w-5xl">
              <Sparkles className="size-10 mx-auto text-primary mb-12 opacity-50" />
              <h2 className="text-3xl md:text-4xl font-bold uppercase tracking-[0.3em] text-[#111111] mb-24">Voices of the Society</h2>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-16">
                 {testimonials?.map((t) => (
                    <div key={t.id} className="text-left space-y-8 group">
                       <Quote className="size-10 text-primary/10 group-hover:text-primary/30 transition-colors" />
                       <p className="text-sm md:text-base font-medium text-[#111111]/70 leading-relaxed italic">"{t.quote}"</p>
                       <div className="pt-8 border-t border-black/5 flex items-center gap-4">
                          <div className="size-10 rounded-full bg-[#111111] text-primary flex items-center justify-center font-bold text-xs uppercase">{t.author[0]}</div>
                          <div>
                             <p className="text-[10px] font-bold uppercase tracking-widest text-[#111111]">{t.author}</p>
                             <p className="text-[8px] text-muted-foreground uppercase font-bold tracking-widest">{t.location}</p>
                          </div>
                       </div>
                    </div>
                 ))}
              </div>
           </div>
        </section>
      </main>

      <footer className="py-32 bg-black text-white border-t border-white/5">
        <div className="container px-6 mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-24 items-start mb-32">
            <div className="space-y-10 col-span-1 md:col-span-2">
              <Link className="flex items-center gap-4" href="/">
                <div className="w-14 h-14 rounded bg-primary flex items-center justify-center text-[#111111] font-bold text-2xl shadow-2xl shadow-primary/20">H</div>
                <div className="flex flex-col">
                  <span className="font-bold text-2xl tracking-tighter uppercase">HadriCo Ph</span>
                  <span className="text-[10px] text-primary uppercase tracking-[0.5em] font-bold">Premium Fragments</span>
                </div>
              </Link>
              <p className="text-[11px] text-white/40 uppercase tracking-[0.3em] font-bold leading-loose max-w-sm">
                Curating contemporary essentials and artisanal garments for those who value intentionality and premium aesthetics. Established 2024.
              </p>
            </div>
            
            <div className="flex flex-col gap-10">
              <h4 className="text-[10px] font-bold uppercase tracking-[0.6em] text-primary">Discover</h4>
              <nav className="flex flex-col gap-6">
                <Link href="/collections" className="text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-all w-fit">Studio Catalog</Link>
                <Link href="/login" className="text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-all w-fit">Staff Entry</Link>
                <Link href="/dashboard" className="text-[10px] font-bold uppercase tracking-[0.3em] hover:text-primary transition-all w-fit">Operational Hub</Link>
              </nav>
            </div>

            <div className="space-y-10 md:text-right">
              <h4 className="text-[10px] font-bold uppercase tracking-[0.6em] text-primary">Contact</h4>
              <div className="space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-white/80">Lipa City, Batangas • PH</p>
                <div className="flex md:justify-end gap-6 pt-4">
                   <a href="#" className="hover:text-primary transition-colors"><Facebook className="size-5" /></a>
                   <a href="#" className="hover:text-primary transition-colors"><Instagram className="size-5" /></a>
                   <a href="#" className="hover:text-primary transition-colors"><Mail className="size-5" /></a>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col md:flex-row justify-between items-center gap-8 pt-16 border-t border-white/10 text-white/20 text-[9px] font-bold uppercase tracking-[0.5em]">
             <p>© 2024 HADRICO PH STUDIO • ALL FRAGMENTS RESERVED</p>
             <div className="flex gap-12">
                <span>Terms of Service</span>
                <span>Privacy Registry</span>
             </div>
          </div>
        </div>
      </footer>
    </div>
  );
}