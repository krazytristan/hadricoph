'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  Check,
  Edit2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminData } from '@/context/AdminDataContext';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { formatManilaDate, formatPHP } from '@/lib/format';
import { getProductImages, isProductVisible } from '@/lib/product-utils';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useDebounce } from '@/hooks/use-debounce';
import {
  deleteLookbookCampaign,
  saveLookbookCampaign,
  slugifyText,
} from '@/lib/lookbook-service';
import { LookbookCampaign, LookbookPublishStatus } from '@/app/types';
import { MediaPickerDialog } from '@/components/lookbook/MediaPickerDialog';
import { PaginationControls } from '@/components/ui/pagination-controls';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 15;

export default function AdminLookbookCampaignsPage() {
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { products } = useAdminData();
  const { campaigns, collections, looks, media, isLoading } = useAdminLookbookData();
  const { toast } = useToast();

  const visibleCatalog = useMemo(() => products.filter(isProductVisible), [products]);

  const toggleFeaturedProduct = (productId: string) => {
    setForm((prev) => {
      const current = prev.featuredProductIds || [];
      return {
        ...prev,
        featuredProductIds: current.includes(productId)
          ? current.filter((id) => id !== productId)
          : [...current, productId],
      };
    });
  };

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [statusFilter, setStatusFilter] = useState<'All' | LookbookPublishStatus>('All');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<LookbookCampaign | null>(null);

  const [form, setForm] = useState<Partial<LookbookCampaign>>({
    title: '',
    subtitle: '',
    description: '',
    season: '',
    collectionId: '',
    coverImageUrl: '',
    heroTagline: '',
    status: 'Draft',
    scheduledAt: '',
    isFeatured: false,
    isVisible: true,
    displayOrder: 1,
  });

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return campaigns.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        (c.season || '').toLowerCase().includes(q) ||
        (c.subtitle || '').toLowerCase().includes(q)
      );
    });
  }, [campaigns, debouncedSearch, statusFilter]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const openModal = (c?: LookbookCampaign) => {
    if (c) {
      setForm({
        ...c,
        featuredProductIds: c.featuredProductIds || [],
        scheduledAt: c.scheduledAt ? c.scheduledAt.slice(0, 16) : '',
      });
    } else {
      setForm({
        title: '',
        subtitle: '',
        description: '',
        season: '2026 Studio Capsule',
        collectionId: '',
        coverImageUrl: '',
        heroTagline: 'Photographed in Lipa City',
        featuredProductIds: [],
        status: 'Draft',
        scheduledAt: '',
        isFeatured: false,
        isVisible: true,
        displayOrder: campaigns.length + 1,
      });
    }
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title?.trim() || !form.coverImageUrl?.trim()) {
      toast({
        variant: 'destructive',
        title: 'Required Fields',
        description: 'Campaign title and cover image are required.',
      });
      return;
    }

    setSaving(true);
    try {
      const scheduledIso =
        form.status === 'Scheduled' && form.scheduledAt
          ? new Date(form.scheduledAt).toISOString()
          : null;

      await saveLookbookCampaign(
        db,
        {
          ...form,
          title: form.title.trim(),
          slug: form.slug || slugifyText(form.title),
          coverImageUrl: form.coverImageUrl.trim(),
          scheduledAt: scheduledIso,
        },
        userEmail,
        role
      );

      toast({ title: 'Campaign Saved' });
      setModalOpen(false);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Could not persist campaign to Firestore.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (c: LookbookCampaign, nextStatus: LookbookPublishStatus) => {
    await saveLookbookCampaign(
      db,
      { ...c, status: nextStatus },
      userEmail,
      role
    );
    toast({ title: `Campaign marked as ${nextStatus}` });
  };

  const handleConfirmDelete = async () => {
    if (!toDelete) return;
    await deleteLookbookCampaign(db, toDelete, userEmail, role);
    toast({ title: 'Campaign Deleted' });
    setToDelete(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Lookbook Campaigns</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Create seasonal editorials, upload campaign cover imagery, schedule releases, and toggle visibility
          </p>
        </div>
        <Button
          onClick={() => openModal()}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> New Campaign
        </Button>
      </div>

      <Card className="p-4 bg-white border-[#111111]/10 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search campaigns by title or season..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as 'All' | LookbookPublishStatus)}
        >
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Statuses</SelectItem>
            <SelectItem value="Published">Published</SelectItem>
            <SelectItem value="Scheduled">Scheduled</SelectItem>
            <SelectItem value="Draft">Draft</SelectItem>
            <SelectItem value="Archived">Archived</SelectItem>
          </SelectContent>
        </Select>
      </Card>

      {isLoading ? (
        <TablePageSkeleton columns={6} rows={5} />
      ) : (
        <Card className="bg-white border-[#111111]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#F5F5F3]">
                <TableRow>
                  <TableHead>Campaign</TableHead>
                  <TableHead>Season / Collection</TableHead>
                  <TableHead className="text-center">Looks</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Schedule / Published</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-xs text-[#292929]/60">
                      No campaigns found. Click &ldquo;New Campaign&rdquo; to publish your first editorial.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((c) => {
                    const lookCount = looks.filter((l) => l.campaignId === c.id).length;
                    const linkedCol = collections.find((col) => col.id === c.collectionId);
                    return (
                      <TableRow key={c.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="size-14 rounded-lg overflow-hidden bg-[#F5F5F3] shrink-0">
                              <img
                                src={c.coverImageUrl}
                                alt={c.title}
                                loading="lazy"
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="font-semibold text-sm flex items-center gap-1.5">
                                {c.title}
                                {c.isFeatured && (
                                  <Star className="size-3.5 fill-[#C6B293] text-[#C6B293]" />
                                )}
                              </p>
                              <p className="text-[11px] text-[#292929]/60 truncate max-w-xs">
                                {c.subtitle || c.description}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          <p className="font-medium">{c.season || '—'}</p>
                          {linkedCol && (
                            <p className="text-[11px] text-[#9B8463]">{linkedCol.name}</p>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline">{lookCount}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              'text-[10px]',
                              c.status === 'Published' && 'bg-emerald-100 text-emerald-800',
                              c.status === 'Scheduled' && 'bg-sky-100 text-sky-800',
                              c.status === 'Draft' && 'bg-amber-100 text-amber-800',
                              c.status === 'Archived' && 'bg-zinc-200 text-zinc-700'
                            )}
                          >
                            {c.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs text-[#292929]/70 whitespace-nowrap">
                          {c.status === 'Scheduled' && c.scheduledAt ? (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="size-3" /> {formatManilaDate(c.scheduledAt)}
                            </span>
                          ) : c.publishedAt ? (
                            formatManilaDate(c.publishedAt)
                          ) : (
                            'Unpublished'
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            {c.status !== 'Published' ? (
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Publish Campaign"
                                onClick={() => handleQuickStatus(c, 'Published')}
                                className="text-emerald-700"
                              >
                                <Eye className="size-4" />
                              </Button>
                            ) : (
                              <Button
                                variant="ghost"
                                size="icon"
                                title="Unpublish to Draft"
                                onClick={() => handleQuickStatus(c, 'Draft')}
                              >
                                <EyeOff className="size-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Edit Campaign"
                              onClick={() => openModal(c)}
                            >
                              <Edit2 className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Archive"
                              onClick={() => handleQuickStatus(c, 'Archived')}
                            >
                              <Archive className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Delete"
                              onClick={() => setToDelete(c)}
                              className="text-red-600"
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </Card>
      )}

      {/* Create / Edit Campaign Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-2xl bg-white max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Lookbook Campaign' : 'New Editorial Campaign'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Campaign Title *</Label>
                <Input
                  required
                  value={form.title || ''}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="Archive 01 · Quiet Form"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Season / Chapter</Label>
                <Input
                  value={form.season || ''}
                  onChange={(e) => setForm({ ...form, season: e.target.value })}
                  placeholder="2026 Studio Capsule"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Editorial Subtitle</Label>
                <Input
                  value={form.subtitle || ''}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Primary Collection</Label>
                <Select
                  value={form.collectionId || '__none__'}
                  onValueChange={(v) =>
                    setForm({ ...form, collectionId: v === '__none__' ? '' : v })
                  }
                >
                  <SelectTrigger><SelectValue placeholder="Optional Collection" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {collections.map((col) => (
                      <SelectItem key={col.id} value={col.id}>{col.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Cover Photograph *</Label>
              <div className="flex gap-2">
                <Input
                  required
                  value={form.coverImageUrl || ''}
                  onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
                  placeholder="https://... or choose from Media Library"
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setMediaOpen(true)}
                  className="shrink-0 text-xs"
                >
                  <ImageIcon className="size-4 mr-1.5" /> Library
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Campaign Narrative / Description</Label>
              <Textarea
                rows={3}
                value={form.description || ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            {visibleCatalog.length > 0 && (
              <div className="space-y-1.5">
                <Label className="text-xs">
                  Featured Campaign Garments ({(form.featuredProductIds || []).length} selected)
                </Label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto rounded-xl border border-[#111111]/10 p-2">
                  {visibleCatalog.map((prod) => {
                    const checked = (form.featuredProductIds || []).includes(prod.id);
                    const thumb = getProductImages(prod)[0];
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => toggleFeaturedProduct(prod.id)}
                        className={cn(
                          'flex items-center gap-2 rounded-lg border p-2 text-left text-xs transition-colors',
                          checked
                            ? 'border-[#111111] bg-[#111111] text-white'
                            : 'border-[#111111]/10 bg-white hover:border-[#111111]/35'
                        )}
                      >
                        <div className="size-8 shrink-0 overflow-hidden rounded bg-[#F5F5F3]">
                          {thumb && (
                            <img src={thumb} alt={prod.name} className="h-full w-full object-cover" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold">{prod.name}</p>
                          <p className={cn('text-[10px]', checked ? 'text-[#DFCBA8]' : 'text-[#292929]/60')}>
                            {formatPHP(prod.price)}
                          </p>
                        </div>
                        {checked && <Check className="size-3.5 shrink-0 text-[#DFCBA8]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Publication Status</Label>
                <Select
                  value={form.status || 'Draft'}
                  onValueChange={(v) => setForm({ ...form, status: v as LookbookPublishStatus })}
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

              {form.status === 'Scheduled' ? (
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-xs">Scheduled Publish Date &amp; Time</Label>
                  <Input
                    type="datetime-local"
                    required
                    value={form.scheduledAt || ''}
                    onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })}
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <Label className="text-xs">Display Order</Label>
                  <Input
                    type="number"
                    min="1"
                    value={form.displayOrder || 1}
                    onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-6 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Switch
                  checked={Boolean(form.isFeatured)}
                  onCheckedChange={(v) => setForm({ ...form, isFeatured: v })}
                />
                Feature in Hero Spotlight
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Switch
                  checked={form.isVisible !== false}
                  onCheckedChange={(v) => setForm({ ...form, isVisible: v })}
                />
                Visible on Public Storefront
              </label>
            </div>

            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full bg-[#111111] text-white">
                {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                Save Campaign
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <MediaPickerDialog
        open={mediaOpen}
        onOpenChange={setMediaOpen}
        mediaList={media}
        selectedUrl={form.coverImageUrl}
        onSelectUrl={(url) => setForm({ ...form, coverImageUrl: url })}
        title="Campaign Cover Photography"
      />

      <AlertDialog open={Boolean(toDelete)} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete &ldquo;{toDelete?.title}&rdquo; from Firestore? Existing looks will retain their references until reassigned.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDelete} className="bg-red-600 text-white">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
