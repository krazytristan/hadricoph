'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, Shield, Sparkles } from 'lucide-react';
import { LookbookGalleryMode, Product } from '@/app/types';
import { useStorefrontData } from '@/context/StorefrontDataContext';
import { usePublicLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { LookbookHero } from '@/components/lookbook/LookbookHero';
import { LookbookEditorialGallery } from '@/components/lookbook/LookbookEditorialGallery';
import { LookbookViewerModal } from '@/components/lookbook/LookbookViewerModal';
import { ShopTheLookSection } from '@/components/lookbook/ShopTheLookSection';
import { ProductCard } from '@/components/storefront/ProductCard';
import { QuickViewModal } from '@/components/storefront/QuickViewModal';
import { ProductGridSkeleton } from '@/components/ui/page-skeletons';
import { Button } from '@/components/ui/button';

function StudioLookbookContent() {
  const searchParams = useSearchParams();
  const { visibleProducts, categories, isProductsLoading, isCategoriesLoading } = useStorefrontData();
  const {
    campaigns,
    collections,
    looks,
    hotspots,
    lookProducts,
    settings,
    isLoading,
  } = usePublicLookbookData();
  const { permissions } = useStaffAccess();

  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(
    searchParams.get('campaign') || 'all'
  );
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>(
    searchParams.get('collection') || 'all'
  );
  const [galleryMode, setGalleryMode] = useState<LookbookGalleryMode>(
    settings.galleryLayout || 'editorial-mix'
  );

  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  useEffect(() => {
    setGalleryMode(settings.galleryLayout || 'editorial-mix');
  }, [settings.galleryLayout]);

  const activeCampaign = useMemo(() => {
    if (selectedCampaignId !== 'all') {
      return campaigns.find((c) => c.id === selectedCampaignId) || null;
    }
    if (settings.featuredCampaignId) {
      const cfg = campaigns.find((c) => c.id === settings.featuredCampaignId);
      if (cfg) return cfg;
    }
    return campaigns.find((c) => c.isFeatured) || campaigns[0] || null;
  }, [selectedCampaignId, campaigns, settings.featuredCampaignId]);

  const filteredLooks = useMemo(() => {
    return looks.filter((look) => {
      if (selectedCampaignId !== 'all' && look.campaignId !== selectedCampaignId) {
        return false;
      }
      if (selectedCollectionId !== 'all' && look.collectionId !== selectedCollectionId) {
        return false;
      }
      return true;
    });
  }, [looks, selectedCampaignId, selectedCollectionId]);

  // Open deep-linked ?look=<lookId> automatically once looks load
  useEffect(() => {
    const deepLookId = searchParams.get('look');
    if (!deepLookId || filteredLooks.length === 0) return;
    const idx = filteredLooks.findIndex((l) => l.id === deepLookId);
    if (idx >= 0) {
      setViewerIndex(idx);
      setViewerOpen(true);
    }
  }, [searchParams, filteredLooks]);

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleOpenLook = (idx: number) => {
    setViewerIndex(idx);
    setViewerOpen(true);
  };

  const featuredLiveCatalog = useMemo(
    () => visibleProducts.slice(0, 8),
    [visibleProducts]
  );

  return (
    <div className="bg-white text-[#111111]">
      <LookbookHero
        settings={settings}
        campaigns={campaigns}
        collections={collections}
        looks={filteredLooks}
        hotspots={hotspots}
        categories={categories}
        products={visibleProducts}
        activeCampaign={selectedCampaignId === 'all' ? null : activeCampaign}
        onSelectCampaign={(id) => {
          setSelectedCampaignId(id);
          setSelectedCollectionId('all');
        }}
        onSelectCollectionFilter={(colId) => setSelectedCollectionId(colId)}
        onExploreClick={() => scrollToSection('lookbook-gallery')}
        onShopTheLookClick={() => scrollToSection('shop-the-look')}
        onQuickViewProduct={(product) => setQuickViewProduct(product)}
        onOpenLook={(lookId) => {
          const idx = filteredLooks.findIndex((l) => l.id === lookId);
          if (idx >= 0) {
            setViewerIndex(idx);
            setViewerOpen(true);
          }
        }}
        lookCount={filteredLooks.length}
        isLoading={isLoading || isProductsLoading || isCategoriesLoading}
      />

      {isLoading ? (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16">
          <ProductGridSkeleton count={6} />
        </div>
      ) : looks.length > 0 ? (
        <>
          <LookbookEditorialGallery
            looks={filteredLooks}
            campaigns={campaigns}
            collections={collections}
            hotspots={hotspots}
            lookProducts={lookProducts}
            products={visibleProducts}
            galleryMode={galleryMode}
            onChangeGalleryMode={setGalleryMode}
            selectedCollectionId={selectedCollectionId}
            onSelectCollection={setSelectedCollectionId}
            onOpenLook={handleOpenLook}
          />

          {settings.enableShopTheLook !== false && (
            <ShopTheLookSection
              looks={filteredLooks}
              collections={collections}
              hotspots={hotspots}
              lookProducts={lookProducts}
              products={visibleProducts}
              onOpenLook={handleOpenLook}
              onQuickViewProduct={setQuickViewProduct}
            />
          )}
        </>
      ) : (
        <section id="lookbook-gallery" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 py-16 sm:py-24 space-y-12">
          <div className="rounded-3xl border border-[#111111]/10 bg-[#F5F5F3] p-8 sm:p-12 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <p className="text-[11px] font-bold uppercase tracking-[0.26em] text-[#9B8463] flex items-center gap-2">
                <Sparkles className="size-3.5" /> Editorial Archive
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
                Live Studio Silhouettes
              </h2>
              <p className="text-xs sm:text-sm text-[#292929]/70 leading-relaxed">
                Explore active pieces from the HADRICO store inventory below while our next seasonal campaign shoot is staged for publication.
              </p>
            </div>
            <div className="flex flex-wrap gap-3 shrink-0">
              {permissions.canManageLookbook && (
                <Button asChild variant="outline" className="rounded-full bg-white text-xs">
                  <Link href="/admin/lookbook">
                    <Shield className="size-3.5 mr-1.5" /> Configure Studio Lookbook
                  </Link>
                </Button>
              )}
              <Button asChild className="rounded-full bg-[#111111] text-white text-xs px-6">
                <Link href="/collections">
                  Shop All Pieces <ArrowRight className="size-3.5 ml-1.5" />
                </Link>
              </Button>
            </div>
          </div>

          {isProductsLoading ? (
            <ProductGridSkeleton count={4} />
          ) : featuredLiveCatalog.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
              {featuredLiveCatalog.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-[#292929]/60 border border-dashed rounded-2xl">
              No published products in catalog yet.
            </div>
          )}
        </section>
      )}

      <LookbookViewerModal
        open={viewerOpen}
        onOpenChange={setViewerOpen}
        looks={filteredLooks}
        currentIndex={viewerIndex}
        onSelectIndex={setViewerIndex}
        campaigns={campaigns}
        collections={collections}
        hotspots={hotspots}
        lookProducts={lookProducts}
        products={visibleProducts}
        enableHotspots={settings.enableHotspots !== false}
        onQuickViewProduct={(prod) => setQuickViewProduct(prod)}
      />

      <QuickViewModal
        product={quickViewProduct}
        open={Boolean(quickViewProduct)}
        onOpenChange={(o) => !o && setQuickViewProduct(null)}
      />
    </div>
  );
}

export default function StudioLookbookPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-10 pt-28 pb-16">
          <ProductGridSkeleton count={6} />
        </div>
      }
    >
      <StudioLookbookContent />
    </Suspense>
  );
}
