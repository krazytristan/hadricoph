'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Crosshair,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  LayoutTemplate,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminData } from '@/context/AdminDataContext';
import { AdminHomepageProvider, useAdminHomepageHero } from '@/context/HomepageContext';
import { StorefrontDataProvider } from '@/context/StorefrontDataContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import {
  deleteHomepageCampaignSlide,
  initializeHomepageCampaignsFromCatalog,
  reorderHomepageCampaigns,
  saveHomepageCampaignSlide,
  saveHomepageHeroSettings,
} from '@/lib/homepage-service';
import {
  HomepageCampaignSlide,
  HomepageHeroHotspot,
  HomepageHeroImage,
  HomepageHeroImageRole,
  HomepageHeroSettings,
  HomepageImageFocalPoint,
  LookbookPublishStatus,
} from '@/app/types';
import { DEFAULT_CATEGORIES, DEFAULT_HERO_STUDIO_BACKDROPS } from '@/lib/constants';
import { formatManilaDate, formatPHP } from '@/lib/format';
import { CinematicHeroSection } from '@/components/storefront/CinematicHeroSection';
import { MediaPickerDialog } from '@/components/lookbook/MediaPickerDialog';
import { LookbookHotspotPin } from '@/components/lookbook/LookbookHotspotPin';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const IMAGE_ROLES: HomepageHeroImageRole[] = [
  'Main Campaign',
  'Fashion Details',
  'Streetwear',
  'Collection Details',
  'Lifestyle',
  'Seasonal Campaign',
];

function createEmptySlide(nextOrder: number): Partial<HomepageCampaignSlide> {
  return {
    title: '',
    seasonLabel: 'Studio Archive · 2026 Capsule',
    headline: 'Defined by Style.',
    headlineAccent: 'Built for Everyday.',
    description:
      'Discover contemporary essentials, elevated silhouettes, and timeless pieces designed for everyday expression.',
    primaryCtaLabel: 'Shop Collection',
    primaryCtaHref: '/collections',
    secondaryCtaLabel: 'Explore Lookbook',
    secondaryCtaHref: '/lookbook',
    featuredCollection: '',
    backgroundImageUrl: DEFAULT_HERO_STUDIO_BACKDROPS[0].url,
    backgroundAlt: DEFAULT_HERO_STUDIO_BACKDROPS[0].alt,
    images: IMAGE_ROLES.map((role, idx) => ({
      id: `slot-${Date.now()}-${idx}`,
      roleLabel: role,
      url: '',
      alt: `HadriCo ${role}`,
      focalPoint: idx === 0 || idx === 2 || idx === 4 ? 'top' : 'center',
      href: '/collections',
      displayOrder: idx + 1,
    })),
    hotspots: [],
    status: 'Draft',
    scheduledAt: '',
    isEnabled: true,
    displayOrder: nextOrder,
  };
}

function AdminHomepageCmsInner() {
  const db = useFirestore();
  const { userEmail, role, permissions } = useStaffAccess();
  const { products, categories } = useAdminData();
  const {
    slides,
    heroSettings,
    mediaLibrary,
    isLoading,
    rulesPendingDeploy,
  } = useAdminHomepageHero();
  const { toast } = useToast();

  const [settingsForm, setSettingsForm] = useState<HomepageHeroSettings>(heroSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [slideForm, setSlideForm] = useState<Partial<HomepageCampaignSlide>>(
    () => createEmptySlide(1)
  );
  const [savingSlide, setSavingSlide] = useState(false);

  const [mediaSlotIdx, setMediaSlotIdx] = useState<number | 'background' | null>(null);
  const [previewSlides, setPreviewSlides] = useState<HomepageCampaignSlide[] | null>(null);
  const [activeHotspotIdx, setActiveHotspotIdx] = useState<number | null>(null);
  const hotspotCanvasRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSettingsForm(heroSettings);
  }, [heroSettings]);

  const categoryChoices = useMemo(() => {
    const active = categories.filter((c) => c.isActive !== false).map((c) => c.name);
    if (active.length > 0) return active;
    return DEFAULT_CATEGORIES.map((c) => c.name);
  }, [categories]);

  const productMap = useMemo(() => {
    const m = new Map<string, (typeof products)[number]>();
    products.forEach((p) => m.set(p.id, p));
    return m;
  }, [products]);

  const handleInitStarter = async () => {
    setSeeding(true);
    try {
      const res = await initializeHomepageCampaignsFromCatalog(
        db,
        products,
        userEmail,
        role
      );
      toast({
        title: 'Homepage Hero Campaigns Initialized',
        description: `Created ${res.slidesCreated} editable campaign slides linked to live catalog products.`,
      });
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Initialization Skipped',
        description: err instanceof Error ? err.message : 'Unable to initialize hero slides.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const openEditor = (slide?: HomepageCampaignSlide) => {
    if (slide) {
      const paddedImages: HomepageHeroImage[] = IMAGE_ROLES.map((roleLabel, idx) => {
        const existing = slide.images?.[idx];
        return (
          existing || {
            id: `slot-${Date.now()}-${idx}`,
            roleLabel,
            url: '',
            alt: `${slide.title} ${roleLabel}`,
            focalPoint: 'center',
            href: '/collections',
            displayOrder: idx + 1,
          }
        );
      });
      setSlideForm({
        ...slide,
        images: paddedImages,
        scheduledAt: slide.scheduledAt ? slide.scheduledAt.slice(0, 16) : '',
      });
      setActiveHotspotIdx(slide.hotspots?.length ? 0 : null);
    } else {
      setSlideForm(createEmptySlide(slides.length + 1));
      setActiveHotspotIdx(null);
    }
    setEditOpen(true);
  };

  const updateSlotImage = (slotIdx: number, patch: Partial<HomepageHeroImage>) => {
    setSlideForm((prev) => {
      const next = [...(prev.images || [])];
      next[slotIdx] = { ...next[slotIdx], ...patch };
      return { ...prev, images: next };
    });
  };

  const moveSlotImage = (slotIdx: number, delta: -1 | 1) => {
    const target = slotIdx + delta;
    const list = [...(slideForm.images || [])];
    if (target < 0 || target >= list.length) return;
    const tmpUrl = list[slotIdx].url;
    const tmpAlt = list[slotIdx].alt;
    const tmpFocal = list[slotIdx].focalPoint;
    const tmpHref = list[slotIdx].href;

    list[slotIdx] = {
      ...list[slotIdx],
      url: list[target].url,
      alt: list[target].alt,
      focalPoint: list[target].focalPoint,
      href: list[target].href,
    };
    list[target] = {
      ...list[target],
      url: tmpUrl,
      alt: tmpAlt,
      focalPoint: tmpFocal,
      href: tmpHref,
    };
    setSlideForm({ ...slideForm, images: list });
  };

  const handleHeroCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!hotspotCanvasRef.current) return;
    const rect = hotspotCanvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPercent = Math.min(
      96,
      Math.max(4, Number((((e.clientX - rect.left) / rect.width) * 100).toFixed(1)))
    );
    const yPercent = Math.min(
      96,
      Math.max(4, Number((((e.clientY - rect.top) / rect.height) * 100).toFixed(1)))
    );

    const existing = [...(slideForm.hotspots || [])];
    if (activeHotspotIdx !== null && existing[activeHotspotIdx]) {
      existing[activeHotspotIdx] = {
        ...existing[activeHotspotIdx],
        xPercent,
        yPercent,
      };
      setSlideForm({ ...slideForm, hotspots: existing });
    } else {
      const firstProd = products[0];
      const nextSpot: HomepageHeroHotspot = {
        id: `hero-spot-${Date.now()}`,
        imageIndex: 0,
        productId: firstProd?.id || '',
        xPercent,
        yPercent,
        pinStyle: 'pulse-dot',
        label: firstProd?.name || '',
      };
      existing.push(nextSpot);
      setSlideForm({ ...slideForm, hotspots: existing });
      setActiveHotspotIdx(existing.length - 1);
    }
  };

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedImages = (slideForm.images || []).filter((img) => img.url.trim());
    if (!slideForm.title?.trim() || !slideForm.headline?.trim() || cleanedImages.length === 0) {
      toast({
        variant: 'destructive',
        title: 'Required Information Missing',
        description: 'Campaign title, headline, and at least one photograph URL are required.',
      });
      return;
    }

    setSavingSlide(true);
    try {
      const scheduledIso =
        slideForm.status === 'Scheduled' && slideForm.scheduledAt
          ? new Date(slideForm.scheduledAt).toISOString()
          : null;

      await saveHomepageCampaignSlide(
        db,
        {
          ...slideForm,
          title: slideForm.title.trim(),
          headline: slideForm.headline.trim(),
          images: cleanedImages,
          scheduledAt: scheduledIso,
        },
        userEmail,
        role
      );

      toast({ title: 'Hero Campaign Saved' });
      setEditOpen(false);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Verify Firebase rules & permissions.',
      });
    } finally {
      setSavingSlide(false);
    }
  };

  const handleQuickToggle = async (
    slide: HomepageCampaignSlide,
    patch: Partial<HomepageCampaignSlide>,
    msg: string
  ) => {
    await saveHomepageCampaignSlide(db, { ...slide, ...patch }, userEmail, role);
    toast({ title: msg });
  };

  const handleMoveSlide = async (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await reorderHomepageCampaigns(db, copy, userEmail, role);
    toast({ title: 'Campaign Order Updated' });
  };

  const handleSaveHeroSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveHomepageHeroSettings(db, settingsForm, userEmail, role);
      toast({ title: 'Homepage Hero Playback Settings Saved' });
    } catch {
      toast({ variant: 'destructive', title: 'Could not save settings' });
    } finally {
      setSavingSettings(false);
    }
  };

  if (!permissions.canManageLookbook && !permissions.canManageSettings) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Admin or Manager privileges are required to edit Homepage Hero content.
      </div>
    );
  }

  const mainHeroImgUrl = slideForm.images?.[0]?.url || '';
  const draftHotspots = slideForm.hotspots || [];
  const selectedSpot =
    activeHotspotIdx !== null ? draftHotspots[activeHotspotIdx] || null : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2.5">
            <LayoutTemplate className="size-7 text-[#9B8463]" /> Homepage &amp; Hero Management
          </h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Manage multi-image hero campaign slides, photography focal points, CTA destinations &amp; interactive hotspots
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {slides.length === 0 && !rulesPendingDeploy && (
            <Button
              type="button"
              variant="outline"
              disabled={seeding}
              onClick={handleInitStarter}
              className="rounded-full bg-white text-xs"
            >
              {seeding ? (
                <Loader2 className="size-3.5 animate-spin mr-1.5" />
              ) : (
                <Sparkles className="size-3.5 mr-1.5 text-[#9B8463]" />
              )}
              Initialize 4 Hero Campaigns
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={() => setPreviewSlides(slides.length > 0 ? slides : null)}
            disabled={slides.length === 0}
            className="rounded-full bg-white text-xs"
          >
            <Eye className="size-3.5 mr-1.5" /> Preview Hero
          </Button>
          <Button
            asChild
            variant="outline"
            className="rounded-full bg-white text-xs"
          >
            <Link href="/" target="_blank">
              View Storefront <ExternalLink className="size-3.5 ml-1.5" />
            </Link>
          </Button>
          <Button
            type="button"
            onClick={() => openEditor()}
            className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
          >
            <Plus className="size-4 mr-2" /> Add Campaign Slide
          </Button>
        </div>
      </div>

      {rulesPendingDeploy && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="size-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Deploy Updated Firestore Security Rules</p>
            <p>
              To store custom homepage slides in Firestore, deploy{' '}
              <code className="px-1.5 py-0.5 rounded bg-amber-100 font-mono">
                firebase deploy --only firestore:rules
              </code>
              . Until then, the live storefront displays HADRICO&apos;s curated default campaigns enriched automatically with real inventory items.
            </p>
          </div>
        </div>
      )}

      <Tabs defaultValue="campaigns" className="space-y-5">
        <TabsList className="bg-white border border-[#111111]/10">
          <TabsTrigger value="campaigns" className="text-xs">
            Hero Campaign Slides ({slides.length})
          </TabsTrigger>
          <TabsTrigger value="settings" className="text-xs">
            Playback &amp; Parallax Config
          </TabsTrigger>
        </TabsList>

        <TabsContent value="campaigns" className="space-y-4">
          {isLoading ? (
            <TablePageSkeleton columns={5} rows={4} />
          ) : slides.length === 0 ? (
            <Card className="p-14 text-center bg-white border-[#111111]/10 space-y-3">
              <Sparkles className="size-8 mx-auto text-[#C6B293]" />
              <p className="text-sm font-semibold">No Custom Hero Campaigns Configured Yet</p>
              <p className="text-xs text-[#292929]/65 max-w-md mx-auto">
                Click &ldquo;Initialize 4 Hero Campaigns&rdquo; above to import the editorial templates into Firestore, or create a brand-new slide.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {slides.map((slide, idx) => (
                <Card key={slide.id} className="bg-white border-[#111111]/10 p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="flex flex-col pt-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveSlide(idx, -1)}
                          aria-label="Move slide up"
                          className="p-1 text-[#292929]/55 hover:text-[#111111] disabled:opacity-25"
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === slides.length - 1}
                          onClick={() => handleMoveSlide(idx, 1)}
                          aria-label="Move slide down"
                          className="p-1 text-[#292929]/55 hover:text-[#111111] disabled:opacity-25"
                        >
                          <ArrowDown className="size-3.5" />
                        </button>
                      </div>

                      <div className="flex gap-1.5 shrink-0">
                        {(slide.images || []).slice(0, 3).map((im, iIdx) => (
                          <div
                            key={im.id || iIdx}
                            className="w-12 h-16 rounded-lg overflow-hidden bg-[#F5F5F3] border border-[#111111]/10"
                          >
                            {im.url && (
                              <img src={im.url} alt="" className="w-full h-full object-cover" />
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="outline" className="font-mono text-[10px]">
                            Slide #{idx + 1}
                          </Badge>
                          <Badge
                            className={cn(
                              'text-[10px]',
                              slide.status === 'Published'
                                ? 'bg-emerald-100 text-emerald-800'
                                : slide.status === 'Scheduled'
                                  ? 'bg-sky-100 text-sky-800'
                                  : 'bg-amber-100 text-amber-800'
                            )}
                          >
                            {slide.status}
                          </Badge>
                          {!slide.isEnabled && (
                            <Badge variant="secondary" className="text-[10px]">
                              Disabled
                            </Badge>
                          )}
                          <span className="text-[10px] text-[#9B8463] font-semibold uppercase tracking-wider">
                            {slide.images?.length || 0}/6 frames · {slide.hotspots?.length || 0} hotspots
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-[#111111] truncate">
                          {slide.title} — {slide.headline} {slide.headlineAccent}
                        </h3>
                        <p className="text-xs text-[#292929]/65 truncate max-w-2xl">
                          {slide.description}
                        </p>
                        {slide.scheduledAt && slide.status === 'Scheduled' && (
                          <p className="text-[11px] text-sky-700">
                            Scheduled: {formatManilaDate(slide.scheduledAt)}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Switch
                        checked={slide.isEnabled}
                        onCheckedChange={(v) =>
                          handleQuickToggle(
                            slide,
                            { isEnabled: v },
                            v ? 'Slide Enabled' : 'Slide Disabled'
                          )
                        }
                        aria-label={`Enable ${slide.title}`}
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setPreviewSlides([slide])}
                        className="h-8 text-xs"
                      >
                        <Eye className="size-3.5 mr-1" /> Preview
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          handleQuickToggle(
                            slide,
                            { status: slide.status === 'Published' ? 'Draft' : 'Published' },
                            slide.status === 'Published' ? 'Moved to Draft' : 'Campaign Published'
                          )
                        }
                        className="h-8 text-xs"
                      >
                        {slide.status === 'Published' ? (
                          <EyeOff className="size-3.5 mr-1" />
                        ) : (
                          <Eye className="size-3.5 mr-1 text-emerald-700" />
                        )}
                        {slide.status === 'Published' ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => openEditor(slide)}
                        className="h-8 text-xs"
                      >
                        <Edit2 className="size-3.5 mr-1" /> Edit
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          if (!confirm(`Delete hero slide "${slide.title}"?`)) return;
                          await deleteHomepageCampaignSlide(db, slide, userEmail, role);
                          toast({ title: 'Slide Deleted' });
                        }}
                        className="size-8 text-red-600"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="settings">
          <Card className="bg-white border-[#111111]/10 max-w-3xl">
            <CardHeader>
              <CardTitle className="text-base">Global Hero Animation &amp; Interaction Settings</CardTitle>
              <CardDescription className="text-xs">
                Control campaign slider cadence, cursor depth parallax, hotspots, and scroll cue on the homepage.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveHeroSettings} className="space-y-5">
                <div className="space-y-1 max-w-xs">
                  <Label className="text-xs">Autoplay Interval (ms)</Label>
                  <Input
                    type="number"
                    min={3000}
                    step={500}
                    value={settingsForm.autoplayIntervalMs}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        autoplayIntervalMs: Number(e.target.value) || 7500,
                      })
                    }
                  />
                </div>

                <div className="flex flex-wrap gap-6 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <Switch
                      checked={settingsForm.autoplay}
                      onCheckedChange={(v) => setSettingsForm({ ...settingsForm, autoplay: v })}
                    />
                    Autoplay Campaign Switcher
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <Switch
                      checked={settingsForm.enableParallax}
                      onCheckedChange={(v) =>
                        setSettingsForm({ ...settingsForm, enableParallax: v })
                      }
                    />
                    Cursor-Follow Depth Parallax
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <Switch
                      checked={settingsForm.enableHotspots}
                      onCheckedChange={(v) =>
                        setSettingsForm({ ...settingsForm, enableHotspots: v })
                      }
                    />
                    Enable Shop-the-Campaign Hotspots
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <Switch
                      checked={settingsForm.showCampaignCounter}
                      onCheckedChange={(v) =>
                        setSettingsForm({ ...settingsForm, showCampaignCounter: v })
                      }
                    />
                    Show Campaign Counter (01 / 04)
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <Switch
                      checked={settingsForm.showScrollIndicator}
                      onCheckedChange={(v) =>
                        setSettingsForm({ ...settingsForm, showScrollIndicator: v })
                      }
                    />
                    Show Scroll Exploration Indicator
                  </label>
                </div>

                <Button type="submit" disabled={savingSettings} className="rounded-full bg-[#111111] text-white px-7 text-xs">
                  {savingSettings ? <Loader2 className="size-4 animate-spin mr-2" /> : <Save className="size-4 mr-2" />}
                  Save Hero Settings
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Create / Edit Campaign Slide Modal */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="sm:max-w-4xl bg-white max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{slideForm.id ? 'Edit Hero Campaign Slide' : 'Create Hero Campaign Slide'}</DialogTitle>
            <DialogDescription className="text-xs">
              Configure editorial typography, up to 6 layered campaign photographs, focal points, and Shop-the-Campaign hotspots.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveSlide} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Internal / Switcher Title *</Label>
                <Input
                  required
                  value={slideForm.title || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, title: e.target.value })}
                  placeholder="Signature Editorial · 01"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Season / Chapter Indicator</Label>
                <Input
                  value={slideForm.seasonLabel || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, seasonLabel: e.target.value })}
                  placeholder="Studio Archive · 2026 Capsule"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Primary Headline *</Label>
                <Input
                  required
                  value={slideForm.headline || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, headline: e.target.value })}
                  placeholder="Defined by Style."
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Italic Accent Headline</Label>
                <Input
                  value={slideForm.headlineAccent || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, headlineAccent: e.target.value })}
                  placeholder="Built for Everyday."
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Supporting Brand / Campaign Description</Label>
              <Textarea
                rows={2}
                value={slideForm.description || ''}
                onChange={(e) => setSlideForm({ ...slideForm, description: e.target.value })}
              />
            </div>

            {/* CTAs & Collection Link */}
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <div className="space-y-1 sm:col-span-1">
                <Label className="text-xs">Primary CTA Label</Label>
                <Input
                  value={slideForm.primaryCtaLabel || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, primaryCtaLabel: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-1">
                <Label className="text-xs">Primary URL</Label>
                <Input
                  value={slideForm.primaryCtaHref || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, primaryCtaHref: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-1">
                <Label className="text-xs">Secondary CTA</Label>
                <Input
                  value={slideForm.secondaryCtaLabel || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, secondaryCtaLabel: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-1">
                <Label className="text-xs">Secondary URL</Label>
                <Input
                  value={slideForm.secondaryCtaHref || ''}
                  onChange={(e) => setSlideForm({ ...slideForm, secondaryCtaHref: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-1">
                <Label className="text-xs">Featured Category</Label>
                <Select
                  value={slideForm.featuredCollection || '__any__'}
                  onValueChange={(v) =>
                    setSlideForm({ ...slideForm, featuredCollection: v === '__any__' ? '' : v })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__any__">All Catalog</SelectItem>
                    {categoryChoices.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Layer 1 Studio Campaign Backdrop */}
            <div className="space-y-3 rounded-xl border border-[#111111]/10 p-4 bg-[#F5F5F3]/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Label className="text-xs font-bold uppercase tracking-wider">
                  Layer 1 · Studio Campaign Backdrop
                </Label>
                <div className="flex flex-wrap gap-1.5">
                  {DEFAULT_HERO_STUDIO_BACKDROPS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        setSlideForm((prev) => ({
                          ...prev,
                          backgroundImageUrl: preset.url,
                          backgroundAlt: preset.alt,
                        }))
                      }
                      className={cn(
                        'px-2.5 py-1 rounded-full text-[10px] font-semibold border transition-colors',
                        slideForm.backgroundImageUrl === preset.url
                          ? 'bg-[#111111] text-white border-[#111111]'
                          : 'bg-white text-[#292929] border-[#111111]/15 hover:border-[#111111]/40'
                      )}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                <div className="md:col-span-3 aspect-video rounded-lg overflow-hidden bg-[#191919] border border-[#111111]/15">
                  {slideForm.backgroundImageUrl ? (
                    <img
                      src={slideForm.backgroundImageUrl}
                      alt={slideForm.backgroundAlt || 'Studio campaign backdrop'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[10px] text-white/50">
                      Auto Studio Default
                    </div>
                  )}
                </div>
                <div className="md:col-span-5 space-y-1">
                  <Label className="text-[11px]">Background Image URL</Label>
                  <div className="flex gap-1.5">
                    <Input
                      value={slideForm.backgroundImageUrl || ''}
                      onChange={(e) =>
                        setSlideForm({ ...slideForm, backgroundImageUrl: e.target.value })
                      }
                      placeholder="/images/hero/studio-plaster-1600.webp"
                      className="h-8 text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setMediaSlotIdx('background')}
                      className="h-8 px-2.5 shrink-0 text-xs"
                    >
                      <ImageIcon className="size-3.5" />
                    </Button>
                  </div>
                </div>
                <div className="md:col-span-4 space-y-1">
                  <Label className="text-[11px]">Background Alt Text</Label>
                  <Input
                    value={slideForm.backgroundAlt || ''}
                    onChange={(e) =>
                      setSlideForm({ ...slideForm, backgroundAlt: e.target.value })
                    }
                    placeholder="Minimalist architectural studio with soft window light"
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* 6 Multi-Image Composition Slots */}
            <div className="space-y-3 rounded-xl border border-[#111111]/10 p-4 bg-[#F5F5F3]/50">
              <Label className="text-xs font-bold uppercase tracking-wider">
                6-Image Campaign Composition (Upload / Reorder / Focal Point / Destination Link)
              </Label>
              <div className="space-y-3">
                {(slideForm.images || []).map((img, idx) => (
                  <div
                    key={img.id || idx}
                    className="p-3 rounded-xl bg-white border border-[#111111]/10 grid grid-cols-1 md:grid-cols-12 gap-3 items-center"
                  >
                    <div className="md:col-span-3 flex items-center gap-2.5">
                      <div className="flex flex-col shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveSlotImage(idx, -1)}
                          className="p-0.5 text-[#292929]/60 hover:text-[#111111] disabled:opacity-25"
                        >
                          <ArrowUp className="size-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === (slideForm.images?.length || 1) - 1}
                          onClick={() => moveSlotImage(idx, 1)}
                          className="p-0.5 text-[#292929]/60 hover:text-[#111111] disabled:opacity-25"
                        >
                          <ArrowDown className="size-3" />
                        </button>
                      </div>
                      <div className="size-12 rounded-lg overflow-hidden bg-[#F5F5F3] border shrink-0">
                        {img.url ? (
                          <img src={img.url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-[#292929]/40">
                            {idx + 1}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{img.roleLabel}</p>
                        <p className="text-[10px] text-[#292929]/60">Slot 0{idx + 1}</p>
                      </div>
                    </div>

                    <div className="md:col-span-5 flex gap-1.5">
                      <Input
                        value={img.url}
                        onChange={(e) => updateSlotImage(idx, { url: e.target.value })}
                        placeholder="Image URL..."
                        className="h-8 text-xs"
                      />
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setMediaSlotIdx(idx)}
                        className="h-8 px-2.5 shrink-0 text-xs"
                      >
                        <ImageIcon className="size-3.5" />
                      </Button>
                    </div>

                    <div className="md:col-span-2">
                      <Select
                        value={img.focalPoint || 'center'}
                        onValueChange={(v) =>
                          updateSlotImage(idx, { focalPoint: v as HomepageImageFocalPoint })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="top">Focal: Top</SelectItem>
                          <SelectItem value="center">Focal: Center</SelectItem>
                          <SelectItem value="bottom">Focal: Bottom</SelectItem>
                          <SelectItem value="left">Focal: Left</SelectItem>
                          <SelectItem value="right">Focal: Right</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="md:col-span-2">
                      <Input
                        value={img.href || ''}
                        onChange={(e) => updateSlotImage(idx, { href: e.target.value })}
                        placeholder="/collections"
                        className="h-8 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Direct Main Campaign Hotspot Configurator */}
            {mainHeroImgUrl && (
              <div className="rounded-xl border border-[#111111]/10 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    <Crosshair className="size-3.5 text-[#9B8463]" /> Main Campaign Hotspots ({draftHotspots.length})
                  </Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const prod = products[0];
                      const next = [
                        ...draftHotspots,
                        {
                          id: `hero-spot-${Date.now()}`,
                          imageIndex: 0,
                          productId: prod?.id || '',
                          xPercent: 50,
                          yPercent: 50,
                          pinStyle: 'pulse-dot' as const,
                          label: prod?.name || '',
                        },
                      ];
                      setSlideForm({ ...slideForm, hotspots: next });
                      setActiveHotspotIdx(next.length - 1);
                    }}
                    className="h-8 text-xs"
                  >
                    <Plus className="size-3.5 mr-1" /> Add Pin
                  </Button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className="md:col-span-5 bg-[#111111] rounded-xl p-3 flex justify-center">
                    <div
                      ref={hotspotCanvasRef}
                      onClick={handleHeroCanvasClick}
                      className="relative inline-block cursor-crosshair rounded-lg overflow-hidden"
                    >
                      <img
                        src={mainHeroImgUrl}
                        alt="Main Campaign Hotspot Canvas"
                        className="max-h-64 w-auto object-contain"
                      />
                      {draftHotspots.map((spot, idx) => {
                        const prod = productMap.get(spot.productId);
                        return (
                          <LookbookHotspotPin
                            key={spot.id}
                            xPercent={spot.xPercent}
                            yPercent={spot.yPercent}
                            index={idx}
                            pinStyle={spot.pinStyle}
                            label={spot.label || prod?.name}
                            isSelected={activeHotspotIdx === idx}
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveHotspotIdx(idx);
                            }}
                          />
                        );
                      })}
                    </div>
                  </div>

                  <div className="md:col-span-7 space-y-3">
                    {selectedSpot ? (
                      <div className="space-y-3 bg-[#F5F5F3] p-3.5 rounded-xl">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold">
                            Hotspot #{(activeHotspotIdx || 0) + 1} ({selectedSpot.xPercent}%,{' '}
                            {selectedSpot.yPercent}%)
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              const next = draftHotspots.filter((_, i) => i !== activeHotspotIdx);
                              setSlideForm({ ...slideForm, hotspots: next });
                              setActiveHotspotIdx(next.length > 0 ? 0 : null);
                            }}
                            className="h-7 text-xs text-red-600"
                          >
                            <Trash2 className="size-3.5 mr-1" /> Remove
                          </Button>
                        </div>

                        <div className="space-y-1">
                          <Label className="text-xs">Linked Catalog Product *</Label>
                          <Select
                            value={selectedSpot.productId}
                            onValueChange={(v) => {
                              const chosen = productMap.get(v);
                              const next = [...draftHotspots];
                              next[activeHotspotIdx!] = {
                                ...selectedSpot,
                                productId: v,
                                label: chosen?.name || selectedSpot.label,
                              };
                              setSlideForm({ ...slideForm, hotspots: next });
                            }}
                          >
                            <SelectTrigger className="bg-white text-xs">
                              <SelectValue placeholder="Choose product" />
                            </SelectTrigger>
                            <SelectContent>
                              {products.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  {p.name} · {formatPHP(p.price)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>

                        <p className="text-[11px] text-[#292929]/65">
                          Click anywhere on the campaign image to reposition the selected hotspot pin.
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-[#292929]/60 py-8 text-center border border-dashed rounded-xl">
                        Click on the Main Campaign image or press &ldquo;Add Pin&rdquo; to attach a shoppable product hotspot.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Status & Scheduling */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div className="space-y-1">
                <Label className="text-xs">Publication Status</Label>
                <Select
                  value={slideForm.status || 'Draft'}
                  onValueChange={(v) =>
                    setSlideForm({ ...slideForm, status: v as LookbookPublishStatus })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Draft">Draft (Hidden)</SelectItem>
                    <SelectItem value="Scheduled">Scheduled Release</SelectItem>
                    <SelectItem value="Published">Published (Live)</SelectItem>
                    <SelectItem value="Archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {slideForm.status === 'Scheduled' ? (
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Scheduled Publish Time</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={slideForm.scheduledAt || ''}
                    onChange={(e) => setSlideForm({ ...slideForm, scheduledAt: e.target.value })}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <Label className="text-xs">Display Order</Label>
                  <Input
                    type="number"
                    min={1}
                    value={slideForm.displayOrder || 1}
                    onChange={(e) =>
                      setSlideForm({ ...slideForm, displayOrder: Number(e.target.value) })
                    }
                  />
                </div>
              )}

              <label className="flex items-center gap-2 text-xs font-medium pb-2 cursor-pointer">
                <Switch
                  checked={slideForm.isEnabled !== false}
                  onCheckedChange={(v) => setSlideForm({ ...slideForm, isEnabled: v })}
                />
                Slide Enabled
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setPreviewSlides([
                    {
                      ...(slideForm as HomepageCampaignSlide),
                      id: slideForm.id || 'preview',
                      images: (slideForm.images || []).filter((i) => i.url.trim()),
                      hotspots: slideForm.hotspots || [],
                    },
                  ])
                }
              >
                <Eye className="size-4 mr-1.5" /> Preview Before Publishing
              </Button>
              <Button type="submit" disabled={savingSlide} className="bg-[#111111] text-white">
                {savingSlide ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                Save Hero Campaign
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Media Picker for Studio Backdrop or any of the 6 Hero Image Slots */}
      <MediaPickerDialog
        open={mediaSlotIdx !== null}
        onOpenChange={(o) => !o && setMediaSlotIdx(null)}
        mediaList={mediaLibrary}
        selectedUrl={
          mediaSlotIdx === 'background'
            ? slideForm.backgroundImageUrl
            : mediaSlotIdx !== null
              ? slideForm.images?.[mediaSlotIdx]?.url
              : undefined
        }
        onSelectUrl={(url) => {
          if (mediaSlotIdx === 'background') {
            setSlideForm((prev) => ({ ...prev, backgroundImageUrl: url }));
            setMediaSlotIdx(null);
          } else if (mediaSlotIdx !== null) {
            updateSlotImage(mediaSlotIdx, { url });
            setMediaSlotIdx(null);
          }
        }}
        title={
          mediaSlotIdx === 'background'
            ? 'Choose Studio Campaign Backdrop'
            : mediaSlotIdx !== null
              ? `Choose Photograph: ${slideForm.images?.[mediaSlotIdx]?.roleLabel}`
              : 'Choose Hero Image'
        }
      />

      {/* Live Preview Modal */}
      <Dialog open={Boolean(previewSlides)} onOpenChange={(o) => !o && setPreviewSlides(null)}>
        <DialogContent className="max-w-7xl w-[96vw] p-0 bg-[#111111] border-white/10 overflow-hidden max-h-[92vh] overflow-y-auto">
          <DialogHeader className="sr-only">
            <DialogTitle>Homepage Hero Live Preview</DialogTitle>
            <DialogDescription>Interactive preview of homepage hero campaign slide</DialogDescription>
          </DialogHeader>
          {previewSlides && (
            <StorefrontDataProvider>
              <CinematicHeroSection
                overrideSlides={previewSlides}
                overrideSettings={settingsForm}
                previewMode
              />
            </StorefrontDataProvider>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminHomepageCmsPage() {
  return (
    <AdminHomepageProvider>
      <AdminHomepageCmsInner />
    </AdminHomepageProvider>
  );
}
