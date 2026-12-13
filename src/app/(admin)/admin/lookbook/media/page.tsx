'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit2,
  Image as ImageIcon,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useDebounce } from '@/hooks/use-debounce';
import { processImageUpload } from '@/lib/image-utils';
import {
  deleteLookbookMedia,
  getMediaUsage,
  replaceLookbookMediaImage,
  saveLookbookMedia,
} from '@/lib/lookbook-service';
import { LookbookMedia } from '@/app/types';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useToast } from '@/hooks/use-toast';

const PAGE_SIZE = 16;

export default function AdminLookbookMediaPage() {
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { media, campaigns, collections, looks, settings, isLoading } = useAdminLookbookData();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [campaignFilter, setCampaignFilter] = useState('All');
  const [page, setPage] = useState(1);

  const [uploading, setUploading] = useState(false);
  const [uploadPct, setUploadPct] = useState(0);
  const [uploadStatus, setUploadStatus] = useState('');

  const [editing, setEditing] = useState<LookbookMedia | null>(null);
  const [tagsDraft, setTagsDraft] = useState('');
  const [savingMeta, setSavingMeta] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<{
    media: LookbookMedia;
    usages: ReturnType<typeof getMediaUsage>;
  } | null>(null);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return media.filter((m) => {
      if (campaignFilter !== 'All' && (m.campaignId || '') !== campaignFilter) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        (m.altText || '').toLowerCase().includes(q) ||
        (m.tags || []).some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [media, debouncedSearch, campaignFilter]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, campaignFilter]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setUploadStatus(`Optimizing ${i + 1} of ${files.length}: ${file.name}`);
        const processed = await processImageUpload(file, {
          maxDimension: 1440,
          quality: 0.82,
          onProgress: (p) => {
            const overall = Math.round(((i + p / 100) / files.length) * 100);
            setUploadPct(overall);
          },
        });
        await saveLookbookMedia(
          db,
          {
            title: file.name.replace(/\.[^.]+$/, ''),
            altText: file.name.replace(/\.[^.]+$/, ''),
            imageUrl: processed.dataUrl,
            width: processed.width,
            height: processed.height,
            sizeBytes: processed.sizeBytes,
            mimeType: processed.mimeType,
            campaignId: campaignFilter !== 'All' ? campaignFilter : '',
            tags: ['Studio Upload'],
          },
          userEmail,
          role
        );
      }
      toast({ title: `Uploaded ${files.length} Media Asset(s)` });
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Upload Failed',
        description: err instanceof Error ? err.message : 'Unable to upload asset.',
      });
    } finally {
      setUploading(false);
      setUploadPct(0);
      setUploadStatus('');
      e.target.value = '';
    }
  };

  const handleReplaceImage = async (target: LookbookMedia, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadStatus(`Replacing ${target.title}...`);
    try {
      const processed = await processImageUpload(file, {
        maxDimension: 1440,
        quality: 0.82,
        onProgress: setUploadPct,
      });
      await replaceLookbookMediaImage(
        db,
        target,
        {
          imageUrl: processed.dataUrl,
          width: processed.width,
          height: processed.height,
          sizeBytes: processed.sizeBytes,
          mimeType: processed.mimeType,
        },
        campaigns,
        collections,
        looks,
        userEmail,
        role
      );
      toast({
        title: 'Media Replaced & Synced',
        description: 'Linked campaigns, collections, and looks were updated automatically.',
      });
    } catch {
      toast({ variant: 'destructive', title: 'Replacement Failed' });
    } finally {
      setUploading(false);
      setUploadPct(0);
      setUploadStatus('');
      e.target.value = '';
    }
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    setSavingMeta(true);
    try {
      const parsedTags = tagsDraft
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      await saveLookbookMedia(
        db,
        { ...editing, tags: parsedTags },
        userEmail,
        role
      );
      toast({ title: 'Media Metadata Updated' });
      setEditing(null);
    } finally {
      setSavingMeta(false);
    }
  };

  const handleAttemptDelete = (item: LookbookMedia) => {
    const usages = getMediaUsage(item.imageUrl, campaigns, collections, looks, settings);
    setDeleteTarget({ media: item, usages });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.usages.length > 0) {
      toast({
        variant: 'destructive',
        title: 'Asset In Use',
        description: 'Detach this photograph from its active campaign, collection, or look first.',
      });
      return;
    }
    await deleteLookbookMedia(db, deleteTarget.media, userEmail, role);
    toast({ title: 'Media Asset Deleted' });
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Lookbook Media Library</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Upload, optimize, inspect resolution metadata, swap assets in-place, and guard against broken links
          </p>
        </div>

        <label className="inline-flex items-center justify-center rounded-full bg-[#111111] hover:bg-[#292929] text-white h-10 px-6 text-xs font-semibold cursor-pointer transition-colors">
          {uploading ? (
            <Loader2 className="size-4 animate-spin mr-2" />
          ) : (
            <Upload className="size-4 mr-2" />
          )}
          Upload Editorial Photos
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={uploading}
            onChange={handleMultiUpload}
            className="hidden"
          />
        </label>
      </div>

      {uploading && (
        <Card className="p-4 bg-white border-[#111111]/10 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium">
            <span>{uploadStatus || 'Uploading...'}</span>
            <span>{uploadPct}%</span>
          </div>
          <Progress value={uploadPct} />
        </Card>
      )}

      <Card className="p-4 bg-white border-[#111111]/10 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by title, alt text, or tag..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
        <Select value={campaignFilter} onValueChange={setCampaignFilter}>
          <SelectTrigger className="w-full sm:w-52">
            <SelectValue placeholder="Filter by campaign" />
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
        <TablePageSkeleton columns={4} rows={4} />
      ) : paginated.length === 0 ? (
        <Card className="p-16 text-center bg-white border-[#111111]/10 text-xs text-[#292929]/60">
          <ImageIcon className="size-10 mx-auto mb-3 opacity-30" />
          No media assets match your filter. Upload fashion imagery above.
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {paginated.map((item) => {
              const usages = getMediaUsage(item.imageUrl, campaigns, collections, looks, settings);
              return (
                <Card key={item.id} className="overflow-hidden bg-white border-[#111111]/10 flex flex-col">
                  <div className="relative aspect-[3/4] bg-[#F5F5F3] overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.altText || item.title}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-2.5 left-2.5 flex gap-1.5">
                      <Badge className="bg-black/75 text-white text-[10px] border-none">
                        {item.width || '—'}×{item.height || '—'}
                      </Badge>
                      {item.sizeBytes ? (
                        <Badge className="bg-white/90 text-[#111111] text-[10px] border-none">
                          {Math.round(item.sizeBytes / 1024)} KB
                        </Badge>
                      ) : null}
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-semibold text-sm truncate">{item.title}</p>
                      <p className="text-[11px] text-[#292929]/60">
                        {usages.length > 0
                          ? `Used in ${usages.length} placement(s)`
                          : 'Unused asset'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-2 border-t border-[#111111]/10">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(item);
                          setTagsDraft((item.tags || []).join(', '));
                        }}
                        className="h-8 text-xs px-2.5"
                      >
                        <Edit2 className="size-3.5 mr-1" /> Meta
                      </Button>

                      <label className="inline-flex items-center px-2.5 h-8 rounded-md text-xs font-medium hover:bg-[#F5F5F3] cursor-pointer">
                        <RefreshCw className="size-3.5 mr-1" /> Replace
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleReplaceImage(item, e)}
                        />
                      </label>

                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleAttemptDelete(item)}
                        className="size-8 text-red-600"
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="bg-white border-[#111111]/10 overflow-hidden">
            <PaginationControls
              page={page}
              pageSize={PAGE_SIZE}
              totalItems={filtered.length}
              onPageChange={setPage}
            />
          </Card>
        </div>
      )}

      {/* Edit Metadata Dialog */}
      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Edit Media Metadata</DialogTitle>
            <DialogDescription className="text-xs">
              Manage accessible alt text, tags, and campaign association.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleSaveMeta} className="space-y-4">
              <div className="space-y-1">
                <Label className="text-xs">Asset Title *</Label>
                <Input
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Alt Text</Label>
                <Input
                  value={editing.altText || ''}
                  onChange={(e) => setEditing({ ...editing, altText: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Tags (comma separated)</Label>
                <Input
                  value={tagsDraft}
                  onChange={(e) => setTagsDraft(e.target.value)}
                  placeholder="Campaign 01, Outerwear, Daylight"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Campaign</Label>
                <Select
                  value={editing.campaignId || '__none__'}
                  onValueChange={(v) =>
                    setEditing({ ...editing, campaignId: v === '__none__' ? '' : v })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Unassigned</SelectItem>
                    {campaigns.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <DialogFooter>
                <Button type="submit" disabled={savingMeta} className="w-full bg-[#111111] text-white">
                  {savingMeta ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                  Save Metadata
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Usage-Checked Delete Alert */}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              {deleteTarget && deleteTarget.usages.length > 0 ? (
                <AlertTriangle className="size-5 text-amber-600" />
              ) : (
                <Trash2 className="size-5 text-red-600" />
              )}
              {deleteTarget && deleteTarget.usages.length > 0
                ? 'Cannot Delete Active Media Asset'
                : 'Delete Media Asset?'}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="text-xs space-y-2 pt-1">
                {deleteTarget && deleteTarget.usages.length > 0 ? (
                  <>
                    <p>
                      &ldquo;{deleteTarget.media.title}&rdquo; is currently referenced by{' '}
                      <strong>{deleteTarget.usages.length}</strong> lookbook placement(s). Replace the image or remove it from those items before deleting:
                    </p>
                    <ul className="list-disc pl-5 space-y-1 text-[#111111]">
                      {deleteTarget.usages.map((u, idx) => (
                        <li key={idx}>
                          <span className="font-semibold">{u.type}:</span> {u.label}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p>
                    Remove &ldquo;{deleteTarget?.media.title}&rdquo; permanently from the Lookbook Media Library?
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Close</AlertDialogCancel>
            {deleteTarget && deleteTarget.usages.length === 0 && (
              <AlertDialogAction onClick={confirmDelete} className="bg-red-600 text-white">
                Confirm Delete
              </AlertDialogAction>
            )}
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
