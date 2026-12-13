'use client';

import React, { useMemo, useState } from 'react';
import { Edit, Loader2, Plus, Tag, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
import { PaginationControls } from '@/components/ui/pagination-controls';
import { useFirestore } from '@/firebase';
import { Discount } from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { logActivity } from '@/lib/commerce-service';
import { formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';

const PAGE_SIZE = 20;

export default function AdminDiscountsPage() {
  const db = useFirestore();
  const { userEmail, role, permissions } = useStaffAccess();
  const { discounts } = useAdminData();
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<Partial<Discount>>({
    code: '',
    name: '',
    description: '',
    type: 'percentage',
    value: 10,
    minOrderAmount: 0,
    maxDiscountAmount: null,
    usageLimit: null,
    channel: 'all',
    isActive: true,
    expiresAt: '',
  });

  const paginatedDiscounts = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return discounts.slice(start, start + PAGE_SIZE);
  }, [discounts, page]);

  const openModal = (d?: Discount) => {
    if (d) {
      setForm(d);
    } else {
      setForm({
        code: '',
        name: '',
        description: '',
        type: 'percentage',
        value: 10,
        minOrderAmount: 0,
        maxDiscountAmount: null,
        usageLimit: null,
        channel: 'all',
        isActive: true,
        expiresAt: '',
      });
    }
    setOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code?.trim() || !form.name?.trim()) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const docRef = form.id
        ? doc(db, 'discounts', form.id)
        : doc(collection(db, 'discounts'));
      const cleanCode = form.code.trim().toUpperCase();

      await setDoc(
        docRef,
        {
          id: docRef.id,
          code: cleanCode,
          name: form.name.trim(),
          description: form.description?.trim() || '',
          type: form.type || 'percentage',
          value: Number(form.value) || 0,
          minOrderAmount: Number(form.minOrderAmount) || 0,
          maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
          usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
          usedCount: form.usedCount || 0,
          expiresAt: form.expiresAt || null,
          channel: form.channel || 'all',
          isActive: form.isActive !== false,
          updatedAt: nowIso,
          ...(form.id ? {} : { createdAt: nowIso }),
        },
        { merge: true }
      );

      await logActivity(db, {
        actorEmail: userEmail,
        actorRole: role,
        action: form.id ? 'Updated Discount' : 'Created Discount',
        module: 'Discounts',
        targetId: docRef.id,
        targetLabel: cleanCode,
      });

      toast({ title: 'Promo Code Saved' });
      setOpen(false);
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save discount.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (d: Discount) => {
    if (!confirm(`Delete promo code ${d.code}?`)) return;
    await deleteDoc(doc(db, 'discounts', d.id));
    toast({ title: 'Promo Deleted' });
  };

  if (!permissions.canManageDiscounts) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions to manage discounts.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Discounts &amp; Promotions</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Manage voucher codes for Online Checkout and POS Terminal
          </p>
        </div>
        <Button
          onClick={() => openModal()}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> Create Promo Code
        </Button>
      </div>

      <Card className="bg-white border-[#111111]/10 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F5F5F3]">
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Promotion</TableHead>
                <TableHead>Value</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead className="text-center">Usage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedDiscounts.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-12 text-xs text-[#292929]/60">
                    <Tag className="size-8 mx-auto mb-2 opacity-30" />
                    No promo codes created yet.
                  </TableCell>
                </TableRow>
              ) : (
                paginatedDiscounts.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="font-mono font-bold text-sm">{d.code}</TableCell>
                    <TableCell>
                      <p className="text-xs font-semibold">{d.name}</p>
                      <p className="text-[11px] text-[#292929]/60">{d.description}</p>
                    </TableCell>
                    <TableCell className="text-xs font-bold">
                      {d.type === 'percentage' ? `${d.value}% OFF` : `${formatPHP(d.value)} OFF`}
                      {d.minOrderAmount ? (
                        <p className="font-normal text-[10px] text-[#292929]/60">
                          Min: {formatPHP(d.minOrderAmount)}
                        </p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-xs uppercase">{d.channel}</TableCell>
                    <TableCell className="text-center text-xs font-mono">
                      {d.usedCount} / {d.usageLimit || '∞'}
                    </TableCell>
                    <TableCell>
                      <Badge variant={d.isActive ? 'default' : 'secondary'}>
                        {d.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openModal(d)}>
                          <Edit className="size-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDelete(d)}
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
          totalItems={discounts.length}
          onPageChange={setPage}
        />
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Edit Promo Code' : 'New Promo Code'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Code *</Label>
                <Input
                  required
                  value={form.code || ''}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  placeholder="HADRICO10"
                  className="font-mono uppercase"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Title *</Label>
                <Input
                  required
                  value={form.name || ''}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Welcome 10%"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Type</Label>
                <Select
                  value={form.type || 'percentage'}
                  onValueChange={(v) => setForm({ ...form, type: v as 'percentage' | 'fixed' })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percentage">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed (₱)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Value *</Label>
                <Input
                  type="number"
                  required
                  min="1"
                  value={form.value || ''}
                  onChange={(e) => setForm({ ...form, value: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Channel</Label>
                <Select
                  value={form.channel || 'all'}
                  onValueChange={(v) => setForm({ ...form, channel: v as 'all' | 'online' | 'pos' })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Online + POS</SelectItem>
                    <SelectItem value="online">Online Only</SelectItem>
                    <SelectItem value="pos">POS Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Min Order (₱)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.minOrderAmount || ''}
                  onChange={(e) => setForm({ ...form, minOrderAmount: Number(e.target.value) })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Max Cap (₱)</Label>
                <Input
                  type="number"
                  min="0"
                  value={form.maxDiscountAmount || ''}
                  onChange={(e) =>
                    setForm({ ...form, maxDiscountAmount: e.target.value ? Number(e.target.value) : null })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Usage Limit</Label>
                <Input
                  type="number"
                  min="1"
                  value={form.usageLimit || ''}
                  onChange={(e) =>
                    setForm({ ...form, usageLimit: e.target.value ? Number(e.target.value) : null })
                  }
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Input
                value={form.description || ''}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <Switch
                checked={form.isActive !== false}
                onCheckedChange={(v) => setForm({ ...form, isActive: v })}
              />
              Active
            </label>
            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full bg-[#111111] text-white">
                {saving ? <Loader2 className="size-4 animate-spin" /> : 'Save Promo Code'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
