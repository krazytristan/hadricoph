'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Layers,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  X,
} from 'lucide-react';
import {
  LookbookCampaign,
  LookbookCollection,
  LookbookHotspot,
  LookbookLook,
  LookbookLookProduct,
  Product,
} from '@/app/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { LookbookHotspotPin } from './LookbookHotspotPin';
import { useCart } from '@/context/CartContext';
import { formatPHP } from '@/lib/format';
import { formatLookNumber } from '@/lib/lookbook-service';
import {
  getProductImages,
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { cn } from '@/lib/utils';

interface LookbookViewerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  looks: LookbookLook[];
  currentIndex: number;
  onSelectIndex: (index: number) => void;
  campaigns: LookbookCampaign[];
  collections: LookbookCollection[];
  hotspots: LookbookHotspot[];
  lookProducts: LookbookLookProduct[];
  products: Product[];
  enableHotspots?: boolean;
  isAdminPreview?: boolean;
  onQuickViewProduct?: (product: Product) => void;
}

export function LookbookViewerModal({
  open,
  onOpenChange,
  looks,
  currentIndex,
  onSelectIndex,
  campaigns,
  collections,
  hotspots,
  lookProducts,
  products,
  enableHotspots = true,
  isAdminPreview = false,
  onQuickViewProduct,
}: LookbookViewerModalProps) {
  const { addItem, toggleWishlist, isWishlisted } = useCart();

  const look = looks[currentIndex] || null;
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedHotspotId, setSelectedHotspotId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [isFullscreenImage, setIsFullscreenImage] = useState(false);

  const swipeStartX = useRef<number | null>(null);
  const swipeStartY = useRef<number | null>(null);

  const productMap = useMemo(() => {
    const m = new Map<string, Product>();
    products.forEach((p) => m.set(p.id, p));
    return m;
  }, [products]);

  const campaign = useMemo(
    () => (look ? campaigns.find((c) => c.id === look.campaignId) : undefined),
    [campaigns, look]
  );

  const collection = useMemo(
    () => (look ? collections.find((c) => c.id === look.collectionId) : undefined),
    [collections, look]
  );

  const lookImages = useMemo(() => {
    if (!look) return [];
    return Array.from(new Set([look.primaryImageUrl, ...(look.images || [])].filter(Boolean)));
  }, [look]);

  const currentLookHotspots = useMemo(() => {
    if (!look || !enableHotspots) return [];
    return hotspots
      .filter((h) => h.lookId === look.id && h.isActive !== false && (h.imageIndex ?? 0) === activeImageIdx)
      .filter((h) => productMap.has(h.productId));
  }, [hotspots, look, enableHotspots, activeImageIdx, productMap]);

  const outfitProducts = useMemo(() => {
    if (!look) return [];
    const seen = new Set<string>();
    const ordered: Product[] = [];

    // 1. Explicit outfit product links
    lookProducts
      .filter((lp) => lp.lookId === look.id)
      .forEach((lp) => {
        const p = productMap.get(lp.productId);
        if (p && !seen.has(p.id)) {
          seen.add(p.id);
          ordered.push(p);
        }
      });

    // 2. Any hotspot products not yet included
    hotspots
      .filter((h) => h.lookId === look.id && h.isActive !== false)
      .forEach((h) => {
        const p = productMap.get(h.productId);
        if (p && !seen.has(p.id)) {
          seen.add(p.id);
          ordered.push(p);
        }
      });

    return ordered;
  }, [look, lookProducts, hotspots, productMap]);

  // Reset per-look state cleanly when look changes
  useEffect(() => {
    if (!look) return;
    setActiveImageIdx(0);
    setIsFullscreenImage(false);

    const firstHotspot = hotspots.find(
      (h) => h.lookId === look.id && h.isActive !== false && (h.imageIndex ?? 0) === 0 && productMap.has(h.productId)
    );
    if (firstHotspot) {
      setSelectedHotspotId(firstHotspot.id);
      setSelectedProductId(firstHotspot.productId);
    } else if (outfitProducts[0]) {
      setSelectedHotspotId(null);
      setSelectedProductId(outfitProducts[0].id);
    } else {
      setSelectedHotspotId(null);
      setSelectedProductId(null);
    }
  }, [look?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeProduct = useMemo(() => {
    if (selectedProductId && productMap.has(selectedProductId)) {
      return productMap.get(selectedProductId)!;
    }
    return outfitProducts[0] || null;
  }, [selectedProductId, productMap, outfitProducts]);

  const activeVariants = useMemo(
    () => (activeProduct ? getProductVariants(activeProduct) : []),
    [activeProduct]
  );
  const activeColors = useMemo(
    () => (activeProduct ? getUniqueColors(activeProduct) : []),
    [activeProduct]
  );
  const activeSizes = useMemo(
    () => (activeProduct ? getUniqueSizes(activeProduct) : []),
    [activeProduct]
  );

  // Sync variant defaults whenever focused product changes
  useEffect(() => {
    if (!activeProduct) return;
    const firstInStock = activeVariants.find((v) => v.stock > 0) || activeVariants[0];
    setSelectedColor(firstInStock?.color || activeColors[0] || '');
    setSelectedSize(firstInStock?.size || activeSizes[0] || '');
    setQuantity(1);
  }, [activeProduct?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const activeVariant = useMemo(() => {
    if (!activeProduct) return undefined;
    return (
      activeVariants.find((v) => v.size === selectedSize && v.color === selectedColor) ||
      activeVariants.find((v) => v.size === selectedSize) ||
      activeVariants[0]
    );
  }, [activeProduct, activeVariants, selectedSize, selectedColor]);

  const availableStock = activeVariant ? activeVariant.stock : activeProduct?.stock || 0;
  const effectivePrice = activeVariant?.price ?? activeProduct?.price ?? 0;
  const hasSale = Boolean(
    activeProduct?.compareAtPrice && activeProduct.compareAtPrice > effectivePrice
  );

  const handlePrevLook = useCallback(() => {
    if (looks.length <= 1) return;
    onSelectIndex((currentIndex - 1 + looks.length) % looks.length);
  }, [currentIndex, looks.length, onSelectIndex]);

  const handleNextLook = useCallback(() => {
    if (looks.length <= 1) return;
    onSelectIndex((currentIndex + 1) % looks.length);
  }, [currentIndex, looks.length, onSelectIndex]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevLook();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextLook();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, handlePrevLook, handleNextLook]);

  const handlePointerDown = (e: React.PointerEvent) => {
    swipeStartX.current = e.clientX;
    swipeStartY.current = e.clientY;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (swipeStartX.current === null || swipeStartY.current === null) return;
    const dx = e.clientX - swipeStartX.current;
    const dy = e.clientY - swipeStartY.current;
    swipeStartX.current = null;
    swipeStartY.current = null;

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx > 0) handlePrevLook();
      else handleNextLook();
    }
  };

  const handleAddSingleToCart = () => {
    if (!activeProduct) return;
    const ok = addItem(activeProduct, {
      variant: activeVariant,
      size: selectedSize,
      color: selectedColor,
      quantity,
      openDrawer: true,
    });
    if (ok && isFullscreenImage) {
      setIsFullscreenImage(false);
    }
  };

  if (!look) return null;

  const activeImageSrc = lookImages[activeImageIdx] || look.primaryImageUrl;
  const outfitTotalPrice = outfitProducts.reduce((sum, p) => sum + (p.price || 0), 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          'p-0 gap-0 overflow-hidden bg-[#111111] text-white border-white/10 transition-all duration-200',
          isFullscreenImage
            ? 'max-w-[98vw] w-[98vw] h-[94vh] rounded-xl'
            : 'max-w-6xl w-[95vw] max-h-[92vh] rounded-2xl'
        )}
      >
        <DialogHeader className="sr-only">
          <DialogTitle>{look.title}</DialogTitle>
          <DialogDescription>
            Interactive Studio Lookbook editorial viewer with live product hotspots.
          </DialogDescription>
        </DialogHeader>

        {/* Top Editorial Viewer Chrome */}
        <div className="h-14 px-4 sm:px-6 border-b border-white/10 bg-[#111111] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <Badge className="bg-[#C6B293] text-[#111111] border-none text-[10px] uppercase tracking-[0.22em] font-bold shrink-0">
              {formatLookNumber(look.lookNumber || currentIndex + 1)} / {String(looks.length).padStart(2, '0')}
            </Badge>
            <div className="min-w-0 flex items-center gap-2 text-xs text-white/75 truncate">
              {campaign && <span className="truncate font-medium text-white">{campaign.title}</span>}
              {campaign && collection && <span className="text-white/30">·</span>}
              {collection && <span className="truncate text-[#C6B293]">{collection.name}</span>}
            </div>
            {isAdminPreview && look.status !== 'Published' && (
              <Badge variant="outline" className="border-amber-400/50 text-amber-300 text-[10px]">
                {look.status} Preview
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handlePrevLook}
              disabled={looks.length <= 1}
              aria-label="Previous look"
              className="size-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleNextLook}
              disabled={looks.length <= 1}
              aria-label="Next look"
              className="size-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              <ChevronRight className="size-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setIsFullscreenImage((v) => !v)}
              aria-label={isFullscreenImage ? 'Exit fullscreen stage' : 'Fullscreen image'}
              className="hidden sm:inline-flex size-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              {isFullscreenImage ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              aria-label="Close viewer"
              className="size-8 rounded-full text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="size-4" />
            </Button>
          </div>
        </div>

        {/* Main Viewer Split Body */}
        <div
          className={cn(
            'grid overflow-y-auto lg:overflow-hidden',
            isFullscreenImage
              ? 'h-[calc(94vh-3.5rem)] grid-cols-1 lg:grid-cols-12'
              : 'max-h-[calc(92vh-3.5rem)] grid-cols-1 lg:grid-cols-12'
          )}
        >
          {/* Photograph Stage */}
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            className={cn(
              'relative bg-[#0B0B0B] flex flex-col items-center justify-center p-4 sm:p-6 select-none touch-pan-y',
              isFullscreenImage ? 'lg:col-span-8' : 'lg:col-span-7'
            )}
          >
            {/* Image wrapper tightly locked to actual image aspect so % hotspot coordinates stay calibrated */}
            <div className="relative max-h-[62vh] lg:max-h-[76vh] max-w-full flex items-center justify-center">
              <div className="relative inline-block overflow-hidden rounded-xl shadow-2xl">
                <img
                  src={activeImageSrc}
                  alt={look.title}
                  className="block max-h-[62vh] lg:max-h-[76vh] w-auto max-w-full object-contain transition-opacity duration-200"
                />

                {/* Interactive Hotspots */}
                {currentLookHotspots.map((spot, idx) => {
                  const p = productMap.get(spot.productId);
                  return (
                    <LookbookHotspotPin
                      key={spot.id}
                      xPercent={spot.xPercent}
                      yPercent={spot.yPercent}
                      index={idx}
                      pinStyle={spot.pinStyle}
                      label={spot.label || p?.name}
                      priceLabel={p ? formatPHP(p.price) : undefined}
                      pulseEnabled={spot.pulseEnabled}
                      isSelected={
                        selectedHotspotId === spot.id ||
                        (!selectedHotspotId && selectedProductId === spot.productId)
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedHotspotId(spot.id);
                        setSelectedProductId(spot.productId);
                      }}
                    />
                  );
                })}
              </div>

              {/* Stage side arrows on desktop */}
              {looks.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrevLook}
                    aria-label="Previous look"
                    className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 size-10 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/80 items-center justify-center transition-colors border border-white/10"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNextLook}
                    aria-label="Next look"
                    className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 size-10 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/80 items-center justify-center transition-colors border border-white/10"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                </>
              )}
            </div>

            {/* Multi-photo Frame Thumbnails */}
            {lookImages.length > 1 && (
              <div className="mt-4 flex items-center gap-2 overflow-x-auto max-w-full pb-1">
                {lookImages.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveImageIdx(idx);
                      setSelectedHotspotId(null);
                    }}
                    className={cn(
                      'size-12 rounded-lg overflow-hidden border-2 shrink-0 transition-all',
                      activeImageIdx === idx
                        ? 'border-[#C6B293] opacity-100'
                        : 'border-white/10 opacity-55 hover:opacity-90'
                    )}
                  >
                    <img src={src} alt={`${look.title} frame ${idx + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}

            <p className="mt-2 text-[10px] uppercase tracking-[0.2em] text-white/45 sm:hidden">
              Swipe left/right for next look · Tap pins to shop
            </p>
          </div>

          {/* Right Editorial Info & Active Product Panel */}
          <div
            className={cn(
              'bg-white text-[#111111] flex flex-col justify-between overflow-y-auto',
              isFullscreenImage ? 'lg:col-span-4' : 'lg:col-span-5'
            )}
          >
            <div className="p-5 sm:p-7 space-y-6">
              {/* Look Editorial Header */}
              <div className="space-y-2 border-b border-[#111111]/10 pb-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-[0.24em] text-[#9B8463]">
                    {campaign?.season || collection?.name || 'Studio Editorial'}
                  </span>
                  {outfitProducts.length > 1 && (
                    <span className="text-[11px] font-semibold text-[#292929]/70">
                      Full Look · {formatPHP(outfitTotalPrice)}
                    </span>
                  )}
                </div>
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#111111]">
                  {look.title}
                </h2>
                {look.description && (
                  <p className="text-xs text-[#292929]/75 leading-relaxed">{look.description}</p>
                )}
                {look.stylistNotes && (
                  <p className="text-[11px] text-[#9B8463] italic pt-1">
                    Stylist Note: {look.stylistNotes}
                  </p>
                )}
              </div>

              {/* Linked Pieces Selector Strip */}
              {outfitProducts.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#292929]/70 flex items-center gap-1.5">
                      <Layers className="size-3.5 text-[#9B8463]" /> Featured Pieces ({outfitProducts.length})
                    </p>
                    {currentLookHotspots.length > 0 && (
                      <span className="text-[10px] text-[#9B8463] font-medium">
                        Tap hotspot or item
                      </span>
                    )}
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {outfitProducts.map((p) => {
                      const thumb = getProductImages(p)[0];
                      const active = activeProduct?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedProductId(p.id);
                            const matchingHotspot = currentLookHotspots.find(
                              (h) => h.productId === p.id
                            );
                            setSelectedHotspotId(matchingHotspot?.id || null);
                          }}
                          className={cn(
                            'flex items-center gap-2.5 p-2 rounded-xl border text-left shrink-0 transition-all max-w-[205px]',
                            active
                              ? 'border-[#111111] bg-[#F5F5F3] shadow-sm'
                              : 'border-[#111111]/10 bg-white hover:border-[#111111]/30'
                          )}
                        >
                          <div className="size-10 rounded-lg overflow-hidden bg-[#F5F5F3] shrink-0">
                            {thumb && (
                              <img src={thumb} alt={p.name} className="w-full h-full object-cover" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] font-semibold truncate">{p.name}</p>
                            <p className="text-[11px] font-bold text-[#9B8463]">
                              {formatPHP(p.price)}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Active Product Panel */}
              {activeProduct ? (
                <div className="rounded-2xl border border-[#111111]/10 bg-[#F5F5F3]/70 p-4 sm:p-5 space-y-4">
                  <div className="flex gap-4">
                    <Link
                      href={`/products/${activeProduct.id}`}
                      onClick={() => onOpenChange(false)}
                      className="size-20 sm:size-24 rounded-xl overflow-hidden bg-white border border-[#111111]/10 shrink-0"
                    >
                      {getProductImages(activeProduct)[0] ? (
                        <img
                          src={getProductImages(activeProduct)[0]}
                          alt={activeProduct.name}
                          className="w-full h-full object-cover"
                        />
                      ) : null}
                    </Link>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <Badge variant="outline" className="text-[9px] uppercase tracking-widest">
                          {activeProduct.category}
                        </Badge>
                        <button
                          type="button"
                          aria-label="Toggle Wishlist"
                          onClick={() => toggleWishlist(activeProduct.id, activeProduct.name)}
                          className={cn(
                            'size-7 rounded-full flex items-center justify-center border transition-colors',
                            isWishlisted(activeProduct.id)
                              ? 'bg-[#111111] text-[#C6B293] border-[#111111]'
                              : 'bg-white text-[#111111] border-[#111111]/15 hover:border-[#111111]'
                          )}
                        >
                          <Heart
                            className={cn(
                              'size-3.5',
                              isWishlisted(activeProduct.id) && 'fill-current'
                            )}
                          />
                        </button>
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-[#111111] leading-snug">
                        {activeProduct.name}
                      </h3>

                      <div className="flex items-center gap-2">
                        <span className="text-base font-bold text-[#111111]">
                          {formatPHP(effectivePrice)}
                        </span>
                        {hasSale && (
                          <span className="text-xs text-[#292929]/50 line-through">
                            {formatPHP(activeProduct.compareAtPrice)}
                          </span>
                        )}
                      </div>

                      <p
                        className={cn(
                          'text-[11px] font-semibold',
                          availableStock <= 0
                            ? 'text-red-600'
                            : availableStock <= 5
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                        )}
                      >
                        {availableStock <= 0
                          ? 'Out of stock in selected variant'
                          : availableStock <= 5
                            ? `Low Stock · Only ${availableStock} left`
                            : `In Stock · ${availableStock} available`}
                      </p>
                    </div>
                  </div>

                  {/* Color Selector */}
                  {activeColors.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#292929]">
                        Color: <span className="text-[#111111]">{selectedColor}</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeColors.map((color) => (
                          <button
                            key={color}
                            type="button"
                            onClick={() => {
                              setSelectedColor(color);
                              setQuantity(1);
                            }}
                            className={cn(
                              'px-3 py-1 rounded-full text-[11px] font-medium border transition-colors',
                              selectedColor === color
                                ? 'bg-[#111111] text-white border-[#111111]'
                                : 'bg-white text-[#292929] border-[#111111]/15 hover:border-[#111111]'
                            )}
                          >
                            {color}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Size Selector */}
                  {activeSizes.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#292929]">
                        Size: <span className="text-[#111111]">{selectedSize}</span>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {activeSizes.map((sz) => {
                          const variantStock =
                            activeVariants.find(
                              (v) => v.size === sz && (!selectedColor || v.color === selectedColor)
                            )?.stock ??
                            activeVariants.find((v) => v.size === sz)?.stock ??
                            activeProduct.stock;
                          const out = variantStock <= 0;
                          return (
                            <button
                              key={sz}
                              type="button"
                              disabled={out}
                              onClick={() => {
                                setSelectedSize(sz);
                                setQuantity(1);
                              }}
                              className={cn(
                                'min-w-[40px] h-8 px-2.5 rounded-lg text-xs font-semibold border transition-all',
                                selectedSize === sz
                                  ? 'bg-[#111111] text-white border-[#111111]'
                                  : 'bg-white text-[#111111] border-[#111111]/15 hover:border-[#111111]',
                                out && 'opacity-35 line-through cursor-not-allowed'
                              )}
                            >
                              {sz}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Qty & Actions */}
                  <div className="pt-1 space-y-2.5">
                    <div className="flex items-center gap-2.5">
                      <div className="flex items-center border border-[#111111]/15 rounded-full bg-white h-10 px-1 shrink-0">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={quantity <= 1}
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          className="size-8 rounded-full"
                        >
                          <Minus className="size-3.5" />
                        </Button>
                        <span className="w-7 text-center text-xs font-bold">{quantity}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={quantity >= availableStock}
                          onClick={() => setQuantity((q) => Math.min(availableStock, q + 1))}
                          className="size-8 rounded-full"
                        >
                          <Plus className="size-3.5" />
                        </Button>
                      </div>

                      <Button
                        type="button"
                        disabled={availableStock <= 0}
                        onClick={handleAddSingleToCart}
                        className="flex-1 h-10 rounded-full bg-[#111111] hover:bg-[#292929] text-white text-xs font-semibold uppercase tracking-widest"
                      >
                        <ShoppingBag className="size-3.5 mr-2" />
                        {availableStock <= 0 ? 'Sold Out' : 'Add to Cart'}
                      </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {onQuickViewProduct && (
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => onQuickViewProduct(activeProduct)}
                          className="h-9 rounded-full bg-white text-xs border-[#111111]/15"
                        >
                          <Eye className="size-3.5 mr-1.5" /> Quick View
                        </Button>
                      )}
                      <Button
                        asChild
                        variant="outline"
                        className={cn(
                          'h-9 rounded-full bg-white text-xs border-[#111111]/15',
                          !onQuickViewProduct && 'col-span-2'
                        )}
                      >
                        <Link
                          href={`/products/${activeProduct.id}`}
                          onClick={() => onOpenChange(false)}
                        >
                          View Product <ArrowUpRight className="size-3.5 ml-1" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-dashed border-[#111111]/15 p-6 text-center space-y-2">
                  <Sparkles className="size-6 mx-auto text-[#9B8463]" />
                  <p className="text-xs font-semibold text-[#111111]">Editorial Study</p>
                  <p className="text-[11px] text-[#292929]/60">
                    No active inventory hotspots linked to this frame yet.
                  </p>
                </div>
              )}
            </div>

            {/* Footer Prev/Next Look Strip */}
            {looks.length > 1 && (
              <div className="px-5 sm:px-7 py-3.5 border-t border-[#111111]/10 bg-[#F5F5F3] flex items-center justify-between gap-3 shrink-0">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handlePrevLook}
                  className="text-xs font-semibold text-[#111111]"
                >
                  <ChevronLeft className="size-4 mr-1" /> Previous Look
                </Button>
                <span className="text-[11px] font-mono text-[#292929]/65">
                  {currentIndex + 1} / {looks.length}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleNextLook}
                  className="text-xs font-semibold text-[#111111]"
                >
                  Next Look <ChevronRight className="size-4 ml-1" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
