'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Crosshair,
  Edit2,
  Eye,
  GripVertical,
  Image as ImageIcon,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminData } from '@/context/AdminDataContext';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useDebounce } from '@/hooks/use-debounce';
import {
  deleteLookbookLook,
  formatLookNumber,
  reorderLookbookLooks,
  saveLookbookLook,
  slugifyText,
} from '@/lib/lookbook-service';
import {
  LookbookAspectRatio,
  LookbookLayoutType,
  LookbookLook,
  LookbookPublishStatus,
} from '@/app/types';
import { MediaPickerDialog } from '@/components/lookbook/MediaPickerDialog';
import { LookbookViewerModal } from '@/components/lookbook/LookbookViewerModal';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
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
import { formatPHP } from '@/lib/format';
import { getProductImages } from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

export default function AdminLookbookLooksPage() {
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { products } = useAdminData();
  const {
    looks,
    campaigns,
    collections,
    media,
    hotspots,
    lookProducts,
    isLoading,
  } = useAdminLookbookData();
  const { toast } = useToast();

  const [campaignFilter, setCampaignFilter] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);

  const [orderedLooks, setOrderedLooks] = useState<LookbookLook[]>([]);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [reordering, setReordering] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);

  const [form, setForm] = useState<Partial<LookbookLook>>({
    title: '',
    subtitle: '',
    description: '',
    stylistNotes: '',
    campaignId: '',
    collectionId: '',
    primaryImageUrl: '',
    images: [],
    layoutType: 'editorial',
    aspectRatio: '3/4',
    status: 'Draft',
    scheduledAt: '',
    isFeatured: false,
    isVisible: true,
    displayOrder: 1,
    lookNumber: 1,
  });
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [productSearch, setProductSearch] = useState('');

  useEffect(() => {
    setOrderedLooks(looks);
  }, [looks]);

  const filteredLooks = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return orderedLooks.filter((l) => {
      if (campaignFilter !== 'All' && l.campaignId !== campaignFilter) return false;
      if (!q) return true;
      return (
        l.title.toLowerCase().includes(q) ||
        (l.subtitle || '').toLowerCase().includes(q) ||
        (l.description || '').toLowerCase().includes(q)
      );
    });
  }, [orderedLooks, campaignFilter, debouncedSearch]);

  const catalogProductOptions = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, productSearch]);

  const openModal = (look?: LookbookLook) => {
    if (look) {
      setForm({
        ...look,
        images: Array.from(new Set([look.primaryImageUrl, ...(look.images || [])].filter(Boolean))),
        scheduledAt: look.scheduledAt ? look.scheduledAt.slice(0, 16) : '',
      });
      const existingLinks = lookProducts
        .filter((lp) => lp.lookId === look.id)
        .map((lp) => lp.productId);
      setSelectedProductIds(existingLinks);
    } else {
      setForm({
        title: '',
        subtitle: '',
        description: '',
        stylistNotes: '',
        campaignId: campaigns[0]?.id || '',
        collectionId: collections[0]?.id || '',
        primaryImageUrl: '',
        images: [],
        layoutType: 'editorial',
        aspectRatio: '3/4',
        status: 'Draft',
        scheduledAt: '',
        isFeatured: false,
        isVisible: true,
        displayOrder: orderedLooks.length + 1,
        lookNumber: orderedLooks.length + 1,
      });
      setSelectedProductIds([]);
    }
    setProductSearch('');
    setModalOpen(true);
  };

  const handleAddMediaUrl = (url: string) => {
    setForm((prev) => {
      const nextImages = Array.from(new Set([...(prev.images || []), url]));
      return {
        ...prev,
        primaryImageUrl: prev.primaryImageUrl || url,
        images: nextImages,
      };
    });
  };

  const handleRemoveImage = (url: string) => {
    setForm((prev) => {
      const remaining = (prev.images || []).filter((u) => u !== url);
      return {
        ...prev,
        images: remaining,
        primaryImageUrl:
          prev.primaryImageUrl === url ? remaining[0] || '' : prev.primaryImageUrl,
      };
    });
  };

  const toggleProductLink = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cover = form.primaryImageUrl || form.images?.[0] || '';
    if (!form.title?.trim() || !form.campaignId || !cover) {
      toast({
        variant: 'destructive',
        title: 'Missing Information',
        description: 'Look title, assigned campaign, and at least one photograph are required.',
      });
      return;
    }

    setSaving(true);
    try {
      const scheduledIso =
        form.status === 'Scheduled' && form.scheduledAt
          ? new Date(form.scheduledAt).toISOString()
          : null;

      await saveLookbookLook(
        db,
        {
          ...form,
          title: form.title.trim(),
          slug: form.slug || slugifyText(form.title),
          campaignId: form.campaignId,
          primaryImageUrl: cover,
          images: Array.from(new Set([cover, ...(form.images || [])])),
          scheduledAt: scheduledIso,
        },
        selectedProductIds,
        userEmail,
        role
      );

      toast({ title: 'Look Saved Successfully' });
      setModalOpen(false);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Check Firestore permissions and try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const persistOrder = async (nextList: LookbookLook[]) => {
    setOrderedLooks(nextList);
    setReordering(true);
    try {
      await reorderLookbookLooks(db, nextList, userEmail, role);
      toast({ title: 'Look Order Updated' });
    } catch {
      toast({ variant: 'destructive', title: 'Could not save order' });
    } finally {
      setReordering(false);
    }
  };

  const handleDropOnRow = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const fromIdx = orderedLooks.findIndex((l) => l.id === draggedId);
    const toIdx = orderedLooks.findIndex((l) => l.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;

    const copy = [...orderedLooks];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    setDraggedId(null);
    await persistOrder(copy);
  };

  const handleStepOrder = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= orderedLooks.length) return;
    const copy = [...orderedLooks];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIdx, 0, moved);
    await persistOrder(copy);
  };

  const handleDelete = async (look: LookbookLook) => {
    if (!confirm(`Delete "${look.title}" and its associated hotspots?`)) return;
    await deleteLookbookLook(db, look, userEmail, role);
    toast({ title: 'Look Deleted' });
  };

  const openLookPreview = (lookId: string) => {
    const idx = orderedLooks.findIndex((l) => l.id === lookId);
    setPreviewIndex(idx >= 0 ? idx : 0);
    setPreviewOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Editorial Looks &amp; Sequencing</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Compose multi-photo looks, drag rows to reorder display sequence, link real products, and preview before publishing
          </p>
        </div>
        <Button
          onClick={() => openModal()}
          disabled={campaigns.length === 0}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> Add Look
        </Button>
      </div>

      {campaigns.length === 0 && !isLoading && (
        <Card className="p-4 bg-amber-50 border-amber-200 text-xs text-amber-900">
          Create a Campaign first under{' '}
          <Link href="/admin/lookbook/campaigns" className="font-bold underline">
            Campaigns
          </Link>{' '}
          before creating individual editorial Looks.
        </Card>
      )}

      <Card className="p-4 bg-white border-[#111111]/10 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search looks by title or notes..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
        <Select value={campaignFilter} onValueChange={setCampaignFilter}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="All Campaigns" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Campaigns</SelectItem>
            {campaigns.map((c) => (
              <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Card>

      {isLoading ? (
        <TablePageSkeleton columns={6} rows={5} />
      ) : filteredLooks.length === 0 ? (
        <Card className="p-16 text-center bg-white border-[#111111]/10 text-xs text-[#292929]/60">
          <BookOpen className="size-10 mx-auto mb-3 opacity-30" />
          No editorial looks found.
        </Card>
      ) : (
        <Card className="bg-white border-[#111111]/10 divide-y divide-[#111111]/10 overflow-hidden">
          {filteredLooks.map((look) => {
            const globalIdx = orderedLooks.findIndex((o) => o.id === look.id);
            const camp = campaigns.find((c) => c.id === look.campaignId);
            const col = collections.find((c) => c.id === look.collectionId);
            const pinCount = hotspots.filter((h) => h.lookId === look.id).length;
            const outfitCount = lookProducts.filter((lp) => lp.lookId === look.id).length;
            const canDrag = campaignFilter === 'All' && !debouncedSearch.trim();

            return (
              <div
                key={look.id}
                draggable={canDrag}
                onDragStart={() => canDrag && setDraggedId(look.id)}
                onDragOver={(e) => canDrag && e.preventDefault()}
                onDrop={() => canDrag && handleDropOnRow(look.id)}
                className={cn(
                  'p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors',
                  draggedId === look.id ? 'bg-[#F5F5F3] opacity-60' : 'hover:bg-[#F5F5F3]/50'
                )}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {canDrag && (
                    <div className="flex items-center gap-1 shrink-0">
                      <GripVertical className="size-4 text-[#292929]/40 cursor-grab" />
                      <div className="flex flex-col">
                        <button
                          type="button"
                          disabled={reordering || globalIdx <= 0}
                          onClick={() => handleStepOrder(globalIdx, -1)}
                          aria-label="Move look up"
                          className="p-0.5 text-[#292929]/55 hover:text-[#111111] disabled:opacity-25"
                        >
                          <ArrowUp className="size-3" />
                        </button>
                        <button
                          type="button"
                          disabled={reordering || globalIdx >= orderedLooks.length - 1}
                          onClick={() => handleStepOrder(globalIdx, 1)}
                          aria-label="Move look down"
                          className="p-0.5 text-[#292929]/55 hover:text-[#111111] disabled:opacity-25"
                        >
                          <ArrowDown className="size-3" />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="size-16 rounded-xl overflow-hidden bg-[#F5F5F3] shrink-0 border border-[#111111]/10">
                    <img
                      src={look.primaryImageUrl}
                      alt={look.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="text-[10px] font-mono">
                        {formatLookNumber(look.lookNumber || globalIdx + 1)}
                      </Badge>
                      <Badge
                        className={cn(
                          'text-[10px]',
                          look.status === 'Published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        )}
                      >
                        {look.status}
                      </Badge>
                      {look.isFeatured && (
                        <Star className="size-3.5 fill-[#C6B293] text-[#C6B293]" />
                      )}
                      <span className="text-[10px] uppercase tracking-wider text-[#9B8463] font-semibold">
                        {look.layoutType} · {look.aspectRatio || '3/4'}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#111111] truncate">{look.title}</h3>
                    <p className="text-[11px] text-[#292929]/65 truncate">
                      {camp?.title || 'No campaign'}
                      {col ? ` · ${col.name}` : ''} · {look.images?.length || 1} photo(s) ·{' '}
                      {outfitCount} outfit product(s) · {pinCount} hotspot(s)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openLookPreview(look.id)}
                    className="h-8 text-xs bg-white"
                  >
                    <Eye className="size-3.5 mr-1.5" /> Preview
                  </Button>
                  <Button asChild size="sm" variant="outline" className="h-8 text-xs bg-white">
                    <Link href={`/admin/lookbook/hotspots?lookId=${look.id}`}>
                      <Crosshair className="size-3.5 mr-1.5" /> Hotspots ({pinCount})
                    </Link>
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openModal(look)}
                    className="h-8 text-xs bg-white"
                  >
                    <Edit2 className="size-3.5 mr-1.5" /> Edit
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    onClick={() => handleDelete(look)}
                    className="size-8 text-red-600"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Create / Edit Look Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-3xl bg-white max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Look' : 'Compose New Look'}</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Look Title *</Label>
                <Input
                  required
                  value={form.title || ''}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Quiet Structure · Silhouette 01"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Subtitle / Caption</Label>
                <Input
                  value={form.subtitle || ''}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                  placeholder="Heavyweight Monochrome Study"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Campaign *</Label>
                <Select
                  value={form.campaignId || ''}
                  onValueChange={(v) => setForm({ ...form, campaignId: v })}
                >
                  <SelectTrigger><SelectValue placeholder="Choose campaign" /></SelectTrigger>
                  <SelectContent>
                    {campaigns.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Collection Filter</Label>
                <Select
                  value={form.collectionId || '__none__'}
                  onValueChange={(v) =>
                    setForm({ ...form, collectionId: v === '__none__' ? '' : v })
                  }
                >
                  <SelectTrigger><SelectValue placeholder="Optional collection" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {collections.map((col) => (
                      <SelectItem key={col.id} value={col.id}>{col.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Multi-photo Frame Gallery */}
            <div className="space-y-2 rounded-xl border border-[#111111]/10 p-4 bg-[#F5F5F3]/50">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold uppercase tracking-wider">
                  Look Photographs ({form.images?.length || 0})
                </Label>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setMediaOpen(true)}
                  className="bg-white h-8 text-xs"
                >
                  <ImageIcon className="size-3.5 mr-1.5" /> Add Photo
                </Button>
              </div>

              {(!form.images || form.images.length === 0) ? (
                <p className="text-xs text-[#292929]/55 py-6 text-center border border-dashed rounded-lg bg-white">
                  Upload or pick one or more editorial photographs for this look.
                </p>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                  {form.images.map((src, idx) => {
                    const isPrimary = form.primaryImageUrl === src || (idx === 0 && !form.primaryImageUrl);
                    return (
                      <div
                        key={`${src}-${idx}`}
                        className={cn(
                          'relative aspect-[3/4] rounded-lg overflow-hidden border-2 bg-white group',
                          isPrimary ? 'border-[#111111]' : 'border-transparent'
                        )}
                      >
                        <img src={src} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(src)}
                          aria-label="Remove photo"
                          className="absolute top-1.5 right-1.5 size-6 rounded-full bg-black/75 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setForm({ ...form, primaryImageUrl: src })}
                          className={cn(
                            'absolute inset-x-1.5 bottom-1.5 py-1 rounded text-[10px] font-semibold text-center',
                            isPrimary
                              ? 'bg-[#111111] text-[#C6B293]'
                              : 'bg-white/90 text-[#111111] hover:bg-white'
                          )}
                        >
                          {isPrimary ? 'Cover Frame' : 'Set Cover'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Editorial Narrative</Label>
                <Textarea
                  rows={2}
                  value={form.description || ''}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Stylist Notes</Label>
                <Textarea
                  rows={2}
                  value={form.stylistNotes || ''}
                  onChange={(e) => setForm({ ...form, stylistNotes: e.target.value })}
                />
              </div>
            </div>

            {/* Connected Real Catalog Products for Shop the Look */}
            <div className="space-y-2.5 rounded-xl border border-[#111111]/10 p-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <Label className="text-xs font-bold uppercase tracking-wider">
                  Shop the Look · Connected Products ({selectedProductIds.length} selected)
                </Label>
                <Input
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Filter catalog products..."
                  className="sm:w-64 h-8 text-xs bg-[#F5F5F3] border-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                {catalogProductOptions.map((prod) => {
                  const checked = selectedProductIds.includes(prod.id);
                  const thumb = getProductImages(prod)[0];
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => toggleProductLink(prod.id)}
                      className={cn(
                        'flex items-center gap-2.5 p-2 rounded-lg border text-left transition-colors',
                        checked
                          ? 'border-[#111111] bg-[#F5F5F3]'
                          : 'border-[#111111]/10 bg-white hover:border-[#111111]/30'
                      )}
                    >
                      <div className="size-9 rounded overflow-hidden bg-[#F5F5F3] shrink-0">
                        {thumb && <img src={thumb} alt="" className="w-full h-full object-cover" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold truncate">{prod.name}</p>
                        <p className="text-[10px] text-[#292929]/60">
                          {formatPHP(prod.price)} · Stock: {prod.stock}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'size-5 rounded-full border flex items-center justify-center shrink-0',
                          checked
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'border-[#111111]/25'
                        )}
                      >
                        {checked && <Check className="size-3" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Gallery Layout</Label>
                <Select
                  value={form.layoutType || 'editorial'}
                  onValueChange={(v) => setForm({ ...form, layoutType: v as LookbookLayoutType })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="editorial">Editorial</SelectItem>
                    <SelectItem value="portrait">Portrait</SelectItem>
                    <SelectItem value="landscape">Landscape</SelectItem>
                    <SelectItem value="fullwidth">Full Width Banner</SelectItem>
                    <SelectItem value="asymmetrical">Asymmetrical Offset</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Aspect Ratio</Label>
                <Select
                  value={form.aspectRatio || '3/4'}
                  onValueChange={(v) => setForm({ ...form, aspectRatio: v as LookbookAspectRatio })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="3/4">3:4 Editorial</SelectItem>
                    <SelectItem value="4/5">4:5 Tall</SelectItem>
                    <SelectItem value="2/3">2:3 Runway</SelectItem>
                    <SelectItem value="16/9">16:9 Widescreen</SelectItem>
                    <SelectItem value="1/1">1:1 Square</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select
                  value={form.status || 'Draft'}
                  onValueChange={(v) => setForm({ ...form, status: v as LookbookPublishStatus })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Draft">Draft</SelectItem>
                    <SelectItem value="Scheduled">Scheduled</SelectItem>
                    <SelectItem value="Published">Published</SelectItem>
                    <SelectItem value="Archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Look #</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.lookNumber || 1}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      lookNumber: Number(e.target.value),
                      displayOrder: Number(e.target.value),
                    })
                  }
                />
              </div>
            </div>

            {form.status === 'Scheduled' && (
              <div className="space-y-1">
                <Label className="text-xs">Scheduled Publish Time</Label>
                <Input
                  type="datetime-local"
                  required
                  value={form.scheduledAt || ''}
                  onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                />
              </div>
            )}

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Switch
                  checked={Boolean(form.isFeatured)}
                  onCheckedChange={(v) => setForm({ ...form, isFeatured: v })}
                />
                Featured Look
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Switch
                  checked={form.isVisible !== false}
                  onCheckedChange={(v) => setForm({ ...form, isVisible: v })}
                />
                Publicly Visible When Published
              </label>
            </div>

            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full bg-[#111111] text-white">
                {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                Save Look
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        mediaList={media}
        onSelectUrl={handleAddMediaUrl}
        campaignId={form.campaignId}
        title="Add Photograph to Look"
      />

      <LookbookViewerModal
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        looks={orderedLooks}
        currentIndex={previewIndex}
        onSelectIndex={setPreviewIndex}
        campaigns={campaigns}
        collections={collections}
        hotspots={hotspots}
        lookProducts={lookProducts}
        products={products}
        isAdminPreview
      />
    </div>
  );
}
