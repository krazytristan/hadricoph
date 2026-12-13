'use client';

import React, { useMemo, useState } from 'react';
import { Edit2, Image as ImageIcon, Layers, Loader2, Plus, Trash2 } from 'lucide-react';
import { useFirestore } from '@/firebase';
import { useAdminData } from '@/context/AdminDataContext';
import { useAdminLookbookData } from '@/context/LookbookContext';
import { useStaffAccess } from '@/hooks/use-staff-access';
import {
  deleteLookbookCollection,
  saveLookbookCollection,
  slugifyText,
} from '@/lib/lookbook-service';
import { LookbookCollection } from '@/app/types';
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

const PAGE_SIZE = 15;

export default function AdminLookbookCollectionsPage() {
  const db = useFirestore();
  const { userEmail, role } = useStaffAccess();
  const { categories } = useAdminData();
  const { collections, looks, media, isLoading } = useAdminLookbookData();
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState<Partial<LookbookCollection>>({
    name: '',
    description: '',
    coverImageUrl: '',
    categoryId: '',
    filterTag: '',
    status: 'Published',
    isFeatured: false,
    isVisible: true,
    displayOrder: 1,
  });

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return collections.slice(start, start + PAGE_SIZE);
  }, [collections, page]);

  const openModal = (col?: LookbookCollection) => {
    if (col) {
      setForm(col);
    } else {
      setForm({
        name: '',
        description: '',
        coverImageUrl: '',
        categoryId: '',
        filterTag: '',
        status: 'Published',
        isFeatured: false,
        isVisible: true,
        displayOrder: collections.length + 1,
      });
    }
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim()) return;
    setSaving(true);
    try {
      await saveLookbookCollection(
        db,
        {
          ...form,
          name: form.name.trim(),
          slug: form.slug || slugifyText(form.name),
          filterTag: form.filterTag?.trim() || form.name.trim(),
        },
        userEmail,
        role
      );
      toast({ title: 'Collection Saved' });
      setOpen(false);
    } catch {
      toast({
        variant: 'destructive',
        title: 'Save Failed',
        description: 'Could not save collection.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (col: LookbookCollection) => {
    if (!confirm(`Delete collection "${col.name}"?`)) return;
    await deleteLookbookCollection(db, col, userEmail, role);
    toast({ title: 'Collection Deleted' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Editorial Collections</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Curate public collection filters connected to catalog categories and lookbook chapters
          </p>
        </div>
        <Button
          onClick={() => openModal()}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> New Collection
        </Button>
      </div>

      {isLoading ? (
        <TablePageSkeleton columns={6} rows={5} />
      ) : (
        <Card className="bg-white border-[#111111]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#F5F5F3]">
                <TableRow>
                  <TableHead>Collection</TableHead>
                  <TableHead>Catalog Link</TableHead>
                  <TableHead className="text-center">Looks</TableHead>
                  <TableHead className="text-center">Order</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-12 text-xs text-[#292929]/60">
                      <Layers className="size-8 mx-auto mb-2 opacity-30" />
                      No lookbook collections created yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((col) => {
                    const lookCount = looks.filter((l) => l.collectionId === col.id).length;
                    const storeCat = categories.find((c) => c.id === col.categoryId);
                    return (
                      <TableRow key={col.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            {col.coverImageUrl ? (
                              <img
                                src={col.coverImageUrl}
                                alt={col.name}
                                className="size-10 rounded-lg object-cover bg-[#F5F5F3]"
                              />
                            ) : (
                              <div className="size-10 rounded-lg bg-[#F5F5F3] flex items-center justify-center">
                                <Layers className="size-4 text-[#9B8463]" />
                              </div>
                            )}
                            <div>
                              <p className="font-semibold text-sm">{col.name}</p>
                              <p className="text-[11px] text-[#292929]/60 truncate max-w-xs">
                                {col.description || col.slug}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-xs">
                          {storeCat ? (
                            <Badge variant="outline">{storeCat.name}</Badge>
                          ) : (
                            <span className="text-[#292929]/50">Editorial Only</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline">{lookCount}</Badge>
                        </TableCell>
                        <TableCell className="text-center text-xs font-mono">
                          #{col.displayOrder}
                        </TableCell>
                        <TableCell>
                          <Badge variant={col.status === 'Published' ? 'default' : 'secondary'}>
                            {col.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button variant="ghost" size="icon" onClick={() => openModal(col)}>
                              <Edit2 className="size-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDelete(col)}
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
            totalItems={collections.length}
            onPageChange={setPage}
          />
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Collection' : 'New Lookbook Collection'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Collection Name *</Label>
                <Input
                  required
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Streetwear"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Display Order</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.displayOrder || 1}
                  onChange={(e) => setForm({ ...form, displayOrder: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Link Store Category</Label>
                <Select
                  value={form.categoryId || '__none__'}
                  onValueChange={(v) =>
                    setForm({ ...form, categoryId: v === '__none__' ? '' : v })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">Standalone Editorial</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select
                  value={form.status || 'Published'}
                  onValueChange={(v) =>
                    setForm({ ...form, status: v as LookbookCollection['status'] })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Published">Published</SelectItem>
                    <SelectItem value="Draft">Draft</SelectItem>
                    <SelectItem value="Archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Cover Image (Optional)</Label>
              <div className="flex gap-2">
                <Input
                  value={form.coverImageUrl || ''}
                  onChange={(e) => setForm({ ...form, coverImageUrl: e.target.value })}
                  placeholder="https://..."
                />
                <Button type="button" variant="outline" onClick={() => setMediaOpen(true)}>
                  <ImageIcon className="size-4 mr-1.5" /> Library
                </Button>
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Textarea
                rows={2}
                value={form.description || ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="flex flex-wrap gap-6">
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Switch
                  checked={Boolean(form.isFeatured)}
                  onCheckedChange={(v) => setForm({ ...form, isFeatured: v })}
                />
                Featured Filter
              </label>
              <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                <Switch
                  checked={form.isVisible !== false}
                  onCheckedChange={(v) => setForm({ ...form, isVisible: v })}
                />
                Visible on Lookbook
              </label>
            </div>

            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full bg-[#111111] text-white">
                {saving ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
                Save Collection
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
        title="Collection Cover Asset"
      />
    </div>
  );
}
