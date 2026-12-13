'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Eye,
  Heart,
  Layers,
  ShoppingBag,
} from 'lucide-react';
import {
  LookbookCollection,
  LookbookHotspot,
  LookbookLook,
  LookbookLookProduct,
  Product,
} from '@/app/types';
import { useCart } from '@/context/CartContext';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatPHP } from '@/lib/format';
import { formatLookNumber } from '@/lib/lookbook-service';
import {
  getProductImages,
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface ShopTheLookSectionProps {
  looks: LookbookLook[];
  collections: LookbookCollection[];
  hotspots: LookbookHotspot[];
  lookProducts: LookbookLookProduct[];
  products: Product[];
  onOpenLook: (lookIndex: number) => void;
  onQuickViewProduct: (product: Product) => void;
}

export function ShopTheLookSection({
  looks,
  collections,
  hotspots,
  lookProducts,
  products,
  onOpenLook,
  onQuickViewProduct,
}: ShopTheLookSectionProps) {
  const productMap = useMemo(() => {
    const m = new Map<string, Product>();
    products.forEach((p) => m.set(p.id, p));
    return m;
  }, [products]);

  const collectionMap = useMemo(() => {
    const m = new Map<string, LookbookCollection>();
    collections.forEach((c) => m.set(c.id, c));
    return m;
  }, [collections]);

  const outfitEntries = useMemo(() => {
    return looks
      .map((look, lookIndex) => {
        const seen = new Set<string>();
        const outfitItems: Product[] = [];

        lookProducts
          .filter((lp) => lp.lookId === look.id)
          .forEach((lp) => {
            const p = productMap.get(lp.productId);
            if (p && !seen.has(p.id)) {
              seen.add(p.id);
              outfitItems.push(p);
            }
          });

        hotspots
          .filter((h) => h.lookId === look.id && h.isActive !== false)
          .forEach((h) => {
            const p = productMap.get(h.productId);
            if (p && !seen.has(p.id)) {
              seen.add(p.id);
              outfitItems.push(p);
            }
          });

        return {
          look,
          lookIndex,
          collectionName: look.collectionId
            ? collectionMap.get(look.collectionId)?.name
            : undefined,
          outfitItems,
        };
      })
      .filter((entry) => entry.outfitItems.length > 0);
  }, [looks, lookProducts, hotspots, productMap, collectionMap]);

  if (outfitEntries.length === 0) return null;

  return (
    <section id="shop-the-look" className="py-16 sm:py-24 bg-[#F5F5F3] border-t border-[#111111]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463] flex items-center gap-2">
              <Layers className="size-3.5" /> Curated Capsule Pairing
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">
              Shop the Look
            </h2>
            <p className="text-xs sm:text-sm text-[#292929]/70 max-w-xl">
              Select sizes and colorways per garment to add a coordinated complete outfit directly to your bag with live stock validation.
            </p>
          </div>
          <Button asChild variant="link" className="text-[#111111] font-semibold p-0 h-auto">
            <Link href="/collections" className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest">
              Browse Full Catalog <ArrowRight className="size-4" />
            </Link>
          </Button>
        </div>

        <div className="space-y-10">
          {outfitEntries.map((entry) => (
            <OutfitCard
              key={entry.look.id}
              look={entry.look}
              lookIndex={entry.lookIndex}
              collectionName={entry.collectionName}
              outfitItems={entry.outfitItems}
              onOpenLook={onOpenLook}
              onQuickViewProduct={onQuickViewProduct}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

interface ItemSelectionState {
  included: boolean;
  size: string;
  color: string;
}

function OutfitCard({
  look,
  lookIndex,
  collectionName,
  outfitItems,
  onOpenLook,
  onQuickViewProduct,
}: {
  look: LookbookLook;
  lookIndex: number;
  collectionName?: string;
  outfitItems: Product[];
  onOpenLook: (lookIndex: number) => void;
  onQuickViewProduct: (product: Product) => void;
}) {
  const { addItem, toggleWishlist, isWishlisted, setIsCartDrawerOpen } = useCart();
  const { toast } = useToast();

  const [selections, setSelections] = useState<Record<string, ItemSelectionState>>({});

  useEffect(() => {
    const initial: Record<string, ItemSelectionState> = {};
    outfitItems.forEach((p) => {
      const variants = getProductVariants(p);
      const firstInStock = variants.find((v) => v.stock > 0) || variants[0];
      initial[p.id] = {
        included: p.stock > 0,
        size: firstInStock?.size || getUniqueSizes(p)[0] || '',
        color: firstInStock?.color || getUniqueColors(p)[0] || '',
      };
    });
    setSelections(initial);
  }, [outfitItems]);

  const resolvedRows = useMemo(() => {
    return outfitItems.map((p) => {
      const sel = selections[p.id] || {
        included: p.stock > 0,
        size: getUniqueSizes(p)[0] || '',
        color: getUniqueColors(p)[0] || '',
      };
      const variants = getProductVariants(p);
      const activeVariant =
        variants.find((v) => v.size === sel.size && v.color === sel.color) ||
        variants.find((v) => v.size === sel.size) ||
        variants[0];
      const variantStock = activeVariant ? activeVariant.stock : p.stock;
      const effectivePrice = activeVariant?.price ?? p.price;

      return {
        product: p,
        sel,
        variants,
        activeVariant,
        variantStock,
        effectivePrice,
      };
    });
  }, [outfitItems, selections]);

  const selectedRows = resolvedRows.filter(
    (r) => r.sel.included && r.variantStock > 0
  );
  const combinedOutfitTotal = selectedRows.reduce(
    (sum, r) => sum + (r.effectivePrice || 0),
    0
  );

  const handleToggleItem = (productId: string, stock: number) => {
    if (stock <= 0) return;
    setSelections((prev) => ({
      ...prev,
      [productId]: {
        ...prev[productId],
        included: !prev[productId]?.included,
      },
    }));
  };

  const handleShopThisLook = () => {
    if (selectedRows.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No In-Stock Pieces Selected',
        description: 'Select at least one available item from this look.',
      });
      return;
    }

    // Validate availability for every selected item before adding
    for (const row of selectedRows) {
      if (row.variantStock <= 0) {
        toast({
          variant: 'destructive',
          title: 'Insufficient Stock',
          description: `${row.product.name} (${row.sel.size} / ${row.sel.color}) is sold out.`,
        });
        return;
      }
    }

    let addedCount = 0;
    selectedRows.forEach((row) => {
      const ok = addItem(row.product, {
        variant: row.activeVariant,
        size: row.sel.size,
        color: row.sel.color,
        quantity: 1,
        openDrawer: false,
      });
      if (ok) addedCount++;
    });

    if (addedCount > 0) {
      setIsCartDrawerOpen(true);
      toast({
        title: `Added ${addedCount} Look Piece(s) to Bag`,
        description: `${look.title} items added to your shopping bag.`,
      });
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-[#111111]/10 overflow-hidden shadow-sm">
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* Outfit Photograph */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onOpenLook(lookIndex)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenLook(lookIndex);
            }
          }}
          className="lg:col-span-5 relative aspect-[3/4] lg:aspect-auto lg:min-h-[540px] bg-[#111111] overflow-hidden cursor-pointer group"
        >
          <img
            src={look.primaryImageUrl}
            alt={look.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />
          <div className="absolute top-4 left-4 flex items-center gap-2">
            <Badge className="bg-[#C6B293] text-[#111111] border-none text-[10px] font-bold uppercase tracking-[0.2em]">
              {formatLookNumber(look.lookNumber || lookIndex + 1)}
            </Badge>
            {collectionName && (
              <Badge className="bg-black/70 text-white border-white/15 text-[10px] uppercase tracking-wider">
                {collectionName}
              </Badge>
            )}
          </div>
          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold text-white">{look.title}</h3>
              {look.subtitle && (
                <p className="text-xs text-white/75 mt-0.5">{look.subtitle}</p>
              )}
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-white text-[#111111] text-[10px] font-bold uppercase tracking-widest shrink-0">
              Inspect Look
            </span>
          </div>
        </div>

        {/* Piece-by-Piece Outfit Configurator */}
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111111]/10 pb-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#9B8463]">
                  Outfit Breakdown · {outfitItems.length} Garments
                </p>
                <p className="text-sm font-semibold text-[#111111] mt-0.5">
                  Configure sizes &amp; colors below
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onOpenLook(lookIndex)}
                className="rounded-full text-xs border-[#111111]/15"
              >
                <Eye className="size-3.5 mr-1.5" /> View Details
              </Button>
            </div>

            <div className="divide-y divide-[#111111]/10">
              {resolvedRows.map(({ product, sel, variantStock, effectivePrice }) => {
                const thumb = getProductImages(product)[0];
                const colors = getUniqueColors(product);
                const sizes = getUniqueSizes(product);
                const soldOut = variantStock <= 0;
                const wishlisted = isWishlisted(product.id);

                return (
                  <div
                    key={product.id}
                    className={cn(
                      'py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-opacity',
                      !sel.included && 'opacity-55'
                    )}
                  >
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        aria-label={`Include ${product.name}`}
                        onClick={() => handleToggleItem(product.id, product.stock)}
                        className={cn(
                          'mt-2 sm:mt-0 size-5 rounded border flex items-center justify-center shrink-0 transition-colors',
                          sel.included && !soldOut
                            ? 'bg-[#111111] border-[#111111] text-white'
                            : 'bg-white border-[#111111]/30'
                        )}
                      >
                        {sel.included && !soldOut && <Check className="size-3.5" />}
                      </button>

                      <Link
                        href={`/products/${product.id}`}
                        className="size-16 rounded-xl overflow-hidden bg-[#F5F5F3] border border-[#111111]/10 shrink-0"
                      >
                        {thumb && (
                          <img
                            src={thumb}
                            alt={product.name}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        )}
                      </Link>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/products/${product.id}`}
                            className="text-sm font-bold text-[#111111] hover:text-[#9B8463] truncate"
                          >
                            {product.name}
                          </Link>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-[#111111]">
                            {formatPHP(effectivePrice)}
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-semibold uppercase tracking-wider',
                              soldOut
                                ? 'text-red-600'
                                : variantStock <= 5
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            )}
                          >
                            {soldOut ? 'Sold Out' : `${variantStock} in stock`}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Variant Pickers & Quick Actions */}
                    <div className="flex flex-wrap items-center gap-2 pl-8 sm:pl-0 shrink-0">
                      {colors.length > 0 && (
                        <select
                          aria-label={`${product.name} color`}
                          value={sel.color}
                          onChange={(e) =>
                            setSelections((prev) => ({
                              ...prev,
                              [product.id]: { ...prev[product.id], color: e.target.value },
                            }))
                          }
                          className="h-8 px-2.5 rounded-lg border border-[#111111]/15 bg-[#F5F5F3] text-xs font-medium text-[#111111]"
                        >
                          {colors.map((c) => (
                            <option key={c} value={c}>{c}</option>
                          ))}
                        </select>
                      )}

                      {sizes.length > 0 && (
                        <select
                          aria-label={`${product.name} size`}
                          value={sel.size}
                          onChange={(e) =>
                            setSelections((prev) => ({
                              ...prev,
                              [product.id]: { ...prev[product.id], size: e.target.value },
                            }))
                          }
                          className="h-8 px-2.5 rounded-lg border border-[#111111]/15 bg-[#F5F5F3] text-xs font-semibold text-[#111111]"
                        >
                          {sizes.map((s) => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
                      )}

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => onQuickViewProduct(product)}
                        aria-label={`Quick view ${product.name}`}
                        className="size-8 rounded-full"
                      >
                        <Eye className="size-3.5" />
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => toggleWishlist(product.id, product.name)}
                        aria-label={`Wishlist ${product.name}`}
                        className={cn(
                          'size-8 rounded-full',
                          wishlisted && 'text-[#9B8463]'
                        )}
                      >
                        <Heart className={cn('size-3.5', wishlisted && 'fill-current')} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Combined Outfit Checkout Bar */}
          <div className="pt-4 border-t border-[#111111]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.22em] text-[#292929]/60 font-semibold">
                Combined Outfit Total ({selectedRows.length} selected)
              </p>
              <p className="text-2xl font-bold text-[#111111]">
                {formatPHP(combinedOutfitTotal)}
              </p>
            </div>

            <Button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={handleShopThisLook}
              className="h-12 px-8 rounded-full bg-[#111111] hover:bg-[#292929] text-white text-xs font-semibold uppercase tracking-[0.2em]"
            >
              <ShoppingBag className="size-4 mr-2" />
              Shop This Look
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
