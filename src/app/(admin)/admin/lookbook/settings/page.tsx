'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Loader2,
  Save,
  Sparkles,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminData } from '@/context/AdminDataContext';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { saveLookbookSettings } from '@/lib/lookbook-service';
import { formatPHP } from '@/lib/format';
import { getProductImages, isProductVisible } from '@/lib/product-utils';
import { cn } from '@/lib/utils';
import { HotspotPinStyle, LookbookDisplaySettings, LookbookGalleryMode } from '@/app/types';
import { MediaPickerDialog } from '@/components/lookbook/MediaPickerDialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

export default function AdminLookbookSettingsPage() {
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { categories, products } = useAdminData();
  const { settings, campaigns, media } = useAdminLookbookData();
  const { toast } = useToast();

  const [form, setForm] = useState<LookbookDisplaySettings>(settings);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);

  const visibleCatalog = useMemo(() => products.filter(isProductVisible), [products]);

  const orderedCategories = useMemo(() => {
    const active = [...categories].filter((c) => c.isActive !== false);
    const custom = form.heroCategoryOrder || [];
    return active.sort((a, b) => {
      const ia = custom.indexOf(a.id);
      const ib = custom.indexOf(b.id);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return (a.displayOrder ?? 999) - (b.displayOrder ?? 999);
    });
  }, [categories, form.heroCategoryOrder]);

  const handleMoveCategoryOrder = (index: number, delta: -1 | 1) => {
    const ids = orderedCategories.map((c) => c.id);
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= ids.length) return;
    const swapped = [...ids];
    const [picked] = swapped.splice(index, 1);
    swapped.splice(nextIndex, 0, picked);
    setForm((prev) => ({ ...prev, heroCategoryOrder: swapped }));
  };

  const toggleFeaturedHotspotProduct = (productId: string) => {
    setForm((prev) => {
      const current = prev.heroHotspotProductIds || [];
      if (current.includes(productId)) {
        return {
          ...prev,
          heroHotspotProductIds: current.filter((id) => id !== productId),
        };
      }
      if (current.length >= 4) {
        return {
          ...prev,
          heroHotspotProductIds: [...current.slice(1), productId],
        };
      }
      return {
        ...prev,
        heroHotspotProductIds: [...current, productId],
      };
    });
  };

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveLookbookSettings(db, form, userEmail, role);
      toast({
        title: 'Lookbook Display Settings Saved',
        description: 'Public Studio Lookbook presentation updated.',
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Check Firebase rules & admin permissions.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Lookbook Display Settings</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Configure hero campaign editorial copy, gallery grid composition, parallax motion &amp; hotspot styles
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button asChild variant="outline" className="rounded-full text-xs border-[#111111]/15">
            <Link href="/lookbook" target="_blank">
              <ExternalLink className="size-3.5 mr-1.5" /> Preview Public Lookbook
            </Link>
          </Button>
          <Button type="submit" disabled={saving} className="rounded-full bg-[#111111] text-white px-6 text-xs">
            {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : <Save className="size-4 mr-2" />}
            Save Display Settings
          </Button>
        </div>
      </div>

      {/* Live Compact Editorial Preview */}
      <Card className="bg-[#111111] text-[#F5F5F3] border-[#C6B293]/30 overflow-hidden">
        <CardContent className="p-5 sm:p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.24em] text-[#DFCBA8]">
              <Sparkles className="size-3" /> {form.heroSeasonLabel || 'Editorial Campaign'}
            </span>
            <h2 className="text-xl sm:text-2xl font-bold uppercase tracking-tight">
              {form.heroTitle || 'THE HADRICO LOOKBOOK'}
            </h2>
            <p className="text-xs sm:text-sm italic text-[#DFCBA8]">
              {form.heroTagline || 'Discover Your Style. Define Your Statement.'}
            </p>
            <p className="text-xs text-[#F5F5F3]/70 max-w-xl">
              {form.heroIntro || form.heroSubtitle}
            </p>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-2">
            <span className="rounded-full bg-[#F5F5F3] text-[#111111] px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em]">
              {form.heroCtaLabel || 'EXPLORE COLLECTION'}
            </span>
            <span className="text-[10px] text-white/50">
              {orderedCategories.length} Category Slides &middot; {(form.heroHotspotProductIds || []).length} Pinned Hero Products
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Hero Editorial Config */}
      <Card className="bg-white border-[#111111]/10">
        <CardHeader>
          <CardTitle className="text-base">Hero Landing Section</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <Label className="text-xs">Main Editorial Title</Label>
            <Input
              value={form.heroTitle}
              onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Supporting Tagline</Label>
            <Input
              value={form.heroTagline || ''}
              onChange={(e) => setForm({ ...form, heroTagline: e.target.value })}
              placeholder="Discover Your Style. Define Your Statement."
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Season / Campaign Label</Label>
            <Input
              value={form.heroSeasonLabel}
              onChange={(e) => setForm({ ...form, heroSeasonLabel: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">CTA Button Text</Label>
            <Input
              value={form.heroCtaLabel}
              onChange={(e) => setForm({ ...form, heroCtaLabel: e.target.value })}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Brand Introduction / Editorial Subtitle</Label>
            <Textarea
              rows={2}
              value={form.heroIntro ?? form.heroSubtitle}
              onChange={(e) =>
                setForm({
                  ...form,
                  heroIntro: e.target.value,
                  heroSubtitle: e.target.value,
                })
              }
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Featured Spotlight Campaign</Label>
            <Select
              value={form.featuredCampaignId || '__auto__'}
              onValueChange={(v) =>
                setForm({ ...form, featuredCampaignId: v === '__auto__' ? '' : v })
              }
            >
              <SelectTrigger>
                <SelectValue placeholder="Auto (Latest Featured Campaign)" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__auto__">Auto (Latest Featured Campaign)</SelectItem>
                {campaigns.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.title} ({c.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Hero Background Photograph</Label>
            <div className="flex gap-2">
              <Input
                value={form.heroImageUrl}
                onChange={(e) => setForm({ ...form, heroImageUrl: e.target.value })}
                placeholder="https://..."
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setMediaOpen(true)}
                className="shrink-0 text-xs"
              >
                <ImageIcon className="size-4 mr-1.5" /> Choose Media
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Gallery, Interactive Discovery & Motion */}
      <Card className="bg-white border-[#111111]/10">
        <CardHeader>
          <CardTitle className="text-base">Gallery Layout &amp; Interactive Features</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <Label className="text-xs">Default Gallery Composition</Label>
              <Select
                value={form.galleryLayout}
                onValueChange={(v) => setForm({ ...form, galleryLayout: v as LookbookGalleryMode })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="editorial-mix">Editorial Mix (Asymmetrical + Full)</SelectItem>
                  <SelectItem value="masonry">Masonry Columns</SelectItem>
                  <SelectItem value="clean-grid">Minimalist 3-Column Grid</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Default Hotspot Pin Style</Label>
              <Select
                value={form.defaultPinStyle}
                onValueChange={(v) => setForm({ ...form, defaultPinStyle: v as HotspotPinStyle })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="pulse-dot">Pulse Dot</SelectItem>
                  <SelectItem value="minimal-ring">Minimal Ring</SelectItem>
                  <SelectItem value="numbered">Numbered (1, 2, 3)</SelectItem>
                  <SelectItem value="plus">Editorial Plus (+)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Animation Timing Intensity</Label>
              <Select
                value={form.animationIntensity}
                onValueChange={(v) =>
                  setForm({
                    ...form,
                    animationIntensity: v as LookbookDisplaySettings['animationIntensity'],
                  })
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="editorial">Editorial (300–450ms Stagger)</SelectItem>
                  <SelectItem value="subtle">Subtle (150–250ms)</SelectItem>
                  <SelectItem value="minimal">Minimal</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-2">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Switch
                checked={form.showParallax}
                onCheckedChange={(v) => setForm({ ...form, showParallax: v })}
              />
              Subtle Hero Parallax Scroll
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Switch
                checked={form.showScrollIndicator}
                onCheckedChange={(v) => setForm({ ...form, showScrollIndicator: v })}
              />
              Animated Scroll Indicator
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Switch
                checked={form.enableHotspots}
                onCheckedChange={(v) => setForm({ ...form, enableHotspots: v })}
              />
              Enable Product Hotspots
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Switch
                checked={form.enableShopTheLook}
                onCheckedChange={(v) => setForm({ ...form, enableShopTheLook: v })}
              />
              Show Dedicated &ldquo;Shop the Look&rdquo; Section
            </label>
          </div>
        </CardContent>
      </Card>

      {/* Categorical Slider Order & Pinned Hero Products */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-white border-[#111111]/10">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Layers className="size-4 text-[#9B8463]" /> Category Slider Display Order
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {orderedCategories.length === 0 ? (
              <p className="text-xs text-[#292929]/60">No active categories found in Firestore.</p>
            ) : (
              orderedCategories.map((cat, idx) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#111111]/10 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] font-bold text-[#9B8463]">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="font-semibold text-[#111111] truncate">{cat.name}</span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={idx === 0}
                      onClick={() => handleMoveCategoryOrder(idx, -1)}
                      aria-label={`Move ${cat.name} up`}
                      className="size-7"
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={idx === orderedCategories.length - 1}
                      onClick={() => handleMoveCategoryOrder(idx, 1)}
                      aria-label={`Move ${cat.name} down`}
                      className="size-7"
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="bg-white border-[#111111]/10">
          <CardHeader>
            <CardTitle className="text-base">Featured Hero Hotspot Products (Up to 4)</CardTitle>
          </CardHeader>
          <CardContent>
            {visibleCatalog.length === 0 ? (
              <p className="text-xs text-[#292929]/60">No visible active products in catalog.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-y-auto pr-1">
                {visibleCatalog.map((prod) => {
                  const selected = (form.heroHotspotProductIds || []).includes(prod.id);
                  const thumb = getProductImages(prod)[0];
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => toggleFeaturedHotspotProduct(prod.id)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-xl border p-2 text-left transition-all',
                        selected
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#111111]/10 bg-white hover:border-[#111111]/40'
                      )}
                    >
                      <div className="size-9 shrink-0 overflow-hidden rounded-lg bg-[#F5F5F3]">
                        {thumb && (
                          <img src={thumb} alt={prod.name} className="h-full w-full object-cover" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{prod.name}</p>
                        <p
                          className={cn(
                            'text-[10px]',
                            selected ? 'text-[#DFCBA8]' : 'text-[#292929]/60'
                          )}
                        >
                          {formatPHP(prod.price)}
                        </p>
                      </div>
                      {selected && <Check className="size-3.5 shrink-0 text-[#DFCBA8]" />}
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <MediaPickerDialog
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        mediaList={media}
        selectedUrl={form.heroImageUrl}
        onSelectUrl={(url) => setForm({ ...form, heroImageUrl: url })}
        title="Select Lookbook Hero Banner"
      />
    </form>
  );
}
