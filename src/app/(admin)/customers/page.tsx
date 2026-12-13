'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  Loader2,
  Mail,
  Phone,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { deleteDoc, doc, setDoc, updateDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useFirestore } from '@/firebase';
import { Customer, SalesTransaction } from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useDebounce } from '@/hooks/use-debounce';
import { logActivity } from '@/lib/commerce-service';
import { formatManilaDate, formatManilaDateTime, formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';

const PAGE_SIZE = 20;

export default function CustomersPage() {
  const db = useFirestore();
  const { userEmail, role, isAdmin, permissions } = useStaffAccess();
  const { customers, transactions, isCustomersLoading } = useAdminData();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [page, setPage] = useState(1);

  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
  });

  const customerMetricsMap = useMemo(() => {
    const map = new Map<string, { spent: number; count: number; orders: SalesTransaction[] }>();
    transactions
      .filter((t) => t.status !== 'Cancelled' && t.status !== 'Refunded')
      .forEach((t) => {
        const email = (t.customerEmail || t.customerId || '').toLowerCase().trim();
        if (!email) return;
        const curr = map.get(email) || { spent: 0, count: 0, orders: [] };
        curr.spent += t.totalAmount || 0;
        curr.count += 1;
        curr.orders.push(t);
        map.set(email, curr);
      });
    return map;
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return customers.filter((c) => {
      if (!q) return true;
      return (
        `${c.firstName} ${c.lastName}`.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.phoneNumber || '').toLowerCase().includes(q)
      );
    });
  }, [customers, debouncedSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const paginatedCustomers = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = form.email.trim().toLowerCase();
    if (!cleanEmail || !form.firstName.trim()) return;
    setSaving(true);
    try {
      const nowIso = new Date().toISOString();
      await setDoc(
        doc(db, 'customers', cleanEmail),
        {
          id: cleanEmail,
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          email: cleanEmail,
          phoneNumber: form.phoneNumber.trim(),
          totalSpent: 0,
          orderCount: 0,
          status: 'Active',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
      toast({ title: 'Customer Created' });
      setAddOpen(false);
      setForm({ firstName: '', lastName: '', email: '', phoneNumber: '' });
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not save customer.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCustomer = async (c: Customer) => {
    if (!isAdmin) return;
    if (!confirm(`Delete customer profile for ${c.email}?`)) return;
    await deleteDoc(doc(db, 'customers', c.id));
    toast({ title: 'Customer Deleted' });
  };

  const handleUpdateCustomerStatus = async (
    c: Customer,
    nextStatus: 'Active' | 'Pending' | 'Suspended' | 'Disabled'
  ) => {
    if (!isAdmin && !permissions.canManageCustomers) return;
    const nowIso = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'customers', c.id), {
        status: nextStatus,
        updatedAt: nowIso,
      });
      if (isAdmin && c.uid) {
        await updateDoc(doc(db, 'users', c.uid), {
          accountStatus: nextStatus,
          updatedAt: nowIso,
        }).catch(() => {});
      }
      await logActivity(db, {
        actorEmail: userEmail,
        actorRole: role,
        action: `Updated Customer Status (${nextStatus})`,
        module: 'Customers',
        targetId: c.id,
        targetLabel: c.email,
      });
      setSelectedCustomer((prev) => (prev && prev.id === c.id ? { ...prev, status: nextStatus } : prev));
      toast({
        title: 'Customer Status Updated',
        description: `${c.email} is now ${nextStatus}.`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: 'Only authorized administrators can modify customer statuses.',
      });
    }
  };

  if (!permissions.canViewCustomers) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions to view customer records.
      </div>
    );
  }

  const selectedOrders = selectedCustomer
    ? customerMetricsMap.get(selectedCustomer.email.toLowerCase())?.orders || []
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Customer Directory</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Registered online shoppers &amp; POS client profiles
          </p>
        </div>
        {permissions.canManageCustomers && (
          <Button
            onClick={() => setAddOpen(true)}
            className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
          >
            <UserPlus className="size-4 mr-2" /> Add Customer
          </Button>
        )}
      </div>

      <Card className="p-4 bg-white border-[#111111]/10">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, email, or phone..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
      </Card>

      {isCustomersLoading ? (
        <TablePageSkeleton columns={6} rows={6} />
      ) : (
        <Card className="bg-white border-[#111111]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#F5F5F3]">
                <TableRow>
                  <TableHead>Customer</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead className="text-center">Orders</TableHead>
                  <TableHead className="text-right">Total Spent</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedCustomers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-12 text-xs text-[#292929]/60">
                      <Users className="size-8 mx-auto mb-2 opacity-30" />
                      No customers found.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedCustomers.map((c) => {
                    const agg = customerMetricsMap.get(c.email.toLowerCase());
                    const orderCount = agg?.count ?? c.orderCount ?? 0;
                    const totalSpent = agg?.spent ?? c.totalSpent ?? 0;

                    return (
                      <TableRow key={c.id}>
                        <TableCell className="font-semibold text-sm">
                          {c.firstName} {c.lastName}
                        </TableCell>
                        <TableCell className="text-xs space-y-0.5">
                          <p className="flex items-center gap-1.5">
                            <Mail className="size-3 text-[#9B8463]" /> {c.email}
                          </p>
                          {c.phoneNumber && (
                            <p className="flex items-center gap-1.5 text-[#292929]/65">
                              <Phone className="size-3 text-[#9B8463]" /> {c.phoneNumber}
                            </p>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          <Badge variant="outline">{orderCount}</Badge>
                        </TableCell>
                        <TableCell className="text-right font-bold text-sm">
                          {formatPHP(totalSpent)}
                        </TableCell>
                        <TableCell className="text-xs text-[#292929]/65">
                          {formatManilaDate(c.createdAt)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={
                              c.status === 'Suspended' || c.status === 'Disabled'
                                ? 'bg-red-100 text-red-700'
                                : c.status === 'Pending'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-700'
                            }
                          >
                            {c.status || 'Active'}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setSelectedCustomer(c)}
                              className="h-8 text-xs"
                            >
                              <Eye className="size-3.5 mr-1" /> History
                            </Button>
                            {isAdmin && (
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleDeleteCustomer(c)}
                                className="size-8 text-red-600 hover:bg-red-50"
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            )}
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

      {/* Customer Purchase History Dialog */}
      <Dialog open={Boolean(selectedCustomer)} onOpenChange={(o) => !o && setSelectedCustomer(null)}>
        <DialogContent className="sm:max-w-xl bg-white max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {selectedCustomer?.firstName} {selectedCustomer?.lastName}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {selectedCustomer?.email} {selectedCustomer?.phoneNumber ? `· ${selectedCustomer.phoneNumber}` : ''}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {isAdmin && selectedCustomer && (
              <div className="flex items-center justify-between rounded-xl border border-[#111111]/10 bg-[#F5F5F3] p-3">
                <div>
                  <p className="text-xs font-semibold text-[#111111]">Account Status</p>
                  <p className="text-[11px] text-[#292929]/65">
                    Suspended or disabled customers cannot access protected account actions.
                  </p>
                </div>
                <Select
                  value={selectedCustomer.status || 'Active'}
                  onValueChange={(v) =>
                    handleUpdateCustomerStatus(
                      selectedCustomer,
                      v as 'Active' | 'Pending' | 'Suspended' | 'Disabled'
                    )
                  }
                >
                  <SelectTrigger className="w-36 bg-white h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Pending">Pending</SelectItem>
                    <SelectItem value="Suspended">Suspended</SelectItem>
                    <SelectItem value="Disabled">Disabled</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <h3 className="text-xs font-bold uppercase tracking-wider text-[#9B8463]">
              Purchase History ({selectedOrders.length})
            </h3>
            {selectedOrders.length === 0 ? (
              <p className="text-xs text-[#292929]/60 py-6 text-center border border-dashed rounded-xl">
                No completed purchases recorded yet.
              </p>
            ) : (
              selectedOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3.5 rounded-xl border border-[#111111]/10 flex justify-between items-center text-xs"
                >
                  <div>
                    <p className="font-mono font-bold">{ord.orderNumber || ord.id}</p>
                    <p className="text-[#292929]/65">
                      {formatManilaDateTime(ord.transactionDateTime)} · {ord.type} · {ord.paymentType}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-sm">{formatPHP(ord.totalAmount)}</p>
                    <Badge variant="outline" className="text-[10px]">
                      {ord.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Add Customer Dialog */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Add Customer Profile</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCustomer} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">First Name *</Label>
                <Input
                  required
                  value={form.firstName}
                  onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Last Name *</Label>
                <Input
                  required
                  value={form.lastName}
                  onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email Address *</Label>
              <Input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phone Number</Label>
              <Input
                value={form.phoneNumber}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={saving} className="w-full bg-[#111111] text-white">
                {saving ? <Loader2 className="size-4 animate-spin" /> : 'Create Customer'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
