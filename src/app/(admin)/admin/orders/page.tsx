'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  Loader2,
  Printer,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { doc } from 'firebase/firestore';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { OrderStatus, PaymentProof, SalesTransaction } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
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
  Dialog,
  DialogContent,
  DialogDescription,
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
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useDebounce } from '@/hooks/use-debounce';
import {
  deleteOrdersCascade,
  updateOrderStatusAndRestockAtomic,
} from '@/lib/commerce-service';
import { ALL_ORDER_STATUSES, ORDER_STATUS_META } from '@/lib/constants';
import { printThermalReceipt } from '@/lib/export-utils';
import { formatManilaDateTime, formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

export default function AdminOrdersPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { settings } = useStoreSettings();
  const { userEmail, role, isAdmin, permissions } = useStaffAccess();
  const { transactions, isTransactionsLoading } = useAdminData();
  const { toast } = useToast();

  const [channelFilter, setChannelFilter] = useState<'All' | 'Online' | 'POS'>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [page, setPage] = useState(1);

  const [selectedOrder, setSelectedOrder] = useState<SalesTransaction | null>(null);
  const [nextStatus, setNextStatus] = useState<OrderStatus>('Confirmed');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [restockOnReturn, setRestockOnReturn] = useState(true);
  const [updating, setUpdating] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<SalesTransaction | null>(null);
  const [deleteAllOpen, setDeleteAllOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const proofRef = useMemoFirebase(
    () =>
      selectedOrder?.proofOfPaymentId
        ? doc(db, 'paymentProofs', selectedOrder.proofOfPaymentId)
        : null,
    [db, selectedOrder?.proofOfPaymentId]
  );
  const { data: paymentProof } = useDoc<PaymentProof>(proofRef);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (channelFilter !== 'All' && t.type !== channelFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (t.orderNumber || t.id).toLowerCase().includes(q) ||
        (t.customerEmail || t.customerId || '').toLowerCase().includes(q) ||
        (t.customerName || '').toLowerCase().includes(q) ||
        (t.referenceNumber || '').toLowerCase().includes(q)
      );
    });
  }, [transactions, channelFilter, statusFilter, debouncedSearch]);

  useEffect(() => {
    setPage(1);
  }, [channelFilter, statusFilter, debouncedSearch]);

  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  const openOrderModal = (ord: SalesTransaction) => {
    setSelectedOrder(ord);
    setNextStatus(ord.status);
    setTrackingNumber(ord.trackingNumber || '');
    setStatusNote('');
    setRestockOnReturn(settings.restockOnCancel);
  };

  const handleUpdateOrder = async (override?: {
    status: OrderStatus;
    paymentStatus?: 'Paid' | 'Rejected';
    note?: string;
  }) => {
    if (!selectedOrder || updating) return;
    if (!permissions.canManageOrders) {
      toast({
        variant: 'destructive',
        title: 'Restricted',
        description: 'Only Managers/Admins can update order status.',
      });
      return;
    }

    const targetStatus = override?.status || nextStatus;
    setUpdating(true);
    try {
      const token = user ? await user.getIdToken() : null;
      const apiRes = token
        ? await fetch('/api/admin/orders/verify-payment', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              orderId: selectedOrder.id,
              sourceCollection: selectedOrder.sourceCollection || 'orders',
              newStatus: targetStatus,
              newPaymentStatus: override?.paymentStatus,
              trackingNumber: trackingNumber.trim(),
              note: override?.note || statusNote.trim() || undefined,
              restockItems: restockOnReturn,
            }),
          })
        : null;

      if (apiRes && apiRes.ok) {
        toast({ title: 'Order Updated', description: `Order set to ${targetStatus}.` });
        setSelectedOrder(null);
      } else {
        const apiData = apiRes ? await apiRes.json().catch(() => ({})) : {};
        if (!apiRes || (apiRes.status === 503 && apiData.code === 'ADMIN_CREDENTIALS_MISSING')) {
          await updateOrderStatusAndRestockAtomic(db, {
            transaction: selectedOrder,
            newStatus: targetStatus,
            newPaymentStatus: override?.paymentStatus,
            restockItems: restockOnReturn,
            note: override?.note || statusNote.trim() || undefined,
            actorEmail: userEmail,
            actorRole: role,
          });
          toast({ title: 'Order Updated', description: `Order set to ${targetStatus}.` });
          setSelectedOrder(null);
        } else {
          throw new Error(apiData.error || 'Unable to update order.');
        }
      }
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Update Failed',
        description: err instanceof Error ? err.message : 'Unable to update order.',
      });
    } finally {
      setUpdating(false);
    }
  };

  const executeDeleteOrders = async (itemsToDelete: SalesTransaction[]) => {
    if (!itemsToDelete.length || deleting) return;
    if (!isAdmin) {
      toast({
        variant: 'destructive',
        title: 'Restricted',
        description: 'Only Administrators can permanently delete orders.',
      });
      return;
    }

    setDeleting(true);
    try {
      const token = user ? await user.getIdToken() : null;
      const payload = itemsToDelete.map((ord) => ({
        id: ord.id,
        sourceCollection:
          ord.sourceCollection || (ord.type === 'POS' ? 'salesTransactions' : 'orders'),
        orderNumber: ord.orderNumber || null,
        proofOfPaymentId: ord.proofOfPaymentId || null,
      }));

      let deletedCount = 0;
      const apiRes = token
        ? await fetch('/api/admin/orders/delete', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ items: payload }),
          })
        : null;

      if (apiRes && apiRes.ok) {
        const resJson = (await apiRes.json().catch(() => ({}))) as { deletedCount?: number };
        deletedCount = resJson.deletedCount ?? itemsToDelete.length;
      } else {
        const apiData = apiRes ? await apiRes.json().catch(() => ({})) : {};
        if (!apiRes || (apiRes.status === 503 && apiData.code === 'ADMIN_CREDENTIALS_MISSING')) {
          const fallbackRes = await deleteOrdersCascade(db, {
            transactions: itemsToDelete,
            actorEmail: userEmail,
            actorRole: role,
          });
          deletedCount = fallbackRes.deletedCount;
        } else {
          throw new Error(apiData.error || 'Unable to delete selected order(s).');
        }
      }

      toast({
        title: deletedCount === 1 ? 'Order Deleted' : 'All Orders Removed',
        description:
          deletedCount === 1
            ? `${itemsToDelete[0].orderNumber || itemsToDelete[0].id} was permanently removed.`
            : `${deletedCount} order/transaction record(s) removed from Orders.`,
      });

      if (selectedOrder && itemsToDelete.some((x) => x.id === selectedOrder.id)) {
        setSelectedOrder(null);
      }
      setDeleteTarget(null);
      setDeleteAllOpen(false);
    } catch (err: unknown) {
      toast({
        variant: 'destructive',
        title: 'Delete Failed',
        description: err instanceof Error ? err.message : 'Unable to delete order(s).',
      });
    } finally {
      setDeleting(false);
    }
  };

  if (isTransactionsLoading && transactions.length === 0) {
    return <TablePageSkeleton columns={7} rows={8} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            Unified Orders &amp; Transactions
          </h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Manage Online Storefront orders, payment verifications, and POS receipts in one ledger
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['All', 'Online', 'POS'] as const).map((ch) => (
            <Button
              key={ch}
              variant={channelFilter === ch ? 'default' : 'outline'}
              size="sm"
              onClick={() => setChannelFilter(ch)}
              className={channelFilter === ch ? 'bg-[#111111] text-white' : 'bg-white'}
            >
              {ch}
            </Button>
          ))}
          {isAdmin && filtered.length > 0 && (
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteAllOpen(true)}
              className="ml-1"
            >
              <Trash2 className="size-3.5 mr-1.5" />
              Delete All ({filtered.length})
            </Button>
          )}
        </div>
      </div>

      <Card className="p-4 bg-white border-[#111111]/10 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search order #, customer email/name, or reference #..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="Filter Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="All">All Statuses</SelectItem>
            {ALL_ORDER_STATUSES.map((st) => (
              <SelectItem key={st} value={st}>
                {st}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Card>

      <Card className="bg-white border-[#111111]/10 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F5F5F3]">
              <TableRow>
                <TableHead>Order / TX #</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Date &amp; Time</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginated.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-12 text-xs text-[#292929]/60">
                    No orders or transactions match your criteria.
                  </TableCell>
                </TableRow>
              ) : (
                paginated.map((ord) => {
                  const meta = ORDER_STATUS_META[ord.status] || ORDER_STATUS_META.Pending;
                  return (
                    <TableRow key={ord.id}>
                      <TableCell className="font-mono text-xs font-bold">
                        {ord.orderNumber || ord.id}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {ord.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatManilaDateTime(ord.transactionDateTime)}
                      </TableCell>
                      <TableCell className="text-xs">
                        <p className="font-medium truncate max-w-[160px]">
                          {ord.customerName || ord.customerEmail || ord.customerId || 'Walk-in Guest'}
                        </p>
                      </TableCell>
                      <TableCell className="text-xs">
                        <p>{ord.paymentType}</p>
                        {ord.paymentStatus && (
                          <span className="text-[10px] text-[#292929]/60">{ord.paymentStatus}</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={cn('text-[10px] border', meta.badgeClass)}>
                          {meta.label}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-bold text-xs">
                        {formatPHP(ord.totalAmount)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openOrderModal(ord)}
                            className="h-8 text-xs"
                          >
                            <Eye className="size-3.5 mr-1" /> Manage
                          </Button>
                          {isAdmin && (
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete order ${ord.orderNumber || ord.id}`}
                              disabled={deleting}
                              onClick={() => setDeleteTarget(ord)}
                              className="size-8 text-red-600 hover:bg-red-50 hover:text-red-700"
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
          totalItems={filtered.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </Card>

      <Dialog open={Boolean(selectedOrder)} onOpenChange={(o) => !o && setSelectedOrder(null)}>
        <DialogContent className="sm:max-w-2xl bg-white max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-mono flex items-center gap-2">
              {selectedOrder?.orderNumber || selectedOrder?.id}
              <Badge variant="outline">{selectedOrder?.type}</Badge>
            </DialogTitle>
            <DialogDescription className="text-xs">
              {formatManilaDateTime(selectedOrder?.transactionDateTime)} ·{' '}
              {selectedOrder?.customerEmail || selectedOrder?.customerId || 'Walk-in Guest'}
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-5 text-sm">
              {selectedOrder.shippingInfo && (
                <div className="p-4 rounded-xl bg-[#F5F5F3] text-xs space-y-1">
                  <p className="font-bold uppercase tracking-wider text-[#9B8463]">
                    Shipping &amp; Contact
                  </p>
                  <p className="font-semibold">
                    {selectedOrder.shippingInfo.firstName} {selectedOrder.shippingInfo.lastName} ·{' '}
                    {selectedOrder.shippingInfo.phoneNumber}
                  </p>
                  <p className="text-[#292929]/75">
                    {selectedOrder.shippingInfo.addressLine1}
                    {selectedOrder.shippingInfo.addressLine2
                      ? `, ${selectedOrder.shippingInfo.addressLine2}`
                      : ''}
                    , {selectedOrder.shippingInfo.city}, {selectedOrder.shippingInfo.province}{' '}
                    {selectedOrder.shippingInfo.postalCode}
                  </p>
                </div>
              )}

              {selectedOrder.type === 'Online' && selectedOrder.paymentType !== 'COD' && (
                <div className="p-4 rounded-xl border border-[#111111]/15 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="size-4 text-[#9B8463]" /> Payment Verification (
                      {selectedOrder.paymentType})
                    </span>
                    <Badge variant="outline" className="text-[10px]">
                      {selectedOrder.paymentStatus || 'Unpaid'}
                    </Badge>
                  </div>
                  <p className="text-xs">
                    Reference #:{' '}
                    <strong className="font-mono">
                      {paymentProof?.referenceNumber ||
                        selectedOrder.referenceNumber ||
                        'None provided'}
                    </strong>
                  </p>
                  {paymentProof?.proofImageDataUrl && (
                    <img
                      src={paymentProof.proofImageDataUrl}
                      alt="Payment proof"
                      className="max-h-56 rounded-lg border object-contain bg-[#F5F5F3]"
                    />
                  )}
                  {permissions.canVerifyPayments && selectedOrder.paymentStatus !== 'Paid' && (
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        disabled={updating}
                        onClick={() =>
                          handleUpdateOrder({
                            status: 'Confirmed',
                            paymentStatus: 'Paid',
                            note: 'Payment proof verified and approved.',
                          })
                        }
                        className="bg-emerald-700 hover:bg-emerald-800 text-white text-xs"
                      >
                        <CheckCircle2 className="size-3.5 mr-1.5" /> Verify Payment &amp; Confirm
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updating}
                        onClick={() =>
                          handleUpdateOrder({
                            status: 'Awaiting Payment',
                            paymentStatus: 'Rejected',
                            note: 'Payment proof could not be verified.',
                          })
                        }
                        className="text-red-600 border-red-200 text-xs"
                      >
                        <XCircle className="size-3.5 mr-1.5" /> Reject Proof
                      </Button>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2 border-y border-[#F5F5F3] py-3">
                {(selectedOrder.items || []).map((item) => (
                  <div key={item.id} className="flex justify-between text-xs">
                    <div>
                      <p className="font-semibold">{item.productName}</p>
                      <p className="text-[#292929]/60">
                        {item.variantDetails} × {item.quantity} ({item.sku || 'N/A'})
                      </p>
                    </div>
                    <span className="font-bold">{formatPHP(item.itemTotal)}</span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#F5F5F3] flex justify-between font-bold text-base">
                  <span>Total Settlement</span>
                  <span>{formatPHP(selectedOrder.totalAmount)}</span>
                </div>
              </div>

              {permissions.canManageOrders && (
                <div className="space-y-3 p-4 rounded-xl bg-[#F5F5F3]">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label className="text-xs">Update Status</Label>
                      <Select
                        value={nextStatus}
                        onValueChange={(v) => setNextStatus(v as OrderStatus)}
                      >
                        <SelectTrigger className="bg-white">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ALL_ORDER_STATUSES.map((st) => (
                            <SelectItem key={st} value={st}>
                              {st}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Tracking Number (Courier)</Label>
                      <Input
                        value={trackingNumber}
                        onChange={(e) => setTrackingNumber(e.target.value)}
                        placeholder="JNT / LBC / Flash #"
                        className="bg-white font-mono"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Status Note</Label>
                    <Input
                      value={statusNote}
                      onChange={(e) => setStatusNote(e.target.value)}
                      placeholder="Fulfillment remark or rejection reason..."
                      className="bg-white"
                    />
                  </div>

                  {(nextStatus === 'Cancelled' || nextStatus === 'Refunded') && (
                    <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                      <Switch checked={restockOnReturn} onCheckedChange={setRestockOnReturn} />
                      Automatically restore item stock to inventory
                    </label>
                  )}

                  <div className="flex flex-wrap justify-between gap-2 pt-1">
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() =>
                          printThermalReceipt({
                            transaction: selectedOrder,
                            items: selectedOrder.items || [],
                            settings,
                            widthMm: 80,
                          })
                        }
                        className="bg-white"
                      >
                        <Printer className="size-4 mr-2" /> Print Receipt
                      </Button>
                      {isAdmin && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={deleting}
                          onClick={() => setDeleteTarget(selectedOrder)}
                          className="bg-white text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <Trash2 className="size-4 mr-1.5" /> Delete Order
                        </Button>
                      )}
                    </div>
                    <Button
                      type="button"
                      disabled={updating}
                      onClick={() => handleUpdateOrder()}
                      className="bg-[#111111] text-white px-6"
                    >
                      {updating ? <Loader2 className="size-4 animate-spin" /> : 'Save Order Update'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Confirm Single Order Deletion */}
      <AlertDialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Order Permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              Delete <strong className="font-mono text-[#111111]">{deleteTarget?.orderNumber || deleteTarget?.id}</strong> along with its line items, public tracking entry, and associated payment record? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                if (deleteTarget) executeDeleteOrders([deleteTarget]);
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Delete Order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Confirm Delete All Listed Orders */}
      <AlertDialog open={deleteAllOpen} onOpenChange={(o) => !deleting && setDeleteAllOpen(o)}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>
              Delete All {filtered.length} Listed Order{filtered.length === 1 ? '' : 's'}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove all {filtered.length} currently displayed order/transaction record{filtered.length === 1 ? '' : 's'} (including line items, tracking entries, and payment records) from Firestore. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                executeDeleteOrders(filtered);
              }}
              className="bg-red-600 text-white hover:bg-red-700"
            >
              {deleting ? <Loader2 className="size-4 animate-spin mr-1.5" /> : null}
              Delete All ({filtered.length})
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
