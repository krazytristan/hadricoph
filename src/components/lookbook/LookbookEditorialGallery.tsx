'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Expand,
  Grid2X2,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import {
  LookbookCampaign,
  LookbookCollection,
  LookbookGalleryMode,
  LookbookHotspot,
  LookbookLook,
  LookbookLookProduct,
  Product,
} from '@/app/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatPHP } from '@/lib/format';
import { formatLookNumber } from '@/lib/lookbook-service';
import { cn } from '@/lib/utils';

interface LookbookEditorialGalleryProps {
  looks: LookbookLook[];
  campaigns: LookbookCampaign[];
  collections: LookbookCollection[];
  hotspots: LookbookHotspot[];
  lookProducts: LookbookLookProduct[];
  products: Product[];
  galleryMode: LookbookGalleryMode;
  onChangeGalleryMode: (mode: LookbookGalleryMode) => void;
  selectedCollectionId: string;
  onSelectCollection: (id: string) => void;
  onOpenLook: (lookIndex: number) => void;
}

export function LookbookEditorialGallery({
  looks,
  campaigns,
  collections,
  hotspots,
  lookProducts,
  products,
  galleryMode,
  onChangeGalleryMode,
  selectedCollectionId,
  onSelectCollection,
  onOpenLook,
}: LookbookEditorialGalleryProps) {
  const productMap = useMemo(() => {
    const m = new Map<string, Product>();
    products.forEach((p) => m.set(p.id, p));
    return m;
  }, [products]);

  const campaignMap = useMemo(() => {
    const m = new Map<string, LookbookCampaign>();
    campaigns.forEach((c) => m.set(c.id, c));
    return m;
  }, [campaigns]);

  const collectionMap = useMemo(() => {
    const m = new Map<string, LookbookCollection>();
    collections.forEach((col) => m.set(col.id, col));
    return m;
  }, [collections]);

  return (
    <div id="lookbook-gallery" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-14 sm:py-20 space-y-10">
      {/* Section Header + Real DB Collection Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#111111]/10 pb-6">
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
            Interactive Editorial Index
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">
            Curated Look Archive
          </h2>
          <p className="text-xs sm:text-sm text-[#292929]/65 max-w-xl">
            Click any lookbook photograph to enter the fullscreen editorial viewer and shop pinned HADRICO pieces live.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start lg:self-end bg-[#F5F5F3] p-1 rounded-full">
          <button
            type="button"
            onClick={() => onChangeGalleryMode('editorial-mix')}
            className={cn(
              'px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5',
              galleryMode === 'editorial-mix' ? 'bg-[#111111] text-white' : 'text-[#292929]'
            )}
          >
            <Sparkles className="size-3.5" /> Editorial
          </button>
          <button
            type="button"
            onClick={() => onChangeGalleryMode('masonry')}
            className={cn(
              'px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5',
              galleryMode === 'masonry' ? 'bg-[#111111] text-white' : 'text-[#292929]'
            )}
          >
            <LayoutGrid className="size-3.5" /> Masonry
          </button>
          <button
            type="button"
            onClick={() => onChangeGalleryMode('clean-grid')}
            className={cn(
              'px-3 py-1.5 rounded-full text-[11px] font-semibold transition-colors inline-flex items-center gap-1.5',
              galleryMode === 'clean-grid' ? 'bg-[#111111] text-white' : 'text-[#292929]'
            )}
          >
            <Grid2X2 className="size-3.5" /> Grid
          </button>
        </div>
      </div>

      {/* Live Collection Filter Strip (ONLY real DB collections) */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onSelectCollection('all')}
          className={cn(
            'px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider border transition-all duration-150',
            selectedCollectionId === 'all'
              ? 'bg-[#111111] text-white border-[#111111]'
              : 'bg-white text-[#292929] border-[#111111]/15 hover:border-[#111111]'
          )}
        >
          All Collections ({looks.length})
        </button>

        {collections.map((col) => (
          <button
            key={col.id}
            type="button"
            onClick={() => onSelectCollection(col.id)}
            className={cn(
              'px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider border transition-all duration-150',
              selectedCollectionId === col.id
                ? 'bg-[#111111] text-white border-[#111111]'
                : 'bg-white text-[#292929] border-[#111111]/15 hover:border-[#111111]'
            )}
          >
            {col.name}
          </button>
        ))}
      </div>

      {/* Gallery Canvas */}
      {looks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#111111]/20 py-20 px-6 text-center space-y-3 bg-[#F5F5F3]/50">
          <p className="text-base font-bold text-[#111111]">No looks match this collection filter</p>
          <p className="text-xs text-[#292929]/65">
            Reset the collection filter to view all published Studio Lookbook chapters.
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => onSelectCollection('all')}
            className="rounded-full bg-white text-xs"
          >
            Show All Collections
          </Button>
        </div>
      ) : (
        <div
          key={`${selectedCollectionId}-${galleryMode}`}
          className={cn(
            'animate-page-enter',
            galleryMode === 'masonry'
              ? 'columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6'
              : galleryMode === 'clean-grid'
                ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6'
                : 'grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8'
          )}
        >
          {looks.map((look, index) => {
            const camp = campaignMap.get(look.campaignId);
            const col = look.collectionId ? collectionMap.get(look.collectionId) : undefined;
            const lookHotspots = hotspots.filter(
              (h) => h.lookId === look.id && h.isActive !== false && productMap.has(h.productId)
            );
            const taggedProductIds = Array.from(
              new Set([
                ...lookProducts.filter((lp) => lp.lookId === look.id).map((lp) => lp.productId),
                ...lookHotspots.map((h) => h.productId),
              ])
            );
            const taggedProducts = taggedProductIds
              .map((pid) => productMap.get(pid))
              .filter((p): p is Product => Boolean(p));

            // Compute editorial layout span when in Editorial Mix mode
            let editorialSpan = 'md:col-span-6 lg:col-span-4';
            let aspectClass = 'aspect-[3/4]';

            if (galleryMode === 'editorial-mix') {
              if (look.layoutType === 'fullwidth') {
                editorialSpan = 'md:col-span-12';
                aspectClass = 'aspect-[4/3] sm:aspect-[16/9]';
              } else if (look.layoutType === 'asymmetrical') {
                editorialSpan = index % 2 === 0 ? 'md:col-span-7' : 'md:col-span-5';
                aspectClass = index % 2 === 0 ? 'aspect-[4/3] sm:aspect-[5/4]' : 'aspect-[3/4]';
              } else if (look.layoutType === 'landscape') {
                editorialSpan = 'md:col-span-6';
                aspectClass = 'aspect-[4/3]';
              } else {
                editorialSpan = 'md:col-span-6 lg:col-span-4';
                aspectClass = 'aspect-[3/4]';
              }
            } else if (galleryMode === 'masonry') {
              editorialSpan = 'break-inside-avoid mb-6';
              aspectClass =
                look.aspectRatio === '16/9'
                  ? 'aspect-[16/10]'
                  : look.aspectRatio === '4/5'
                    ? 'aspect-[4/5]'
                    : look.aspectRatio === '1/1'
                      ? 'aspect-square'
                      : 'aspect-[3/4]';
            }

            return (
              <LookGalleryCard
                key={look.id}
                look={look}
                index={index}
                campaignTitle={camp?.title}
                collectionName={col?.name}
                hotspotCount={lookHotspots.length}
                taggedProducts={taggedProducts}
                spanClass={editorialSpan}
                aspectClass={aspectClass}
                onOpen={() => onOpenLook(index)}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

function LookGalleryCard({
  look,
  index,
  campaignTitle,
  collectionName,
  hotspotCount,
  taggedProducts,
  spanClass,
  aspectClass,
  onOpen,
}: {
  look: LookbookLook;
  index: number;
  campaignTitle?: string;
  collectionName?: string;
  hotspotCount: number;
  taggedProducts: Product[];
  spanClass: string;
  aspectClass: string;
  onOpen: () => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(index < 3);

  useEffect(() => {
    if (revealed || !cardRef.current) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setRevealed(true);
          obs.disconnect();
        }
      },
      { threshold: 0.1 }
    );
    obs.observe(cardRef.current);
    return () => obs.disconnect();
  }, [revealed]);

  return (
    <div
      ref={cardRef}
      style={{ transitionDelay: `${Math.min(index % 4, 3) * 70}ms` }}
      className={cn(
        spanClass,
        'transition-all duration-500 ease-out',
        revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      )}
    >
      <div
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
        className={cn(
          'group relative w-full rounded-2xl overflow-hidden bg-[#F5F5F3] border border-[#111111]/10 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111]',
          aspectClass
        )}
      >
        <img
          src={look.primaryImageUrl}
          alt={look.title}
          loading={index < 2 ? 'eager' : 'lazy'}
          decoding="async"
          className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />

        {/* Top Editorial Meta Pill */}
        <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
          <Badge className="bg-black/75 backdrop-blur-md text-white border-white/15 text-[10px] font-mono uppercase tracking-[0.2em]">
            {formatLookNumber(look.lookNumber || index + 1)}
          </Badge>

          {hotspotCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 text-[#111111] text-[10px] font-bold uppercase tracking-wider shadow-sm">
              <Crosshair className="size-3 text-[#9B8463]" /> {hotspotCount} Shoppable
            </span>
          )}
        </div>

        {/* Hover Reveal Editorial Overlay (200ms) */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/90 via-[#111111]/35 to-transparent sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-5 sm:p-6">
          <div className="space-y-3 translate-y-1 sm:group-hover:translate-y-0 transition-transform duration-200">
            <div className="flex flex-wrap items-center gap-2 text-[10px] uppercase tracking-[0.2em] text-[#C6B293] font-semibold">
              {campaignTitle && <span>{campaignTitle}</span>}
              {campaignTitle && collectionName && <span>·</span>}
              {collectionName && <span>{collectionName}</span>}
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-white leading-tight">
              {look.title}
            </h3>

            {taggedProducts.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {taggedProducts.slice(0, 3).map((p) => (
                  <span
                    key={p.id}
                    className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md text-[10px] font-medium text-white border border-white/15"
                  >
                    {p.name} · {formatPHP(p.price)}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C6B293] text-[#111111] text-[10px] font-bold uppercase tracking-[0.2em]">
                Explore Look
              </span>
              <span className="size-8 rounded-full bg-white/15 text-white flex items-center justify-center">
                <Expand className="size-3.5" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
