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
  revealed: boolean;
  isInViewport: boolean;
  revealDelayMs: number;
  intervalMs: number;
  fadeDurationMs: number;
  scrollParallaxOffset: number;
  reducedMotion: boolean;
  className?: string;
}

function CinematicFrameCard({
  frames,
  alt,
  variant,
  revealed,
  isInViewport,
  revealDelayMs,
  intervalMs,
  fadeDurationMs,
  scrollParallaxOffset,
  reducedMotion,
  className,
}: CinematicFrameCardProps) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [hovered, setHovered] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const parallaxLayerRef = useRef<HTMLDivElement | null>(null);
  const tiltLayerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number>(0);

  // Automatic crossfade sequence when multiple real campaign images exist (pauses offscreen)
  useEffect(() => {
    if (frames.length <= 1 || !isInViewport || reducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % frames.length);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [frames.length, isInViewport, intervalMs, reducedMotion]);

  // Preload the next image in sequence cleanly
  useEffect(() => {
    if (frames.length <= 1 || !isInViewport) return;
    const nextUrl = frames[(activeIdx + 1) % frames.length];
    if (!nextUrl) return;
    const preloader = new Image();
    preloader.src = nextUrl;
  }, [frames, activeIdx, isInViewport]);

  // Keep activeIdx inside bounds
  useEffect(() => {
    if (activeIdx >= frames.length) setActiveIdx(0);
  }, [frames.length, activeIdx]);

  // Update scroll parallax CSS variable directly without re-rendering
  useEffect(() => {
    if (!parallaxLayerRef.current) return;
    if (reducedMotion) {
      parallaxLayerRef.current.style.setProperty('--sy', '0px');
      return;
    }
    parallaxLayerRef.current.style.setProperty('--sy', `${scrollParallaxOffset.toFixed(1)}px`);
  }, [scrollParallaxOffset, reducedMotion]);

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || e.pointerType !== 'mouse' || !stageRef.current || !tiltLayerRef.current) {
      return;
    }
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;

    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!tiltLayerRef.current) return;
      tiltLayerRef.current.style.setProperty('--px', nx.toFixed(3));
      tiltLayerRef.current.style.setProperty('--py', ny.toFixed(3));
    });
  };

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse') setHovered(true);
  };

  const handlePointerLeave = () => {
    setHovered(false);
    cancelAnimationFrame(rafRef.current);
    if (tiltLayerRef.current) {
      tiltLayerRef.current.style.setProperty('--px', '0');
      tiltLayerRef.current.style.setProperty('--py', '0');
    }
  };

  const kenBurnsClass =
    variant === 'model' ? 'animate-ken-burns-model' : 'animate-ken-burns-detail';

  const interactiveTransform = reducedMotion
    ? undefined
    : hovered
      ? variant === 'model'
        ? 'translate3d(calc(var(--px, 0) * 10px), calc(var(--py, 0) * 8px), 0) scale(1.035)'
        : 'perspective(1100px) rotateY(calc(var(--px, 0) * 2.4deg)) rotateX(calc(var(--py, 0) * -2deg)) translate3d(calc(var(--px, 0) * -10px), calc(var(--py, 0) * 9px), 0) scale(1.045)'
      : 'perspective(1100px) rotateY(0deg) rotateX(0deg) translate3d(0, 0, 0) scale(1)';

  return (
    <div
      ref={parallaxLayerRef}
      style={{
        transform: reducedMotion ? undefined : 'translate3d(0, var(--sy, 0px), 0)',
        transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={cn('transition-transform duration-500 will-change-transform', className)}
    >
      <div
        ref={stageRef}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={{
          transitionDelay: reducedMotion ? '0ms' : `${revealDelayMs}ms`,
          transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
          clipPath: revealed ? 'inset(0% 0% 0% 0% round 1rem)' : 'inset(7% 0% 0% 0% round 1rem)',
        }}
        className={cn(
          'relative aspect-[3/4] rounded-2xl overflow-hidden bg-[#191919] shadow-sm transition-all duration-1000',
          revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'
        )}
      >
        {/* Interactive Mouse Parallax / Perspective Wrapper */}
        <div
          ref={tiltLayerRef}
          style={{
            transform: interactiveTransform,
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
                  'absolute inset-0 w-full h-full transition-opacity',
                  isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                )}
              >
                <img
                  src={src}
                  alt={alt}
                  loading={idx === 0 ? 'lazy' : 'eager'}
                  decoding="async"
                  style={{
                    animationPlayState:
                      !reducedMotion && isInViewport && isActive ? 'running' : 'paused',
                  }}
                  className={cn(
                    'w-full h-full object-cover object-center select-none',
                    !reducedMotion && kenBurnsClass
                  )}
                />
              </div>
            );
          })}

          {/* Subtle Editorial Depth Scrim */}
          <div
            aria-hidden="true"
            className={cn(
              'absolute inset-0 z-20 pointer-events-none transition-opacity duration-500',
              'bg-gradient-to-t from-[#111111]/45 via-transparent to-black/10',
              hovered ? 'opacity-70' : 'opacity-100'
            )}
          />

          {/* Subtle Frame Tag on Hover */}
          <div
            aria-hidden="true"
            className={cn(
              'absolute left-4 bottom-4 z-20 pointer-events-none transition-all duration-500 hidden sm:flex items-center gap-2',
              hovered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1.5'
            )}
          >
            <span className="px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[9px] font-semibold uppercase tracking-[0.24em] text-white/90">
              {variant === 'model' ? 'Silhouette Study' : 'Textile Detail'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SeasonalCapsuleSection() {
  const lookbookData = useOptionalPublicLookbookData();
  const sectionRef = useRef<HTMLElement | null>(null);

  const [revealed, setRevealed] = useState(false);
  const [isInViewport, setIsInViewport] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [scrollFactor, setScrollFactor] = useState(0); // -1 to +1 relative to viewport center

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setRevealed(true);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, []);

  useEffect(() => {
    if (!sectionRef.current || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      setIsInViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        setIsInViewport(entry.isIntersecting);
        if (entry.isIntersecting) {
          setRevealed(true);
        }
      },
      { threshold: 0.14 }
    );

    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  // Gentle scroll parallax active only when section is visible on tablet/desktop
  useEffect(() => {
    if (!isInViewport || reducedMotion || typeof window === 'undefined') return;
    if (window.innerWidth < 768) {
      setScrollFactor(0);
      return;
    }

    let rafId = 0;
    const updateScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        if (!sectionRef.current) return;
        const rect = sectionRef.current.getBoundingClientRect();
        const vpCenter = window.innerHeight / 2;
        const secCenter = rect.top + rect.height / 2;
        const normalized = Math.max(-1, Math.min(1, (secCenter - vpCenter) / window.innerHeight));
        setScrollFactor(Number(normalized.toFixed(2)));
      });
    };

    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', updateScroll);
    };
  }, [isInViewport, reducedMotion]);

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
      className="py-20 sm:py-24 bg-[#F5F5F3] overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        {/* Cinematic Two-Image Composition */}
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5 items-start">
          <CinematicFrameCard
            frames={modelFrames}
            alt="Seasonal Capsule Look 1"
            variant="model"
            revealed={revealed}
            isInViewport={isInViewport}
            revealDelayMs={0}
            intervalMs={6500}
            fadeDurationMs={1100}
            scrollParallaxOffset={scrollFactor * -12}
            reducedMotion={reducedMotion}
          />

          <CinematicFrameCard
            frames={detailFrames}
            alt="Seasonal Capsule Look 2"
            variant="detail"
            revealed={revealed}
            isInViewport={isInViewport}
            revealDelayMs={150}
            intervalMs={8100}
            fadeDurationMs={1300}
            scrollParallaxOffset={scrollFactor * 16}
            reducedMotion={reducedMotion}
            className="sm:mt-8"
          />
        </div>

        {/* Preserved Editorial Copy with Staggered Reveal */}
        <div className="lg:col-span-5 space-y-6">
          <p
            style={{
              transitionDelay: reducedMotion ? '0ms' : '120ms',
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className={cn(
              'text-[11px] font-bold uppercase text-[#9B8463] transition-all duration-700',
              revealed
                ? 'opacity-100 translate-y-0 tracking-[0.28em]'
                : 'opacity-0 translate-y-3 tracking-[0.18em]'
            )}
          >
            05 · Seasonal Capsule
          </p>

          <h2
            id="seasonal-capsule-heading"
            className="text-4xl font-bold tracking-tight leading-tight text-[#111111]"
          >
            <span
              style={{
                transitionDelay: reducedMotion ? '0ms' : '220ms',
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className={cn(
                'block transition-all duration-700',
                revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              )}
            >
              Monochrome &amp; Sand
            </span>
            <span
              style={{
                transitionDelay: reducedMotion ? '0ms' : '340ms',
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
              }}
              className={cn(
                'block font-serif italic font-normal text-[#9B8463] transition-all duration-700',
                revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
              )}
            >
              Tropical Tailoring
            </span>
          </h2>

          <p
            style={{
              transitionDelay: reducedMotion ? '0ms' : '440ms',
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className={cn(
              'text-[#292929]/75 leading-relaxed transition-all duration-700',
              revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            )}
          >
            Designed around breathable heavyweight cottons, fluid Tencel-twill trousers, and architectural boxy cuts suited for Philippine climates without compromising drape.
          </p>

          <div
            style={{
              transitionDelay: reducedMotion ? '0ms' : '540ms',
              transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
            }}
            className={cn(
              'flex flex-wrap gap-3 pt-2 transition-all duration-700',
              revealed ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            )}
          >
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
