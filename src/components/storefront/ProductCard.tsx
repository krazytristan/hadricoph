'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Eye, Heart, ShoppingBag } from 'lucide-react';
import { Product } from '@/app/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useCart } from '@/context/CartContext';
import { formatPHP } from '@/lib/format';
import { getProductImages, getProductVariants } from '@/lib/product-utils';
import { cn } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const { addItem, toggleWishlist, isWishlisted } = useCart();

  const images = getProductImages(product);
  const primaryImage = images[0];
  const secondaryImage = images[1] || null;
  const variants = getProductVariants(product);
  const isSoldOut = product.stock <= 0;
  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > product.price);
  const wishlisted = isWishlisted(product.id);

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isSoldOut) return;
    if (variants.length > 1 && onQuickView) {
      onQuickView(product);
      return;
    }
    const availableVariant = variants.find((v) => v.stock > 0) || variants[0];
    addItem(product, {
      variant: availableVariant,
      size: availableVariant?.size,
      color: availableVariant?.color,
      quantity: 1,
    });
  };

  return (
    <div className="group flex flex-col">
      <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#F5F5F3] border border-[#111111]/5">
        <Link href={`/products/${product.id}`} className="block w-full h-full relative">
          {primaryImage ? (
            <>
              <img
                src={primaryImage}
                alt={product.name}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
              />
              {secondaryImage && secondaryImage !== primaryImage && (
                <img
                  src={secondaryImage}
                  alt={`${product.name} alternate view`}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover opacity-0 transition-all duration-500 ease-out group-hover:opacity-100 group-hover:scale-105"
                />
              )}
            </>
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xs text-[#292929]/40">
              No Image
            </div>
          )}
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
          {isSoldOut ? (
            <Badge className="bg-[#111111] text-white border-none text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full">
              Sold Out
            </Badge>
          ) : (
            <>
              {product.newArrival && (
                <Badge className="bg-[#111111] text-white border-none text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                  New Arrival
                </Badge>
              )}
              {product.bestSeller && (
                <Badge className="bg-[#C6B293] text-[#111111] border-none text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                  Best Seller
                </Badge>
              )}
              {hasDiscount && (
                <Badge className="bg-red-600 text-white border-none text-[10px] uppercase tracking-widest px-2.5 py-0.5 rounded-full">
                  Sale
                </Badge>
              )}
            </>
          )}
        </div>

        {/* Wishlist button */}
        <button
          type="button"
          aria-label="Toggle wishlist"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            toggleWishlist(product.id, product.name);
          }}
          className={cn(
            'absolute top-3 right-3 size-9 rounded-full flex items-center justify-center transition-all shadow-sm',
            wishlisted
              ? 'bg-[#111111] text-[#C6B293]'
              : 'bg-white/90 text-[#111111] hover:bg-white'
          )}
        >
          <Heart className={cn('size-4', wishlisted && 'fill-current')} />
        </button>

        {/* Quick Actions Bar */}
        <div className="absolute inset-x-3 bottom-3 flex gap-2 opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300">
          {onQuickView && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onQuickView(product);
              }}
              className="flex-1 h-9 rounded-full bg-white/95 hover:bg-white text-[#111111] text-[10px] uppercase tracking-widest font-semibold shadow-md"
            >
              <Eye className="size-3.5 mr-1.5" /> Quick View
            </Button>
          )}
          <Button
            type="button"
            size="sm"
            disabled={isSoldOut}
            onClick={handleQuickAdd}
            className="flex-1 h-9 rounded-full bg-[#111111] hover:bg-[#292929] text-white text-[10px] uppercase tracking-widest font-semibold shadow-md disabled:opacity-50"
          >
            <ShoppingBag className="size-3.5 mr-1.5" />
            {isSoldOut ? 'Sold Out' : variants.length > 1 ? 'Select Size' : 'Add'}
          </Button>
        </div>
      </div>

      {/* Product Info */}
      <Link href={`/products/${product.id}`} className="pt-3.5 space-y-1">
        <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.18em] text-[#292929]/60 font-medium">
          <span>{product.category}</span>
          {variants.length > 1 && <span>{variants.length} Variants</span>}
        </div>
        <h3 className="text-sm font-semibold text-[#111111] group-hover:text-[#9B8463] transition-colors line-clamp-1">
          {product.name}
        </h3>
        <div className="flex items-center gap-2.5">
          <span className="text-sm font-bold text-[#111111]">{formatPHP(product.price)}</span>
          {hasDiscount && (
            <span className="text-xs text-[#292929]/50 line-through">
              {formatPHP(product.compareAtPrice)}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}
