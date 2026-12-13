'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { Category } from '@/app/types';
import { DEFAULT_CATEGORIES } from '@/lib/constants';
import { cn } from '@/lib/utils';

interface CuratedCategoriesSectionProps {
  categories: Category[];
}

export function CuratedCategoriesSection({
  categories,
}: CuratedCategoriesSectionProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(null);

  const resolvedCategories = useMemo(() => {
    return categories.slice(0, 4).map((cat) => {
      const preset = DEFAULT_CATEGORIES.find(
        (d) =>
          d.slug.toLowerCase() === (cat.slug || '').toLowerCase() ||
          d.name.toLowerCase() === cat.name.toLowerCase()
      );
      return {
        ...cat,
        imageUrl:
          cat.imageUrl ||
          preset?.imageUrl ||
          'https://images.unsplash.com/photo-1523381210434-271e8be1f52b?auto=format&fit=crop&w=1000&q=85',
        description: cat.description || preset?.description || '',
      };
    });
  }, [categories]);

  const hasExpanded = activeIndex !== null;

  return (
    <section
      id="featured-collections"
      className="py-20 lg:py-24 bg-white"
      aria-labelledby="curated-categories-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 sm:mb-12">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
              01 · Featured Collections
            </p>
            <h2
              id="curated-categories-heading"
              className="text-3xl sm:text-4xl font-bold tracking-tight mt-2 text-[#111111]"
            >
              Curated Categories
            </h2>
          </div>
          <Link
            href="/collections"
            className="text-xs font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 text-[#111111] hover:text-[#9B8463] transition-colors w-fit"
          >
            Browse Full Catalog <ArrowUpRight className="size-4" />
          </Link>
        </div>

        {/* Desktop & Tablet Horizontal Expandable Row (md+) */}
        <div
          onMouseLeave={() => setActiveIndex(null)}
          className="hidden md:flex items-stretch gap-4 lg:gap-5 h-[430px] lg:h-[490px] w-full"
        >
          {resolvedCategories.map((cat, idx) => {
            const isExpanded = activeIndex === idx;
            const isContracted = hasExpanded && !isExpanded;

            return (
              <Link
                key={cat.id}
                href={`/collections?category=${encodeURIComponent(cat.name)}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onFocus={() => setActiveIndex(idx)}
                onBlur={(e) => {
                  if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node | null)) {
                    setActiveIndex(null);
                  }
                }}
                aria-label={`Explore ${cat.name} collection`}
                style={{
                  flexGrow: isExpanded ? 2.4 : isContracted ? 0.72 : 1,
                  flexShrink: 1,
                  flexBasis: '0%',
                  transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                }}
                className={cn(
                  'group relative min-w-0 h-full rounded-2xl overflow-hidden bg-[#111111] transition-[flex-grow] duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111111] focus-visible:ring-offset-2'
                )}
              >
                {/* Full-Bleed Category Photography with Gentle GPU Zoom */}
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  loading="lazy"
                  decoding="async"
                  style={{
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className={cn(
                    'w-full h-full object-cover object-center transition-transform duration-700 will-change-transform',
                    isExpanded ? 'scale-[1.06]' : 'scale-100'
                  )}
                />

                {/* Editorial Gradient Scrim */}
                <div
                  style={{
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className={cn(
                    'absolute inset-0 transition-opacity duration-500 pointer-events-none',
                    isExpanded
                      ? 'bg-gradient-to-t from-[#111111]/85 via-[#111111]/20 to-black/10 opacity-95'
                      : isContracted
                        ? 'bg-gradient-to-t from-[#111111]/90 via-[#111111]/45 to-black/25 opacity-100'
                        : 'bg-gradient-to-t from-[#111111]/88 via-[#111111]/28 to-transparent opacity-100'
                  )}
                />

                {/* Top Corner Editorial Subtle Pill on Expanded Frame */}
                <div
                  style={{
                    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                  className={cn(
                    'absolute top-5 left-5 right-5 flex items-center justify-between transition-all duration-300 pointer-events-none',
                    isExpanded ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1'
                  )}
                >
                  <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] font-semibold uppercase tracking-[0.22em] text-white">
                    0{idx + 1} · Capsule
                  </span>
                </div>

                {/* Bottom Typography & Reveal Container */}
                <div className="absolute inset-x-0 bottom-0 p-5 lg:p-7 text-white flex flex-col justify-end">
                  <p className="text-[10px] uppercase tracking-[0.24em] text-[#C6B293] font-semibold whitespace-nowrap">
                    Collection
                  </p>

                  <h3
                    style={{
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className={cn(
                      'font-bold tracking-tight mt-1 origin-bottom-left transition-transform duration-300 text-2xl truncate',
                      isExpanded
                        ? 'scale-[1.12] text-white'
                        : isContracted
                          ? 'scale-95 text-white/90'
                          : 'scale-100 text-white'
                    )}
                  >
                    {cat.name}
                  </h3>

                  {/* Description: concise in default state, fully revealed in expanded state, hidden cleanly in contracted */}
                  {cat.description && (
                    <div
                      style={{
                        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                      }}
                      className={cn(
                        'overflow-hidden transition-all duration-300',
                        isContracted
                          ? 'max-h-0 opacity-0 mt-0'
                          : isExpanded
                            ? 'max-h-24 opacity-100 mt-2.5'
                            : 'max-h-12 opacity-90 mt-1.5'
                      )}
                    >
                      <p
                        className={cn(
                          'text-xs text-white/80 leading-relaxed',
                          isExpanded ? 'line-clamp-3 max-w-md text-sm text-white/90' : 'line-clamp-2'
                        )}
                      >
                        {cat.description}
                      </p>
                    </div>
                  )}

                  {/* Explore Collection Indicator on Hover */}
                  <div
                    style={{
                      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className={cn(
                      'overflow-hidden transition-all duration-300',
                      isExpanded ? 'max-h-12 opacity-100 mt-4' : 'max-h-0 opacity-0 mt-0'
                    )}
                  >
                    <span className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#C6B293]">
                      Explore Collection
                      <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

        {/* Mobile Responsive Grid with Tap-to-Expand (zero hover dependency, zero overflow) */}
        <div className="grid grid-cols-2 gap-3.5 md:hidden">
          {resolvedCategories.map((cat) => {
            const isMobileExpanded = mobileExpandedId === cat.id;

            return (
              <div
                key={cat.id}
                className={cn(
                  'relative rounded-2xl overflow-hidden bg-[#111111] transition-all duration-300',
                  isMobileExpanded ? 'col-span-2 aspect-[16/11]' : 'aspect-[3/4]'
                )}
              >
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  loading="lazy"
                  decoding="async"
                  className={cn(
                    'w-full h-full object-cover transition-transform duration-500 ease-out',
                    isMobileExpanded ? 'scale-[1.04]' : 'scale-100'
                  )}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#111111]/90 via-[#111111]/30 to-transparent pointer-events-none" />

                {/* Card Toggle Button */}
                <button
                  type="button"
                  onClick={() =>
                    setMobileExpandedId((prev) => (prev === cat.id ? null : cat.id))
                  }
                  aria-expanded={isMobileExpanded}
                  aria-label={`${isMobileExpanded ? 'Collapse' : 'Expand'} ${cat.name} collection`}
                  className="absolute inset-0 w-full h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293]"
                />

                {/* Card Content Overlay (sibling above button so Link is never nested inside button) */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 flex flex-col justify-end text-white">
                  <p className="text-[9px] uppercase tracking-[0.24em] text-[#C6B293] font-semibold">
                    Collection
                  </p>
                  <h3 className="text-lg font-bold tracking-tight mt-0.5">{cat.name}</h3>
                  {cat.description && (
                    <p
                      className={cn(
                        'text-[11px] text-white/80 mt-1 leading-relaxed',
                        isMobileExpanded ? 'line-clamp-3' : 'line-clamp-2'
                      )}
                    >
                      {cat.description}
                    </p>
                  )}

                  {isMobileExpanded && (
                    <div className="pt-3 pointer-events-auto relative z-10 w-fit">
                      <Link
                        href={`/collections?category=${encodeURIComponent(cat.name)}`}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#C6B293] text-[#111111] text-[10px] font-bold uppercase tracking-[0.2em]"
                      >
                        Explore Collection <ArrowRight className="size-3.5" />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
