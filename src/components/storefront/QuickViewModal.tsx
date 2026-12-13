'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Minus, Plus, ShoppingBag, ArrowRight } from 'lucide-react';
import { Product } from '@/app/types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useCart } from '@/context/CartContext';
import { formatPHP } from '@/lib/format';
import {
  getProductImages,
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { cn } from '@/lib/utils';

interface QuickViewModalProps {
  product: Product | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuickViewModal({ product, open, onOpenChange }: QuickViewModalProps) {
  const router = useRouter();
  const { addItem, toggleWishlist, isWishlisted } = useCart();

  const variants = useMemo(() => (product ? getProductVariants(product) : []), [product]);
  const sizes = useMemo(() => (product ? getUniqueSizes(product) : []), [product]);
  const colors = useMemo(() => (product ? getUniqueColors(product) : []), [product]);
  const images = useMemo(() => (product ? getProductImages(product) : []), [product]);

  const [selectedSize, setSelectedSize] = useState('');
  const [selectedColor, setSelectedColor] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const firstInStock = variants.find((v) => v.stock > 0) || variants[0];
    setSelectedSize(firstInStock?.size || sizes[0] || '');
    setSelectedColor(firstInStock?.color || colors[0] || '');
    setActiveImage(0);
    setQuantity(1);
  }, [product, variants, sizes, colors]);

  if (!product) return null;

  const activeVariant =
    variants.find((v) => v.size === selectedSize && v.color === selectedColor) ||
    variants.find((v) => v.size === selectedSize) ||
    variants[0];

  const availableStock = activeVariant ? activeVariant.stock : product.stock;
  const effectivePrice = activeVariant?.price ?? product.price;
  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > effectivePrice);

  const handleAdd = (buyNow = false) => {
    const added = addItem(product, {
      variant: activeVariant,
      size: selectedSize,
      color: selectedColor,
      quantity,
      openDrawer: !buyNow,
    });
    if (added) {
      onOpenChange(false);
      if (buyNow) router.push('/checkout');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl bg-white p-0 overflow-hidden border border-[#111111]/10">
        <DialogHeader className="sr-only">
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>Quick view and variant selection</DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 md:grid-cols-2">
          {/* Images */}
          <div className="bg-[#F5F5F3] p-4 flex flex-col gap-3">
            <div className="aspect-[3/4] rounded-lg overflow-hidden bg-white">
              <img
                src={images[activeImage] || product.imageUrl}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto">
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImage(idx)}
                    className={cn(
                      'size-14 rounded overflow-hidden border-2 shrink-0',
                      activeImage === idx ? 'border-[#111111]' : 'border-transparent opacity-60'
                    )}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <Badge variant="outline" className="text-[10px] uppercase tracking-widest">
                  {product.category}
                </Badge>
                <span className="text-[11px] font-mono text-[#292929]/60">
                  {activeVariant?.sku || product.sku || 'HDR-STUDIO'}
                </span>
              </div>

              <div>
                <h2 className="text-xl font-bold text-[#111111] tracking-tight">{product.name}</h2>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xl font-bold text-[#111111]">
                    {formatPHP(effectivePrice)}
                  </span>
                  {hasDiscount && (
                    <span className="text-sm text-[#292929]/50 line-through">
                      {formatPHP(product.compareAtPrice)}
                    </span>
                  )}
                </div>
              </div>

              {colors.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#292929]">
                    Color: <span className="text-[#111111]">{selectedColor}</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => {
                          setSelectedColor(color);
                          setQuantity(1);
                        }}
                        className={cn(
                          'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                          selectedColor === color
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-[#111111]/15 hover:border-[#111111]'
                        )}
                      >
                        {color}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold uppercase tracking-wider text-[#292929]">Size</span>
                  <span className={cn('font-medium', availableStock > 0 ? 'text-emerald-700' : 'text-red-600')}>
                    {availableStock > 0 ? `${availableStock} in stock` : 'Out of stock'}
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((size) => {
                    const variantForSize = variants.find(
                      (v) => v.size === size && (!selectedColor || v.color === selectedColor)
                    );
                    const hasStock = variantForSize ? variantForSize.stock > 0 : product.stock > 0;
                    return (
                      <button
                        key={size}
                        type="button"
                        onClick={() => {
                          setSelectedSize(size);
                          setQuantity(1);
                        }}
                        className={cn(
                          'min-w-[44px] h-10 px-3 rounded-lg text-xs font-semibold border transition-all',
                          selectedSize === size
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-white text-[#111111] border-[#111111]/15 hover:border-[#111111]',
                          !hasStock && 'opacity-40 line-through'
                        )}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="flex items-center border border-[#111111]/15 rounded-full">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="size-9 flex items-center justify-center rounded-l-full hover:bg-[#F5F5F3]"
                  >
                    <Minus className="size-3.5" />
                  </button>
                  <span className="px-3 text-sm font-semibold">{quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                    disabled={quantity >= availableStock}
                    className="size-9 flex items-center justify-center rounded-r-full hover:bg-[#F5F5F3] disabled:opacity-30"
                  >
                    <Plus className="size-3.5" />
                  </button>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => toggleWishlist(product.id, product.name)}
                  className="size-10 rounded-full border-[#111111]/15"
                >
                  <Heart className={cn('size-4', isWishlisted(product.id) && 'fill-current text-[#9B8463]')} />
                </Button>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#F5F5F3]">
              <div className="grid grid-cols-2 gap-3">
                <Button
                  type="button"
                  disabled={availableStock <= 0}
                  onClick={() => handleAdd(false)}
                  className="h-11 rounded-full bg-[#111111] text-white hover:bg-[#292929] text-xs uppercase tracking-widest font-semibold"
                >
                  <ShoppingBag className="size-3.5 mr-2" /> Add to Bag
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={availableStock <= 0}
                  onClick={() => handleAdd(true)}
                  className="h-11 rounded-full border-[#111111] text-[#111111] hover:bg-[#F5F5F3] text-xs uppercase tracking-widest font-semibold"
                >
                  Buy Now
                </Button>
              </div>
              <Link
                href={`/products/${product.id}`}
                onClick={() => onOpenChange(false)}
                className="flex items-center justify-center gap-1.5 text-xs font-medium text-[#292929]/70 hover:text-[#111111] pt-1"
              >
                View Full Product Details <ArrowRight className="size-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
