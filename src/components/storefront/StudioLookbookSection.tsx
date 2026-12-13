'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  Instagram,
  Layers,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Category,
  LookbookCollection,
  LookbookHotspot,
  LookbookLook,
  Product,
} from '@/app/types';
import { LookbookHotspotPin } from '@/components/lookbook/LookbookHotspotPin';
import { Button } from '@/components/ui/button';
import { useCart } from '@/context/CartContext';
import { useToast } from '@/hooks/use-toast';
import { DEFAULT_CATEGORIES } from '@/lib/constants';
import { formatPHP } from '@/lib/format';
import {
  getProductImages,
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { cn } from '@/lib/utils';

interface StudioLookbookSectionProps {
  categories: Category[];
  products: Product[];
  looks?: LookbookLook[];
  collections?: LookbookCollection[];
  hotspots?: LookbookHotspot[];
  instagramHandle?: string;
  onQuickViewProduct?: (product: Product) => void;
}

interface EditorialFrameItem {
  id: string;
  imageUrl: string;
  title: string;
  subtitle: string;
  href: string;
  badge?: string;
  product?: Product;
}

interface EditorialHotspotItem {
  id: string;
  product: Product;
  xPercent: number;
  yPercent: number;
  label: string;
}

interface EditorialCategorySlide {
  id: string;
  title: string;
  description: string;
  shopHref: string;
  products: Product[];
  frames: [
    EditorialFrameItem,
    EditorialFrameItem,
    EditorialFrameItem,
    EditorialFrameItem,
  ];
  hotspots: EditorialHotspotItem[];
}

const FALLBACK_EDITORIAL_FRAMES: ReadonlyArray<{
  imageUrl: string;
  title: string;
  subtitle: string;
}> = [
  {
    imageUrl: '/images/hero/studio-atelier-1600.webp',
    title: 'Atelier Study 01',
    subtitle: 'Architectural Drape',
  },
  {
    imageUrl: '/images/hero/studio-plaster-1600.webp',
    title: 'Plaster Light',
    subtitle: 'Minimalist Silhouette',
  },
  {
    imageUrl: '/images/hero/studio-atelier-800.webp',
    title: 'Raw Texture',
    subtitle: 'Studio Form',
  },
  {
    imageUrl: '/images/hero/studio-plaster-800.webp',
    title: 'Tonal Study',
    subtitle: 'Warm Neutral Edit',
  },
];

const HOTSPOT_COORDS: ReadonlyArray<{ x: number; y: number }> = [
  { x: 35, y: 42 },
  { x: 64, y: 58 },
  { x: 48, y: 74 },
];

function normalizeToken(value?: string): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, '-');
}

function resolvePreferredVariant(product: Product) {
  const variants = getProductVariants(product);
  return variants.find((v) => v.stock > 0) || variants[0];
}

interface Tilt3DFrameProps {
  children: React.ReactNode;
  maxTilt?: number;
  hoverScale?: number;
  liftZ?: number;
  disabled?: boolean;
  className?: string;
}

function Tilt3DFrame({
  children,
  maxTilt = 6,
  hoverScale = 1.02,
  liftZ = 24,
  disabled = false,
  className,
}: Tilt3DFrameProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (disabled || e.pointerType === 'touch' || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5;
      const ny = (e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5;
      const rotateY = nx * maxTilt * 2;
      const rotateX = -ny * maxTilt * 2;

      cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        if (!cardRef.current) return;
        cardRef.current.style.transform = `perspective(1200px) rotateX(${rotateX.toFixed(
          2
        )}deg) rotateY(${rotateY.toFixed(2)}deg) translateZ(${liftZ}px) scale(${hoverScale})`;
      });
    },
    [disabled, hoverScale, liftZ, maxTilt]
  );

  const handlePointerLeave = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (cardRef.current) {
      cardRef.current.style.transform =
        'perspective(1200px) rotateX(0deg) rotateY(0deg) translateZ(0px) scale(1)';
    }
  }, []);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        'transition-transform duration-300 ease-editorial will-change-transform',
        className
      )}
    >
      {children}
    </div>
  );
}

export function StudioLookbookSection({
  categories,
  products,
  looks = [],
  collections = [],
  hotspots = [],
  instagramHandle = '@hadrico.ph',
  onQuickViewProduct,
}: StudioLookbookSectionProps) {
  const { addItem, setIsCartDrawerOpen } = useCart();
  const { toast } = useToast();

  // Accessibility: respect user reduced-motion setting
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  // Build slides dynamically from active Firestore categories, looks & products
  const slides: EditorialCategorySlide[] = useMemo(() => {
    const sourceCats =
      categories.filter((c) => c.isActive !== false).length > 0
        ? [...categories].filter((c) => c.isActive !== false)
        : DEFAULT_CATEGORIES.map((d, i) => ({
            ...d,
            id: `default-${d.slug || i}`,
            createdAt: '',
          }));

    sourceCats.sort((a, b) => (a.displayOrder ?? 99) - (b.displayOrder ?? 99));

    const buildFramesAndHotspots = (
      slideProducts: Product[],
      matchedLook?: LookbookLook,
      fallbackCat?: Category
    ): {
      frames: [
        EditorialFrameItem,
        EditorialFrameItem,
        EditorialFrameItem,
        EditorialFrameItem,
      ];
      hotspots: EditorialHotspotItem[];
    } => {
      const pool: EditorialFrameItem[] = [];
      const seenImages = new Set<string>();

      const pushFrame = (item: EditorialFrameItem) => {
        if (!item.imageUrl || seenImages.has(item.imageUrl)) return;
        seenImages.add(item.imageUrl);
        pool.push(item);
      };

      // 1. Prioritize real LookbookLook frames
      if (matchedLook) {
        const lookImgs = [matchedLook.primaryImageUrl, ...(matchedLook.images || [])].filter(
          Boolean
        );
        lookImgs.forEach((imgUrl, idx) => {
          pushFrame({
            id: `look-${matchedLook.id}-${idx}`,
            imageUrl: imgUrl,
            title: matchedLook.title,
            subtitle: matchedLook.subtitle || 'Editorial Feature',
            href: `/lookbook?look=${matchedLook.id}`,
            badge: idx === 0 ? 'Editorial Look' : 'Studio Frame',
          });
        });
      }

      // 2. Add real active product images from Firestore category/catalog
      slideProducts.forEach((p) => {
        const imgs = getProductImages(p);
        imgs.forEach((imgUrl, idx) => {
          pushFrame({
            id: `prod-${p.id}-${idx}`,
            imageUrl: imgUrl,
            title: p.name,
            subtitle: `${p.category} · ${formatPHP(p.price)}`,
            href: `/products/${p.id}`,
            badge: p.newArrival ? 'New Arrival' : p.bestSeller ? 'Best Seller' : p.category,
            product: p,
          });
        });
      });

      // 3. Add matching category visual if present
      if (fallbackCat?.imageUrl) {
        pushFrame({
          id: `cat-${fallbackCat.id}`,
          imageUrl: fallbackCat.imageUrl,
          title: fallbackCat.name,
          subtitle: fallbackCat.description || 'Curated Wardrobe Edit',
          href: `/shop?category=${encodeURIComponent(fallbackCat.name)}`,
          badge: fallbackCat.name,
        });
      }

      // 4. Fill any remaining secondary product photos from overall catalog so all 4 editorial planes remain rich
      products.forEach((p) => {
        if (pool.length >= 4) return;
        const primary = getProductImages(p)[0];
        if (primary) {
          pushFrame({
            id: `catalog-fill-${p.id}`,
            imageUrl: primary,
            title: p.name,
            subtitle: `${p.category} · ${formatPHP(p.price)}`,
            href: `/products/${p.id}`,
            badge: p.category,
            product: p,
          });
        }
      });

      // 5. Fallback local studio atmosphere frames only if less than 4 assets exist
      let fbIdx = 0;
      while (pool.length < 4 && fbIdx < FALLBACK_EDITORIAL_FRAMES.length) {
        const fb = FALLBACK_EDITORIAL_FRAMES[fbIdx++];
        pushFrame({
          id: `studio-fb-${fbIdx}`,
          imageUrl: fb.imageUrl,
          title: fb.title,
          subtitle: fb.subtitle,
          href: '/lookbook',
          badge: 'Atelier',
        });
      }

      const frames: [
        EditorialFrameItem,
        EditorialFrameItem,
        EditorialFrameItem,
        EditorialFrameItem,
      ] = [pool[0], pool[1], pool[2], pool[3]];

      // Build live Shop The Look hotspots strictly referencing real Firestore products
      let resolvedHotspots: EditorialHotspotItem[] = [];
      if (matchedLook) {
        resolvedHotspots = hotspots
          .filter((h) => h.lookId === matchedLook.id && h.isActive !== false && h.imageIndex === 0)
          .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
          .flatMap((h): EditorialHotspotItem[] => {
            const p = productMap.get(h.productId);
            if (!p) return [];
            return [
              {
                id: h.id,
                product: p,
                xPercent: h.xPercent,
                yPercent: h.yPercent,
                label: h.label || p.name,
              },
            ];
          });
      }

      if (resolvedHotspots.length === 0) {
        const hotspotPool = slideProducts.length > 0 ? slideProducts : products;
        resolvedHotspots = hotspotPool.slice(0, 3).map((p, idx) => {
          const coord = HOTSPOT_COORDS[idx % HOTSPOT_COORDS.length];
          return {
            id: `editorial-pin-${p.id}`,
            product: p,
            xPercent: coord.x,
            yPercent: coord.y,
            label: p.name,
          };
        });
      }

      return { frames, hotspots: resolvedHotspots };
    };

    const allData = buildFramesAndHotspots(products, looks[0]);
    const allSlide: EditorialCategorySlide = {
      id: 'all-collections',
      title: 'All Collections',
      description:
        'An exploration of style, identity, and contemporary fashion. Discover the pieces that define the HADRICO aesthetic.',
      shopHref: '/shop',
      products,
      frames: allData.frames,
      hotspots: allData.hotspots,
    };

    const perCategorySlides: EditorialCategorySlide[] = sourceCats.map((cat) => {
      const catToken = normalizeToken(cat.name);
      const slugToken = normalizeToken(cat.slug);
      const catProducts = products.filter((p) => {
        const pt = normalizeToken(p.category);
        return pt === catToken || pt === slugToken;
      });
      const linkedCol = collections.find(
        (c) =>
          c.categoryId === cat.id ||
          normalizeToken(c.name) === catToken ||
          normalizeToken(c.slug) === slugToken
      );
      const linkedLook = linkedCol
        ? looks.find((l) => l.collectionId === linkedCol.id)
        : undefined;
      const built = buildFramesAndHotspots(catProducts, linkedLook, cat);
      const preset = DEFAULT_CATEGORIES.find(
        (d) =>
          normalizeToken(d.name) === catToken || normalizeToken(d.slug) === slugToken
      );

      return {
        id: cat.id,
        title: cat.name,
        description:
          cat.description ||
          linkedCol?.description ||
          preset?.description ||
          `Minimalist ${cat.name.toLowerCase()} engineered in tonal studio palettes and structured silhouettes.`,
        shopHref: `/shop?category=${encodeURIComponent(cat.name)}`,
        products: catProducts,
        frames: built.frames,
        hotspots: built.hotspots,
      };
    });

    return [allSlide, ...perCategorySlides];
  }, [categories, products, looks, collections, hotspots, productMap]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'next' | 'prev'>('next');
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [hotspotSize, setHotspotSize] = useState('');
  const [hotspotColor, setHotspotColor] = useState('');

  const safeIndex = Math.min(activeIndex, Math.max(slides.length - 1, 0));
  const activeSlide = slides[safeIndex] || slides[0];

  // Preload next category main photograph smoothly
  useEffect(() => {
    if (slides.length <= 1 || typeof window === 'undefined') return;
    const nextSlide = slides[(safeIndex + 1) % slides.length];
    const url = nextSlide?.frames[0]?.imageUrl;
    if (!url) return;
    const img = new window.Image();
    img.src = url;
  }, [slides, safeIndex]);

  const goToSlide = useCallback(
    (targetIdx: number) => {
      if (slides.length <= 1) return;
      const normalized = ((targetIdx % slides.length) + slides.length) % slides.length;
      if (normalized === safeIndex) return;

      const wrapNext = safeIndex === slides.length - 1 && normalized === 0;
      const wrapPrev = safeIndex === 0 && normalized === slides.length - 1;
      setSlideDir(
        wrapNext ? 'next' : wrapPrev ? 'prev' : normalized > safeIndex ? 'next' : 'prev'
      );
      setActiveIndex(normalized);
      setSelectedHotspotId(null);
    },
    [slides.length, safeIndex]
  );

  // Hotspot state & variant selection
  const activeHotspot = useMemo(() => {
    if (!activeSlide || !selectedHotspotId) return null;
    return activeSlide.hotspots.find((h) => h.id === selectedHotspotId) || null;
  }, [activeSlide, selectedHotspotId]);

  useEffect(() => {
    if (!activeHotspot) return;
    const pref = resolvePreferredVariant(activeHotspot.product);
    setHotspotSize(pref?.size || getUniqueSizes(activeHotspot.product)[0] || '');
    setHotspotColor(pref?.color || getUniqueColors(activeHotspot.product)[0] || '');
  }, [activeHotspot]);

  // Pointer drag / swipe handling on 3D editorial stage
  const dragContainerRef = useRef<HTMLDivElement | null>(null);
  const dragState = useRef({ active: false, startX: 0, deltaX: 0 });

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.target as HTMLElement | null;
    if (el?.closest('a, button, input, select, [data-no-drag="true"]')) return;
    dragState.current = { active: true, startX: e.clientX, deltaX: 0 };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState.current.active) return;
    dragState.current.deltaX = e.clientX - dragState.current.startX;
    if (dragContainerRef.current && !reducedMotion) {
      const shift = Math.max(-50, Math.min(50, dragState.current.deltaX * 0.25));
      const tiltY = shift * 0.14;
      dragContainerRef.current.style.transform = `perspective(1400px) translate3d(${shift}px, 0, 0) rotateY(${tiltY}deg)`;
    }
  };

  const handleStagePointerEnd = () => {
    if (!dragState.current.active) return;
    const dx = dragState.current.deltaX;
    dragState.current.active = false;
    if (dragContainerRef.current) {
      dragContainerRef.current.style.transform = '';
    }
    if (Math.abs(dx) >= 48) {
      if (dx < 0) goToSlide(safeIndex + 1);
      else goToSlide(safeIndex - 1);
    }
  };

  const handleStageKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToSlide(safeIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToSlide(safeIndex - 1);
    }
  };

  const handleOpenPrimaryHotspot = () => {
    if (!activeSlide?.hotspots.length) return;
    const first = activeSlide.hotspots[0];
    setSelectedHotspotId((prev) => (prev ? null : first.id));
  };

  const handleAddHotspotToCart = () => {
    if (!activeHotspot) return;
    const prod = activeHotspot.product;
    const variants = getProductVariants(prod);
    const chosenVariant =
      variants.find((v) => v.size === hotspotSize && v.color === hotspotColor) ||
      variants.find((v) => v.size === hotspotSize) ||
      resolvePreferredVariant(prod);

    const stock = chosenVariant ? chosenVariant.stock : prod.stock;
    if (stock <= 0) {
      toast({
        variant: 'destructive',
        title: 'Variant Sold Out',
        description: `${prod.name} is currently out of stock.`,
      });
      return;
    }

    const added = addItem(prod, {
      variant: chosenVariant,
      size: hotspotSize || chosenVariant?.size,
      color: hotspotColor || chosenVariant?.color,
      quantity: 1,
      openDrawer: true,
    });

    if (added) {
      setIsCartDrawerOpen(true);
      toast({
        title: 'Added to Shopping Bag',
        description: `${prod.name} added directly from Studio Lookbook.`,
      });
    }
  };

  const formattedSlideCounter = `${String(safeIndex + 1).padStart(2, '0')} / ${String(
    Math.max(slides.length, 1)
  ).padStart(2, '0')}`;
  const slideAnimClass = reducedMotion
    ? ''
    : slideDir === 'next'
      ? 'animate-3d-enter-next'
      : 'animate-3d-enter-prev';

  return (
    <section
      id="studio-lookbook-editorial"
      aria-labelledby="studio-lookbook-heading"
      className="relative overflow-hidden border-t border-[#111111]/10 bg-gradient-to-br from-[#F5F5F3] via-[#EDE6DA]/75 to-[#E5DCCB]/85 py-20 lg:py-28 text-[#111111]"
    >
      {/* Atmosphere & Background Depth Elements */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 right-[-8%] h-[460px] w-[460px] rounded-full bg-[radial-gradient(circle,rgba(198,178,147,0.35)_0%,rgba(223,203,168,0.12)_48%,transparent_72%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-[-10%] h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,rgba(17,17,17,0.08)_0%,transparent_68%)] blur-2xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-25"
        style={{
          backgroundImage:
            'radial-gradient(rgba(17, 17, 17, 0.14) 0.65px, transparent 0.65px)',
          backgroundSize: '20px 20px',
        }}
      />
      {/* Subtle decorative magazine watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-6 top-8 hidden select-none text-[108px] font-black uppercase tracking-tighter text-[#111111]/5 lg:block xl:text-[148px]"
      >
        LOOKBOOK
      </div>

      <div
        tabIndex={0}
        onKeyDown={handleStageKeyDown}
        className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-10 outline-none focus-visible:ring-2 focus-visible:ring-[#111111]/40 focus-visible:ring-offset-4"
      >
        {/* Top Editorial Masthead Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#111111]/15 pb-7 mb-10">
          <div className="space-y-2.5 max-w-2xl">
            <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.28em] text-[#7D6748]">
              <Sparkles className="size-3.5" />
              INTERACTIVE EDITORIAL · {instagramHandle.toUpperCase()}
            </p>
            <h2
              id="studio-lookbook-heading"
              className="text-4xl sm:text-5xl lg:text-6xl font-bold uppercase tracking-tight leading-[0.95] text-[#111111]"
            >
              STUDIO{' '}
              <span className="font-serif italic font-normal text-[#7D6748]">
                LOOKBOOK
              </span>
            </h2>
            <p className="text-sm sm:text-base text-[#292929]/80 leading-relaxed max-w-xl">
              An exploration of style, identity, and contemporary fashion. Discover the pieces that define the HADRICO aesthetic.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Button
              asChild
              className="rounded-full bg-[#111111] text-white hover:bg-[#292929] px-6 h-11 text-xs font-bold uppercase tracking-[0.16em]"
            >
              <Link href={activeSlide?.shopHref || '/collections'}>
                Explore Collection <ArrowRight className="size-3.5 ml-1.5" />
              </Link>
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={handleOpenPrimaryHotspot}
              className="rounded-full border-[#111111]/25 bg-white/75 hover:bg-[#111111] hover:text-white px-5 h-11 text-xs font-bold uppercase tracking-[0.16em] transition-colors"
            >
              <ShoppingBag className="size-3.5 mr-1.5" />
              Shop the Look
            </Button>
            <Link
              href="/lookbook"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold uppercase tracking-[0.16em] text-[#111111] hover:text-[#7D6748] transition-colors"
            >
              View Lookbook <ArrowUpRight className="size-3.5" />
            </Link>
            <a
              href={`https://instagram.com/${instagramHandle.replace('@', '')}`}
              target="_blank"
              rel="noreferrer"
              aria-label={`Follow ${instagramHandle} on Instagram`}
              className="hidden sm:inline-flex size-10 items-center justify-center rounded-full border border-[#111111]/15 bg-white/70 text-[#111111] hover:bg-[#111111] hover:text-white transition-colors"
            >
              <Instagram className="size-4" />
            </a>
          </div>
        </div>

        {/* Category Filter Tabs + 3D Slide Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 mb-10">
          <div
            role="tablist"
            aria-label="Studio Lookbook product categories"
            className="flex items-center gap-2 md:flex-wrap overflow-x-auto md:overflow-visible pb-1 md:pb-0 no-scrollbar max-w-full"
          >
            {slides.map((slide, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => goToSlide(idx)}
                  className={cn(
                    'shrink-0 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[11px] font-bold uppercase tracking-[0.15em] transition-all duration-300',
                    active
                      ? 'border-[#111111] bg-[#111111] text-white shadow-md'
                      : 'border-[#111111]/15 bg-white/75 text-[#292929] hover:border-[#111111] hover:bg-white'
                  )}
                >
                  <span>{slide.title}</span>
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[9px] font-bold',
                      active ? 'bg-white/20 text-[#DFCBA8]' : 'bg-[#F5F5F3] text-[#7D6748]'
                    )}
                  >
                    {slide.products.length}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
            <span
              data-testid="editorial-3d-counter"
              className="font-mono text-xs font-bold tracking-widest text-[#111111]"
            >
              {formattedSlideCounter}
            </span>
            <span className="hidden lg:inline text-[10px] font-medium uppercase tracking-[0.2em] text-[#292929]/60">
              Drag, swipe or arrows
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous editorial category"
                onClick={() => goToSlide(safeIndex - 1)}
                disabled={slides.length <= 1}
                className="flex size-10 items-center justify-center rounded-full border border-[#111111]/20 bg-white/85 text-[#111111] shadow-sm transition-all hover:bg-[#111111] hover:text-white disabled:opacity-40"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                aria-label="Next editorial category"
                onClick={() => goToSlide(safeIndex + 1)}
                disabled={slides.length <= 1}
                className="flex size-10 items-center justify-center rounded-full border border-[#111111]/20 bg-white/85 text-[#111111] shadow-sm transition-all hover:bg-[#111111] hover:text-white disabled:opacity-40"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Main 3D Editorial Stage (Drag + Touch Swipe + 3D Depth Sliding Transitions) */}
        <div
          ref={dragContainerRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerEnd}
          onPointerCancel={handleStagePointerEnd}
          className="editorial-3d-perspective relative select-none touch-pan-y cursor-grab active:cursor-grabbing"
        >
          {activeSlide && (
            <div
              key={activeSlide.id}
              className={cn(
                'editorial-3d-preserve grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-12',
                slideAnimClass
              )}
            >
              {/* LEFT SIDE: Animated Category Story + Live Firestore Product Links */}
              <div className="lg:col-span-5 space-y-6">
                <div className="animate-editorial-text-reveal space-y-3">
                  <div className="flex items-center gap-2.5 text-[10px] font-bold uppercase tracking-[0.26em] text-[#7D6748]">
                    <Layers className="size-3.5" />
                    <span>Category Spotlight · {activeSlide.products.length} Pieces</span>
                  </div>
                  <h3 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">
                    {activeSlide.title}
                  </h3>
                  <p className="text-sm text-[#292929]/75 leading-relaxed">
                    {activeSlide.description}
                  </p>
                </div>

                {/* Live Firestore Garments belonging to active category */}
                <div className="space-y-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#292929]/55">
                    Featured Pieces in {activeSlide.title}
                  </p>

                  {activeSlide.products.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#111111]/20 bg-white/75 p-5 space-y-2">
                      <p className="text-xs font-semibold text-[#111111]">
                        New {activeSlide.title} pieces curated in Lipa City
                      </p>
                      <p className="text-xs text-[#292929]/65">
                        Explore the active catalog or tap Shop All Collections above to inspect available silhouettes.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {activeSlide.products.slice(0, 3).map((prod, idx) => {
                        const thumb = getProductImages(prod)[0];
                        return (
                          <div
                            key={`${activeSlide.id}-item-${prod.id}`}
                            style={{ animationDelay: `${idx * 75}ms` }}
                            className={cn(
                              'group flex items-center justify-between gap-3 rounded-2xl border border-[#111111]/10 bg-white/85 p-3 shadow-sm backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#111111]/35 hover:bg-white hover:shadow-md',
                              !reducedMotion && 'animate-editorial-text-reveal'
                            )}
                          >
                            <Link
                              href={`/products/${prod.id}`}
                              className="flex items-center gap-3 min-w-0 flex-1"
                            >
                              <div className="size-14 shrink-0 overflow-hidden rounded-xl bg-[#F5F5F3]">
                                {thumb ? (
                                  <img
                                    src={thumb}
                                    alt={prod.name}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  />
                                ) : null}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#7D6748]">
                                  {prod.category}
                                </p>
                                <p className="truncate text-sm font-semibold text-[#111111] group-hover:text-[#7D6748] transition-colors">
                                  {prod.name}
                                </p>
                                <p className="text-xs font-bold text-[#111111]">
                                  {formatPHP(prod.price)}
                                </p>
                              </div>
                            </Link>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {onQuickViewProduct && (
                                <button
                                  type="button"
                                  aria-label={`Quick view ${prod.name}`}
                                  onClick={() => onQuickViewProduct(prod)}
                                  className="flex size-8 items-center justify-center rounded-full border border-[#111111]/15 text-[#111111] transition-colors hover:bg-[#111111] hover:text-white"
                                >
                                  <Eye className="size-3.5" />
                                </button>
                              )}
                              <Link
                                href={`/products/${prod.id}`}
                                className="inline-flex h-8 items-center rounded-full bg-[#111111] px-3.5 text-[10px] font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#7D6748]"
                              >
                                View
                              </Link>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT SIDE: 3D ASYMMETRICAL LAYERED FASHION COLLAGE */}
              <div className="lg:col-span-7">
                {/* DESKTOP & TABLET (md+) Overlapping Multi-Layer 3D Spread */}
                <div className="hidden md:block relative min-h-[615px] lg:min-h-[655px] editorial-3d-perspective editorial-3d-preserve">
                  {/* IMAGE 1 – MAIN FEATURE (Dominant Center-Left Layer + Hotspots) */}
                  <div
                    className={cn(
                      'absolute left-0 top-4 w-[58%] h-[420px] lg:h-[465px] z-20 editorial-3d-preserve',
                      !reducedMotion && 'animate-editorial-float-1'
                    )}
                  >
                    <Tilt3DFrame
                      maxTilt={5.5}
                      hoverScale={1.02}
                      liftZ={28}
                      disabled={reducedMotion}
                      className="h-full w-full"
                    >
                      <div className="group relative h-full w-full overflow-hidden rounded-[26px] border border-white/60 bg-[#111111] shadow-[0_32px_64px_-22px_rgba(17,17,17,0.45)] transition-shadow duration-500 hover:shadow-[0_42px_80px_-20px_rgba(17,17,17,0.58)]">
                        <img
                          src={activeSlide.frames[0].imageUrl}
                          alt={activeSlide.frames[0].title}
                          loading="eager"
                          className="h-full w-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-[#111111]/15 to-transparent"
                        />

                        {/* Floating Editorial Label Badge */}
                        <div className="pointer-events-none absolute left-4 top-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#111111]/75 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFCBA8] backdrop-blur-md">
                          <Crosshair className="size-3" />
                          {activeSlide.frames[0].badge || 'Main Feature'}
                        </div>

                        {/* Interactive Product Hotspots */}
                        {activeSlide.hotspots.map((spot, spotIdx) => (
                          <LookbookHotspotPin
                            key={spot.id}
                            xPercent={spot.xPercent}
                            yPercent={spot.yPercent}
                            index={spotIdx}
                            pinStyle="pulse-dot"
                            label={spot.label}
                            priceLabel={formatPHP(spot.product.price)}
                            pulseEnabled={!reducedMotion}
                            isSelected={selectedHotspotId === spot.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedHotspotId((prev) =>
                                prev === spot.id ? null : spot.id
                              );
                            }}
                          />
                        ))}

                        {/* Bottom Hover Editorial Caption (when popover closed) */}
                        {!activeHotspot && (
                          <Link
                            href={activeSlide.frames[0].href}
                            className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-3 p-5 text-white transition-transform duration-300"
                          >
                            <div>
                              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#DFCBA8]">
                                {activeSlide.title} · Tap pin to shop
                              </p>
                              <p className="text-lg font-bold leading-snug">
                                {activeSlide.frames[0].title}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full bg-white px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-[#111111]">
                              Inspect
                            </span>
                          </Link>
                        )}
                      </div>
                    </Tilt3DFrame>
                  </div>

                  {/* IMAGE 2 – SECONDARY FEATURE (Upper Right Tilted Foreground Card) */}
                  <div
                    className={cn(
                      'absolute right-0 top-0 w-[44%] h-[265px] lg:h-[290px] z-30 editorial-3d-preserve',
                      !reducedMotion && 'animate-editorial-float-2'
                    )}
                  >
                    <Tilt3DFrame
                      maxTilt={7}
                      hoverScale={1.03}
                      liftZ={32}
                      disabled={reducedMotion}
                      className="h-full w-full"
                    >
                      <Link
                        href={activeSlide.frames[1].href}
                        className="group relative block h-full w-full overflow-hidden rounded-2xl border-2 border-white bg-[#1B1917] shadow-[0_26px_52px_-16px_rgba(17,17,17,0.4)] transition-shadow duration-500 hover:shadow-[0_34px_64px_-14px_rgba(17,17,17,0.55)]"
                      >
                        <img
                          src={activeSlide.frames[1].imageUrl}
                          alt={activeSlide.frames[1].title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-transparent to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-100"
                        />
                        <div className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.18em] text-[#111111]">
                          02 · Secondary
                        </div>
                        <div className="absolute inset-x-3 bottom-3 text-white">
                          <p className="truncate text-xs font-bold">
                            {activeSlide.frames[1].title}
                          </p>
                          <p className="truncate text-[10px] text-[#DFCBA8]">
                            {activeSlide.frames[1].subtitle}
                          </p>
                        </div>
                      </Link>
                    </Tilt3DFrame>
                  </div>

                  {/* IMAGE 3 – SUPPORTING LAYER (Lower Right Horizontal Drift Card) */}
                  <div
                    className={cn(
                      'absolute right-[2%] bottom-4 w-[45%] h-[230px] lg:h-[255px] z-10 editorial-3d-preserve',
                      !reducedMotion && 'animate-editorial-float-3'
                    )}
                  >
                    <Tilt3DFrame
                      maxTilt={6}
                      hoverScale={1.03}
                      liftZ={22}
                      disabled={reducedMotion}
                      className="h-full w-full"
                    >
                      <Link
                        href={activeSlide.frames[2].href}
                        className="group relative block h-full w-full overflow-hidden rounded-2xl border border-white/80 bg-[#292929] shadow-[0_22px_45px_-18px_rgba(17,17,17,0.38)]"
                      >
                        <img
                          src={activeSlide.frames[2].imageUrl}
                          alt={activeSlide.frames[2].title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111]/80 via-transparent to-transparent"
                        />
                        <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-white">
                          <div className="min-w-0">
                            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#C6B293]">
                              03 · Look Detail
                            </p>
                            <p className="truncate text-xs font-bold">
                              {activeSlide.frames[2].title}
                            </p>
                          </div>
                          <ArrowUpRight className="size-3.5 shrink-0 text-[#DFCBA8] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </div>
                      </Link>
                    </Tilt3DFrame>
                  </div>

                  {/* IMAGE 4 – DETAIL SWATCH ACCENT (Tucked cleanly beneath Main Feature without hiding caption) */}
                  <div
                    className={cn(
                      'absolute left-[4%] bottom-0 w-[31%] h-[140px] lg:h-[148px] z-10 editorial-3d-preserve',
                      !reducedMotion && 'animate-editorial-float-4'
                    )}
                  >
                    <Tilt3DFrame
                      maxTilt={8}
                      hoverScale={1.04}
                      liftZ={24}
                      disabled={reducedMotion}
                      className="h-full w-full"
                    >
                      <Link
                        href={activeSlide.frames[3].href}
                        className="group relative block h-full w-full overflow-hidden rounded-2xl border-2 border-white bg-[#181615] shadow-[0_22px_40px_-14px_rgba(17,17,17,0.45)]"
                      >
                        <img
                          src={activeSlide.frames[3].imageUrl}
                          alt={activeSlide.frames[3].title}
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-700 ease-editorial group-hover:scale-105"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-transparent to-transparent"
                        />
                        <div className="absolute inset-x-2.5 bottom-2.5 text-white">
                          <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-[#DFCBA8]">
                            04 · Detail
                          </p>
                          <p className="truncate text-[11px] font-semibold">
                            {activeSlide.frames[3].title}
                          </p>
                        </div>
                      </Link>
                    </Tilt3DFrame>
                  </div>

                  {/* Interactive Hotspot Product Popover (Top-most stacking context z-50 above all 3D layers) */}
                  {activeHotspot && (
                    <div
                      data-no-drag="true"
                      style={{ transform: 'translateZ(120px)' }}
                      className="absolute left-4 bottom-4 z-50 w-[340px] max-w-[92%] rounded-2xl border border-[#C6B293]/55 bg-[#111111]/95 p-4 text-white shadow-2xl backdrop-blur-lg"
                    >
                      <div className="flex items-start gap-3">
                        <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-[#292929]">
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
                              <h4 className="truncate text-sm font-bold text-white">
                                {activeHotspot.product.name}
                              </h4>
                            </div>
                            <button
                              type="button"
                              aria-label="Close hotspot panel"
                              onClick={() => setSelectedHotspotId(null)}
                              className="rounded-full p-1 text-white/60 hover:bg-white/10 hover:text-white"
                            >
                              <X className="size-3.5" />
                            </button>
                          </div>
                          <p className="mt-0.5 text-xs font-bold text-[#DFCBA8]">
                            {formatPHP(activeHotspot.product.price)}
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
                          {getUniqueColors(activeHotspot.product).length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {getUniqueColors(activeHotspot.product).map((clr) => (
                                <button
                                  key={clr}
                                  type="button"
                                  onClick={() => setHotspotColor(clr)}
                                  className={cn(
                                    'rounded-full border px-2 py-0.5 text-[9px] font-medium transition-colors',
                                    hotspotColor === clr
                                      ? 'border-[#DFCBA8] bg-white text-[#111111]'
                                      : 'border-white/20 text-white/75 hover:border-white/50'
                                  )}
                                >
                                  {clr}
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
                          View Product
                        </Link>
                        <button
                          type="button"
                          onClick={handleAddHotspotToCart}
                          disabled={activeHotspot.product.stock <= 0}
                          className="inline-flex h-8 items-center justify-center rounded-full bg-[#DFCBA8] px-3 text-[10px] font-bold uppercase tracking-wider text-[#111111] transition-colors hover:bg-white disabled:opacity-50"
                        >
                          {activeHotspot.product.stock <= 0 ? 'Sold Out' : 'Add to Cart'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* MOBILE (< 768px) Vertically Optimized Non-Overlapping 3D Composition */}
                <div className="md:hidden space-y-4">
                  <div className="relative aspect-[3/4] w-full overflow-hidden rounded-3xl border border-white/70 bg-[#111111] shadow-xl">
                    <img
                      src={activeSlide.frames[0].imageUrl}
                      alt={activeSlide.frames[0].title}
                      loading="eager"
                      className="h-full w-full object-cover"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-transparent to-transparent"
                    />
                    {activeSlide.hotspots.map((spot, spotIdx) => (
                      <LookbookHotspotPin
                        key={`mobile-${spot.id}`}
                        xPercent={spot.xPercent}
                        yPercent={spot.yPercent}
                        index={spotIdx}
                        pinStyle="pulse-dot"
                        label={spot.label}
                        priceLabel={formatPHP(spot.product.price)}
                        pulseEnabled={!reducedMotion}
                        isSelected={selectedHotspotId === spot.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedHotspotId((prev) =>
                            prev === spot.id ? null : spot.id
                          );
                        }}
                      />
                    ))}

                    {activeHotspot ? (
                      <div
                        data-no-drag="true"
                        className="absolute inset-x-3 bottom-3 z-30 rounded-2xl border border-[#C6B293]/45 bg-[#111111]/95 p-3.5 text-white shadow-2xl"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#C6B293]">
                              {activeHotspot.product.category}
                            </p>
                            <p className="truncate text-sm font-bold">
                              {activeHotspot.product.name}
                            </p>
                            <p className="text-xs font-bold text-[#DFCBA8]">
                              {formatPHP(activeHotspot.product.price)}
                            </p>
                          </div>
                          <button
                            type="button"
                            aria-label="Close mobile hotspot"
                            onClick={() => setSelectedHotspotId(null)}
                            className="rounded-full p-1 text-white/70"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <Link
                            href={`/products/${activeHotspot.product.id}`}
                            className="inline-flex h-8 items-center justify-center rounded-full border border-white/25 text-[10px] font-bold uppercase tracking-wider text-white"
                          >
                            View Product
                          </Link>
                          <button
                            type="button"
                            onClick={handleAddHotspotToCart}
                            disabled={activeHotspot.product.stock <= 0}
                            className="inline-flex h-8 items-center justify-center rounded-full bg-[#DFCBA8] text-[10px] font-bold uppercase tracking-wider text-[#111111]"
                          >
                            {activeHotspot.product.stock <= 0 ? 'Sold Out' : 'Add to Cart'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#DFCBA8]">
                          Tap a pin to shop the look
                        </p>
                        <p className="text-base font-bold">
                          {activeSlide.frames[0].title}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    {activeSlide.frames.slice(1, 3).map((frame, i) => (
                      <Link
                        key={`mobile-${frame.id}-${i}`}
                        href={frame.href}
                        className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-white bg-[#181615] shadow-md"
                      >
                        <img
                          src={frame.imageUrl}
                          alt={frame.title}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 bg-gradient-to-t from-[#111111]/85 via-transparent to-transparent"
                        />
                        <div className="absolute inset-x-2.5 bottom-2.5 text-white">
                          <p className="truncate text-xs font-bold">{frame.title}</p>
                          <p className="truncate text-[10px] text-[#DFCBA8]">
                            {frame.subtitle}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
