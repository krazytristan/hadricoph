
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
  Instagram
} from 'lucide-react';

export default function LandingPage() {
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
          <Link className="text-xs font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors hidden md:block" href="/login">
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
            <Link href="/login">Shop Collection</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero Section - Editorial Style */}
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
              <Zap className="size-3" /> New Season Arrival
            </div>
            <h1 className="text-5xl md:text-8xl font-bold tracking-tighter text-white font-headline leading-[0.9]">
              DEFINING <br /> <span className="text-primary">MODERN</span> LUXE
            </h1>
            <p className="max-w-[700px] mx-auto text-muted-foreground md:text-xl font-medium leading-relaxed">
              Curated essentials for the discerning individual. HadriCo Ph combines premium craftsmanship with a timeless minimalist aesthetic.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
              <Button asChild size="lg" className="px-12 rounded-full h-14 text-base font-bold bg-primary text-black hover:bg-primary/90">
                <Link href="/login">
                  Browse Collection <ArrowRight className="ml-2 size-5" />
                </Link>
              </Button>
              <Button variant="outline" size="lg" className="px-12 rounded-full h-14 border-white/10 text-white hover:bg-white/5">
                <Link href="/login">Our Story</Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Philosophy / Features */}
        <section className="w-full py-24 bg-card border-b border-white/5">
          <div className="container px-6 mx-auto">
            <div className="grid md:grid-cols-3 gap-12">
              <div className="space-y-4">
                <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                  <CheckCircle2 className="size-6" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline">Premium Materials</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  We source only the finest Egyptian cottons and sustainable linens to ensure every garment feels like a second skin.
                </p>
              </div>
              <div className="space-y-4 border-l border-white/5 md:pl-12">
                <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                  <Star className="size-6" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline">Bespoke Fit</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  Our patterns are engineered in Lipa City to provide a silhouette that is both contemporary and comfortable for the tropical lifestyle.
                </p>
              </div>
              <div className="space-y-4 border-l border-white/5 md:pl-12">
                <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6">
                  <MapPin className="size-6" />
                </div>
                <h3 className="text-xl font-bold text-white font-headline">Lipa Heritage</h3>
                <p className="text-muted-foreground leading-relaxed text-sm">
                  Proudly rooted in the Philippines. Every piece supports our local artisans and reflects our commitment to home-grown quality.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Featured Categories */}
        <section className="w-full py-24">
          <div className="container px-6 mx-auto">
            <div className="flex flex-col md:flex-row items-end justify-between mb-12 gap-6">
              <div className="space-y-2">
                <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-white font-headline">THE COLLECTIONS</h2>
                <p className="text-muted-foreground text-lg uppercase tracking-widest font-bold text-xs">Curated for excellence</p>
              </div>
              <Link href="/login" className="text-primary font-bold text-sm uppercase tracking-widest hover:underline flex items-center gap-2">
                View All Categories <ChevronRight className="size-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                { name: 'Signature Tops', items: '42 Items', img: 'https://picsum.photos/seed/hadr-cat-1/800/1000', hint: 'minimalist shirt' },
                { name: 'Tailored Bottoms', items: '28 Items', img: 'https://picsum.photos/seed/hadr-cat-2/800/1000', hint: 'denim pants' },
                { name: 'Luxury Essentials', items: '15 Items', img: 'https://picsum.photos/seed/hadr-cat-3/800/1000', hint: 'fashion cap' }
              ].map((cat, idx) => (
                <div key={idx} className="group relative overflow-hidden rounded-3xl bg-card aspect-[4/5] cursor-pointer">
                  <img
                    src={cat.img}
                    alt={cat.name}
                    className="object-cover w-full h-full transition-transform duration-700 group-hover:scale-110 grayscale hover:grayscale-0"
                    data-ai-hint={cat.hint}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-background/90 via-transparent to-transparent flex flex-col justify-end p-8">
                    <span className="text-primary font-bold text-[10px] uppercase tracking-[0.3em] mb-2">{cat.items}</span>
                    <h3 className="text-white text-3xl font-bold mb-4 font-headline">{cat.name}</h3>
                    <div className="flex items-center text-white/60 group-hover:text-primary transition-colors text-xs font-bold uppercase tracking-widest">
                      Explore <ArrowRight className="ml-2 size-4 group-hover:translate-x-2 transition-transform" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Staff / Professional Section */}
        <section className="w-full py-24 bg-primary text-black">
          <div className="container px-6 mx-auto">
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              <div className="space-y-6">
                <h2 className="text-4xl md:text-6xl font-bold font-headline leading-none">JOIN THE <br /> TEAM PORTAL.</h2>
                <p className="text-xl font-medium opacity-80 max-w-[500px]">
                  Authorized HadriCo personnel can access our premium inventory and POS management systems.
                </p>
                <div className="flex gap-4">
                  <Button asChild size="lg" className="bg-black text-white hover:bg-black/80 rounded-full px-8">
                    <Link href="/login">Enter Staff Portal</Link>
                  </Button>
                </div>
              </div>
              <div className="relative">
                <div className="aspect-video rounded-3xl bg-black/10 overflow-hidden border border-black/10 shadow-2xl">
                   <img 
                    src="https://picsum.photos/seed/staff-pos/800/450" 
                    alt="POS System" 
                    className="w-full h-full object-cover grayscale mix-blend-overlay"
                   />
                </div>
                <div className="absolute -bottom-6 -right-6 bg-white p-6 rounded-2xl shadow-xl flex items-center gap-4">
                   <ShieldCheck className="size-10 text-primary" />
                   <div>
                     <p className="font-bold text-xs uppercase tracking-widest">Secure Access</p>
                     <p className="text-[10px] font-medium text-muted-foreground">End-to-end encrypted ledger</p>
                   </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-background border-t border-white/5 py-24">
        <div className="container px-6 mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-16">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-xl">
                H
              </div>
              <span className="font-headline font-bold text-xl text-white">HadriCo Luxe</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Premium apparel company based in Lipa City, Philippines. We define comfort through a minimalist, luxe perspective.
            </p>
            <div className="flex gap-4">
               <a href="#" className="p-2 rounded-full bg-white/5 text-muted-foreground hover:text-primary transition-colors">
                  <Facebook className="size-4" />
               </a>
               <a href="#" className="p-2 rounded-full bg-white/5 text-muted-foreground hover:text-primary transition-colors">
                  <Instagram className="size-4" />
               </a>
            </div>
          </div>
          
          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Shopping</h4>
            <ul className="space-y-4 text-sm text-muted-foreground font-medium">
              <li><Link href="/login" className="hover:text-primary transition-colors">Tops & Outerwear</Link></li>
              <li><Link href="/login" className="hover:text-primary transition-colors">Tailored Bottoms</Link></li>
              <li><Link href="/login" className="hover:text-primary transition-colors">Accessories</Link></li>
              <li><Link href="/login" className="hover:text-primary transition-colors">New Arrivals</Link></li>
            </ul>
          </div>

          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Information</h4>
            <ul className="space-y-4 text-sm text-muted-foreground font-medium">
              <li><Link href="#" className="hover:text-primary transition-colors">Our Story</Link></li>
              <li><Link href="#" className="hover:text-primary transition-colors">Sustainability</Link></li>
              <li><Link href="#" className="hover:text-primary transition-colors">Size Guide</Link></li>
              <li><Link href="#" className="hover:text-primary transition-colors">Contact Support</Link></li>
            </ul>
          </div>

          <div className="space-y-6">
            <h4 className="text-xs font-bold uppercase tracking-[0.2em] text-white">Headquarters</h4>
            <div className="space-y-4 text-sm text-muted-foreground font-medium">
              <div className="flex items-start gap-3">
                <MapPin className="size-4 text-primary shrink-0" />
                <p>Lipa City, Batangas <br /> Philippines 4217</p>
              </div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-primary">Open Daily • 10AM - 9PM</p>
            </div>
          </div>
        </div>

        <div className="container px-6 mx-auto mt-24 pt-8 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
            © 2024 HADRICO CLOTHING SHOP • ALL RIGHTS RESERVED
          </p>
          <div className="flex gap-8">
            <Link className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-white" href="#">Privacy Policy</Link>
            <Link className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest hover:text-white" href="#">Terms of Service</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
