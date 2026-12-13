'use client';

import React, { useEffect, useState } from 'react';
import { ArrowDown, Layers, Sparkles } from 'lucide-react';
import { LookbookCampaign, LookbookDisplaySettings } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface LookbookHeroProps {
  settings: LookbookDisplaySettings;
  campaigns: LookbookCampaign[];
  activeCampaign: LookbookCampaign | null;
  onSelectCampaign: (campaignId: string) => void;
  onExploreClick: () => void;
  onShopTheLookClick: () => void;
  lookCount: number;
}

export function LookbookHero({
  settings,
  campaigns,
  activeCampaign,
  onSelectCampaign,
  onExploreClick,
  onShopTheLookClick,
  lookCount,
}: LookbookHeroProps) {
  const [parallaxY, setParallaxY] = useState(0);

  useEffect(() => {
    if (!settings.showParallax) {
      setParallaxY(0);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) return;

    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, 700);
        setParallaxY(Math.round(y * 0.16));
      });
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [settings.showParallax]);

  const heroImage =
    activeCampaign?.coverImageUrl ||
    settings.heroImageUrl ||
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?auto=format&fit=crop&w=1800&q=85';

  const seasonLabel =
    activeCampaign?.season || settings.heroSeasonLabel || 'Editorial Campaign';
  const heroTitle = settings.heroTitle || 'HADRICO STUDIO LOOKBOOK';
  const subtitle =
    activeCampaign?.subtitle ||
    activeCampaign?.description ||
    settings.heroSubtitle;

  return (
    <section className="relative min-h-[88vh] sm:min-h-[92vh] w-full flex items-end overflow-hidden bg-[#111111] text-white">
      {/* Background Photograph with Subtle GPU Parallax */}
      <div
        aria-hidden="true"
        style={{ transform: `translate3d(0, ${parallaxY}px, 0) scale(1.06)` }}
        className="absolute inset-0 will-change-transform transition-transform duration-75 ease-out"
      >
        <img
          src={heroImage}
          alt={activeCampaign?.title || heroTitle}
          loading="eager"
          fetchPriority="high"
          className="w-full h-full object-cover object-center opacity-70"
        />
      </div>

      {/* Editorial Contrast Vignettes */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#111111]/45 to-[#111111]/60 pointer-events-none" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#111111]/80 via-[#111111]/20 to-transparent pointer-events-none" />

      {/* Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-28 pb-12 sm:pb-16 lg:pb-20 space-y-8">
        <div className="max-w-3xl space-y-5 animate-editorial-reveal">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge className="bg-[#C6B293] text-[#111111] border-none text-[10px] font-bold uppercase tracking-[0.26em] px-3.5 py-1 rounded-full">
              {seasonLabel}
            </Badge>
            {activeCampaign && (
              <span className="text-[11px] uppercase tracking-[0.24em] text-white/75 font-medium">
                {activeCampaign.title} · {lookCount} Looks
              </span>
            )}
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-[4.5rem] font-bold tracking-tight leading-[0.98] uppercase">
            {heroTitle}
          </h1>

          {subtitle && (
            <p className="text-sm sm:text-base lg:text-lg text-white/80 max-w-2xl leading-relaxed font-normal">
              {subtitle}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-3.5 pt-2">
            <Button
              type="button"
              onClick={onExploreClick}
              className="h-12 px-8 rounded-full bg-[#C6B293] hover:bg-white text-[#111111] text-xs font-bold uppercase tracking-[0.22em] transition-colors"
            >
              {settings.heroCtaLabel || 'Explore Collection'}
            </Button>
            {lookCount > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={onShopTheLookClick}
                className="h-12 px-7 rounded-full border-white/30 bg-white/10 backdrop-blur-md text-white hover:bg-white hover:text-[#111111] text-xs font-semibold uppercase tracking-[0.2em] transition-colors"
              >
                <Layers className="size-3.5 mr-2" /> Shop Complete Looks
              </Button>
            )}
          </div>
        </div>

        {/* Campaign Spotlight Strip + Animated Scroll Cue */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pt-6 border-t border-white/15">
          {campaigns.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.24em] text-white/50 mr-1 flex items-center gap-1.5">
                <Sparkles className="size-3 text-[#C6B293]" /> Campaigns:
              </span>
              <button
                type="button"
                onClick={() => onSelectCampaign('all')}
                className={cn(
                  'px-3.5 py-1.5 rounded-full text-[11px] font-medium transition-colors border',
                  !activeCampaign
                    ? 'bg-white text-[#111111] border-white'
                    : 'bg-white/5 text-white/75 border-white/15 hover:border-white/50'
                )}
              >
                All Campaigns
              </button>
              {campaigns.map((camp) => (
                <button
                  key={camp.id}
                  type="button"
                  onClick={() => onSelectCampaign(camp.id)}
                  className={cn(
                    'px-3.5 py-1.5 rounded-full text-[11px] font-medium transition-colors border',
                    activeCampaign?.id === camp.id
                      ? 'bg-[#C6B293] text-[#111111] border-[#C6B293] font-semibold'
                      : 'bg-white/5 text-white/75 border-white/15 hover:border-white/50'
                  )}
                >
                  {camp.title}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-[11px] uppercase tracking-[0.24em] text-white/60">
              Contemporary Streetwear &amp; Minimalist Wardrobe Studies
            </p>
          )}

          {settings.showScrollIndicator && (
            <button
              type="button"
              onClick={onExploreClick}
              aria-label="Scroll to interactive gallery"
              className="hidden sm:inline-flex items-center gap-3 text-[10px] uppercase tracking-[0.28em] text-white/70 hover:text-[#C6B293] transition-colors shrink-0"
            >
              <span>Scroll</span>
              <span className="relative h-8 w-[1.5px] bg-white/20 overflow-hidden inline-flex justify-center">
                <span className="w-full h-4 bg-[#C6B293] animate-scroll-line" />
              </span>
              <ArrowDown className="size-3.5" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
