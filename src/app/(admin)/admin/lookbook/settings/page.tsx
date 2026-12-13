'use client';

import React, { useEffect, useState } from 'react';
import { Image as ImageIcon, Loader2, Save } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { saveLookbookSettings } from '@/lib/lookbook-service';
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
  const { settings, campaigns, media } = useAdminLookbookData();
  const { toast } = useToast();

  const [form, setForm] = useState<LookbookDisplaySettings>(settings);
  const [saving, setSaving] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);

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
        <Button type="submit" disabled={saving} className="rounded-full bg-[#111111] text-white px-6 text-xs">
          {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : <Save className="size-4 mr-2" />}
          Save Display Settings
        </Button>
      </div>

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
            <Label className="text-xs">Season / Campaign Label</Label>
            <Input
              value={form.heroSeasonLabel}
              onChange={(e) => setForm({ ...form, heroSeasonLabel: e.target.value })}
            />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Editorial Subtitle</Label>
            <Textarea
              rows={2}
              value={form.heroSubtitle}
              onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">CTA Button Text</Label>
            <Input
              value={form.heroCtaLabel}
              onChange={(e) => setForm({ ...form, heroCtaLabel: e.target.value })}
            />
          </div>
          <div className="space-y-1">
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
