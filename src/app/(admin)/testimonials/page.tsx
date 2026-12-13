'use client';

import React, { useMemo, useState } from 'react';
import { Edit2, Plus, Quote, Trash2 } from 'lucide-react';
import { addDoc, collection, deleteDoc, doc, orderBy, query, updateDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { Testimonial } from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useToast } from '@/hooks/use-toast';

const PAGE_SIZE = 20;

export default function TestimonialsPage() {
  const db = useFirestore();
  const { isStaff } = useStaffAccess();
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [isAdding, setIsAdding] = useState(false);
  const [editing, setEditing] = useState<Testimonial | null>(null);
  const [formData, setFormData] = useState({
    author: '',
    location: 'Lipa City',
    quote: '',
  });

  const testimonialsQuery = useMemoFirebase(
    () =>
      isStaff
        ? query(collection(db, 'testimonials'), orderBy('createdAt', 'desc'))
        : null,
    [db, isStaff]
  );
  const { data: testimonials, isLoading } = useCollection<Testimonial>(testimonialsQuery);

  const paginatedTestimonials = useMemo(() => {
    const list = testimonials || [];
    const start = (page - 1) * PAGE_SIZE;
    return list.slice(start, start + PAGE_SIZE);
  }, [testimonials, page]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.author.trim() || !formData.quote.trim()) return;
    await addDoc(collection(db, 'testimonials'), {
      author: formData.author.trim(),
      location: formData.location.trim(),
      quote: formData.quote.trim(),
      role: 'Verified Client',
      createdAt: new Date().toISOString(),
    });
    toast({ title: 'Testimonial Published' });
    setIsAdding(false);
    setFormData({ author: '', location: 'Lipa City', quote: '' });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await updateDoc(doc(db, 'testimonials', editing.id), {
      author: editing.author.trim(),
      location: editing.location.trim(),
      quote: editing.quote.trim(),
    });
    toast({ title: 'Testimonial Updated' });
    setEditing(null);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Remove this testimonial?')) return;
    await deleteDoc(doc(db, 'testimonials', id));
    toast({ title: 'Testimonial Removed' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Customer Testimonials</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Manage client quotes displayed on the public storefront
          </p>
        </div>
        <Button
          onClick={() => setIsAdding(true)}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> Add Testimonial
        </Button>
      </div>

      {isLoading ? (
        <TablePageSkeleton columns={4} rows={5} />
      ) : (
        <Card className="bg-white border-[#111111]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#F5F5F3]">
                <TableRow>
                  <TableHead>Client</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Quote</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedTestimonials.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center py-12 text-xs text-[#292929]/60">
                      <Quote className="size-8 mx-auto mb-2 opacity-30" />
                      No testimonials added yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedTestimonials.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-semibold text-sm">{t.author}</TableCell>
                      <TableCell className="text-xs">{t.location}</TableCell>
                      <TableCell className="text-xs italic max-w-md">&ldquo;{t.quote}&rdquo;</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button variant="ghost" size="icon" onClick={() => setEditing(t)}>
                            <Edit2 className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(t.id)}
                            className="text-red-600"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={(testimonials || []).length}
            onPageChange={setPage}
          />
        </Card>
      )}

      <Dialog open={isAdding} onOpenChange={setIsAdding}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Add Testimonial</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleAdd} className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Client Name *</Label>
              <Input
                required
                value={formData.author}
                onChange={(e) => setFormData({ ...formData, author: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Location</Label>
              <Input
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Quote *</Label>
              <Textarea
                required
                value={formData.quote}
                onChange={(e) => setFormData({ ...formData, quote: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full bg-[#111111] text-white">
                Publish
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(editing)} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Edit Testimonial</DialogTitle>
          </DialogHeader>
          {editing && (
            <form onSubmit={handleUpdate} className="space-y-4">
              <Input
                required
                value={editing.author}
                onChange={(e) => setEditing({ ...editing, author: e.target.value })}
              />
              <Input
                value={editing.location}
                onChange={(e) => setEditing({ ...editing, location: e.target.value })}
              />
              <Textarea
                required
                value={editing.quote}
                onChange={(e) => setEditing({ ...editing, quote: e.target.value })}
              />
              <DialogFooter>
                <Button type="submit" className="w-full bg-[#111111] text-white">
                  Save Changes
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
