'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import { HotspotPinStyle } from '@/app/types';
import { cn } from '@/lib/utils';

interface LookbookHotspotPinProps {
  xPercent: number;
  yPercent: number;
  index: number;
  pinStyle?: HotspotPinStyle;
  label?: string;
  priceLabel?: string;
  pulseEnabled?: boolean;
  isSelected?: boolean;
  onClick?: (e: React.MouseEvent) => void;
  onPointerDown?: (e: React.PointerEvent) => void;
  className?: string;
}

export function LookbookHotspotPin({
  xPercent,
  yPercent,
  index,
  pinStyle = 'pulse-dot',
  label,
  priceLabel,
  pulseEnabled = true,
  isSelected = false,
  onClick,
  onPointerDown,
  className,
}: LookbookHotspotPinProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      onPointerDown={onPointerDown}
      aria-label={label ? `Inspect ${label}` : `Inspect product hotspot ${index + 1}`}
      style={{ left: `${xPercent}%`, top: `${yPercent}%` }}
      className={cn(
        'group/pin absolute -translate-x-1/2 -translate-y-1/2 z-20 size-11 flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C6B293] transition-transform duration-200',
        isSelected && 'z-30 scale-110',
        className
      )}
    >
      {/* Subtle animated pulse halo */}
      {pulseEnabled && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute size-7 rounded-full animate-hotspot-pulse pointer-events-none',
            isSelected ? 'bg-[#C6B293]/55' : 'bg-white/45'
          )}
        />
      )}

      {/* Visual pin body by configurable style */}
      {pinStyle === 'numbered' ? (
        <span
          className={cn(
            'relative size-7 rounded-full flex items-center justify-center text-[11px] font-bold shadow-lg border transition-all duration-200',
            isSelected
              ? 'bg-[#111111] text-[#C6B293] border-[#C6B293]'
              : 'bg-white/95 text-[#111111] border-[#111111]/15 group-hover/pin:bg-[#111111] group-hover/pin:text-white'
          )}
        >
          {index + 1}
        </span>
      ) : pinStyle === 'plus' ? (
        <span
          className={cn(
            'relative size-7 rounded-full flex items-center justify-center shadow-lg border transition-all duration-200',
            isSelected
              ? 'bg-[#111111] text-[#C6B293] border-[#C6B293] rotate-45'
              : 'bg-white/95 text-[#111111] border-[#111111]/15 group-hover/pin:scale-110'
          )}
        >
          <Plus className="size-3.5" />
        </span>
      ) : pinStyle === 'minimal-ring' ? (
        <span
          className={cn(
            'relative size-6 rounded-full border-2 flex items-center justify-center shadow-md backdrop-blur-sm transition-all duration-200',
            isSelected
              ? 'border-[#C6B293] bg-[#111111]/80'
              : 'border-white bg-black/25 group-hover/pin:scale-110 group-hover/pin:border-[#C6B293]'
          )}
        >
          <span
            className={cn(
              'size-1.5 rounded-full',
              isSelected ? 'bg-[#C6B293]' : 'bg-white'
            )}
          />
        </span>
      ) : (
        <span
          className={cn(
            'relative size-7 rounded-full flex items-center justify-center shadow-lg border transition-all duration-200',
            isSelected
              ? 'bg-[#C6B293] border-[#111111]'
              : 'bg-white/95 border-[#111111]/15 group-hover/pin:scale-110'
          )}
        >
          <span
            className={cn(
              'size-2.5 rounded-full transition-colors',
              isSelected ? 'bg-[#111111]' : 'bg-[#111111]'
            )}
          />
        </span>
      )}

      {/* Hover label pill (desktop) */}
      {(label || priceLabel) && (
        <span
          className={cn(
            'pointer-events-none hidden sm:flex items-center gap-2 whitespace-nowrap px-3 py-1.5 rounded-full text-[11px] font-medium shadow-xl border transition-all duration-200 absolute left-1/2 -translate-x-1/2 bottom-full mb-1',
            isSelected
              ? 'opacity-100 translate-y-0 bg-[#111111] text-white border-white/15'
              : 'opacity-0 translate-y-1 group-hover/pin:opacity-100 group-hover/pin:translate-y-0 bg-[#111111]/95 text-white border-white/15'
          )}
        >
          {label && <span className="max-w-[140px] truncate">{label}</span>}
          {priceLabel && <span className="text-[#C6B293] font-bold">{priceLabel}</span>}
        </span>
      )}
    </button>
  );
}
