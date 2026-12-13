'use client';

import React, { useMemo, useState } from 'react';
import { Loader2, Plus, Receipt, Trash2 } from 'lucide-react';
import { collection, deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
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
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { useFirestore } from '@/firebase';
import { Expense, ExpenseCategory } from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { logActivity } from '@/lib/commerce-service';
import { formatManilaDate, formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Inventory Purchase',
  'Rent & Utilities',
  'Staff Payroll',
  'Marketing & Shoot',
  'Packaging & Logistics',
  'Equipment & POS',
  'Other',
];

const PAGE_SIZE = 20;

export default function AdminExpensesPage() {
  const db = useFirestore();
  const { userEmail, role, isAdmin, permissions } = useStaffAccess();
  const { expenses, isExpensesLoading } = useAdminData();
  const { toast } = useToast();

  const [page, setPage] = useState(1);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'Inventory Purchase' as ExpenseCategory,
    amount: '',
    date: new Date().toISOString().slice(0, 10),
    paymentMethod: 'Cash',
    vendor: '',
    notes: '',
  });

  const sortedExpenses = useMemo(
    () => [...expenses].sort((a, b) => (b.date || '').localeCompare(a.date || '')),
    [expenses]
  );

  const paginatedExpenses = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return sortedExpenses.slice(start, start + PAGE_SIZE);
  }, [sortedExpenses, page]);

  const totalExpenses = useMemo(
    () => expenses.reduce((s, e) => s + (e.amount || 0), 0),
    [expenses]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.amount) return;
    setSaving(true);
    try {
      const ref = doc(collection(db, 'expenses'));
      const nowIso = new Date().toISOString();
      await setDoc(ref, {
        id: ref.id,
        title: form.title.trim(),
        category: form.category,
        amount: Number(form.amount) || 0,
        date: form.date,
        paymentMethod: form.paymentMethod,
        vendor: form.vendor.trim(),
        notes: form.notes.trim(),
        recordedBy: userEmail,
        createdAt: nowIso,
      });

      await logActivity(db, {
        actorEmail: userEmail,
        actorRole: role,
        action: 'Recorded Expense',
        module: 'Expenses',
        targetId: ref.id,
        targetLabel: form.title.trim(),
        details: `${formatPHP(Number(form.amount))} · ${form.category}`,
      });

      toast({ title: 'Expense Recorded' });
      setOpen(false);
      setForm({
        title: '',
        category: 'Inventory Purchase',
        amount: '',
        date: new Date().toISOString().slice(0, 10),
        paymentMethod: 'Cash',
        vendor: '',
        notes: '',
      });
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save expense.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (exp: Expense) => {
    if (!isAdmin) return;
    if (!confirm(`Delete expense "${exp.title}"?`)) return;
    await deleteDoc(doc(db, 'expenses', exp.id));
    toast({ title: 'Expense Removed' });
  };

  if (!permissions.canManageExpenses) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions to manage expenses.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Operating Expenses</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Track store overhead, fabric restocks, and logistics costs for net profit reporting
          </p>
        </div>
        <Button
          onClick={() => setOpen(true)}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <Plus className="size-4 mr-2" /> Record Expense
        </Button>
      </div>

      <Card className="bg-white border-[#111111]/10 max-w-xs">
        <CardContent className="p-5">
          <p className="text-xs text-[#292929]/60">Total Recorded Expenses</p>
          <p className="text-2xl font-bold mt-1">{formatPHP(totalExpenses)}</p>
        </CardContent>
      </Card>

      {isExpensesLoading ? (
        <TablePageSkeleton columns={isAdmin ? 7 : 6} rows={6} />
      ) : (
        <Card className="bg-white border-[#111111]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#F5F5F3]">
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Expense</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Recorded By</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  {isAdmin && <TableHead className="text-right">Delete</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedExpenses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isAdmin ? 7 : 6} className="text-center py-12 text-xs text-[#292929]/60">
                      <Receipt className="size-8 mx-auto mb-2 opacity-30" />
                      No expenses recorded yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedExpenses.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatManilaDate(e.date)}
                      </TableCell>
                      <TableCell>
                        <p className="text-xs font-semibold">{e.title}</p>
                        {e.vendor && (
                          <p className="text-[11px] text-[#292929]/60">Vendor: {e.vendor}</p>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{e.category}</TableCell>
                      <TableCell className="text-xs">{e.paymentMethod}</TableCell>
                      <TableCell className="text-xs text-[#292929]/65">{e.recordedBy}</TableCell>
                      <TableCell className="text-right font-bold text-xs">
                        {formatPHP(e.amount)}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDelete(e)}
                            className="text-red-600"
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={sortedExpenses.length}
            onPageChange={setPage}
          />
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Record Operating Expense</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1">
              <Label className="text-xs">Expense Title *</Label>
              <Input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. Packaging boxes & stickers"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Category</Label>
                <Select
                  value={form.category}
                  onValueChange={(v) => setForm({ ...form, category: v as ExpenseCategory })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {EXPENSE_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Amount (₱) *</Label>
                <Input
                  type="number"
                  required
                  min="1"
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">Date</Label>
                <Input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Payment Method</Label>
                <Input
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Vendor / Payee</Label>
              <Input
                value={form.vendor}
                onChange={(e) => setForm({ ...form, vendor: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full bg-[#111111] text-white">
                {saving ? <Loader2 className="size-4 animate-spin" /> : 'Save Expense'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
