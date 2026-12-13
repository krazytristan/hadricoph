'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronRight,
  Instagram,
  Loader2,
  Quote,
  Sparkles,
  Tag,
} from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { Product } from '@/app/types';
import { CuratedCategoriesSection } from '@/components/storefront/CuratedCategoriesSection';
import { SeasonalCapsuleSection } from '@/components/storefront/SeasonalCapsuleSection';
import { ProductCard } from '@/components/storefront/ProductCard';
import { QuickViewModal } from '@/components/storefront/QuickViewModal';
import { ProductGridSkeleton } from '@/components/ui/page-skeletons';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useStorefrontData } from '@/context/StorefrontDataContext';
import { useOptionalPublicLookbookData } from '@/context/LookbookContext';
import { DEFAULT_CATEGORIES } from '@/lib/constants';
import { formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';

export default function HomePage() {
  const db = useFirestore();
  const { settings } = useStoreSettings();
  const {
    visibleProducts,
    categories: dbCategories,
    testimonials,
    discounts,
    isProductsLoading,
  } = useStorefrontData();
  const lookbookData = useOptionalPublicLookbookData();
  const { toast } = useToast();

  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const homepageLookbookCards = useMemo(() => {
    const publishedLooks = lookbookData?.looks || [];
    if (publishedLooks.length > 0) {
      return publishedLooks.slice(0, 6).map((look) => ({
        id: look.id,
        imageUrl: look.primaryImageUrl,
        caption: look.title,
        href: `/lookbook?look=${look.id}`,
      }));
    }
    return visibleProducts.slice(0, 6).map((p) => ({
      id: p.id,
      imageUrl: p.imageUrl,
      caption: `${p.name} · ${formatPHP(p.price)}`,
      href: `/products/${p.id}`,
    }));
  }, [lookbookData?.looks, visibleProducts]);

  const newArrivals = useMemo(() => {
    const tagged = visibleProducts.filter((p) => p.newArrival);
    return (tagged.length > 0 ? tagged : visibleProducts).slice(0, 4);
  }, [visibleProducts]);

  const bestSellers = useMemo(() => {
    const tagged = visibleProducts.filter((p) => p.bestSeller);
    const sorted = [...(tagged.length > 0 ? tagged : visibleProducts)].sort(
      (a, b) => (b.salesCount || 0) - (a.salesCount || 0)
    );
    return sorted.slice(0, 4);
  }, [visibleProducts]);

  const trendingProducts = useMemo(() => {
    const tagged = visibleProducts.filter((p) => p.trending || p.featured);
    return (tagged.length > 0 ? tagged : visibleProducts).slice(0, 4);
  }, [visibleProducts]);

  const featuredCollections = useMemo(() => {
    const activeCats = dbCategories.filter((c) => c.isActive !== false);
    if (activeCats.length > 0) return activeCats.slice(0, 4);
    return DEFAULT_CATEGORIES.slice(0, 4).map((c) => ({
      ...c,
      id: c.slug,
      createdAt: '',
    }));
  }, [dbCategories]);

  const activeOnlinePromo = useMemo(() => {
    return discounts.find(
      (d) => d.isActive && (d.channel === 'all' || d.channel === 'online')
    );
  }, [discounts]);

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newsletterEmail.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      toast({
        variant: 'destructive',
        title: 'Invalid Email',
        description: 'Please provide a valid email address.',
      });
      return;
    }
    setSubscribing(true);
    try {
      await setDoc(
        doc(db, 'newsletterSubscribers', cleaned),
        {
          id: cleaned,
          email: cleaned,
          subscribedAt: new Date().toISOString(),
          source: 'homepage',
        },
        { merge: true }
      );
      toast({
        title: 'Subscribed',
        description: 'You are on the list for HadriCo capsule drops & studio updates.',
      });
      setNewsletterEmail('');
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not subscribe at the moment.',
      });
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <main className="flex-1">
      {/* 1. Editorial Hero Banner */}
      <section className="relative min-h-[88vh] flex items-end lg:items-center bg-[#111111] text-white overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1469334031218-e382a71b716b?auto=format&fit=crop&w=1920&q=85"
          alt="HadriCo Clothing Contemporary Editorial Campaign"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/45 to-[#111111]/30" />

        <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-32 pb-16 lg:py-28">
          <div className="max-w-2xl space-y-6">
            <Badge className="bg-[#C6B293]/20 text-[#C6B293] border border-[#C6B293]/40 uppercase text-[10px] tracking-[0.3em] px-4 py-1.5 rounded-full">
              Studio Collection · {settings.city}
            </Badge>
            <h1 className="text-5xl sm:text-7xl lg:text-8xl font-bold tracking-tight leading-[0.94] uppercase">
              Quiet Structure.{' '}
              <span className="font-serif italic font-normal lowercase text-[#C6B293]">
                Everyday
              </span>{' '}
              Form.
            </h1>
            <p className="text-base sm:text-lg text-white/75 max-w-xl leading-relaxed">
              Contemporary streetwear and tailored studio essentials crafted in muted tones, breathable textiles, and intentional proportions.
            </p>
            <div className="flex flex-wrap gap-4 pt-3">
              <Button
                asChild
                size="lg"
                className="h-13 px-8 rounded-full bg-white text-[#111111] hover:bg-[#C6B293] font-semibold uppercase text-xs tracking-[0.2em]"
              >
                <Link href="/collections" className="flex items-center gap-2">
                  Shop Now <ArrowRight className="size-4" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                size="lg"
                className="h-13 px-8 rounded-full border-white/40 bg-transparent text-white hover:bg-white/10 font-semibold uppercase text-xs tracking-[0.2em]"
              >
                <Link href="#featured-collections">Explore Collection</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Collections (Interactive Expandable Gallery) */}
      <CuratedCategoriesSection categories={featuredCollections} />

      {/* 3. New Arrivals */}
      <section className="py-20 bg-[#F5F5F3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
                02 · Just Landed
              </p>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">New Arrivals</h2>
            </div>
            <Link
              href="/collections?filter=new"
              className="text-xs font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 text-[#111111] hover:text-[#9B8463]"
            >
              View New Arrivals <ChevronRight className="size-4" />
            </Link>
          </div>

          {isProductsLoading && visibleProducts.length === 0 ? (
            <ProductGridSkeleton count={4} />
          ) : newArrivals.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              {newArrivals.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-[#111111]/10 p-12 text-center space-y-3">
              <p className="text-base font-semibold text-[#111111]">
                Catalog is ready to be stocked
              </p>
              <p className="text-sm text-[#292929]/65 max-w-md mx-auto">
                No products are published in the database yet. Administrators can add items or initialize the starter catalog from the Admin Inventory portal.
              </p>
              <Button asChild variant="outline" className="rounded-full mt-2">
                <Link href="/login">Go to Admin Portal</Link>
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* 4. Promotional Banner */}
      <section className="bg-[#111111] text-white py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex flex-col lg:flex-row items-center justify-between gap-8">
          <div className="space-y-2 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 text-[#C6B293] text-xs font-bold uppercase tracking-[0.25em]">
              <Tag className="size-3.5" />
              {activeOnlinePromo ? 'Active Studio Offer' : 'Complimentary Delivery'}
            </div>
            <h3 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {activeOnlinePromo
                ? `${activeOnlinePromo.name} — Use Code ${activeOnlinePromo.code}`
                : `Free Standard Shipping on Orders Over ${formatPHP(settings.freeShippingThreshold)}`}
            </h3>
            <p className="text-sm text-white/70">
              {activeOnlinePromo?.description ||
                'Unified studio pricing online and in-store. Apply codes directly in your bag or at checkout.'}
            </p>
          </div>
          <Button
            asChild
            size="lg"
            className="rounded-full bg-[#C6B293] text-[#111111] hover:bg-white font-semibold uppercase text-xs tracking-[0.2em] px-8 h-12 shrink-0"
          >
            <Link href="/collections">Shop With Offer</Link>
          </Button>
        </div>
      </section>

      {/* 5. Best Sellers & Trending */}
      {visibleProducts.length > 0 && (
        <section className="py-20 bg-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-20">
            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
                    03 · Client Favorites
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">
                    Best Sellers
                  </h2>
                </div>
                <Link
                  href="/collections?sort=bestseller"
                  className="text-xs font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 text-[#111111] hover:text-[#9B8463]"
                >
                  Shop Best Sellers <ChevronRight className="size-4" />
                </Link>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
                {bestSellers.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>
            </div>

            <div>
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
                    04 · In Rotation
                  </p>
                  <h2 className="text-3xl sm:text-4xl font-bold tracking-tight mt-2">
                    Trending Now
                  </h2>
                </div>
                <Link
                  href="/collections?sort=popular"
                  className="text-xs font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 text-[#111111] hover:text-[#9B8463]"
                >
                  Explore Trending <ChevronRight className="size-4" />
                </Link>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
                {trendingProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 6. Seasonal Collection Editorial Split (Cinematic Campaign Presentation) */}
      <SeasonalCapsuleSection />

      {/* 7. Brand Story */}
      <section className="py-24 bg-[#292929] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 grid lg:grid-cols-2 gap-14 items-center">
          <div className="space-y-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#C6B293]">
              06 · Brand Story
            </p>
            <h2 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
              Rooted in {settings.city}. Crafted for Longevity.
            </h2>
            <blockquote className="border-l-2 border-[#C6B293] pl-6 italic font-serif text-xl text-white/90">
              &ldquo;True style is never loud—it lives in proportion, textile weight, and garments you reach for every single week.&rdquo;
            </blockquote>
            <p className="text-sm text-white/70 leading-relaxed max-w-xl">
              Born as an independent clothing house in Lipa City, Batangas, {settings.storeName} bridges modern minimalist streetwear with attentive boutique service—both online and at our physical studio counter.
            </p>
          </div>
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-white/10">
            <img
              src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1200&q=85"
              alt="HadriCo Physical Boutique Studio"
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* 8. Customer Testimonials */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="text-center max-w-xl mx-auto mb-14 space-y-2">
            <Sparkles className="size-6 mx-auto text-[#C6B293]" />
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
              Community Notes
            </p>
            <h2 className="text-3xl font-bold tracking-tight">Worn &amp; Reviewed</h2>
          </div>

          {testimonials.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {testimonials.slice(0, 3).map((t) => (
                <div
                  key={t.id}
                  className="p-8 rounded-2xl bg-[#F5F5F3] border border-[#111111]/5 flex flex-col justify-between gap-6"
                >
                  <Quote className="size-7 text-[#C6B293]" />
                  <p className="text-sm text-[#292929] leading-relaxed italic">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="flex items-center gap-3 pt-4 border-t border-[#111111]/10">
                    <div className="size-10 rounded-full bg-[#111111] text-[#C6B293] flex items-center justify-center font-bold text-sm">
                      {t.author?.[0] || 'H'}
                    </div>
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-[#111111]">
                        {t.author}
                      </p>
                      <p className="text-[11px] text-[#292929]/60">{t.location}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-sm text-[#292929]/60">
              Client reflections published by the HadriCo studio will appear here.
            </p>
          )}
        </div>
      </section>

      {/* 9. Interactive Studio Lookbook Teaser */}
      <section className="py-20 bg-[#F5F5F3]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
                Interactive Editorial · {settings.instagramHandle}
              </p>
              <h2 className="text-3xl font-bold tracking-tight mt-1">Studio Lookbook</h2>
            </div>
            <div className="flex flex-wrap items-center gap-4">
              <a
                href={`https://instagram.com/${settings.instagramHandle.replace('@', '')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#292929]/75 hover:text-[#111111]"
              >
                <Instagram className="size-4" /> Follow {settings.instagramHandle}
              </a>
              <Button asChild size="sm" className="rounded-full bg-[#111111] text-white text-xs px-5">
                <Link href="/lookbook">
                  Explore Studio Lookbook <ArrowRight className="size-3.5 ml-1.5" />
                </Link>
              </Button>
            </div>
          </div>
          {homepageLookbookCards.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#111111]/15 bg-white p-12 text-center space-y-3">
              <p className="text-sm font-semibold text-[#111111]">Studio Lookbook Experience</p>
              <p className="text-xs text-[#292929]/65">
                Explore shoppable fashion editorials, outfit pairings, and live catalog silhouettes.
              </p>
              <Button asChild size="sm" className="rounded-full bg-[#111111] text-white text-xs px-6">
                <Link href="/lookbook">Enter Studio Lookbook</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {homepageLookbookCards.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="group relative aspect-square rounded-xl overflow-hidden bg-white"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.caption}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-[#111111]/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                    <span className="text-[10px] font-medium text-white uppercase tracking-wider line-clamp-2">
                      {item.caption}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 10. Newsletter Highlight */}
      <section className="py-20 bg-white border-t border-[#111111]/10">
        <div className="max-w-2xl mx-auto px-4 text-center space-y-5">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
            Private Dispatch
          </p>
          <h2 className="text-3xl font-bold tracking-tight">Join the HadriCo List</h2>
          <p className="text-sm text-[#292929]/70">
            Early access to capsule drops, restock alerts, and in-store studio releases in {settings.city}.
          </p>
          <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row gap-3 pt-2">
            <Input
              type="email"
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="you@example.com"
              className="h-12 rounded-full bg-[#F5F5F3] border-none px-6 flex-1"
            />
            <Button
              type="submit"
              disabled={subscribing}
              className="h-12 px-8 rounded-full bg-[#111111] text-white hover:bg-[#292929] text-xs uppercase tracking-widest font-semibold"
            >
              {subscribing ? <Loader2 className="size-4 animate-spin" /> : 'Join Now'}
            </Button>
          </form>
        </div>
      </section>

      <QuickViewModal
        product={quickViewProduct}
        open={Boolean(quickViewProduct)}
        onOpenChange={(open) => !open && setQuickViewProduct(null)}
      />
    </main>
  );
}
