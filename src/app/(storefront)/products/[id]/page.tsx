'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ChevronLeft,
  Heart,
  Loader2,
  Minus,
  Plus,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { addDoc, collection, doc, orderBy, query, where } from 'firebase/firestore';
import { useCollection, useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { Product, ProductReview } from '@/app/types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { QuickViewModal } from '@/components/storefront/QuickViewModal';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { useCart } from '@/context/CartContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useStorefrontData } from '@/context/StorefrontDataContext';
import { useToast } from '@/hooks/use-toast';
import { formatManilaDate, formatPHP } from '@/lib/format';
import {
  getProductImages,
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { cn } from '@/lib/utils';

export default function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const db = useFirestore();
  const { user } = useUser();
  const { settings } = useStoreSettings();
  const { products: allProducts, visibleProducts, isProductsLoading } = useStorefrontData();
  const { addItem, toggleWishlist, isWishlisted } = useCart();
  const { toast } = useToast();

  const cachedProduct = useMemo(
    () => allProducts.find((p) => p.id === id) || null,
    [allProducts, id]
  );

  const productRef = useMemoFirebase(
    () => (id && !cachedProduct ? doc(db, 'products', id) : null),
    [db, id, cachedProduct]
  );
  const { data: docProduct, isLoading: docLoading } = useDoc<Product>(productRef);
  const product = cachedProduct || docProduct;

  const reviewsQuery = useMemoFirebase(
    () =>
      id
        ? query(
            collection(db, 'reviews'),
            where('productId', '==', id),
            orderBy('createdAt', 'desc')
          )
        : null,
    [db, id]
  );
  const { data: reviews } = useCollection<ProductReview>(reviewsQuery);

  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [activeImage, setActiveImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const variants = useMemo(() => (product ? getProductVariants(product) : []), [product]);
  const colors = useMemo(() => (product ? getUniqueColors(product) : []), [product]);
  const sizes = useMemo(() => (product ? getUniqueSizes(product) : []), [product]);
  const images = useMemo(() => (product ? getProductImages(product) : []), [product]);

  useEffect(() => {
    if (!product) return;
    const firstInStock = variants.find((v) => v.stock > 0) || variants[0];
    setSelectedColor(firstInStock?.color || colors[0] || '');
    setSelectedSize(firstInStock?.size || sizes[0] || '');
    setActiveImage(0);
    setQuantity(1);
  }, [product, variants, colors, sizes]);

  const activeVariant = useMemo(() => {
    return (
      variants.find((v) => v.size === selectedSize && v.color === selectedColor) ||
      variants.find((v) => v.size === selectedSize) ||
      variants[0]
    );
  }, [variants, selectedSize, selectedColor]);

  const availableStock = activeVariant ? activeVariant.stock : product?.stock || 0;
  const effectivePrice = activeVariant?.price ?? product?.price ?? 0;

  useEffect(() => {
    if (quantity > Math.max(1, availableStock)) {
      setQuantity(Math.max(1, availableStock));
    }
  }, [availableStock, quantity]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return visibleProducts
      .filter((p) => p.id !== product.id && p.category === product.category)
      .slice(0, 4);
  }, [visibleProducts, product]);

  const avgRating = useMemo(() => {
    if (!reviews || reviews.length === 0) return 0;
    return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  }, [reviews]);

  const handleAddToCart = (buyNow = false) => {
    if (!product) return;
    const ok = addItem(product, {
      variant: activeVariant,
      size: selectedSize,
      color: selectedColor,
      quantity,
      openDrawer: !buyNow,
    });
    if (ok && buyNow) {
      router.push('/checkout');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !product) {
      toast({
        variant: 'destructive',
        title: 'Sign In Required',
        description: 'Please sign in to submit a product review.',
      });
      return;
    }
    if (!reviewComment.trim()) return;

    setSubmittingReview(true);
    try {
      await addDoc(collection(db, 'reviews'), {
        productId: product.id,
        customerEmail: (user.email || '').toLowerCase(),
        customerName: user.displayName || user.email?.split('@')[0] || 'Client',
        rating: reviewRating,
        title: reviewTitle.trim() || 'Verified Review',
        comment: reviewComment.trim(),
        verifiedPurchase: true,
        createdAt: new Date().toISOString(),
      });
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
      toast({ title: 'Review Published', description: 'Thank you for sharing your feedback.' });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Could not publish review right now.',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  if (!product && (isProductsLoading || docLoading)) {
    return (
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-28 pb-20 flex justify-center">
        <Loader2 className="size-8 animate-spin text-[#9B8463]" />
      </main>
    );
  }

  if (!product) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center gap-4 pt-28 pb-20">
        <h1 className="text-2xl font-bold tracking-tight">Product Not Found</h1>
        <Button asChild className="rounded-full bg-[#111111] text-white">
          <Link href="/collections">Back to Catalog</Link>
        </Button>
      </main>
    );
  }

  const hasDiscount = Boolean(product.compareAtPrice && product.compareAtPrice > effectivePrice);
  const discountPct =
    hasDiscount && product.compareAtPrice
      ? Math.round(((product.compareAtPrice - effectivePrice) / product.compareAtPrice) * 100)
      : 0;
  const lowThreshold = product.lowStockThreshold ?? settings.lowStockThreshold ?? 5;

  return (
    <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-24 pb-20">
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-[#292929]/70 hover:text-[#111111] mb-8"
      >
        <ChevronLeft className="size-4" /> Back to Catalog
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16">
        <div className="lg:col-span-7 space-y-4">
          <div className="aspect-[3/4] rounded-2xl overflow-hidden bg-[#F5F5F3] border border-[#111111]/5 relative">
            <img
              src={images[activeImage] || product.imageUrl}
              alt={product.name}
              className="w-full h-full object-cover"
            />
            <div className="absolute top-4 left-4 flex flex-col gap-2">
              {product.newArrival && (
                <Badge className="bg-[#111111] text-white rounded-full px-3 py-1 text-[10px] uppercase tracking-widest">
                  New Arrival
                </Badge>
              )}
              {product.bestSeller && (
                <Badge className="bg-[#C6B293] text-[#111111] rounded-full px-3 py-1 text-[10px] uppercase tracking-widest">
                  Best Seller
                </Badge>
              )}
              {hasDiscount && (
                <Badge className="bg-red-600 text-white rounded-full px-3 py-1 text-[10px] uppercase tracking-widest">
                  Save {discountPct}%
                </Badge>
              )}
            </div>
          </div>

          {images.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
              {images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={cn(
                    'aspect-[3/4] rounded-xl overflow-hidden border-2 bg-[#F5F5F3] transition-all',
                    activeImage === idx
                      ? 'border-[#111111]'
                      : 'border-transparent opacity-60 hover:opacity-100'
                  )}
                >
                  <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-8">
          <div className="space-y-3 pb-6 border-b border-[#F5F5F3]">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold uppercase tracking-[0.2em] text-[#9B8463]">
                {product.category}
                {product.collectionTag ? ` · ${product.collectionTag}` : ''}
              </span>
              <span className="font-mono text-[#292929]/60">
                SKU: {activeVariant?.sku || product.sku || 'N/A'}
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#111111]">
              {product.name}
            </h1>

            {reviews && reviews.length > 0 && (
              <div className="flex items-center gap-2 text-xs">
                <div className="flex items-center text-[#C6B293]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={cn('size-3.5', n <= Math.round(avgRating) && 'fill-current')}
                    />
                  ))}
                </div>
                <span className="font-semibold">{avgRating.toFixed(1)}</span>
                <span className="text-[#292929]/60">({reviews.length} reviews)</span>
              </div>
            )}

            <div className="flex items-baseline gap-3 pt-2">
              <span className="text-3xl font-bold text-[#111111]">
                {formatPHP(effectivePrice)}
              </span>
              {hasDiscount && (
                <span className="text-lg text-[#292929]/45 line-through">
                  {formatPHP(product.compareAtPrice)}
                </span>
              )}
            </div>
          </div>

          {colors.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold uppercase tracking-wider text-[#292929]">
                  Color: <span className="text-[#111111]">{selectedColor}</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {colors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={cn(
                      'px-4 py-2 rounded-full text-xs font-semibold border transition-all',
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

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#292929]">
                Select Size
              </span>
              <Dialog>
                <DialogTrigger asChild>
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9B8463] hover:text-[#111111] underline"
                  >
                    <Ruler className="size-3.5" /> Size Guide
                  </button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-lg bg-white">
                  <DialogHeader>
                    <DialogTitle className="text-base uppercase tracking-wider">
                      HadriCo Studio Size Guide
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                      Measurements are taken flat in centimeters (cm). Relaxed boxy studio fit.
                    </DialogDescription>
                  </DialogHeader>
                  <div className="overflow-x-auto pt-2">
                    <table className="w-full text-xs text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#111111]/15 bg-[#F5F5F3]">
                          <th className="p-2.5 font-bold">Size</th>
                          <th className="p-2.5 font-bold">Chest (cm)</th>
                          <th className="p-2.5 font-bold">Length (cm)</th>
                          <th className="p-2.5 font-bold">Waist (in)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {[
                          ['S', '54 cm', '69 cm', '28 – 29"'],
                          ['M', '57 cm', '72 cm', '30 – 31"'],
                          ['L', '60 cm', '75 cm', '32 – 33"'],
                          ['XL', '63 cm', '78 cm', '34 – 36"'],
                        ].map(([sz, ch, len, wst]) => (
                          <tr key={sz} className="border-b border-[#F5F5F3]">
                            <td className="p-2.5 font-semibold">{sz}</td>
                            <td className="p-2.5">{ch}</td>
                            <td className="p-2.5">{len}</td>
                            <td className="p-2.5">{wst}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {sizes.map((size) => {
                const matchedVariant = variants.find(
                  (v) => v.size === size && (!selectedColor || v.color === selectedColor)
                );
                const sizeStock = matchedVariant ? matchedVariant.stock : product.stock;
                return (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={cn(
                      'min-w-[52px] h-11 px-4 rounded-xl text-xs font-bold border transition-all',
                      selectedSize === size
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-white text-[#111111] border-[#111111]/15 hover:border-[#111111]',
                      sizeStock <= 0 && 'opacity-40 line-through'
                    )}
                  >
                    {size}
                  </button>
                );
              })}
            </div>

            <div className="text-xs font-medium">
              {availableStock <= 0 ? (
                <span className="text-red-600 font-semibold">
                  Out of stock in this size &amp; color combination
                </span>
              ) : availableStock <= lowThreshold ? (
                <span className="text-amber-700 font-semibold">
                  Low stock — Only {availableStock} left for {selectedSize} / {selectedColor}
                </span>
              ) : (
                <span className="text-emerald-700">
                  In stock — {availableStock} available for immediate dispatch
                </span>
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center border border-[#111111]/15 rounded-full h-12 px-1">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="size-10 flex items-center justify-center rounded-full hover:bg-[#F5F5F3]"
                >
                  <Minus className="size-4" />
                </button>
                <span className="w-10 text-center font-bold text-sm">{quantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))
                  }
                  disabled={quantity >= availableStock}
                  className="size-10 flex items-center justify-center rounded-full hover:bg-[#F5F5F3] disabled:opacity-30"
                >
                  <Plus className="size-4" />
                </button>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => toggleWishlist(product.id, product.name)}
                className="h-12 px-5 rounded-full border-[#111111]/15"
              >
                <Heart
                  className={cn(
                    'size-4 mr-2',
                    isWishlisted(product.id) && 'fill-current text-[#9B8463]'
                  )}
                />
                {isWishlisted(product.id) ? 'Saved' : 'Wishlist'}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Button
                type="button"
                disabled={availableStock <= 0}
                onClick={() => handleAddToCart(false)}
                className="h-13 rounded-full bg-[#111111] text-white hover:bg-[#292929] uppercase text-xs tracking-[0.2em] font-semibold"
              >
                <ShoppingBag className="size-4 mr-2" />
                {availableStock <= 0 ? 'Sold Out' : 'Add to Cart'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={availableStock <= 0}
                onClick={() => handleAddToCart(true)}
                className="h-13 rounded-full border-[#111111] text-[#111111] hover:bg-[#F5F5F3] uppercase text-xs tracking-[0.2em] font-semibold"
              >
                Buy Now
              </Button>
            </div>
          </div>

          <div className="space-y-4 pt-6 border-t border-[#F5F5F3]">
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-widest text-[#111111]">
                Garment Notes
              </h3>
              <p className="text-sm text-[#292929]/80 leading-relaxed">
                {product.description ||
                  'Designed by HadriCo Clothing Ph with premium fabrics and tailored contemporary proportions.'}
              </p>
            </div>

            {product.materialCare && (
              <div className="space-y-1">
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#111111]">
                  Material &amp; Care
                </h4>
                <p className="text-xs text-[#292929]/75">{product.materialCare}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="p-3.5 rounded-xl bg-[#F5F5F3] space-y-1">
                <ShieldCheck className="size-4 text-[#9B8463]" />
                <p className="text-xs font-semibold">Studio Verified Stock</p>
                <p className="text-[11px] text-[#292929]/65">Synced with Lipa flagship</p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#F5F5F3] space-y-1">
                <Truck className="size-4 text-[#9B8463]" />
                <p className="text-xs font-semibold">Nationwide Shipping</p>
                <p className="text-[11px] text-[#292929]/65">
                  Free over {formatPHP(settings.freeShippingThreshold)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <section className="mt-20 pt-16 border-t border-[#111111]/10 grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#9B8463]">
              Client Feedback
            </p>
            <h2 className="text-2xl font-bold tracking-tight mt-1">Reviews &amp; Ratings</h2>
            <p className="text-sm text-[#292929]/70 mt-1">
              {reviews && reviews.length > 0
                ? `${avgRating.toFixed(1)} out of 5 based on ${reviews.length} review(s)`
                : 'Be the first client to review this piece.'}
            </p>
          </div>

          <form
            onSubmit={handleSubmitReview}
            className="p-6 rounded-2xl bg-[#F5F5F3] space-y-4 border border-[#111111]/5"
          >
            <h3 className="text-xs font-bold uppercase tracking-widest">Write a Review</h3>
            <div className="space-y-1.5">
              <Label className="text-xs">Rating</Label>
              <div className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1"
                  >
                    <Star
                      className={cn(
                        'size-5',
                        star <= reviewRating
                          ? 'fill-[#C6B293] text-[#C6B293]'
                          : 'text-[#292929]/30'
                      )}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Title</Label>
              <Input
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Fit, fabric feel, sizing..."
                className="bg-white"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Your Experience</Label>
              <Textarea
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share how this garment fits and feels..."
                className="bg-white min-h-[90px]"
              />
            </div>
            {user ? (
              <Button
                type="submit"
                disabled={submittingReview}
                className="w-full rounded-full bg-[#111111] text-white hover:bg-[#292929]"
              >
                {submittingReview ? <Loader2 className="size-4 animate-spin" /> : 'Submit Review'}
              </Button>
            ) : (
              <Button asChild variant="outline" className="w-full rounded-full">
                <Link href={`/login?redirect=/products/${product.id}`}>
                  Sign In to Review
                </Link>
              </Button>
            )}
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          {reviews && reviews.length > 0 ? (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-6 rounded-2xl border border-[#111111]/10 bg-white space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{rev.customerName}</span>
                    <Badge variant="secondary" className="text-[10px]">
                      Verified
                    </Badge>
                  </div>
                  <span className="text-xs text-[#292929]/60">
                    {formatManilaDate(rev.createdAt)}
                  </span>
                </div>
                <div className="flex items-center text-[#C6B293]">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={cn('size-3.5', n <= rev.rating && 'fill-current')}
                    />
                  ))}
                </div>
                <p className="text-sm font-semibold text-[#111111]">{rev.title}</p>
                <p className="text-sm text-[#292929]/80 leading-relaxed">{rev.comment}</p>
              </div>
            ))
          ) : (
            <div className="p-12 rounded-2xl border border-dashed border-[#111111]/15 text-center text-sm text-[#292929]/60">
              No reviews yet for {product.name}.
            </div>
          )}
        </div>
      </section>

      {relatedProducts.length > 0 && (
        <section className="mt-20 pt-16 border-t border-[#111111]/10">
          <div className="flex items-end justify-between mb-8">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#9B8463]">
                Pair With
              </p>
              <h2 className="text-2xl font-bold tracking-tight mt-1">Related Pieces</h2>
            </div>
            <Link
              href={`/collections?category=${encodeURIComponent(product.category)}`}
              className="text-xs font-semibold uppercase tracking-widest underline"
            >
              View More
            </Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
            {relatedProducts.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                onQuickView={setQuickViewProduct}
              />
            ))}
          </div>
        </section>
      )}

      <QuickViewModal
        product={quickViewProduct}
        open={Boolean(quickViewProduct)}
        onOpenChange={(open) => !open && setQuickViewProduct(null)}
      />
    </main>
  );
}
