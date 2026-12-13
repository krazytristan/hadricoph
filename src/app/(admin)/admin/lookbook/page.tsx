'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Crosshair,
  Eye,
  Image as ImageIcon,
  Layers,
  Loader2,
  Megaphone,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminData } from '@/context/AdminDataContext';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { initializeEditorialLookbookFromCatalog } from '@/lib/lookbook-service';
import { isProductVisible } from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { DashboardSkeleton } from '@/components/ui/page-skeletons';

export default function AdminLookbookOverviewPage() {
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { products } = useAdminData();
  const {
    campaigns,
    collections,
    looks,
    media,
    hotspots,
    lookProducts,
    isLoading,
    rulesPendingDeploy,
  } = useAdminLookbookData();
  const { toast } = useToast();

  const [seeding, setSeeding] = useState(false);

  const metrics = useMemo(() => {
    const publishedCampaigns = campaigns.filter((c) => c.status === 'Published').length;
    const scheduledCampaigns = campaigns.filter((c) => c.status === 'Scheduled').length;
    const publishedLooks = looks.filter((l) => l.status === 'Published').length;
    const activeHotspots = hotspots.filter((h) => h.isActive !== false).length;
    const uniqueLinkedProducts = new Set([
      ...hotspots.map((h) => h.productId),
      ...lookProducts.map((lp) => lp.productId),
    ]).size;

    const looksWithoutHotspots = looks.filter(
      (l) => !hotspots.some((h) => h.lookId === l.id && h.isActive !== false)
    );

    return {
      publishedCampaigns,
      scheduledCampaigns,
      publishedLooks,
      activeHotspots,
      uniqueLinkedProducts,
      looksWithoutHotspots,
    };
  }, [campaigns, looks, hotspots, lookProducts]);

  const handleSeedFromCatalog = async () => {
    setSeeding(true);
    try {
      const res = await initializeEditorialLookbookFromCatalog(db, products, userEmail, role);
      toast({
        title: 'Editorial Lookbook Initialized',
        description: `Created ${res.campaignsCreated} campaign, ${res.collectionsCreated} collections, ${res.looksCreated} looks, and ${res.hotspotsCreated} live product hotspots.`,
      });
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Initialization Skipped',
        description:
          err instanceof Error ? err.message : 'Unable to initialize editorial lookbook.',
      });
    } finally {
      setSeeding(false);
    }
  };

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const activeCatalogCount = products.filter(isProductVisible).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Studio Lookbook Overview</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Interactive editorial campaigns, look compositions, media assets &amp; shoppable catalog hotspots
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {campaigns.length === 0 && !rulesPendingDeploy && (
            <Button
              type="button"
              onClick={handleSeedFromCatalog}
              disabled={seeding || activeCatalogCount === 0}
              variant="outline"
              className="rounded-full bg-white text-xs border-[#111111]/20"
            >
              {seeding ? (
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
              ) : (
                <Sparkles className="size-3.5 mr-1.5 text-[#9B8463]" />
              )}
              Initialize Lookbook from Live Catalog ({activeCatalogCount} products)
            </Button>
          )}
          <Button asChild className="rounded-full bg-[#111111] text-white text-xs px-5">
            <Link href="/admin/lookbook/looks">Manage Looks</Link>
          </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <KpiCard label="Published Campaigns" value={metrics.publishedCampaigns} sub={`${campaigns.length} total`} />
        <KpiCard label="Scheduled" value={metrics.scheduledCampaigns} sub="Auto-publishes on time" />
        <KpiCard label="Published Looks" value={metrics.publishedLooks} sub={`${looks.length} total looks`} />
        <KpiCard label="Collections" value={collections.length} sub="Editorial filters" />
        <KpiCard label="Product Hotspots" value={metrics.activeHotspots} sub={`${metrics.uniqueLinkedProducts} SKUs linked`} />
        <KpiCard label="Media Assets" value={media.length} sub="Optimized frames" />
      </div>

      {/* Quick Module Shortcuts */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <ModuleCard
          icon={Megaphone}
          title="Campaigns"
          description="Create seasonal stories, schedule release dates, set cover hero art, and toggle featured visibility."
          href="/admin/lookbook/campaigns"
          badge={`${campaigns.length} campaigns`}
        />
        <ModuleCard
          icon={Layers}
          title="Collections"
          description="Curate interactive collection filters linked to your live storefront taxonomy."
          href="/admin/lookbook/collections"
          badge={`${collections.length} collections`}
        />
        <ModuleCard
          icon={BookOpen}
          title="Looks & Ordering"
          description="Compose multi-image fashion looks, link complete Shop-the-Look outfits, and drag-and-drop sequence."
          href="/admin/lookbook/looks"
          badge={`${looks.length} looks`}
        />
        <ModuleCard
          icon={Crosshair}
          title="Interactive Hotspot Editor"
          description="Click directly on editorial photographs to tag live HADRICO products at normalized screen-independent coordinates."
          href="/admin/lookbook/hotspots"
          badge={`${metrics.activeHotspots} pins`}
        />
        <ModuleCard
          icon={ImageIcon}
          title="Media Library"
          description="Upload and compress high-res campaign shots, inspect metadata, swap assets, and run deletion usage checks."
          href="/admin/lookbook/media"
          badge={`${media.length} images`}
        />
        <ModuleCard
          icon={SlidersHorizontal}
          title="Display Settings"
          description="Control parallax scroll, gallery masonry mode, pin styles, animation intensity, and Shop-the-Look visibility."
          href="/admin/lookbook/settings"
          badge="Global Config"
        />
      </div>

      {/* Editorial Readiness & Alerts */}
      <Card className="bg-white border-[#111111]/10">
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base">Editorial Readiness Check</CardTitle>
            <CardDescription className="text-xs">
              Verify every published look is linked to real inventory products before customers browse.
            </CardDescription>
          </div>
          <Button asChild variant="outline" size="sm" className="rounded-full text-xs">
            <Link href="/lookbook" target="_blank">
              <Eye className="size-3.5 mr-1.5" /> View Public Lookbook
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {looks.length === 0 ? (
            <p className="text-xs text-[#292929]/60 py-6 text-center border border-dashed rounded-xl">
              No looks created yet. Use &ldquo;Initialize Lookbook from Live Catalog&rdquo; above or create a campaign first.
            </p>
          ) : metrics.looksWithoutHotspots.length === 0 ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-medium">
              All {looks.length} lookbook look(s) have active product hotspots linked to live HADRICO inventory.
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-amber-800">
                {metrics.looksWithoutHotspots.length} look(s) have no active hotspots configured:
              </p>
              <div className="flex flex-wrap gap-2">
                {metrics.looksWithoutHotspots.map((l) => (
                  <Button key={l.id} asChild variant="outline" size="sm" className="h-8 text-xs">
                    <Link href={`/admin/lookbook/hotspots?lookId=${l.id}`}>
                      Tag Hotspots: {l.title} <ArrowRight className="size-3 ml-1.5" />
                    </Link>
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <Card className="bg-white border-[#111111]/10">
      <CardContent className="p-4">
        <p className="text-[11px] font-medium text-[#292929]/65">{label}</p>
        <p className="text-2xl font-bold text-[#111111] mt-1">{value}</p>
        <p className="text-[10px] text-[#9B8463] mt-0.5">{sub}</p>
      </CardContent>
    </Card>
  );
}

function ModuleCard({
  icon: Icon,
  title,
  description,
  href,
  badge,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  href: string;
  badge: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-[#111111]/10 bg-white p-5 flex flex-col justify-between gap-4 hover:border-[#111111] transition-all"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="size-10 rounded-xl bg-[#F5F5F3] text-[#111111] flex items-center justify-center group-hover:bg-[#111111] group-hover:text-[#C6B293] transition-colors">
            <Icon className="size-5" />
          </div>
          <Badge variant="outline" className="text-[10px]">
            {badge}
          </Badge>
        </div>
        <div>
          <h3 className="text-sm font-bold text-[#111111]">{title}</h3>
          <p className="text-xs text-[#292929]/65 mt-1 leading-relaxed">{description}</p>
        </div>
      </div>
      <span className="inline-flex items-center text-[11px] font-semibold uppercase tracking-widest text-[#111111] group-hover:text-[#9B8463]">
        Open Module <ArrowRight className="size-3.5 ml-1.5 transition-transform group-hover:translate-x-1" />
      </span>
    </Link>
  );
}
