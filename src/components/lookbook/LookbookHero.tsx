'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  Layers,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Category,
  LookbookCampaign,
  LookbookCollection,
  LookbookDisplaySettings,
  LookbookHotspot,
  LookbookLook,
  Product,
} from '@/app/types';
import { LookbookHotspotPin } from '@/components/lookbook/LookbookHotspotPin';
import { Button } from '@/components/ui/button';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/hooks/use-toast';
import { formatPHP } from '@/lib/format';
import {
  getProductImages,
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { cn } from '@/lib/utils';

export interface LookbookHeroProps {
  settings: LookbookDisplaySettings;
  campaigns: LookbookCampaign[];
  collections?: LookbookCollection[];
  looks?: LookbookLook[];
  hotspots?: LookbookHotspot[];
  categories?: Category[];
  products?: Product[];
  activeCampaign: LookbookCampaign | null;
  onSelectCampaign: (id: string) => void;
  onSelectCollectionFilter?: (collectionId: string) => void;
  onExploreClick: () => void;
  onShopTheLookClick: () => void;
  onQuickViewProduct?: (product: Product) => void;
  onOpenLook?: (lookId: string) => void;
  lookCount: number;
  isLoading?: boolean;
}

interface ResolvedHotspot {
  id: string;
  product: Product;
  xPercent: number;
  yPercent: number;
  label?: string;
}

interface CategoryShowcaseSlide {
  id: string;
  key: string;
  title: string;
  eyebrow: string;
  description: string;
  featuredImage: string;
  products: Product[];
  totalCount: number;
  matchedCollectionId: string;
  shopCategoryParam: string;
  matchedLookId?: string;
  hotspots: ResolvedHotspot[];
}

const DEFAULT_HOTSPOT_ANCHORS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 34, y: 40 },
  { x: 64, y: 54 },
  { x: 46, y: 74 },
];

const FALLBACK_STUDIO_STAGE_IMAGE = '/images/hero/studio-atelier-1600.webp';
const FALLBACK_STUDIO_BACKDROP = '/images/hero/studio-plaster-1600.webp';

function normalizeToken(value?: string): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, '-');
}

function resolveProductPrice(product: Product): { effective: number; compareAt?: number } {
  const onSale =
    typeof product.compareAtPrice === 'number' && product.compareAtPrice > product.price;
  return {
    effective: product.price,
    compareAt: onSale ? (product.compareAtPrice as number) : undefined,
  };
}

function getPreferredVariant(product: Product) {
  const variants = getProductVariants(product);
  const inStock = variants.find((v) => v.stock > 0);
  return inStock || variants[0];
}

export function LookbookHero({
  settings,
  campaigns,
  collections = [],
  looks = [],
  hotspots = [],
  categories = [],
  products = [],
  activeCampaign,
  onSelectCampaign,
  onSelectCollectionFilter,
  onExploreClick,
  onShopTheLookClick,
  onQuickViewProduct,
  onOpenLook,
  lookCount,
  isLoading = false,
}: LookbookHeroProps) {
  const { addItem, setIsCartDrawerOpen } = useCart();
  const { toast } = useToast();

  // Reduced-motion detection (respect accessibility)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Direct DOM refs for 60fps scroll & pointer parallax without re-render jank
  const watermarkRef = useRef<HTMLDivElement | null>(null);
  const backdropParallaxRef = useRef<HTMLDivElement | null>(null);
  const featuredStageParallaxRef = useRef<HTMLDivElement | null>(null);
  const sliderRegionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!settings.showParallax || prefersReducedMotion) return;
    let rafId = 0;
    const handleScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY || 0, 600);
        if (backdropParallaxRef.current) {
          backdropParallaxRef.current.style.transform = `translate3d(0, ${y * 0.14}px, 0)`;
        }
        if (watermarkRef.current) {
          watermarkRef.current.style.transform = `translate3d(${-y * 0.08}px, ${y * 0.1}px, 0)`;
        }
      });
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      cancelAnimationFrame(rafId);
    };
  }, [settings.showParallax, prefersReducedMotion]);

  const handleHeroPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (prefersReducedMotion || settings.showParallax === false) return;
      if (e.pointerType === 'touch') return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      if (featuredStageParallaxRef.current) {
        featuredStageParallaxRef.current.style.transform = `translate3d(${nx * -10}px, ${ny * -8}px, 0) scale(1.015)`;
      }
    },
    [prefersReducedMotion, settings.showParallax]
  );

  const handleHeroPointerLeave = useCallback(() => {
    if (featuredStageParallaxRef.current) {
      featuredStageParallaxRef.current.style.transform = 'translate3d(0, 0, 0) scale(1)';
    }
  }, []);

  // Build ordered real product map & ordered Firestore categories
  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  // Build dynamic categorical showcase slides from live Firestore collections & products
  const categorySlides: CategoryShowcaseSlide[] = useMemo(() => {
    const activeCats = [...categories].filter((c) => c.isActive !== false);
    const customOrder = settings.heroCategoryOrder || [];

    activeCats.sort((a, b) => {
      const idxA = customOrder.indexOf(a.id);
      const idxB = customOrder.indexOf(b.id);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
    });

    // Include any product category names not explicitly listed in categories collection
    const knownCatTokens = new Set(
      activeCats.flatMap((c) => [normalizeToken(c.name), normalizeToken(c.slug)])
    );
    const dynamicExtraCategories: Category[] = [];
    products.forEach((p) => {
      const token = normalizeToken(p.category);
      if (token && !knownCatTokens.has(token)) {
        knownCatTokens.add(token);
        dynamicExtraCategories.push({
          id: `cat-${token}`,
          name: p.category,
          slug: token,
          description: `Curated HADRICO ${p.category.toLowerCase()} silhouettes ready to wear.`,
          imageUrl: getProductImages(p)[0] || FALLBACK_STUDIO_STAGE_IMAGE,
          displayOrder: 900 + dynamicExtraCategories.length,
          isActive: true,
          createdAt: '',
        });
      }
    });

    const mergedCategories = [...activeCats, ...dynamicExtraCategories];

    const resolveFeaturedProductOrder = (list: Product[]): Product[] => {
      const priorityIds = new Set<string>([
        ...(activeCampaign?.featuredProductIds || []),
        ...(settings.heroHotspotProductIds || []),
      ]);
      return [...list].sort((a, b) => {
        const aPrio = priorityIds.has(a.id) ? 0 : 1;
        const bPrio = priorityIds.has(b.id) ? 0 : 1;
        if (aPrio !== bPrio) return aPrio - bPrio;
        const aFeat = a.bestSeller || a.newArrival ? 0 : 1;
        const bFeat = b.bestSeller || b.newArrival ? 0 : 1;
        if (aFeat !== bFeat) return aFeat - bFeat;
        return (b.stock > 0 ? 1 : 0) - (a.stock > 0 ? 1 : 0);
      });
    };

    const buildHotspotsForSlide = (
      slideProducts: Product[],
      matchedLook?: LookbookLook
    ): ResolvedHotspot[] => {
      if (matchedLook) {
        const lookSpots: ResolvedHotspot[] = hotspots
          .filter((h) => h.lookId === matchedLook.id && h.isActive !== false && h.imageIndex === 0)
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
          .flatMap((h): ResolvedHotspot[] => {
            const prod = productMap.get(h.productId);
            if (!prod) return [];
            return [
              {
                id: h.id,
                product: prod,
                xPercent: h.xPercent,
                yPercent: h.yPercent,
                label: h.label || prod.name,
              },
            ];
          });
        if (lookSpots.length > 0) return lookSpots;
      }

      // Auto-anchor up to 3 real Firestore products in this category cleanly
      const prioritized = resolveFeaturedProductOrder(slideProducts);
      return prioritized.slice(0, 3).map((prod, idx) => {
        const anchor = DEFAULT_HOTSPOT_ANCHORS[idx % DEFAULT_HOTSPOT_ANCHORS.length];
        return {
          id: `auto-hs-${prod.id}`,
          product: prod,
          xPercent: anchor.x,
          yPercent: anchor.y,
          label: prod.name,
        };
      });
    };

    const orderedAllProducts = resolveFeaturedProductOrder(products);
    const primaryLook =
      looks.find((l) => (activeCampaign ? l.campaignId === activeCampaign.id : true)) || looks[0];
    const allCoverImage =
      activeCampaign?.coverImageUrl ||
      primaryLook?.primaryImageUrl ||
      (orderedAllProducts[0] ? getProductImages(orderedAllProducts[0])[0] : undefined) ||
      FALLBACK_STUDIO_STAGE_IMAGE;

    const allSlide: CategoryShowcaseSlide = {
      id: 'all-collections',
      key: 'all',
      title: 'ALL COLLECTIONS',
      eyebrow: activeCampaign?.season || settings.heroSeasonLabel || 'Editorial Showcase',
      description:
        activeCampaign?.description ||
        'Every active HADRICO silhouette across our current studio release — explore garments by cut, fabric, and function.',
      featuredImage: allCoverImage,
      products: orderedAllProducts,
      totalCount: orderedAllProducts.length,
      matchedCollectionId: activeCampaign?.collectionId || 'all',
      shopCategoryParam: 'all',
      matchedLookId: primaryLook?.id,
      hotspots: buildHotspotsForSlide(orderedAllProducts, primaryLook),
    };

    const perCategorySlides: CategoryShowcaseSlide[] = mergedCategories.map((cat) => {
      const catToken = normalizeToken(cat.name);
      const slugToken = normalizeToken(cat.slug);
      const catProducts = resolveFeaturedProductOrder(
        products.filter((p) => {
          const prodToken = normalizeToken(p.category);
          return prodToken === catToken || prodToken === slugToken;
        })
      );

      const linkedCol = collections.find(
        (col) =>
          col.categoryId === cat.id ||
          normalizeToken(col.name) === catToken ||
          normalizeToken(col.slug) === slugToken
      );
      const linkedLook = linkedCol
        ? looks.find((l) => l.collectionId === linkedCol.id)
        : undefined;

      const coverImg =
        linkedLook?.primaryImageUrl ||
        linkedCol?.coverImageUrl ||
        cat.imageUrl ||
        (catProducts[0] ? getProductImages(catProducts[0])[0] : undefined) ||
        FALLBACK_STUDIO_STAGE_IMAGE;

      return {
        id: cat.id,
        key: cat.slug || cat.id,
        title: cat.name.toUpperCase(),
        eyebrow: linkedCol?.name || `${cat.name} Capsule`,
        description:
          cat.description ||
          linkedCol?.description ||
          `Signature HADRICO ${cat.name.toLowerCase()} engineered in tonal brushed cottons and heavyweight woven silhouettes.`,
        featuredImage: coverImg,
        products: catProducts,
        totalCount: catProducts.length,
        matchedCollectionId: linkedCol?.id || 'all',
        shopCategoryParam: cat.name,
        matchedLookId: linkedLook?.id,
        hotspots: buildHotspotsForSlide(
          catProducts.length > 0 ? catProducts : orderedAllProducts,
          linkedLook
        ),
      };
    });

    return [allSlide, ...perCategorySlides];
  }, [
    categories,
    products,
    collections,
    looks,
    hotspots,
    productMap,
    activeCampaign,
    settings.heroCategoryOrder,
    settings.heroHotspotProductIds,
    settings.heroSeasonLabel,
  ]);

  // Active slide index, direction tracking, hotspot panel & pointer drag state
  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<'next' | 'prev'>('next');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [hotspotSize, setHotspotSize] = useState('');
  const [hotspotColor, setHotspotColor] = useState('');

  // Clamp index if category count shrinks dynamically
  const safeIndex = Math.min(activeIndex, Math.max(categorySlides.length - 1, 0));
  const activeSlide = categorySlides[safeIndex] || categorySlides[0];
  const nextPreviewSlide =
    categorySlides.length > 1
      ? categorySlides[(safeIndex + 1) % categorySlides.length]
      : null;

  const selectSlide = useCallback(
    (targetIndex: number) => {
      if (categorySlides.length <= 1) return;
      const normalized =
        ((targetIndex % categorySlides.length) + categorySlides.length) %
        categorySlides.length;
      if (normalized === safeIndex) return;

      const isWrappingForward =
        safeIndex === categorySlides.length - 1 && normalized === 0;
      const isWrappingBackward =
        safeIndex === 0 && normalized === categorySlides.length - 1;
      const dir: 'next' | 'prev' = isWrappingForward
        ? 'next'
        : isWrappingBackward
          ? 'prev'
          : normalized > safeIndex
            ? 'next'
            : 'prev';

      setSlideDirection(dir);
      setActiveIndex(normalized);
      setSelectedHotspotId(null);

      const target = categorySlides[normalized];
      if (onSelectCollectionFilter && target) {
        onSelectCollectionFilter(target.matchedCollectionId);
      }
    },
    [categorySlides, safeIndex, onSelectCollectionFilter]
  );

  // Selected hotspot object + default variant setup
  const activeHotspot = useMemo(() => {
    if (!activeSlide || !selectedHotspotId) return null;
    return activeSlide.hotspots.find((h) => h.id === selectedHotspotId) || null;
  }, [activeSlide, selectedHotspotId]);

  useEffect(() => {
    if (!activeHotspot) return;
    const pref = getPreferredVariant(activeHotspot.product);
    setHotspotSize(pref?.size || getUniqueSizes(activeHotspot.product)[0] || '');
    setHotspotColor(pref?.color || getUniqueColors(activeHotspot.product)[0] || '');
  }, [activeHotspot]);

  // Pointer drag / touch swipe logic on the slider stage
  const dragTrackRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef<{ active: boolean; startX: number; deltaX: number; pointerId: number | null }>({
    active: false,
    startX: 0,
    deltaX: 0,
    pointerId: null,
  });

  const handleSliderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Allow normal clicks on links, buttons, and hotspots inside the stage
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest('a, button, input, select, [data-no-drag="true"]')) {
      return;
    }
    dragState.current = {
      active: true,
      startX: e.clientX,
      deltaX: 0,
      pointerId: e.pointerId,
    };
  };

  const handleSliderPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    const dx = e.clientX - dragState.current.startX;
    dragState.current.deltaX = dx;
    if (dragTrackRef.current && !prefersReducedMotion) {
      const clamped = Math.max(-75, Math.min(75, dx * 0.28));
      dragTrackRef.current.style.transform = `translate3d(${clamped}px, 0, 0)`;
    }
  };

  const handleSliderPointerEnd = () => {
    if (!dragState.current.active) return;
    const dx = dragState.current.deltaX;
    dragState.current.active = false;
    dragState.current.pointerId = null;

    if (dragTrackRef.current) {
      dragTrackRef.current.style.transform = '';
    }

    if (Math.abs(dx) >= 48) {
      if (dx < 0) {
        selectSlide(safeIndex + 1);
      } else {
        selectSlide(safeIndex - 1);
      }
    }
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectSlide(safeIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectSlide(safeIndex - 1);
    }
  };

  const handleAddHotspotProduct = () => {
    if (!activeHotspot) return;
    const prod = activeHotspot.product;
    const variants = getProductVariants(prod);
    const chosenVariant =
      variants.find((v) => v.size === hotspotSize && v.color === hotspotColor) ||
      variants.find((v) => v.size === hotspotSize) ||
      getPreferredVariant(prod);

    const stock = chosenVariant ? chosenVariant.stock : prod.stock;
    if (stock <= 0) {
      toast({
        variant: 'destructive',
        title: 'Variant Out of Stock',
        description: `${prod.name} (${hotspotSize || 'Standard'}) is currently sold out.`,
      });
      return;
    }

    const ok = addItem(prod, {
      variant: chosenVariant,
      size: hotspotSize || chosenVariant?.size,
      color: hotspotColor || chosenVariant?.color,
      quantity: 1,
      openDrawer: true,
    });

    if (ok) {
      setIsCartDrawerOpen(true);
      toast({
        title: 'Added to Shopping Bag',
        description: `${prod.name} added directly from Lookbook hotspot.`,
      });
    }
  };

  // Resolve editorial copy, keeping admin settings overrides respected while upgrading old default copy
  const displayHeadline =
    !settings.heroTitle || settings.heroTitle.trim() === 'HADRICO STUDIO LOOKBOOK'
      ? 'THE HADRICO LOOKBOOK'
      : settings.heroTitle.trim();
  const displayTagline =
    settings.heroTagline?.trim() || 'Discover Your Style. Define Your Statement.';
  const displayIntro =
    settings.heroIntro?.trim() ||
    settings.heroSubtitle?.trim() ||
    'Explore contemporary essentials, structured streetwear, and tailored wardrobe staples organized dynamically across our live catalog.';
  const displayCtaLabel =
    !settings.heroCtaLabel || settings.heroCtaLabel.trim() === 'Explore Collection'
      ? 'EXPLORE COLLECTION'
      : settings.heroCtaLabel.trim();

  // Headline split for asymmetrical typographic hierarchy
  const headlineWords = displayHeadline.split(/\s+/);
  const lastWord = headlineWords.length > 1 ? headlineWords[headlineWords.length - 1] : '';
  const leadHeadline =
    headlineWords.length > 1
      ? headlineWords.slice(0, -1).join(' ')
      : displayHeadline;

  // Floating highlight products displayed in the left editorial column
  const floatingPreviewProducts = useMemo(() => {
    const preferred = products.filter(
      (p) =>
        (activeCampaign?.featuredProductIds || []).includes(p.id) ||
        (settings.heroHotspotProductIds || []).includes(p.id)
    );
    const pool = preferred.length > 0 ? preferred : products;
    return pool.slice(0, 2);
  }, [products, activeCampaign?.featuredProductIds, settings.heroHotspotProductIds]);

  const progressPercentage =
    categorySlides.length > 0 ? ((safeIndex + 1) / categorySlides.length) * 100 : 100;

  const formattedSlideCounter = `${String(safeIndex + 1).padStart(2, '0')} / ${String(
    Math.max(categorySlides.length, 1)
  ).padStart(2, '0')}`;

  const isExternalDefaultPlaceholder =
    Boolean(settings.heroImageUrl) && settings.heroImageUrl.includes('images.unsplash.com');
  const resolvedSettingsBackdrop =
    settings.heroImageUrl && !isExternalDefaultPlaceholder
      ? settings.heroImageUrl
      : FALLBACK_STUDIO_BACKDROP;
  const backdropSrc = activeCampaign?.coverImageUrl || resolvedSettingsBackdrop;

  const isAnimated = settings.animationIntensity !== 'minimal' && !prefersReducedMotion;
  const visibleSlideProducts = activeSlide ? activeSlide.products.slice(0, 4) : [];

  return (
    <section
      onPointerMove={handleHeroPointerMove}
      onPointerLeave={handleHeroPointerLeave}
      aria-label="HADRICO Studio Lookbook Interactive Categorical Hero"
      className="relative min-h-[88vh] w-full overflow-hidden bg-[#111111] text-[#F5F5F3]"
    >
      {/* Layer 1: Continuous Cinematic Studio Backdrop */}
      <div
        ref={backdropParallaxRef}
        className="pointer-events-none absolute inset-0 overflow-hidden will-change-transform"
        aria-hidden="true"
      >
        <img
          src={backdropSrc}
          alt="HADRICO Studio architectural interior"
          loading="eager"
          fetchPriority="high"
          onError={(e) => {
            if (e.currentTarget.src !== window.location.origin + FALLBACK_STUDIO_BACKDROP) {
              e.currentTarget.src = FALLBACK_STUDIO_BACKDROP;
            }
          }}
          className={cn(
            'block h-full w-full object-cover opacity-45',
            isAnimated && 'animate-hero-backdrop'
          )}
        />
      </div>

      {/* Layer 2: Warm Beige / Charcoal Lighting Gradients, Grain & Oversized Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#111111]/85 via-[#1B1917]/75 to-[#292929]/65"
      />
      <div
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -top-24 right-[-10%] h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(223,203,168,0.20)_0%,rgba(198,178,147,0.08)_45%,transparent_70%)] blur-2xl',
          isAnimated && 'animate-hero-studio-glow'
        )}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 left-[-8%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(198,178,147,0.14)_0%,transparent_70%)] blur-2xl"
      />
      {/* Pure CSS fine editorial dot/grain texture (no network asset dependency) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'radial-gradient(rgba(245, 245, 243, 0.14) 0.65px, transparent 0.65px)',
          backgroundSize: '18px 18px',
        }}
      />

      {/* Oversized decorative typography watermark with subtle scroll drift */}
      <div
        ref={watermarkRef}
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-10 hidden select-none text-[120px] font-black uppercase tracking-tighter text-[#F5F5F3]/5 lg:block xl:text-[168px]"
      >
        HADRICO STUDIO
      </div>

      {/* Layer 3 & Layer 4: Foreground Asymmetrical Editorial Content + Categorical Slider */}
      <div className="relative z-10 mx-auto max-w-[1440px] px-4 pb-16 pt-24 sm:px-6 sm:pt-28 lg:px-10 lg:pb-20 lg:pt-32">
        <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-10">
          {/* LEFT EDITORIAL MANIFESTO COLUMN */}
          <div className="space-y-6 lg:col-span-5 lg:sticky lg:top-24">
            {/* Top Status / Season & Live Campaign Switcher */}
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#C6B293]/40 bg-[#C6B293]/15 px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.26em] text-[#DFCBA8]">
                <Sparkles className="size-3" />
                {activeCampaign?.season || settings.heroSeasonLabel || '2026 Lookbook'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F5F5F3]/80">
                <Layers className="size-3 text-[#C6B293]" />
                {products.length} Active {products.length === 1 ? 'Piece' : 'Pieces'}
              </span>
              {lookCount > 0 && (
                <span className="inline-flex items-center rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#F5F5F3]/70">
                  {lookCount} Curated {lookCount === 1 ? 'Look' : 'Looks'}
                </span>
              )}
            </div>

            {/* Expressive Oversized Headline + Supporting Tagline */}
            <div className="space-y-3">
              <h1 className="text-4xl font-bold uppercase leading-[0.95] tracking-tight text-white sm:text-5xl xl:text-[62px]">
                <span className="block">{leadHeadline}</span>
                {lastWord && (
                  <span className="mt-1 block font-serif italic font-normal text-[#DFCBA8]">
                    {lastWord}
                  </span>
                )}
              </h1>
              <p className="text-base font-medium tracking-wide text-[#DFCBA8] sm:text-lg">
                {displayTagline}
              </p>
              <p className="max-w-lg text-sm leading-relaxed text-[#F5F5F3]/75 sm:text-[15px]">
                {displayIntro}
              </p>
            </div>

            {/* Primary CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                type="button"
                onClick={onExploreClick}
                className="group h-12 rounded-full bg-[#F5F5F3] px-7 text-xs font-bold uppercase tracking-[0.2em] text-[#111111] shadow-lg transition-all duration-300 hover:bg-[#DFCBA8] hover:shadow-[0_12px_30px_-8px_rgba(223,203,168,0.45)]"
              >
                {displayCtaLabel}
                <ArrowRight className="ml-2 size-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={onShopTheLookClick}
                className="h-12 rounded-full border-[#C6B293]/50 bg-transparent px-6 text-xs font-semibold uppercase tracking-[0.18em] text-[#F5F5F3] transition-all duration-300 hover:border-[#DFCBA8] hover:bg-[#C6B293]/15 hover:text-white"
              >
                <ShoppingBag className="mr-2 size-3.5 text-[#DFCBA8]" />
                Shop The Look
              </Button>
            </div>

            {/* Published Campaign Quick Selector (if multiple campaigns are live) */}
            {campaigns.length > 0 && (
              <div className="space-y-2 border-t border-white/10 pt-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#F5F5F3]/50">
                  Editorial Campaigns
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCampaign('all')}
                    className={cn(
                      'rounded-full border px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors',
                      !activeCampaign
                        ? 'border-[#DFCBA8] bg-[#DFCBA8] text-[#111111]'
                        : 'border-white/20 bg-white/5 text-[#F5F5F3]/80 hover:border-white/50 hover:text-white'
                    )}
                  >
                    All Releases
                  </button>
                  {campaigns.map((camp) => (
                    <button
                      key={camp.id}
                      type="button"
                      onClick={() => onSelectCampaign(camp.id)}
                      className={cn(
                        'rounded-full border px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] transition-colors',
                        activeCampaign?.id === camp.id
                          ? 'border-[#DFCBA8] bg-[#DFCBA8] text-[#111111]'
                          : 'border-white/20 bg-white/5 text-[#F5F5F3]/80 hover:border-white/50 hover:text-white'
                      )}
                    >
                      {camp.title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Animated Floating Live Product Cards (subtle editorial depth on desktop) */}
            {floatingPreviewProducts.length > 0 && (
              <div className="hidden space-y-2.5 pt-2 sm:block">
                <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#C6B293]">
                  Studio Spotlight · Live Catalog
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {floatingPreviewProducts.map((prod, idx) => {
                    const thumb = getProductImages(prod)[0];
                    const { effective } = resolveProductPrice(prod);
                    return (
                      <Link
                        key={prod.id}
                        href={`/products/${prod.id}`}
                        style={{ animationDelay: `${idx * 1.1}s` }}
                        className={cn(
                          'group flex items-center gap-3 rounded-2xl border border-white/15 bg-white/5 p-2.5 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 hover:border-[#C6B293]/50 hover:bg-white/10',
                          isAnimated && 'animate-lookbook-float'
                        )}
                      >
                        <div className="size-12 shrink-0 overflow-hidden rounded-xl bg-[#292929]">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={prod.name}
                              loading="eager"
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs font-semibold text-white group-hover:text-[#DFCBA8]">
                            {prod.name}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2">
                            <span className="text-[11px] font-bold text-[#C6B293]">
                              {formatPHP(effective)}
                            </span>
                            <span className="truncate text-[10px] uppercase tracking-wider text-white/50">
                              {prod.category}
                            </span>
                          </div>
                        </div>
                        <ArrowUpRight className="size-3.5 shrink-0 text-white/40 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#DFCBA8]" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: INTERACTIVE CATEGORICAL SHOWCASE SLIDER */}
          <div
            ref={sliderRegionRef}
            tabIndex={0}
            onKeyDown={handleSliderKeyDown}
            aria-label="Category Lookbook Slider. Use left and right arrow keys to switch categories."
            className="space-y-4 outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293] focus-visible:ring-offset-4 focus-visible:ring-offset-[#111111] lg:col-span-7"
          >
            {/* Category Navigation Tabs Strip + Active Counter + Controls */}
            <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 backdrop-blur-md sm:p-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    data-testid="hero-slide-progress"
                    className="shrink-0 font-mono text-xs font-bold tracking-widest text-[#DFCBA8]"
                  >
                    {formattedSlideCounter}
                  </span>
                  <div className="h-1 w-20 overflow-hidden rounded-full bg-white/15 sm:w-28">
                    <div
                      className="h-full rounded-full bg-[#DFCBA8] transition-all duration-500 ease-editorial"
                      style={{ width: `${progressPercentage}%` }}
                    />
                  </div>
                  <span className="hidden truncate text-[10px] font-medium uppercase tracking-[0.2em] text-white/50 sm:inline">
                    Drag, swipe or use arrows
                  </span>
                </div>

                {/* Prev / Next Slider Arrows */}
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectSlide(safeIndex - 1)}
                    aria-label="Previous category"
                    disabled={categorySlides.length <= 1}
                    className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white transition-all duration-200 hover:border-[#DFCBA8] hover:bg-[#DFCBA8] hover:text-[#111111] disabled:opacity-40"
                  >
                    <ChevronLeft className="size-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectSlide(safeIndex + 1)}
                    aria-label="Next category"
                    disabled={categorySlides.length <= 1}
                    className="flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/30 text-white transition-all duration-200 hover:border-[#DFCBA8] hover:bg-[#DFCBA8] hover:text-[#111111] disabled:opacity-40"
                  >
                    <ChevronRight className="size-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Category Tabs (ALL COLLECTIONS + real Firestore categories) */}
              <div
                role="tablist"
                aria-label="Lookbook product categories"
                className="flex items-center gap-2 overflow-x-auto pb-0.5 no-scrollbar"
              >
                {categorySlides.map((slide, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => selectSlide(idx)}
                      className={cn(
                        'shrink-0 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.16em] transition-all duration-300',
                        isActive
                          ? 'border-[#DFCBA8] bg-[#DFCBA8] text-[#111111] shadow-sm'
                          : 'border-white/15 bg-white/5 text-[#F5F5F3]/75 hover:border-white/40 hover:text-white'
                      )}
                    >
                      <span>{slide.title}</span>
                      <span
                        className={cn(
                          'rounded-full px-1.5 py-0.5 text-[9px] font-bold',
                          isActive
                            ? 'bg-[#111111]/15 text-[#111111]'
                            : 'bg-white/10 text-[#C6B293]'
                        )}
                      >
                        {slide.totalCount}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Horizontal Sliding Category Showcase Track */}
            <div
              onPointerDown={handleSliderPointerDown}
              onPointerMove={handleSliderPointerMove}
              onPointerUp={handleSliderPointerEnd}
              onPointerCancel={handleSliderPointerEnd}
              className="relative overflow-hidden rounded-3xl border border-white/10 bg-[#1B1917]/90 shadow-2xl select-none touch-pan-y cursor-grab active:cursor-grabbing"
            >
              <div
                ref={dragTrackRef}
                className="transition-transform duration-150 ease-out"
              >
                {isLoading && products.length === 0 ? (
                  <div className="p-6 sm:p-8 space-y-5">
                    <div className="h-64 w-full animate-pulse rounded-2xl bg-white/10" />
                    <div className="grid grid-cols-2 gap-4">
                      <div className="h-52 animate-pulse rounded-2xl bg-white/10" />
                      <div className="h-52 animate-pulse rounded-2xl bg-white/10" />
                    </div>
                  </div>
                ) : activeSlide ? (
                  <div
                    key={activeSlide.id}
                    className={cn(
                      'flex flex-col xl:flex-row',
                      !prefersReducedMotion &&
                        (slideDirection === 'next'
                          ? 'animate-category-enter-right'
                          : 'animate-category-enter-left')
                    )}
                  >
                    {/* DOMINANT ACTIVE CATEGORY STAGE */}
                    <div className="min-w-0 flex-1 p-4 sm:p-6 space-y-5">
                      {/* Category Header Bar */}
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                        <div className="space-y-1 min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#C6B293]">
                            {activeSlide.eyebrow}
                          </p>
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                              {activeSlide.title}
                            </h2>
                            <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-widest text-[#DFCBA8]">
                              {activeSlide.totalCount}{' '}
                              {activeSlide.totalCount === 1 ? 'Product' : 'Products'}
                            </span>
                          </div>
                          <p className="max-w-xl text-xs leading-relaxed text-[#F5F5F3]/70 sm:text-sm">
                            {activeSlide.description}
                          </p>
                        </div>

                        <Link
                          href={
                            activeSlide.shopCategoryParam === 'all'
                              ? '/shop'
                              : `/shop?category=${encodeURIComponent(activeSlide.shopCategoryParam)}`
                          }
                          className="shrink-0 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3.5 py-2 text-[10px] font-bold uppercase tracking-[0.18em] text-[#F5F5F3] transition-colors hover:border-[#DFCBA8] hover:bg-[#DFCBA8] hover:text-[#111111]"
                        >
                          Shop Category <ArrowUpRight className="size-3.5" />
                        </Link>
                      </div>

                      {/* Featured Campaign Photography + Shop The Look Interactive Hotspots */}
                      <div className="grid grid-cols-1 gap-5 md:grid-cols-12">
                        {/* Left Featured Category Image with Live Motion & Product Hotspots */}
                        <div className="relative md:col-span-5 md:flex md:flex-col">
                          <div
                            ref={featuredStageParallaxRef}
                            className="relative aspect-[3/4] md:aspect-auto md:flex-1 md:min-h-[420px] w-full overflow-hidden rounded-2xl border border-white/15 bg-[#292929] transition-transform duration-500 ease-editorial"
                          >
                            <img
                              src={activeSlide.featuredImage}
                              alt={`${activeSlide.title} featured fashion campaign`}
                              loading={safeIndex === 0 ? 'eager' : 'lazy'}
                              className={cn(
                                'h-full w-full object-cover transition-transform duration-700',
                                isAnimated && 'animate-hero-cam-2'
                              )}
                            />
                            <div
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-[#111111]/20 to-transparent"
                            />

                            {/* Interactive Shop The Look Hotspot Badge */}
                            <div className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/70 px-3 py-1 text-[9px] font-bold uppercase tracking-[0.2em] text-[#DFCBA8] backdrop-blur-md border border-white/15">
                              <Crosshair className="size-3" />
                              Shop The Look
                            </div>

                            {/* Interactive Product Hotspot Pins */}
                            {settings.enableHotspots !== false &&
                              activeSlide.hotspots.map((spot, spotIdx) => {
                                const { effective } = resolveProductPrice(spot.product);
                                return (
                                  <LookbookHotspotPin
                                    key={spot.id}
                                    xPercent={spot.xPercent}
                                    yPercent={spot.yPercent}
                                    index={spotIdx}
                                    pinStyle={settings.defaultPinStyle || 'pulse-dot'}
                                    label={spot.label || spot.product.name}
                                    priceLabel={formatPHP(effective)}
                                    pulseEnabled={isAnimated}
                                    isSelected={selectedHotspotId === spot.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedHotspotId((prev) =>
                                        prev === spot.id ? null : spot.id
                                      );
                                    }}
                                  />
                                );
                              })}

                            {/* Bottom Overlay Summary */}
                            {!activeHotspot && (
                              <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 p-4">
                                <div className="min-w-0">
                                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#C6B293]">
                                    Interactive Editorial
                                  </p>
                                  <p className="text-sm font-semibold text-white">
                                    Tap a pin to inspect
                                  </p>
                                </div>
                                {activeSlide.matchedLookId && onOpenLook ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onOpenLook(activeSlide.matchedLookId as string)
                                    }
                                    className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-[#DFCBA8]"
                                  >
                                    Inspect Look
                                  </button>
                                ) : null}
                              </div>
                            )}

                            {/* Floating Interactive Hotspot Popover Card */}
                            {activeHotspot && (
                              <div
                                data-no-drag="true"
                                className="absolute inset-x-3 bottom-3 z-30 rounded-2xl border border-[#C6B293]/40 bg-[#111111]/95 p-3.5 text-white shadow-2xl backdrop-blur-lg"
                              >
                                <div className="flex items-start gap-3">
                                  <div className="size-16 shrink-0 overflow-hidden rounded-xl bg-[#292929] border border-white/10">
                                    {getProductImages(activeHotspot.product)[0] ? (
                                      <img
                                        src={getProductImages(activeHotspot.product)[0]}
                                        alt={activeHotspot.product.name}
                                        className="h-full w-full object-cover"
                                      />
                                    ) : null}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-start justify-between gap-2">
                                      <div>
                                        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#C6B293]">
                                          {activeHotspot.product.category}
                                        </p>
                                        <h3 className="truncate text-sm font-bold text-white">
                                          {activeHotspot.product.name}
                                        </h3>
                                      </div>
                                      <button
                                        type="button"
                                        aria-label="Close hotspot details"
                                        onClick={() => setSelectedHotspotId(null)}
                                        className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
                                      >
                                        <X className="size-3.5" />
                                      </button>
                                    </div>
                                    <p className="mt-0.5 text-xs font-bold text-[#DFCBA8]">
                                      {formatPHP(
                                        resolveProductPrice(activeHotspot.product).effective
                                      )}
                                    </p>
                                    {getUniqueSizes(activeHotspot.product).length > 0 && (
                                      <div className="mt-2 flex flex-wrap gap-1">
                                        {getUniqueSizes(activeHotspot.product).map((sz) => (
                                          <button
                                            key={sz}
                                            type="button"
                                            onClick={() => setHotspotSize(sz)}
                                            className={cn(
                                              'rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors',
                                              hotspotSize === sz
                                                ? 'border-[#DFCBA8] bg-[#DFCBA8] text-[#111111]'
                                                : 'border-white/20 text-white/75 hover:border-white/50'
                                            )}
                                          >
                                            {sz}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>

                                <div className="mt-3 grid grid-cols-2 gap-2">
                                  <Link
                                    href={`/products/${activeHotspot.product.id}`}
                                    className="inline-flex h-8 items-center justify-center rounded-full border border-white/25 px-3 text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:border-[#DFCBA8] hover:text-[#DFCBA8]"
                                  >
                                    VIEW PRODUCT
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={handleAddHotspotProduct}
                                    disabled={activeHotspot.product.stock <= 0}
                                    className="inline-flex h-8 items-center justify-center rounded-full bg-[#DFCBA8] px-3 text-[10px] font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-white disabled:opacity-50"
                                  >
                                    {activeHotspot.product.stock <= 0
                                      ? 'SOLD OUT'
                                      : 'ADD TO CART'}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Right Staggered Editorial Product Cards Grid */}
                        <div className="md:col-span-7 flex flex-col justify-between gap-4">
                          {visibleSlideProducts.length === 0 ? (
                            <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-white/15 bg-white/5 p-8 text-center">
                              <p className="text-xs font-bold uppercase tracking-[0.24em] text-[#C6B293]">
                                Studio Capsule Preparing
                              </p>
                              <p className="mt-2 max-w-xs text-sm text-[#F5F5F3]/75">
                                New silhouettes for {activeSlide.title} are being photographed in Lipa City. Explore our active catalog for current drops.
                              </p>
                              <Button
                                asChild
                                className="mt-5 rounded-full bg-[#DFCBA8] px-6 text-xs font-bold uppercase tracking-wider text-[#111111] hover:bg-white"
                              >
                                <Link href="/shop">Browse Active Drops</Link>
                              </Button>
                            </div>
                          ) : (
                            <>
                              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                                {visibleSlideProducts.map((product, cardIdx) => {
                                  const imgs = getProductImages(product);
                                  const primaryImg = imgs[0];
                                  const secondaryImg = imgs[1];
                                  const { effective, compareAt } = resolveProductPrice(product);
                                  const sizes = getUniqueSizes(product);
                                  const colors = getUniqueColors(product);
                                  const isSoldOut = product.stock <= 0;

                                  return (
                                    <article
                                      key={`${activeSlide.id}-${product.id}`}
                                      style={{ animationDelay: `${cardIdx * 80}ms` }}
                                      className={cn(
                                        'group relative flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#23201E] transition-all duration-300 ease-editorial hover:-translate-y-1.5 hover:border-[#C6B293]/50 hover:bg-[#292523] hover:shadow-[0_24px_48px_-16px_rgba(0,0,0,0.65)]',
                                        !prefersReducedMotion && 'animate-card-stagger-rise'
                                      )}
                                    >
                                      {/* Product Photography with Hover Zoom & Secondary Image Reveal */}
                                      <Link
                                        href={`/products/${product.id}`}
                                        className="relative aspect-[4/4.6] w-full overflow-hidden bg-[#181615]"
                                      >
                                        {primaryImg ? (
                                          <img
                                            src={primaryImg}
                                            alt={product.name}
                                            loading={safeIndex === 0 && cardIdx < 2 ? 'eager' : 'lazy'}
                                            className="h-full w-full object-cover transition-transform duration-500 ease-editorial group-hover:scale-[1.06]"
                                          />
                                        ) : (
                                          <div className="flex h-full w-full items-center justify-center text-xs uppercase tracking-widest text-white/30">
                                            HADRICO
                                          </div>
                                        )}

                                        {secondaryImg && (
                                          <img
                                            src={secondaryImg}
                                            alt={`${product.name} detail view`}
                                            loading="lazy"
                                            className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                                          />
                                        )}

                                        <div
                                          aria-hidden="true"
                                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111]/75 via-transparent to-transparent opacity-70 transition-opacity duration-300 group-hover:opacity-90"
                                        />

                                        {/* Availability / Campaign Badges */}
                                        <div className="absolute left-2.5 top-2.5 flex flex-wrap gap-1.5">
                                          {isSoldOut ? (
                                            <span className="rounded-full bg-[#111111]/90 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white/85">
                                              Sold Out
                                            </span>
                                          ) : product.newArrival ? (
                                            <span className="rounded-full bg-[#DFCBA8] px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#111111]">
                                              New Arrival
                                            </span>
                                          ) : product.bestSeller ? (
                                            <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#111111]">
                                              Best Seller
                                            </span>
                                          ) : null}
                                          {compareAt && (
                                            <span className="rounded-full bg-[#111111] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#DFCBA8] border border-[#DFCBA8]/40">
                                              Sale
                                            </span>
                                          )}
                                        </div>

                                        {/* Quick View Trigger */}
                                        {onQuickViewProduct && (
                                          <button
                                            type="button"
                                            aria-label={`Quick view ${product.name}`}
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              onQuickViewProduct(product);
                                            }}
                                            className="absolute right-2.5 top-2.5 flex size-8 items-center justify-center rounded-full border border-white/25 bg-[#111111]/75 text-white opacity-0 backdrop-blur-sm transition-all duration-300 hover:border-[#DFCBA8] hover:bg-[#DFCBA8] hover:text-[#111111] group-hover:opacity-100 focus-visible:opacity-100"
                                          >
                                            <Eye className="size-3.5" />
                                          </button>
                                        )}

                                        {/* Hover Slide-Up Action Bar */}
                                        <div className="pointer-events-none absolute inset-x-2.5 bottom-2.5 flex translate-y-2 items-center justify-between rounded-xl border border-white/15 bg-[#111111]/85 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-white opacity-0 backdrop-blur-md transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
                                          <span>View Product</span>
                                          <ArrowRight className="size-3 text-[#DFCBA8]" />
                                        </div>
                                      </Link>

                                      {/* Editorial Product Metadata */}
                                      <div className="flex flex-1 flex-col justify-between gap-2 p-3.5">
                                        <div>
                                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] uppercase tracking-[0.16em] text-[#C6B293]">
                                            <span className="whitespace-nowrap font-semibold">
                                              {product.category}
                                            </span>
                                            <span
                                              className={cn(
                                                'whitespace-nowrap font-semibold',
                                                isSoldOut
                                                  ? 'text-red-300'
                                                  : product.stock <= (product.lowStockThreshold ?? 5)
                                                    ? 'text-amber-300'
                                                    : 'text-emerald-300/90'
                                              )}
                                            >
                                              {isSoldOut
                                                ? 'Sold Out'
                                                : `${product.stock} in stock`}
                                            </span>
                                          </div>
                                          <Link href={`/products/${product.id}`}>
                                            <h3 className="mt-1 truncate text-sm font-semibold text-white transition-colors group-hover:text-[#DFCBA8]">
                                              {product.name}
                                            </h3>
                                          </Link>
                                        </div>

                                        <div className="flex items-end justify-between gap-2 border-t border-white/10 pt-2">
                                          <div className="flex items-baseline gap-1.5">
                                            <span className="text-sm font-bold text-white whitespace-nowrap">
                                              {formatPHP(effective)}
                                            </span>
                                            {compareAt && (
                                              <span className="text-[11px] text-white/45 line-through whitespace-nowrap">
                                                {formatPHP(compareAt)}
                                              </span>
                                            )}
                                          </div>

                                          <div className="flex items-center gap-1.5 text-[10px] text-white/60 shrink-0">
                                            {sizes.length > 0 && (
                                              <span className="whitespace-nowrap rounded bg-white/10 px-1.5 py-0.5 font-medium text-white/80">
                                                {sizes.slice(0, 3).join('·')}
                                              </span>
                                            )}
                                            {colors.length > 0 && (
                                              <span className="hidden sm:inline whitespace-nowrap text-white/55">
                                                {colors.length}{' '}
                                                {colors.length === 1 ? 'tone' : 'tones'}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    </article>
                                  );
                                })}
                              </div>

                              {/* Category Footer Summary + Full Category CTA if more items exist */}
                              <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                                <span className="text-[#F5F5F3]/60">
                                  Showing {visibleSlideProducts.length} of {activeSlide.totalCount}{' '}
                                  {activeSlide.title.toLowerCase()} piece
                                  {activeSlide.totalCount === 1 ? '' : 's'}
                                </span>
                                <Link
                                  href={
                                    activeSlide.shopCategoryParam === 'all'
                                      ? '/shop'
                                      : `/shop?category=${encodeURIComponent(
                                          activeSlide.shopCategoryParam
                                        )}`
                                  }
                                  className="inline-flex items-center gap-1 font-semibold uppercase tracking-wider text-[#DFCBA8] transition-colors hover:text-white"
                                >
                                  Explore All in Catalog
                                  <ArrowRight className="size-3.5" />
                                </Link>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ADJACENT NEXT CATEGORY PREVIEW (Partially Visible Editorial Teaser on Desktop xl+) */}
                    {nextPreviewSlide && (
                      <button
                        type="button"
                        onClick={() => selectSlide(safeIndex + 1)}
                        aria-label={`Next category preview: ${nextPreviewSlide.title}`}
                        className="group/next hidden xl:flex xl:w-[155px] shrink-0 flex-col justify-between border-l border-white/10 bg-[#141312] p-4 text-left transition-all duration-300 hover:bg-[#1E1C1A]"
                      >
                        <div className="space-y-1.5">
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold uppercase tracking-[0.22em] text-[#C6B293]">
                            Up Next
                            <ChevronRight className="size-3 transition-transform group-hover/next:translate-x-0.5" />
                          </span>
                          <p className="line-clamp-2 text-sm font-bold uppercase tracking-wide text-white/90 group-hover/next:text-[#DFCBA8]">
                            {nextPreviewSlide.title}
                          </p>
                          <p className="text-[10px] text-white/50">
                            {nextPreviewSlide.totalCount}{' '}
                            {nextPreviewSlide.totalCount === 1 ? 'piece' : 'pieces'}
                          </p>
                        </div>

                        <div className="relative my-3 aspect-[3/4] w-full overflow-hidden rounded-xl border border-white/10 bg-[#292929] opacity-70 transition-all duration-500 group-hover/next:opacity-100">
                          <img
                            src={nextPreviewSlide.featuredImage}
                            alt={`${nextPreviewSlide.title} preview`}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-700 group-hover/next:scale-105"
                          />
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent"
                          />
                        </div>

                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.18em] text-[#DFCBA8]">
                          Slide Next <ArrowRight className="size-3" />
                        </span>
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Exploration Indicator */}
      {settings.showScrollIndicator && (
        <div className="relative z-10 flex justify-center pb-6">
          <button
            type="button"
            onClick={onExploreClick}
            aria-label="Scroll to Studio Look Archive"
            className="group inline-flex flex-col items-center gap-2 text-[10px] uppercase tracking-[0.26em] text-[#F5F5F3]/60 transition-colors hover:text-[#DFCBA8]"
          >
            <span>Scroll to Explore Archive</span>
            <span className="relative flex h-7 w-px items-center justify-center overflow-hidden bg-white/25">
              <span
                className={cn(
                  'h-4 w-full bg-[#DFCBA8]',
                  isAnimated && 'animate-scroll-line'
                )}
              />
            </span>
            <ArrowDown className="size-3.5 transition-transform duration-300 group-hover:translate-y-0.5" />
          </button>
        </div>
      )}
    </section>
  );
}
