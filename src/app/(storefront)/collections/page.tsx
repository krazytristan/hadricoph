'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Filter,
  Loader2,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Product } from '@/app/types';
import { ProductCard } from '@/components/storefront/ProductCard';
import { QuickViewModal } from '@/components/storefront/QuickViewModal';
import { ProductGridSkeleton } from '@/components/ui/page-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useStorefrontData } from '@/context/StorefrontDataContext';
import { useDebounce } from '@/hooks/use-debounce';
import { DEFAULT_CATEGORIES } from '@/lib/constants';
import {
  getProductVariants,
  getUniqueColors,
  getUniqueSizes,
} from '@/lib/product-utils';
import { cn } from '@/lib/utils';

type SortOption = 'newest' | 'popular' | 'bestseller' | 'price-low' | 'price-high';
type AvailabilityFilter = 'all' | 'in-stock' | 'on-sale';

const PAGE_SIZE = 12;

function CatalogContent() {
  const searchParams = useSearchParams();
  const {
    visibleProducts,
    categories: dbCategories,
    isProductsLoading,
  } = useStorefrontData();

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') || '');
  const debouncedSearch = useDebounce(searchQuery, 180);

  const [selectedCategory, setSelectedCategory] = useState<string>(
    searchParams.get('category') || 'All'
  );
  const [selectedSize, setSelectedSize] = useState<string>('All');
  const [selectedColor, setSelectedColor] = useState<string>('All');
  const [priceRange, setPriceRange] = useState<'all' | 'under-1000' | '1000-2000' | '2000-plus'>(
    'all'
  );
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [quickFilter, setQuickFilter] = useState<'all' | 'new' | 'bestseller' | 'sale'>('all');
  const [sort, setSort] = useState<SortOption>('newest');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const cat = searchParams.get('category');
    const q = searchParams.get('q');
    const filter = searchParams.get('filter');
    const sortParam = searchParams.get('sort') as SortOption | null;

    setSelectedCategory(cat || 'All');
    if (q !== null) setSearchQuery(q);
    if (filter === 'new' || filter === 'bestseller' || filter === 'sale') {
      setQuickFilter(filter);
      if (filter === 'sale') setAvailability('on-sale');
    } else {
      setQuickFilter('all');
    }
    if (sortParam && ['newest', 'popular', 'bestseller', 'price-low', 'price-high'].includes(sortParam)) {
      setSort(sortParam);
    }
  }, [searchParams]);

  const categoriesList = useMemo(() => {
    const active = dbCategories
      .filter((c) => c.isActive !== false)
      .map((c) => c.name);
    if (active.length > 0) return ['All', ...active];
    return ['All', ...DEFAULT_CATEGORIES.map((c) => c.name)];
  }, [dbCategories]);

  const allSizes = useMemo(() => {
    const set = new Set<string>();
    visibleProducts.forEach((p) => getUniqueSizes(p).forEach((s) => set.add(s)));
    return Array.from(set);
  }, [visibleProducts]);

  const allColors = useMemo(() => {
    const set = new Set<string>();
    visibleProducts.forEach((p) => getUniqueColors(p).forEach((c) => set.add(c)));
    return Array.from(set);
  }, [visibleProducts]);

  const filteredProducts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();

    const list = visibleProducts.filter((p) => {
      if (selectedCategory !== 'All' && p.category.toLowerCase() !== selectedCategory.toLowerCase()) {
        return false;
      }

      if (q) {
        const matchesText =
          p.name.toLowerCase().includes(q) ||
          (p.sku || '').toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        if (!matchesText) return false;
      }

      if (quickFilter === 'new' && !p.newArrival) return false;
      if (quickFilter === 'bestseller' && !p.bestSeller) return false;
      if (quickFilter === 'sale' && !(p.compareAtPrice && p.compareAtPrice > p.price)) return false;

      if (availability === 'in-stock' && p.stock <= 0) return false;
      if (availability === 'on-sale' && !(p.compareAtPrice && p.compareAtPrice > p.price)) {
        return false;
      }

      if (priceRange === 'under-1000' && p.price >= 1000) return false;
      if (priceRange === '1000-2000' && (p.price < 1000 || p.price > 2000)) return false;
      if (priceRange === '2000-plus' && p.price <= 2000) return false;

      if (selectedSize !== 'All') {
        const variants = getProductVariants(p);
        const hasSize =
          variants.some((v) => v.size === selectedSize && v.stock > 0) ||
          getUniqueSizes(p).includes(selectedSize);
        if (!hasSize) return false;
      }

      if (selectedColor !== 'All') {
        const colors = getUniqueColors(p);
        if (!colors.includes(selectedColor)) return false;
      }

      return true;
    });

    const sorted = [...list];
    if (sort === 'price-low') sorted.sort((a, b) => a.price - b.price);
    if (sort === 'price-high') sorted.sort((a, b) => b.price - a.price);
    if (sort === 'bestseller') {
      sorted.sort((a, b) => {
        const diff = (b.bestSeller ? 1 : 0) - (a.bestSeller ? 1 : 0);
        return diff !== 0 ? diff : (b.salesCount || 0) - (a.salesCount || 0);
      });
    }
    if (sort === 'popular') {
      sorted.sort((a, b) => {
        const scoreA = (a.trending ? 50 : 0) + (a.salesCount || 0);
        const scoreB = (b.trending ? 50 : 0) + (b.salesCount || 0);
        return scoreB - scoreA;
      });
    }
    if (sort === 'newest') {
      sorted.sort((a, b) => {
        const diff = (b.newArrival ? 1 : 0) - (a.newArrival ? 1 : 0);
        if (diff !== 0) return diff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      });
    }

    return sorted;
  }, [
    visibleProducts,
    selectedCategory,
    debouncedSearch,
    quickFilter,
    availability,
    priceRange,
    selectedSize,
    selectedColor,
    sort,
  ]);

  const paginatedProducts = filteredProducts.slice(0, visibleCount);
  const hasMore = visibleCount < filteredProducts.length;

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setSelectedSize('All');
    setSelectedColor('All');
    setPriceRange('all');
    setAvailability('all');
    setQuickFilter('all');
    setVisibleCount(PAGE_SIZE);
  };

  const activeFilterCount =
    (selectedCategory !== 'All' ? 1 : 0) +
    (selectedSize !== 'All' ? 1 : 0) +
    (selectedColor !== 'All' ? 1 : 0) +
    (priceRange !== 'all' ? 1 : 0) +
    (availability !== 'all' ? 1 : 0) +
    (quickFilter !== 'all' ? 1 : 0);

  const filterSidebarContent = (
    <div className="space-y-7">
      <div className="space-y-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#292929]">
          Collection Focus
        </h3>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'new', label: 'New Arrivals' },
            { id: 'bestseller', label: 'Best Sellers' },
            { id: 'sale', label: 'On Sale' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setQuickFilter(item.id as typeof quickFilter)}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-medium border transition-colors',
                quickFilter === item.id
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-[#292929] border-[#111111]/15 hover:border-[#111111]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#292929]">
          Price Range
        </h3>
        <div className="space-y-1.5">
          {[
            { id: 'all', label: 'All Prices' },
            { id: 'under-1000', label: 'Under ₱1,000' },
            { id: '1000-2000', label: '₱1,000 – ₱2,000' },
            { id: '2000-plus', label: 'Above ₱2,000' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPriceRange(opt.id as typeof priceRange)}
              className={cn(
                'w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                priceRange === opt.id
                  ? 'bg-[#111111] text-white'
                  : 'text-[#292929] hover:bg-[#F5F5F3]'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {allSizes.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#292929]">
            Size
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedSize('All')}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-semibold border',
                selectedSize === 'All'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white border-[#111111]/15'
              )}
            >
              All
            </button>
            {allSizes.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSelectedSize(sz)}
                className={cn(
                  'min-w-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold border',
                  selectedSize === sz
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white border-[#111111]/15 hover:border-[#111111]'
                )}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      )}

      {allColors.length > 0 && (
        <div className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#292929]">
            Color
          </h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedColor('All')}
              className={cn(
                'px-3 py-1.5 rounded-full text-xs font-medium border',
                selectedColor === 'All'
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white border-[#111111]/15'
              )}
            >
              All
            </button>
            {allColors.map((col) => (
              <button
                key={col}
                type="button"
                onClick={() => setSelectedColor(col)}
                className={cn(
                  'px-3 py-1.5 rounded-full text-xs font-medium border',
                  selectedColor === col
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white border-[#111111]/15 hover:border-[#111111]'
                )}
              >
                {col}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#292929]">
          Availability
        </h3>
        <div className="space-y-1.5">
          {[
            { id: 'all', label: 'Show All Pieces' },
            { id: 'in-stock', label: 'In Stock Only' },
            { id: 'on-sale', label: 'On Sale' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setAvailability(opt.id as AvailabilityFilter)}
              className={cn(
                'w-full text-left px-3 py-2 rounded-lg text-xs font-medium transition-colors',
                availability === opt.id
                  ? 'bg-[#111111] text-white'
                  : 'text-[#292929] hover:bg-[#F5F5F3]'
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {activeFilterCount > 0 && (
        <Button
          type="button"
          variant="outline"
          onClick={resetFilters}
          className="w-full rounded-full border-[#111111]/20 text-xs uppercase tracking-widest"
        >
          <X className="size-3.5 mr-2" /> Clear Filters ({activeFilterCount})
        </Button>
      )}
    </div>
  );

  return (
    <main className="flex-1 pt-16">
      <section className="bg-[#F5F5F3] border-b border-[#111111]/10 py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-[#9B8463]">
              HadriCo Studio Archive
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mt-2">
              {selectedCategory === 'All' ? 'Shop All Collections' : selectedCategory}
            </h1>
          </div>
          <p className="text-sm text-[#292929]/70 max-w-md">
            Real-time unified stock synchronized with our Lipa City boutique. Filter by size, color, or availability.
          </p>
        </div>
      </section>

      <section className="border-b border-[#111111]/10 bg-white sticky top-16 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pb-1 lg:pb-0">
            {categoriesList.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={cn(
                  'px-4 py-2 rounded-full text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-colors',
                  selectedCategory === cat
                    ? 'bg-[#111111] text-white'
                    : 'bg-[#F5F5F3] text-[#292929] hover:bg-[#111111]/10'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search pieces or SKU..."
                className="pl-10 h-10 bg-[#F5F5F3] border-none rounded-full text-sm"
              />
            </div>

            <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
              <SelectTrigger className="w-[180px] h-10 rounded-full bg-white border-[#111111]/15 text-xs font-medium">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Sort: Newest</SelectItem>
                <SelectItem value="popular">Sort: Popularity</SelectItem>
                <SelectItem value="bestseller">Sort: Best Selling</SelectItem>
                <SelectItem value="price-low">Price: Low to High</SelectItem>
                <SelectItem value="price-high">Price: High to Low</SelectItem>
              </SelectContent>
            </Select>

            <Sheet open={mobileFiltersOpen} onOpenChange={setMobileFiltersOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  className="lg:hidden h-10 rounded-full border-[#111111]/15 text-xs font-semibold"
                >
                  <SlidersHorizontal className="size-3.5 mr-2" />
                  Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-80 bg-white overflow-y-auto">
                <SheetHeader className="pb-4 border-b border-[#111111]/10 mb-6">
                  <SheetTitle className="text-sm uppercase tracking-widest">Filter Catalog</SheetTitle>
                </SheetHeader>
                {filterSidebarContent}
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-36 bg-white border border-[#111111]/10 rounded-2xl p-6">
              <div className="flex items-center justify-between pb-4 mb-5 border-b border-[#F5F5F3]">
                <span className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                  <Filter className="size-3.5 text-[#9B8463]" /> Filters
                </span>
                {activeFilterCount > 0 && (
                  <Badge className="bg-[#C6B293] text-[#111111] text-[10px]">
                    {activeFilterCount}
                  </Badge>
                )}
              </div>
              {filterSidebarContent}
            </div>
          </aside>

          <div className="lg:col-span-9 space-y-8">
            <div className="flex items-center justify-between text-xs text-[#292929]/70">
              <span>
                Showing <strong className="text-[#111111]">{paginatedProducts.length}</strong> of{' '}
                <strong className="text-[#111111]">{filteredProducts.length}</strong> items
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-semibold text-[#111111] underline"
                >
                  Reset all filters
                </button>
              )}
            </div>

            {isProductsLoading && visibleProducts.length === 0 ? (
              <ProductGridSkeleton count={6} />
            ) : paginatedProducts.length === 0 ? (
              <div className="py-24 rounded-2xl border border-dashed border-[#111111]/15 text-center space-y-4">
                <ShoppingBag className="size-10 mx-auto text-[#292929]/30" />
                <div className="space-y-1">
                  <p className="text-base font-semibold text-[#111111]">No matching products</p>
                  <p className="text-xs text-[#292929]/60">
                    Try clearing a filter or searching with different keywords.
                  </p>
                </div>
                <Button variant="outline" onClick={resetFilters} className="rounded-full">
                  Clear Filters
                </Button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-6 lg:gap-8">
                  {paginatedProducts.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onQuickView={setQuickViewProduct}
                    />
                  ))}
                </div>

                {hasMore && (
                  <div className="pt-6 text-center">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                      className="rounded-full h-11 px-10 border-[#111111] text-xs uppercase tracking-widest font-semibold"
                    >
                      Load More Pieces ({filteredProducts.length - visibleCount} remaining)
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      <QuickViewModal
        product={quickViewProduct}
        open={Boolean(quickViewProduct)}
        onOpenChange={(open) => !open && setQuickViewProduct(null)}
      />
    </main>
  );
}

export default function CollectionsPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-28 pb-20">
          <Loader2 className="size-6 animate-spin text-[#9B8463] mx-auto" />
        </div>
      }
    >
      <CatalogContent />
    </Suspense>
  );
}
