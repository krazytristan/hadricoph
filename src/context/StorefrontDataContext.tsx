'use client';

import React, { createContext, useContext, useMemo } from 'react';
import { collection, orderBy, query, where } from 'firebase/firestore';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { Category, Discount, Product, Testimonial } from '@/app/types';
import { isProductVisible } from '@/lib/product-utils';

interface StorefrontDataContextValue {
  products: Product[];
  visibleProducts: Product[];
  categories: Category[];
  testimonials: Testimonial[];
  discounts: Discount[];
  isProductsLoading: boolean;
  isCategoriesLoading: boolean;
}

const StorefrontDataContext = createContext<StorefrontDataContextValue | undefined>(undefined);

export function StorefrontDataProvider({ children }: { children: React.ReactNode }) {
  const db = useFirestore();

  const productsQuery = useMemoFirebase(
    () =>
      query(
        collection(db, 'products'),
        where('isVisible', '==', true),
        where('status', '==', 'Active')
      ),
    [db]
  );
  const { data: rawProducts, isLoading: isProductsLoading } =
    useCollection<Product>(productsQuery);

  const categoriesQuery = useMemoFirebase(
    () => query(collection(db, 'categories'), orderBy('displayOrder', 'asc')),
    [db]
  );
  const { data: rawCategories, isLoading: isCategoriesLoading } =
    useCollection<Category>(categoriesQuery);

  const testimonialsQuery = useMemoFirebase(
    () => query(collection(db, 'testimonials'), orderBy('createdAt', 'desc')),
    [db]
  );
  const { data: rawTestimonials } = useCollection<Testimonial>(testimonialsQuery);

  const discountsQuery = useMemoFirebase(() => collection(db, 'discounts'), [db]);
  const { data: rawDiscounts } = useCollection<Discount>(discountsQuery);

  const value = useMemo<StorefrontDataContextValue>(() => {
    const products = rawProducts || [];
    return {
      products,
      visibleProducts: products.filter(isProductVisible),
      categories: rawCategories || [],
      testimonials: rawTestimonials || [],
      discounts: rawDiscounts || [],
      isProductsLoading,
      isCategoriesLoading,
    };
  }, [
    rawProducts,
    rawCategories,
    rawTestimonials,
    rawDiscounts,
    isProductsLoading,
    isCategoriesLoading,
  ]);

  return (
    <StorefrontDataContext.Provider value={value}>
      {children}
    </StorefrontDataContext.Provider>
  );
}

export function useOptionalStorefrontData() {
  return useContext(StorefrontDataContext);
}

export function useStorefrontData() {
  const ctx = useContext(StorefrontDataContext);
  if (!ctx) {
    throw new Error('useStorefrontData must be used inside StorefrontDataProvider.');
  }
  return ctx;
}
