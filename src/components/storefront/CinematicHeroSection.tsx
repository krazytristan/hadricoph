'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  HomepageCampaignSlide,
  HomepageHeroHotspot,
  HomepageHeroImage,
  HomepageHeroSettings,
  HomepageImageFocalPoint,
  Product,
} from '@/app/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { LookbookHotspotPin } from '@/components/lookbook/LookbookHotspotPin';
import { useCart } from '@/context/CartContext';
import { useStorefrontData } from '@/context/StorefrontDataContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useOptionalPublicHomepageHero } from '@/context/HomepageContext';
import { useOptionalPublicLookbookData } from '@/context/LookbookContext';
import {
  DEFAULT_HERO_STUDIO_BACKDROPS,
  DEFAULT_HOMEPAGE_CAMPAIGNS,
  DEFAULT_HOMEPAGE_HERO_SETTINGS,
} from '@/lib/constants';
import { formatPHP } from '@/lib/format';
import {
  getProductImages,
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { cn } from '@/lib/utils';

const CAMERA_KEYFRAME_CLASSES = [
  'animate-hero-cam-1',
  'animate-hero-cam-2',
  'animate-hero-cam-3',
  'animate-hero-cam-4',
  'animate-hero-cam-5',
  'animate-hero-cam-6',
] as const;

const PARALLAX_DEPTHS = [
  { x: 9, y: 7 },
  { x: -12, y: 8 },
  { x: 14, y: -9 },
  { x: -8, y: -6 },
  { x: 10, y: 6 },
  { x: -11, y: 8 },
] as const;

function focalClass(focal?: HomepageImageFocalPoint): string {
  switch (focal) {
    case 'top':
      return 'object-top';
    case 'bottom':
      return 'object-bottom';
    case 'left':
      return 'object-left';
    case 'right':
      return 'object-right';
    default:
      return 'object-center';
  }
}

interface CinematicHeroSectionProps {
  overrideSlides?: HomepageCampaignSlide[];
  overrideSettings?: HomepageHeroSettings;
  previewMode?: boolean;
}

export function CinematicHeroSection({
  overrideSlides,
  overrideSettings,
  previewMode = false,
}: CinematicHeroSectionProps) {
  const { settings: storeSettings } = useStoreSettings();
  const { visibleProducts } = useStorefrontData();
  const { addItem } = useCart();
  const publicHero = useOptionalPublicHomepageHero();
  const publicLookbook = useOptionalPublicLookbookData();

  const slides = useMemo(() => {
    if (overrideSlides && overrideSlides.length > 0) return overrideSlides;
    return publicHero?.slides?.length ? publicHero.slides : DEFAULT_HOMEPAGE_CAMPAIGNS;
  }, [overrideSlides, publicHero?.slides]);

  const heroConfig = useMemo(() => {
    return overrideSettings || publicHero?.heroSettings || DEFAULT_HOMEPAGE_HERO_SETTINGS;
  }, [overrideSettings, publicHero?.heroSettings]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  const [hoveredGallery, setHoveredGallery] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);

  // Hotspot product variant selection state
  const [spotColor, setSpotColor] = useState('');
  const [spotSize, setSpotSize] = useState('');

  const sectionRef = useRef<HTMLElement | null>(null);
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const bgRafRef = useRef<number>(0);
  const rafRef = useRef<number>(0);
  const swipeStartX = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (activeIndex >= slides.length) setActiveIndex(0);
  }, [slides.length, activeIndex]);

  const activeSlide = slides[activeIndex] || slides[0];

  const productMap = useMemo(() => {
    const m = new Map<string, Product>();
    visibleProducts.forEach((p) => m.set(p.id, p));
    return m;
  }, [visibleProducts]);

  // Resolve real catalog hotspots for the active slide (explicit Admin pins, or auto-mapped to live visible products)
  const activeHotspots = useMemo<
    Array<HomepageHeroHotspot & { product: Product }>
  >(() => {
    if (!heroConfig.enableHotspots || !activeSlide) return [];

    const configured = (activeSlide.hotspots || [])
      .map((spot) => {
        const prod = productMap.get(spot.productId);
        return prod ? { ...spot, product: prod } : null;
      })
      .filter((x): x is HomepageHeroHotspot & { product: Product } => Boolean(x));

    if (configured.length > 0) return configured;

    // Derive dynamic real catalog links if Admin hasn't manually pinned specific spots yet
    const matchingCollection = activeSlide.featuredCollection
      ? visibleProducts.filter(
          (p) =>
            p.category.toLowerCase() === activeSlide.featuredCollection?.toLowerCase()
        )
      : [];
    const pool =
      matchingCollection.length > 0 ? matchingCollection : visibleProducts;

    return pool.slice(0, 2).map((prod, idx) => ({
      id: `live-auto-${activeSlide.id}-${prod.id}`,
      imageIndex: 0,
      productId: prod.id,
      xPercent: idx === 0 ? 48 : 54,
      yPercent: idx === 0 ? 40 : 68,
      pinStyle: 'pulse-dot',
      label: prod.name,
      product: prod,
    }));
  }, [heroConfig.enableHotspots, activeSlide, productMap, visibleProducts]);

  const activeHotspot = useMemo(() => {
    if (!selectedHotspotId) return null;
    return activeHotspots.find((h) => h.id === selectedHotspotId) || null;
  }, [activeHotspots, selectedHotspotId]);

  // Reset hotspot drawer & variant defaults on campaign switch or hotspot switch
  useEffect(() => {
    setSelectedHotspotId(null);
  }, [activeSlide?.id]);

  useEffect(() => {
    if (!activeHotspot) return;
    const prod = activeHotspot.product;
    const variants = getProductVariants(prod);
    const firstInStock = variants.find((v) => v.stock > 0) || variants[0];
    setSpotColor(firstInStock?.color || getUniqueColors(prod)[0] || '');
    setSpotSize(firstInStock?.size || getUniqueSizes(prod)[0] || '');
  }, [activeHotspot]);

  // Autoplay campaign switcher (pauses cleanly on interaction, open hotspot, or reduced-motion)
  useEffect(() => {
    if (
      previewMode ||
      !heroConfig.autoplay ||
      autoplayPaused ||
      hoveredGallery ||
      selectedHotspotId ||
      reducedMotion ||
      slides.length <= 1
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, heroConfig.autoplayIntervalMs || 7500);

    return () => window.clearInterval(timer);
  }, [
    previewMode,
    heroConfig.autoplay,
    heroConfig.autoplayIntervalMs,
    autoplayPaused,
    hoveredGallery,
    selectedHotspotId,
    reducedMotion,
    slides.length,
  ]);

  // Resolve Layer 1 studio backdrop per slide (slide config -> published Lookbook campaign cover -> curated studio default)
  const slideBackdrops = useMemo(() => {
    const publishedCampaigns = publicLookbook?.campaigns || [];
    return slides.map((s, idx) => {
      const explicitUrl = s.backgroundImageUrl?.trim();
      const matchingLookbookCover = !explicitUrl
        ? publishedCampaigns.find((c) => {
            const slideBase = s.title.split('·')[0].trim().toLowerCase();
            return (
              c.coverImageUrl &&
              (c.title.toLowerCase().includes(slideBase) || c.isFeatured)
            );
          })?.coverImageUrl
        : undefined;
      const preset = DEFAULT_HERO_STUDIO_BACKDROPS[idx % DEFAULT_HERO_STUDIO_BACKDROPS.length];
      return {
        slideIdx: idx,
        slideId: s.id,
        url: explicitUrl || matchingLookbookCover || preset.url,
        alt: s.backgroundAlt?.trim() || `${s.title} studio backdrop` || preset.alt,
      };
    });
  }, [slides, publicLookbook?.campaigns]);

  // Preload next campaign slide's main photograph and studio backdrop seamlessly
  useEffect(() => {
    if (slides.length <= 1) return;
    const nextIdx = (activeIndex + 1) % slides.length;
    const nextSlide = slides[nextIdx];
    const nextPrimary = nextSlide?.images?.[0]?.url;
    if (nextPrimary) {
      const img = new Image();
      img.src = nextPrimary;
    }
    const nextBg = slideBackdrops[nextIdx]?.url;
    if (nextBg) {
      const bgImg = new Image();
      bgImg.src = nextBg.replace(/-1600\.webp$/, '-1600.avif');
    }
  }, [slides, slideBackdrops, activeIndex]);

  useEffect(() => {
    return () => {
      if (bgRafRef.current) cancelAnimationFrame(bgRafRef.current);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePrev = useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const handleNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  }, [slides.length]);

  // Subtle Layer 1 studio backdrop cursor parallax (desktop mouse only)
  const handleSectionPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (
      reducedMotion ||
      !heroConfig.enableParallax ||
      e.pointerType !== 'mouse' ||
      !sectionRef.current ||
      (typeof window !== 'undefined' && window.innerWidth < 1024)
    ) {
      return;
    }
    const rect = sectionRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const bx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const by = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    cancelAnimationFrame(bgRafRef.current);
    bgRafRef.current = requestAnimationFrame(() => {
      if (!sectionRef.current) return;
      sectionRef.current.style.setProperty('--hbx', bx.toFixed(3));
      sectionRef.current.style.setProperty('--hby', by.toFixed(3));
    });
  };

  const handleSectionPointerLeave = () => {
    cancelAnimationFrame(bgRafRef.current);
    if (sectionRef.current) {
      sectionRef.current.style.setProperty('--hbx', '0');
      sectionRef.current.style.setProperty('--hby', '0');
    }
  };

  // Zero-re-render cursor parallax across multi-image layers (desktop mouse only)
  const handleGalleryPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      reducedMotion ||
      !heroConfig.enableParallax ||
      e.pointerType !== 'mouse' ||
      !galleryRef.current ||
      (typeof window !== 'undefined' && window.innerWidth < 1024)
    ) {
      return;
    }
    const rect = galleryRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!galleryRef.current) return;
      galleryRef.current.style.setProperty('--hx', nx.toFixed(3));
      galleryRef.current.style.setProperty('--hy', ny.toFixed(3));
    });
  };

  const handleGalleryPointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') setHoveredGallery(true);
  };

  const handleGalleryPointerLeave = () => {
    setHoveredGallery(false);
    cancelAnimationFrame(rafRef.current);
    if (galleryRef.current) {
      galleryRef.current.style.setProperty('--hx', '0');
      galleryRef.current.style.setProperty('--hy', '0');
    }
  };

  // Mobile swipe navigation
  const handleTouchStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') return;
    swipeStartX.current = e.clientX;
  };

  const handleTouchEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (swipeStartX.current === null || slides.length <= 1) return;
    const dx = e.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (Math.abs(dx) > 45) {
      if (dx > 0) handlePrev();
      else handleNext();
    }
  };

  const handleScrollExplore = () => {
    const el = document.getElementById('featured-collections');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  if (!activeSlide) return null;

  const slideImages = activeSlide.images || [];
  const mainImage = slideImages[0];
  const detailImage = slideImages[1];
  const streetwearImage = slideImages[2];
  const bottomThumbImages = slideImages.slice(3, 6);

  const selectedProduct = activeHotspot?.product || null;
  const spotVariants = selectedProduct ? getProductVariants(selectedProduct) : [];
  const spotColors = selectedProduct ? getUniqueColors(selectedProduct) : [];
  const spotSizes = selectedProduct ? getUniqueSizes(selectedProduct) : [];
  const activeSpotVariant =
    spotVariants.find((v) => v.size === spotSize && v.color === spotColor) ||
    spotVariants.find((v) => v.size === spotSize) ||
    spotVariants[0];
  const spotStock = activeSpotVariant ? activeSpotVariant.stock : selectedProduct?.stock || 0;
  const spotPrice = activeSpotVariant?.price ?? selectedProduct?.price ?? 0;

  return (
    <section
      ref={sectionRef}
      aria-label="Featured Clothing Campaigns"
      onPointerMove={handleSectionPointerMove}
      onPointerLeave={handleSectionPointerLeave}
      className={cn(
        'relative w-full bg-[#1C1A17] text-white overflow-hidden',
        previewMode ? 'py-12 rounded-2xl' : 'min-h-[92vh] pt-24 pb-12 lg:pt-28 lg:pb-16 flex flex-col justify-between'
      )}
    >
      {/* LAYER 1: Full-Width Architectural Studio Campaign Backdrop + Subtle Animated Studio Light */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
        <div
          style={{
            transform: reducedMotion
              ? undefined
              : 'translate3d(calc(var(--hbx, 0) * -8px), calc(var(--hby, 0) * -5px), 0)',
            transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="absolute -inset-3 transition-transform duration-700 will-change-transform"
        >
          {slideBackdrops.map((backdrop) => {
            const isCurrent = backdrop.slideIdx === activeIndex;
            return (
              <div
                key={`${backdrop.slideId}-${backdrop.url}`}
                style={{ transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
                className={cn(
                  'absolute inset-0 w-full h-full transition-opacity duration-1000',
                  isCurrent ? 'opacity-100' : 'opacity-0'
                )}
              >
                <HeroBackdropPicture
                  src={backdrop.url}
                  alt={backdrop.alt}
                  isPriority={backdrop.slideIdx === 0 || isCurrent}
                  className={cn(
                    'w-full h-full object-cover object-center select-none brightness-[0.72] contrast-[1.03] saturate-[0.9]',
                    !reducedMotion && 'animate-hero-backdrop'
                  )}
                />
              </div>
            );
          })}
        </div>

        {/* Soft Animated Natural Studio Window Lighting Wash (Warm Sand & Off-White Glow) */}
        <div
          className={cn(
            'absolute -inset-12 bg-[radial-gradient(ellipse_at_68%_22%,_rgba(245,245,243,0.16),_rgba(198,178,147,0.14)_36%,_transparent_68%)]',
            !reducedMotion && 'animate-hero-studio-glow'
          )}
        />
      </div>

      {/* LAYER 2: Decorative Overlays, Asymmetric Text Readability Scrims & Subtle Editorial Grain */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[2] overflow-hidden">
        {/* Desktop horizontal warm charcoal-to-sand scrim keeping left typography razor-sharp */}
        <div className="hidden lg:block absolute inset-0 bg-gradient-to-r from-[#111111]/90 via-[#161412]/70 to-[#111111]/20" />
        {/* Mobile & Tablet vertical readability veil */}
        <div className="lg:hidden absolute inset-0 bg-gradient-to-b from-[#111111]/85 via-[#161412]/60 to-[#111111]/85" />
        {/* Top Navbar contrast anchor & bottom studio floor shadow */}
        <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#111111]/80 via-[#111111]/35 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#111111]/85 via-[#111111]/30 to-transparent" />
        {/* Subtle inline architectural paper/film grain texture */}
        <div
          className="absolute inset-0 opacity-[0.045] mix-blend-overlay"
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
          }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 my-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-10 items-center">
          {/* LAYER 3: Editorial Headline, Brand Positioning & Campaign Switcher */}
          <div className="lg:col-span-5 space-y-6 lg:space-y-7 relative z-10">
            <div key={activeSlide.id} className="space-y-5 animate-page-enter">
              <div className="flex flex-wrap items-center gap-2.5">
                {heroConfig.showCampaignCounter && (
                  <Badge className="bg-[#111111]/55 backdrop-blur-sm text-[#DFCBA8] border border-[#C6B293]/50 uppercase text-[10px] tracking-[0.26em] px-3.5 py-1 rounded-full">
                    {String(activeIndex + 1).padStart(2, '0')} /{' '}
                    {String(slides.length).padStart(2, '0')} — Current Campaign
                  </Badge>
                )}
                <span className="text-[10px] uppercase tracking-[0.24em] text-white/80 font-medium">
                  {activeSlide.seasonLabel || `HadriCo · ${storeSettings.city}`}
                </span>
              </div>

              <h1 className="text-4xl sm:text-5xl xl:text-[3.25rem] font-bold tracking-tight leading-[1.0] uppercase text-white break-words [text-shadow:0_2px_18px_rgba(17,17,17,0.45)]">
                <span className="block">{activeSlide.headline}</span>
                {activeSlide.headlineAccent && (
                  <span className="block font-serif italic font-normal text-[#DFCBA8] mt-1">
                    {activeSlide.headlineAccent}
                  </span>
                )}
              </h1>

              <p className="text-sm sm:text-base text-white/85 max-w-md leading-relaxed drop-shadow-sm">
                {activeSlide.description}
              </p>

              {/* Primary Hero CTAs */}
              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Button
                  asChild
                  size="lg"
                  className="group h-12 px-7 rounded-full bg-white text-[#111111] hover:bg-[#C6B293] font-semibold uppercase text-xs tracking-[0.2em] transition-all duration-300 hover:-translate-y-0.5 shadow-lg"
                >
                  <Link href={activeSlide.primaryCtaHref || '/collections'} className="flex items-center gap-2">
                    {activeSlide.primaryCtaLabel || 'Shop Collection'}
                    <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </Button>

                <Button
                  asChild
                  variant="outline"
                  size="lg"
                  className="h-12 px-7 rounded-full border-white/40 bg-[#111111]/45 backdrop-blur-sm text-white hover:bg-white hover:text-[#111111] font-semibold uppercase text-xs tracking-[0.2em] transition-all duration-300"
                >
                  <Link href={activeSlide.secondaryCtaHref || '/lookbook'}>
                    {activeSlide.secondaryCtaLabel || 'Explore Lookbook'}
                  </Link>
                </Button>
              </div>
            </div>

            {/* Interactive Campaign Switcher + Thumbnails + Autoplay Control */}
            {slides.length > 1 && (
              <div className="pt-5 border-t border-white/20 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#DFCBA8] drop-shadow-sm flex items-center gap-1.5">
                      <Sparkles className="size-3" /> {activeSlide.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {heroConfig.autoplay && !previewMode && (
                      <button
                        type="button"
                        onClick={() => setAutoplayPaused((p) => !p)}
                        aria-label={autoplayPaused ? 'Resume campaign autoplay' : 'Pause campaign autoplay'}
                        className="size-8 rounded-full border border-white/25 bg-[#111111]/45 backdrop-blur-sm text-white/90 hover:text-white hover:border-white/50 flex items-center justify-center transition-colors"
                      >
                        {autoplayPaused ? (
                          <Play className="size-3.5" />
                        ) : (
                          <Pause className="size-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous campaign"
                      className="size-8 rounded-full border border-white/25 bg-[#111111]/45 backdrop-blur-sm text-white/90 hover:bg-white hover:text-[#111111] flex items-center justify-center transition-colors"
                    >
                      <ChevronLeft className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next campaign"
                      className="size-8 rounded-full border border-white/25 bg-[#111111]/45 backdrop-blur-sm text-white/90 hover:bg-white hover:text-[#111111] flex items-center justify-center transition-colors"
                    >
                      <ChevronRight className="size-4" />
                    </button>
                  </div>
                </div>

                {/* Campaign Thumbnail + Slide Selector Grid (all 4 visible without clipping) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {slides.map((s, idx) => {
                    const thumb = s.images?.[0]?.url;
                    const active = idx === activeIndex;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setActiveIndex(idx)}
                        aria-label={`Select campaign ${idx + 1}: ${s.title}`}
                        className={cn(
                          'group/thumb relative flex items-center gap-2 p-1.5 rounded-xl border text-left transition-all duration-200 min-w-0 backdrop-blur-sm',
                          active
                            ? 'bg-[#111111]/70 border-[#C6B293] text-white shadow-md'
                            : 'bg-[#111111]/45 border-white/20 text-white/85 hover:border-white/45 hover:text-white'
                        )}
                      >
                        <div className="size-8 rounded-lg overflow-hidden bg-[#191919] shrink-0">
                          {thumb && (
                            <img
                              src={thumb}
                              alt={s.title}
                              className="w-full h-full object-cover"
                            />
                          )}
                        </div>
                        <div className="leading-tight min-w-0 flex-1">
                          <span className="block text-[9px] font-mono text-[#C6B293]">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="block text-[10px] font-semibold truncate">
                            {s.title.split('·')[0].trim()}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* LAYER 4: Multi-Image Interactive Editorial Gallery (4–6 Live Frames) */}
          <div
            ref={galleryRef}
            onPointerMove={handleGalleryPointerMove}
            onPointerEnter={handleGalleryPointerEnter}
            onPointerLeave={handleGalleryPointerLeave}
            onPointerDown={handleTouchStart}
            onPointerUp={handleTouchEnd}
            className="lg:col-span-7 relative z-20 select-none"
          >
            {/* Desktop / Tablet Layered 4–6 Image Composition */}
            <div className="space-y-3.5">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-stretch">
                {/* IMAGE 1 – MAIN CAMPAIGN (Dominant Frame + Interactive Hotspots) */}
                {mainImage && (
                  <div className="md:col-span-7 relative">
                    <HeroAnimatedTile
                      image={mainImage}
                      slotIndex={0}
                      slides={slides}
                      activeIndex={activeIndex}
                      reducedMotion={reducedMotion}
                      isPrimaryPreload
                      className="aspect-[3/4] md:h-full md:min-h-[410px] lg:min-h-[450px]"
                      hotspotOverlay={
                        activeHotspots.length > 0 ? (
                          <>
                            {activeHotspots.map((spot, sIdx) => (
                              <LookbookHotspotPin
                                key={spot.id}
                                xPercent={spot.xPercent}
                                yPercent={spot.yPercent}
                                index={sIdx}
                                pinStyle={spot.pinStyle}
                                label={spot.label || spot.product.name}
                                priceLabel={formatPHP(spot.product.price)}
                                pulseEnabled={!reducedMotion}
                                isSelected={selectedHotspotId === spot.id}
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setSelectedHotspotId((curr) =>
                                    curr === spot.id ? null : spot.id
                                  );
                                }}
                              />
                            ))}
                          </>
                        ) : undefined
                      }
                    />
                  </div>
                )}

                {/* IMAGES 2 & 3 – FASHION DETAILS + STREETWEAR */}
                {(detailImage || streetwearImage) && (
                  <div className="hidden md:flex md:col-span-5 flex-col gap-3.5">
                    {detailImage && (
                      <HeroAnimatedTile
                        image={detailImage}
                        slotIndex={1}
                        slides={slides}
                        activeIndex={activeIndex}
                        reducedMotion={reducedMotion}
                        className="flex-1 min-h-[196px]"
                      />
                    )}
                    {streetwearImage && (
                      <HeroAnimatedTile
                        image={streetwearImage}
                        slotIndex={2}
                        slides={slides}
                        activeIndex={activeIndex}
                        reducedMotion={reducedMotion}
                        className="flex-1 min-h-[196px]"
                      />
                    )}
                  </div>
                )}
              </div>

              {/* IMAGES 4, 5, 6 – COLLECTION DETAILS, LIFESTYLE & SEASONAL CAMPAIGN (Mobile & Desktop Strip) */}
              {bottomThumbImages.length > 0 && (
                <div className="grid grid-cols-3 gap-3 sm:gap-3.5">
                  {bottomThumbImages.map((img, i) => (
                    <HeroAnimatedTile
                      key={img.id}
                      image={img}
                      slotIndex={3 + i}
                      slides={slides}
                      activeIndex={activeIndex}
                      reducedMotion={reducedMotion}
                      compact
                      className="aspect-[4/3] sm:aspect-[16/10]"
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Direct "Shop the Campaign" Floating Discovery Card when Hotspot Clicked */}
            {selectedProduct && activeHotspot && (
              <div
                role="dialog"
                aria-label={`Shop ${selectedProduct.name}`}
                className="mt-4 lg:mt-0 lg:absolute lg:bottom-4 lg:left-4 lg:w-80 z-40 rounded-2xl bg-white text-[#111111] p-4 shadow-2xl border border-[#111111]/10 animate-page-enter"
              >
                <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#111111]/10">
                  <div className="flex gap-3 min-w-0">
                    {getProductImages(selectedProduct)[0] && (
                      <img
                        src={getProductImages(selectedProduct)[0]}
                        alt={selectedProduct.name}
                        className="size-14 rounded-xl object-cover bg-[#F5F5F3] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#9B8463]">
                        Shop the Campaign
                      </span>
                      <p className="text-sm font-bold truncate">{selectedProduct.name}</p>
                      <p className="text-xs font-bold text-[#111111] mt-0.5">
                        {formatPHP(spotPrice)}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Close hotspot card"
                    onClick={() => setSelectedHotspotId(null)}
                    className="size-7 rounded-full hover:bg-[#F5F5F3] flex items-center justify-center shrink-0"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="py-3 space-y-2.5 text-xs">
                  {spotColors.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#292929]/65 mr-1">
                        Color:
                      </span>
                      {spotColors.map((col) => (
                        <button
                          key={col}
                          type="button"
                          onClick={() => setSpotColor(col)}
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-medium border transition-colors',
                            spotColor === col
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-[#F5F5F3] text-[#111111] border-transparent'
                          )}
                        >
                          {col}
                        </button>
                      ))}
                    </div>
                  )}

                  {spotSizes.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#292929]/65 mr-1">
                        Size:
                      </span>
                      {spotSizes.map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => setSpotSize(sz)}
                          className={cn(
                            'min-w-[28px] h-6 px-2 rounded-md text-[10px] font-semibold border transition-colors',
                            spotSize === sz
                              ? 'bg-[#111111] text-white border-[#111111]'
                              : 'bg-white text-[#111111] border-[#111111]/15'
                          )}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  )}

                  <p
                    className={cn(
                      'text-[10px] font-semibold',
                      spotStock <= 0 ? 'text-red-600' : 'text-emerald-700'
                    )}
                  >
                    {spotStock <= 0
                      ? 'Sold out in selected variant'
                      : `In Stock · ${spotStock} available`}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={spotStock <= 0}
                    onClick={() => {
                      addItem(selectedProduct, {
                        variant: activeSpotVariant,
                        size: spotSize,
                        color: spotColor,
                        quantity: 1,
                        openDrawer: true,
                      });
                    }}
                    className="h-9 rounded-full bg-[#111111] text-white hover:bg-[#292929] text-[10px] uppercase tracking-wider font-semibold"
                  >
                    <ShoppingBag className="size-3.5 mr-1.5" /> Add to Cart
                  </Button>
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="h-9 rounded-full text-[10px] uppercase tracking-wider font-semibold border-[#111111]/20"
                  >
                    <Link href={`/products/${selectedProduct.id}`}>
                      View Product <ArrowUpRight className="size-3 ml-1" />
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Scroll Exploration Indicator */}
      {!previewMode && heroConfig.showScrollIndicator && (
        <div className="relative z-10 hidden sm:flex justify-center pt-6">
          <button
            type="button"
            onClick={handleScrollExplore}
            aria-label="Scroll to Featured Collections"
            className="group inline-flex flex-col items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-white/60 hover:text-[#C6B293] transition-colors"
          >
            <span>Scroll to Explore</span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-5 w-[1px] bg-white/25 overflow-hidden relative inline-flex justify-center">
                <span className="w-full h-2.5 bg-[#C6B293] animate-scroll-line" />
              </span>
              <ArrowDown className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5" />
            </span>
          </button>
        </div>
      )}
    </section>
  );
}

function HeroAnimatedTile({
  image,
  slotIndex,
  slides,
  activeIndex,
  reducedMotion,
  isPrimaryPreload = false,
  compact = false,
  hotspotOverlay,
  className,
}: {
  image: HomepageHeroImage;
  slotIndex: number;
  slides: HomepageCampaignSlide[];
  activeIndex: number;
  reducedMotion: boolean;
  isPrimaryPreload?: boolean;
  compact?: boolean;
  hotspotOverlay?: React.ReactNode;
  className?: string;
}) {
  const depth = PARALLAX_DEPTHS[slotIndex % PARALLAX_DEPTHS.length];
  const camClass = CAMERA_KEYFRAME_CLASSES[slotIndex % CAMERA_KEYFRAME_CLASSES.length];

  // Collect distinct image sources for this slot across configured slides for seamless crossfading
  const slotLayers = useMemo(() => {
    const entries: Array<{ slideIdx: number; src: string; focal?: HomepageImageFocalPoint; alt: string }> = [];
    slides.forEach((s, sIdx) => {
      const slotImg = s.images?.[slotIndex];
      if (slotImg?.url) {
        entries.push({
          slideIdx: sIdx,
          src: slotImg.url,
          focal: slotImg.focalPoint,
          alt: slotImg.alt || `${s.title} ${slotImg.roleLabel}`,
        });
      }
    });
    return entries;
  }, [slides, slotIndex]);

  const buildCardBox = (fillParentHeight: boolean) => (
    <div
      style={{
        transform: reducedMotion
          ? undefined
          : `translate3d(calc(var(--hx, 0) * ${depth.x}px), calc(var(--hy, 0) * ${depth.y}px), 0)`,
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={cn(
        'group/tile relative w-full rounded-2xl overflow-hidden bg-[#191919] border border-white/10 shadow-xl transition-transform duration-500 will-change-transform',
        fillParentHeight ? 'h-full min-h-[196px]' : className
      )}
    >
      {/* Hover Zoom + Perspective Wrapper stacked smoothly ABOVE continuous inner Ken Burns loop */}
      <div className="relative w-full h-full overflow-hidden transition-transform duration-500 ease-out group-hover/tile:scale-[1.035]">
        {slotLayers.map((layer) => {
          const isCurrent = layer.slideIdx === activeIndex;
          return (
            <div
              key={`${layer.slideIdx}-${layer.src}`}
              style={{ transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)' }}
              className={cn(
                'absolute inset-0 w-full h-full transition-opacity duration-700',
                isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              )}
            >
              <img
                src={layer.src}
                alt={layer.alt}
                loading={isPrimaryPreload ? 'eager' : 'lazy'}
                fetchPriority={isPrimaryPreload && isCurrent ? 'high' : undefined}
                decoding="async"
                className={cn(
                  'w-full h-full object-cover select-none',
                  focalClass(layer.focal),
                  !reducedMotion && camClass
                )}
              />
            </div>
          );
        })}

        {/* Scrim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 pointer-events-none bg-gradient-to-t from-[#111111]/80 via-[#111111]/15 to-transparent transition-opacity duration-300 group-hover/tile:opacity-80"
        />

        {/* Role / Explore Overlay */}
        <div className="absolute inset-x-2.5 sm:inset-x-3 bottom-2.5 sm:bottom-3 z-20 flex items-center justify-between gap-1.5 pointer-events-none">
          <span
            className={cn(
              'font-semibold uppercase text-white/90 truncate',
              compact
                ? 'text-[8px] sm:text-[9px] tracking-[0.1em] sm:tracking-[0.18em]'
                : 'text-[10px] tracking-[0.2em]'
            )}
          >
            <span className="sm:hidden">
              {image.roleLabel.split(' ')[0]}
            </span>
            <span className="hidden sm:inline">{image.roleLabel}</span>
          </span>
          {image.href && (
            <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.2em] text-[#C6B293] opacity-0 translate-y-1 group-hover/tile:opacity-100 group-hover/tile:translate-y-0 transition-all duration-300 shrink-0">
              {!compact && 'Explore'}
              <ArrowUpRight className="size-3" />
            </span>
          )}
        </div>
      </div>

      {/* Hotspots rendered cleanly outside scaled img so % coordinates remain calibrated */}
      {hotspotOverlay && (
        <div className="absolute inset-0 z-30 pointer-events-none [&>*]:pointer-events-auto">
          {hotspotOverlay}
        </div>
      )}
    </div>
  );

  if (image.href) {
    return (
      <Link
        href={image.href}
        className={cn(
          'block w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293] rounded-2xl',
          className
        )}
      >
        {buildCardBox(true)}
      </Link>
    );
  }

  return buildCardBox(false);
}

/**
 * Serves AVIF -> WebP -> JPEG responsive variants for optimized studio backdrops and Unsplash campaign assets.
 */
function HeroBackdropPicture({
  src,
  alt,
  isPriority,
  className,
}: {
  src: string;
  alt: string;
  isPriority: boolean;
  className?: string;
}) {
  const localStudioMatch = src.match(/^(\/images\/hero\/[a-z0-9-]+)-1600\.(webp|jpg|avif)$/i);
  const imgProps = {
    alt,
    loading: (isPriority ? 'eager' : 'lazy') as 'eager' | 'lazy',
    fetchPriority: isPriority ? ('high' as const) : undefined,
    decoding: 'async' as const,
    className,
  };

  if (localStudioMatch) {
    const basePath = localStudioMatch[1];
    return (
      <picture className="block w-full h-full">
        <source
          type="image/avif"
          srcSet={`${basePath}-800.avif 800w, ${basePath}-1600.avif 1600w`}
          sizes="100vw"
        />
        <source
          type="image/webp"
          srcSet={`${basePath}-800.webp 800w, ${basePath}-1600.webp 1600w`}
          sizes="100vw"
        />
        <img src={`${basePath}-1600.jpg`} {...imgProps} />
      </picture>
    );
  }

  if (src.includes('images.unsplash.com')) {
    const cleanBase = src.split('?')[0];
    return (
      <picture className="block w-full h-full">
        <source
          type="image/avif"
          srcSet={`${cleanBase}?auto=format&fm=avif&fit=crop&w=800&q=75 800w, ${cleanBase}?auto=format&fm=avif&fit=crop&w=1600&q=82 1600w`}
          sizes="100vw"
        />
        <source
          type="image/webp"
          srcSet={`${cleanBase}?auto=format&fm=webp&fit=crop&w=800&q=78 800w, ${cleanBase}?auto=format&fm=webp&fit=crop&w=1600&q=84 1600w`}
          sizes="100vw"
        />
        <img src={src} {...imgProps} />
      </picture>
    );
  }

  return <img src={src} {...imgProps} />;
}
