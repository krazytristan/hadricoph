'use client';

import React, { useState } from 'react';
import { Edit, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { useFirestore } from '@/firebase';
import { Category } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { logActivity } from '@/lib/commerce-service';
import { compressImageFile } from '@/lib/image-utils';
import { useToast } from '@/hooks/use-toast';

export default function AdminCategoriesPage() {
  const db = useFirestore();
  const { userEmail, role, permissions } = useStaffAccess();
  const { categories } = useAdminData();
  const { toast } = useToast();

  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<Partial<Category>>({
    name: '',
    slug: '',
    description: '',
    imageUrl: '',
    displayOrder: 1,
    isActive: true,
  });

  const openModal = (cat?: Category) => {
    if (cat) {
      setEditing(cat);
    } else {
      setEditing({
        name: '',
        slug: '',
        description: '',
        imageUrl: '',
        displayOrder: categories.length + 1,
        isActive: true,
      });
    }
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !editing.name?.trim()) return;
    setSaving(true);
    try {
      const slug =
        editing.slug?.trim() ||
        editing.name
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-');
      const nowIso = new Date().toISOString();
      const docId = editing.id || slug;

      await setDoc(
        doc(db, 'categories', docId),
        {
          id: docId,
          name: editing.name.trim(),
          slug,
          description: editing.description?.trim() || '',
          imageUrl: editing.imageUrl?.trim() || '',
          displayOrder: Number(editing.displayOrder) || 1,
          isActive: editing.isActive !== false,
          updatedAt: nowIso,
          ...(editing.id ? {} : { createdAt: nowIso }),
        },
        { merge: true }
      );

      await logActivity(db, {
        actorEmail: userEmail,
        actorRole: role,
        action: editing.id ? 'Updated Category' : 'Created Category',
        module: 'Categories',
        targetId: docId,
        targetLabel: editing.name.trim(),
      });

      toast({ title: 'Category Saved' });
      setOpen(false);
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save category.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!confirm(`Delete category "${cat.name}"?`)) return;
    await deleteDoc(doc(db, 'categories', cat.id));
    toast({ title: 'Category Deleted' });
  };

  if (!permissions.canManageCategories) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions to manage categories.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Categories</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Organize storefront navigation and POS product filters
          </p>
        </div>
        <Button
          onClick={() => openModal()}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> New Category
        </Button>
      </div>

      {categories.length === 0 ? (
        <Card className="p-12 text-center bg-white border-dashed">
          <p className="text-sm text-[#292929]/65">
            No categories in Firestore yet. Click &ldquo;New Category&rdquo; or run Store Setup on the Dashboard.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat) => (
            <Card key={cat.id} className="overflow-hidden bg-white border-[#111111]/10">
              <div className="h-40 bg-[#F5F5F3] relative">
                {cat.imageUrl && (
                  <img
                    src={cat.imageUrl}
                    alt={cat.name}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                )}
                <Badge className="absolute top-3 left-3 bg-[#111111] text-white text-[10px]">
                  Order #{cat.displayOrder}
                </Badge>
              </div>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base">{cat.name}</h3>
                  <Badge variant={cat.isActive ? 'default' : 'secondary'}>
                    {cat.isActive ? 'Active' : 'Hidden'}
                  </Badge>
                </div>
                <p className="text-xs text-[#292929]/70 line-clamp-2">
                  {cat.description || 'No description'}
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={() => openModal(cat)}>
                    <Edit className="size-3.5 mr-1.5" /> Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(cat)}
                    className="text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>{editing.id ? 'Edit Category' : 'Add Category'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Name *</Label>
              <Input
                required
                value={editing.name || ''}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Slug</Label>
                <Input
                  value={editing.slug || ''}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                  placeholder="auto-generated"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Display Order</Label>
                <Input
                  type="number"
                  value={editing.displayOrder || 1}
                  onChange={(e) =>
                    setEditing({ ...editing, displayOrder: Number(e.target.value) })
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Description</Label>
              <Textarea
                value={editing.description || ''}
                onChange={(e) => setEditing({ ...editing, description: e.target.value })}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Cover Image URL or Upload</Label>
              <div className="flex gap-2">
                <Input
                  value={editing.imageUrl || ''}
                  onChange={(e) => setEditing({ ...editing, imageUrl: e.target.value })}
                  placeholder="https://..."
                />
                <label className="inline-flex items-center px-3 rounded-md border cursor-pointer text-xs hover:bg-[#F5F5F3]">
                  <Upload className="size-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const url = await compressImageFile(f, 800, 0.78);
                      setEditing({ ...editing, imageUrl: url });
                    }}
                  />
                </label>
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Switch
                checked={editing.isActive !== false}
                onCheckedChange={(v) => setEditing({ ...editing, isActive: v })}
              />
              Active on Storefront
            </label>
            <DialogFooter>
              <Button type="submit" disabled={saving} className="bg-[#111111] text-white w-full">
                {saving ? <Loader2 className="size-4 animate-spin" /> : 'Save Category'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
