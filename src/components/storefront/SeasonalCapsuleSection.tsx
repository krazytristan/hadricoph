'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOptionalPublicLookbookData } from '@/context/LookbookContext';
import { cn } from '@/lib/utils';

const DEFAULT_MODEL_PHOTO =
  'https://images.unsplash.com/photo-1552374196-1ab2a1c593e8?auto=format&fit=crop&w=1000&q=85';
const DEFAULT_DETAIL_PHOTO =
  'https://images.unsplash.com/photo-1507680434567-5739c80be1ac?auto=format&fit=crop&w=1000&q=85';

interface CinematicFrameCardProps {
  frames: string[];
  alt: string;
  variant: 'model' | 'detail';
  isSectionActive: boolean;
  intervalMs: number;
  fadeDurationMs: number;
  reducedMotion: boolean;
  className?: string;
}

function CinematicFrameCard({
  frames,
  alt,
  variant,
  isSectionActive,
  intervalMs,
  fadeDurationMs,
  reducedMotion,
  className,
}: CinematicFrameCardProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [hovered, setHovered] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const interactiveLayerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);

  // Automatic crossfade sequence when multiple campaign frames exist
  useEffect(() => {
    if (frames.length <= 1 || !isSectionActive || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % frames.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [frames.length, isSectionActive, intervalMs, reducedMotion]);

  // Preload next campaign frame cleanly before transition
  useEffect(() => {
    if (frames.length <= 1 || !isSectionActive) return;
    const nextUrl = frames[(activeIdx + 1) % frames.length];
    if (!nextUrl) return;
    const img = new Image();
    img.src = nextUrl;
  }, [frames, activeIdx, isSectionActive]);

  useEffect(() => {
    if (activeIdx >= frames.length) setActiveIdx(0);
  }, [frames.length, activeIdx]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (
      reducedMotion ||
      e.pointerType !== 'mouse' ||
      !cardRef.current ||
      !interactiveLayerRef.current
    ) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!interactiveLayerRef.current) return;
      interactiveLayerRef.current.style.setProperty('--px', nx.toFixed(3));
      interactiveLayerRef.current.style.setProperty('--py', ny.toFixed(3));
    });
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') setHovered(true);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    cancelAnimationFrame(rafRef.current);
    if (interactiveLayerRef.current) {
      interactiveLayerRef.current.style.setProperty('--px', '0');
      interactiveLayerRef.current.style.setProperty('--py', '0');
    }
  };

  const kenBurnsClass =
    variant === 'model' ? 'animate-ken-burns-model' : 'animate-ken-burns-detail';

  // Interactive hover adds gentle parallax & zoom on the wrapper WITHOUT stopping inner Ken Burns loop
  const hoverLayerTransform = reducedMotion
    ? undefined
    : hovered
      ? variant === 'model'
        ? 'translate3d(calc(var(--px, 0) * 8px), calc(var(--py, 0) * 6px), 0) scale(1.03)'
        : 'perspective(1100px) rotateY(calc(var(--px, 0) * 2.2deg)) rotateX(calc(var(--py, 0) * -1.8deg)) translate3d(calc(var(--px, 0) * -8px), calc(var(--py, 0) * 7px), 0) scale(1.035)'
      : 'perspective(1100px) rotateY(0deg) rotateX(0deg) translate3d(0, 0, 0) scale(1)';

  return (
    <div
      ref={cardRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        'relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#191919] shadow-sm',
        className
      )}
    >
      {/* Interactive Mouse Layer inside stable overflow-hidden card container */}
      <div
        ref={interactiveLayerRef}
        style={{
          transform: hoverLayerTransform,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
        }}
        className="relative w-full h-full transition-transform duration-500 will-change-transform"
      >
        {frames.map((src, idx) => {
          const isActive = idx === activeIdx;
          return (
            <div
              key={`${src}-${idx}`}
              style={{
                transitionDuration: `${fadeDurationMs}ms`,
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className={cn(
                'absolute inset-0 w-full h-full transition-opacity overflow-hidden',
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              )}
            >
              <img
                src={src}
                alt={alt}
                loading="eager"
                decoding="async"
                className={cn(
                  'w-full h-full object-cover object-center select-none',
                  !reducedMotion && kenBurnsClass
                )}
              />
            </div>
          );
        })}

        {/* Subtle Dark Editorial Vignette */}
        <div
          aria-hidden="true"
          className={cn(
            'absolute inset-0 z-20 pointer-events-none transition-opacity duration-500',
            'bg-gradient-to-t from-[#111111]/40 via-transparent to-black/10',
            hovered ? 'opacity-65' : 'opacity-100'
          )}
        />
      </div>
    </div>
  );
}

export function SeasonalCapsuleSection() {
  const lookbookData = useOptionalPublicLookbookData();
  const sectionRef = useRef<HTMLElement | null>(null);

  // Start running immediately on page load; pause only if scrolled completely outside viewport
  const [isSectionActive, setIsSectionActive] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (!sectionRef.current || typeof IntersectionObserver === 'undefined') return;

    let hasObserved = false;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        // Keep active initially until observer confirms section is completely offscreen or inside viewport
        if (!hasObserved) {
          hasObserved = true;
          if (!entry.isIntersecting) {
            setIsSectionActive(false);
          } else {
            setIsSectionActive(true);
          }
          return;
        }
        setIsSectionActive(entry.isIntersecting);
      },
      { rootMargin: '250px 0px', threshold: 0.01 }
    );

    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  const { modelFrames, detailFrames } = useMemo(() => {
    const publishedLookFrames = (lookbookData?.looks || [])
      .map((l) => l.primaryImageUrl)
      .filter(Boolean);

    const modelList = [DEFAULT_MODEL_PHOTO];
    const detailList = [DEFAULT_DETAIL_PHOTO];

    publishedLookFrames.forEach((url, idx) => {
      if (idx % 2 === 0 && !modelList.includes(url)) {
        modelList.push(url);
      } else if (idx % 2 === 1 && !detailList.includes(url)) {
        detailList.push(url);
      }
    });

    return {
      modelFrames: modelList.slice(0, 4),
      detailFrames: detailList.slice(0, 4),
    };
  }, [lookbookData?.looks]);

  return (
    <section
      ref={sectionRef}
      aria-labelledby="seasonal-capsule-heading"
      className="py-20 bg-[#F5F5F3]"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 grid lg:grid-cols-12 gap-10 items-center">
        {/* Two-Image Cinematic Composition (exact layout preserved) */}
        <div className="lg:col-span-7 grid grid-cols-2 gap-4 items-start">
          <CinematicFrameCard
            frames={modelFrames}
            alt="Seasonal Capsule Look 1"
            variant="model"
            isSectionActive={isSectionActive}
            intervalMs={6800}
            fadeDurationMs={1100}
            reducedMotion={reducedMotion}
          />

          <CinematicFrameCard
            frames={detailFrames}
            alt="Seasonal Capsule Look 2"
            variant="detail"
            isSectionActive={isSectionActive}
            intervalMs={8400}
            fadeDurationMs={1300}
            reducedMotion={reducedMotion}
            className="mt-8"
          />
        </div>

        {/* Preserved Editorial Typography & CTAs */}
        <div className="lg:col-span-5 space-y-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
            05 · Seasonal Capsule
          </p>
          <h2
            id="seasonal-capsule-heading"
            className="text-4xl font-bold tracking-tight leading-tight text-[#111111]"
          >
            Monochrome &amp; Sand <br />
            <span className="font-serif italic font-normal text-[#9B8463]">
              Tropical Tailoring
            </span>
          </h2>
          <p className="text-[#292929]/75 leading-relaxed">
            Designed around breathable heavyweight cottons, fluid Tencel-twill trousers, and architectural boxy cuts suited for Philippine climates without compromising drape.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              asChild
              className="group rounded-full bg-[#111111] text-white hover:bg-[#292929] h-11 px-7 text-xs uppercase tracking-widest transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
            >
              <Link href="/collections?category=Outerwear" className="inline-flex items-center gap-2">
                Shop Outerwear
                <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Button>
            <Button
              asChild
              variant="outline"
              className="group rounded-full border-[#111111] bg-transparent hover:bg-[#111111] hover:text-white h-11 px-7 text-xs uppercase tracking-widest transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md"
            >
              <Link href="/collections?category=Bottoms" className="inline-flex items-center gap-2">
                Shop Trousers
                <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
