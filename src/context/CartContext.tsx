'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useFirestore, useUser } from '@/firebase';
import { CartItem, Product, ProductVariant } from '@/app/types';
import { getProductVariants } from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';

const CART_STORAGE_KEY = 'hadrico_cart_v1';
const WISHLIST_STORAGE_KEY = 'hadrico_wishlist_v1';

interface AddToCartOptions {
  variant?: ProductVariant;
  size?: string;
  color?: string;
  quantity?: number;
  openDrawer?: boolean;
}

interface CartContextValue {
  items: CartItem[];
  wishlistIds: string[];
  itemCount: number;
  subtotal: number;
  isCartDrawerOpen: boolean;
  setIsCartDrawerOpen: (open: boolean) => void;
  addItem: (product: Product, options?: AddToCartOptions) => boolean;
  updateQuantity: (cartItemId: string, quantity: number) => void;
  removeItem: (cartItemId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string, productName?: string) => void;
  isWishlisted: (productId: string) => boolean;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  const [items, setItems] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [isHydrated, setIsHydrated] = useState(false);
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  // Hydrate from localStorage on mount
  useEffect(() => {
    try {
      const rawCart = localStorage.getItem(CART_STORAGE_KEY);
      if (rawCart) {
        const parsed = JSON.parse(rawCart);
        if (Array.isArray(parsed)) setItems(parsed);
      }
      const rawWish = localStorage.getItem(WISHLIST_STORAGE_KEY);
      if (rawWish) {
        const parsedWish = JSON.parse(rawWish);
        if (Array.isArray(parsedWish)) setWishlistIds(parsedWish);
      }
    } catch {
      // Ignore storage parse errors
    } finally {
      setIsHydrated(true);
    }
  }, []);

  // Merge & sync with Firestore when authenticated
  useEffect(() => {
    if (!isHydrated || !user?.uid) return;
    let active = true;

    async function syncUserCollections() {
      if (!user?.uid) return;
      try {
        const cartRef = doc(db, 'carts', user.uid);
        const cartSnap = await getDoc(cartRef);
        if (active && cartSnap.exists()) {
          const remoteItems = (cartSnap.data()?.items || []) as CartItem[];
          if (remoteItems.length > 0) {
            setItems((local) => {
              const merged = new Map<string, CartItem>();
              remoteItems.forEach((item) => merged.set(item.cartItemId, item));
              local.forEach((item) => {
                const prev = merged.get(item.cartItemId);
                if (prev) {
                  merged.set(item.cartItemId, {
                    ...item,
                    quantity: Math.min(item.stock || 99, Math.max(prev.quantity, item.quantity)),
                  });
                } else {
                  merged.set(item.cartItemId, item);
                }
              });
              return Array.from(merged.values());
            });
          }
        }

        const wishRef = doc(db, 'wishlists', user.uid);
        const wishSnap = await getDoc(wishRef);
        if (active && wishSnap.exists()) {
          const remoteWish = (wishSnap.data()?.items || []) as string[];
          if (remoteWish.length > 0) {
            setWishlistIds((local) => Array.from(new Set([...remoteWish, ...local])));
          }
        }
      } catch {
        // Ignore silent sync issues (e.g., offline)
      }
    }

    syncUserCollections();
    return () => {
      active = false;
    };
  }, [db, isHydrated, user?.uid]);

  // Persist cart changes
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
    if (user?.uid) {
      setDoc(
        doc(db, 'carts', user.uid),
        { items, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch(() => {});
    }
  }, [db, isHydrated, items, user?.uid]);

  // Persist wishlist changes
  useEffect(() => {
    if (!isHydrated) return;
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore quota errors
    }
    if (user?.uid) {
      setDoc(
        doc(db, 'wishlists', user.uid),
        { items: wishlistIds, updatedAt: new Date().toISOString() },
        { merge: true }
      ).catch(() => {});
    }
  }, [db, isHydrated, wishlistIds, user?.uid]);

  const addItem = useCallback(
    (product: Product, options?: AddToCartOptions): boolean => {
      const variants = getProductVariants(product);
      const chosenVariant =
        options?.variant ||
        variants.find(
          (v) =>
            (!options?.size || v.size === options.size) &&
            (!options?.color || v.color === options.color)
        ) ||
        variants[0];

      const size = options?.size || chosenVariant?.size || product.size || 'OS';
      const color = options?.color || chosenVariant?.color || product.color || 'Standard';
      const variantId = chosenVariant?.id || `default-${product.id}`;
      const availableStock = product.variants?.length ? chosenVariant?.stock ?? 0 : product.stock;
      const qtyToAdd = Math.max(1, options?.quantity || 1);

      if (availableStock <= 0) {
        toast({
          variant: 'destructive',
          title: 'Out of Stock',
          description: `${product.name} (${size} / ${color}) is currently sold out.`,
        });
        return false;
      }

      const cartItemId = `${product.id}__${variantId}`;
      let exceededStock = false;

      setItems((prev) => {
        const existing = prev.find((i) => i.cartItemId === cartItemId);
        if (existing) {
          const nextQty = existing.quantity + qtyToAdd;
          if (nextQty > availableStock) {
            exceededStock = true;
            return prev.map((i) =>
              i.cartItemId === cartItemId ? { ...i, quantity: availableStock, stock: availableStock } : i
            );
          }
          return prev.map((i) =>
            i.cartItemId === cartItemId ? { ...i, quantity: nextQty, stock: availableStock } : i
          );
        }

        const clampedQty = Math.min(qtyToAdd, availableStock);
        if (qtyToAdd > availableStock) exceededStock = true;

        const newItem: CartItem = {
          cartItemId,
          id: product.id,
          productId: product.id,
          variantId,
          selectedVariantId: variantId,
          name: product.name,
          sku: chosenVariant?.sku || product.sku,
          category: product.category,
          price: chosenVariant?.price ?? product.price,
          compareAtPrice: product.compareAtPrice,
          costPrice: chosenVariant?.costPrice ?? product.costPrice,
          stock: availableStock,
          size,
          color,
          imageUrl: product.imageUrl,
          quantity: clampedQty,
        };
        return [...prev, newItem];
      });

      if (exceededStock) {
        toast({
          title: 'Maximum Stock Reached',
          description: `Adjusted quantity to available stock (${availableStock}) for ${product.name}.`,
        });
      } else {
        toast({
          title: 'Added to Bag',
          description: `${product.name} (${size}${color ? ` · ${color}` : ''})`,
        });
      }

      if (options?.openDrawer !== false) {
        setIsCartDrawerOpen(true);
      }
      return true;
    },
    [toast]
  );

  const updateQuantity = useCallback((cartItemId: string, quantity: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.cartItemId !== cartItemId) return item;
          const clamped = Math.max(1, Math.min(quantity, item.stock || 99));
          return { ...item, quantity: clamped };
        })
    );
  }, []);

  const removeItem = useCallback((cartItemId: string) => {
    setItems((prev) => prev.filter((item) => item.cartItemId !== cartItemId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string, productName?: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        toast({
          title: exists ? 'Removed from Wishlist' : 'Saved to Wishlist',
          description: productName || 'Your wishlist has been updated.',
        });
        return next;
      });
    },
    [toast]
  );

  const isWishlisted = useCallback(
    (productId: string) => wishlistIds.includes(productId),
    [wishlistIds]
  );

  const itemCount = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    [items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      wishlistIds,
      itemCount,
      subtotal,
      isCartDrawerOpen,
      setIsCartDrawerOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      toggleWishlist,
      isWishlisted,
    }),
    [
      items,
      wishlistIds,
      itemCount,
      subtotal,
      isCartDrawerOpen,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      toggleWishlist,
      isWishlisted,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider.');
  }
  return ctx;
}
