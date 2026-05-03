import React from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { ShoppingBag, ShieldCheck, ChevronRight, Star, ArrowRight } from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="flex flex-col min-h-screen">
      {/* Navigation */}
      <header className="px-4 lg:px-6 h-16 flex items-center border-b bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <Link className="flex items-center justify-center gap-2" href="/">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg">
            H
          </div>
          <span className="font-headline font-bold text-xl tracking-tight">HadriCo</span>
        </Link>
        <nav className="ml-auto flex gap-4 sm:gap-6 items-center">
          <Link className="text-sm font-medium hover:text-primary transition-colors" href="/login">
            Login
          </Link>
          <Button asChild size="sm">
            <Link href="/login?tab=customer">Shop Now</Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="w-full py-12 md:py-24 lg:py-32 xl:py-48 bg-secondary/30 relative overflow-hidden">
          <div className="container px-4 md:px-6 mx-auto relative z-10">
            <div className="grid gap-6 lg:grid-cols-[1fr_400px] lg:gap-12 xl:grid-cols-[1fr_600px] items-center">
              <div className="flex flex-col justify-center space-y-4">
                <div className="space-y-2">
                  <h1 className="text-3xl font-bold tracking-tighter sm:text-5xl xl:text-6xl/none font-headline">
                    Premium Quality.<br />Minimalist Style.
                  </h1>
                  <p className="max-w-[600px] text-muted-foreground md:text-xl leading-relaxed">
                    Elevate your everyday wardrobe with HadriCo Ph. Designed for comfort, styled for the modern lifestyle.
                  </p>
                </div>
                <div className="flex flex-col gap-2 min-[400px]:flex-row">
                  <Button asChild size="lg" className="px-8">
                    <Link href="/login?tab=customer">
                      Browse Collection <ChevronRight className="ml-2 size-4" />
                    </Link>
                  </Button>
                  <Button variant="outline" size="lg" asChild className="px-8">
                    <Link href="/login?tab=staff">
                      Staff Portal <ShieldCheck className="ml-2 size-4" />
                    </Link>
                  </Button>
                </div>
                <div className="flex items-center gap-4 text-sm text-muted-foreground mt-4">
                  <div className="flex items-center">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className="size-4 fill-primary text-primary" />
                    ))}
                  </div>
                  <span>Trusted by 5,000+ customers</span>
                </div>
              </div>
              <div className="relative aspect-square lg:aspect-video rounded-2xl overflow-hidden shadow-2xl">
                <img
                  alt="HadriCo Lifestyle"
                  className="object-cover w-full h-full"
                  src="https://picsum.photos/seed/hadr-hero/800/600"
                  data-ai-hint="fashion lifestyle"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Categories Preview */}
        <section className="w-full py-12 md:py-24 lg:py-32 bg-white">
          <div className="container px-4 md:px-6 mx-auto">
            <div className="flex flex-col items-center justify-center space-y-4 text-center mb-12">
              <h2 className="text-3xl font-bold tracking-tighter sm:text-5xl font-headline">Featured Categories</h2>
              <p className="max-w-[900px] text-muted-foreground md:text-xl/relaxed lg:text-base/relaxed xl:text-xl/relaxed">
                Explore our meticulously crafted essentials.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
              {[
                { name: 'Essential Tops', img: 'https://picsum.photos/seed/hadr-cat-1/600/800', hint: 'minimalist shirt' },
                { name: 'Slim Bottoms', img: 'https://picsum.photos/seed/hadr-cat-2/600/800', hint: 'denim pants' },
                { name: 'Signature Accessories', img: 'https://picsum.photos/seed/hadr-cat-3/600/800', hint: 'fashion cap' }
              ].map((cat, idx) => (
                <div key={idx} className="group relative overflow-hidden rounded-xl bg-secondary aspect-[3/4] cursor-pointer">
                  <img
                    src={cat.img}
                    alt={cat.name}
                    className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-110"
                    data-ai-hint={cat.hint}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-6">
                    <h3 className="text-white text-2xl font-bold mb-2">{cat.name}</h3>
                    <div className="flex items-center text-white/80 group-hover:text-white transition-colors">
                      <span className="text-sm font-medium">Shop Now</span>
                      <ArrowRight className="ml-2 size-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t py-12 bg-white">
        <div className="container px-4 md:px-6 mx-auto grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-lg">
                H
              </div>
              <span className="font-headline font-bold text-xl">HadriCo</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              Premium clothing brand based in Lipa City, Philippines. Committed to quality and style.
            </p>
          </div>
          <div>
            <h4 className="font-bold mb-4">Shop</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/login">Tops</Link></li>
              <li><Link href="/login">Bottoms</Link></li>
              <li><Link href="/login">Outerwear</Link></li>
              <li><Link href="/login">Accessories</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold mb-4">Staff</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><Link href="/login?tab=staff">POS System</Link></li>
              <li><Link href="/login?tab=staff">Inventory Mgmt</Link></li>
              <li><Link href="/login?tab=staff">Sales Reports</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-bold mb-4">Follow Us</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li><a href="https://facebook.com/hadrph" target="_blank">Facebook: HadriCo Ph</a></li>
              <li><a href="https://instagram.com/hadrph" target="_blank">Instagram: HadriCo Ph</a></li>
              <li><a href="https://tiktok.com/@hadrph" target="_blank">TikTok: HadriCo</a></li>
            </ul>
          </div>
        </div>
        <div className="container px-4 md:px-6 mx-auto mt-12 pt-8 border-t flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-muted-foreground">© 2024 HadriCo Clothing Shop. All rights reserved.</p>
          <div className="flex gap-4">
            <Link className="text-xs text-muted-foreground hover:underline underline-offset-4" href="#">Terms</Link>
            <Link className="text-xs text-muted-foreground hover:underline underline-offset-4" href="#">Privacy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
