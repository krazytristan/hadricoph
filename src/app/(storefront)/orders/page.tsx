'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Clock,
  Eye,
  Loader2,
  Package,
  Search,
  Upload,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { OrderStatus, OrderTracking, SalesTransaction } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ORDER_STATUS_META } from '@/lib/constants';
import { compressImageFile } from '@/lib/image-utils';
import { formatManilaDateTime, formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const TRACKING_PIPELINE: OrderStatus[] = [
  'Pending',
  'Awaiting Payment',
  'Payment Verification',
  'Confirmed',
  'Processing',
  'Ready to Ship',
  'Shipped',
  'Delivered',
];

function OrdersTrackingContent() {
  const db = useFirestore();
  const { user } = useUser();
  const searchParams = useSearchParams();
  const { toast } = useToast();

  const [trackInput, setTrackInput] = useState(searchParams.get('track') || '');
  const [trackedOrder, setTrackedOrder] = useState<OrderTracking | null>(null);
  const [searching, setSearching] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<SalesTransaction | null>(null);

  const [proofRefNum, setProofRefNum] = useState('');
  const [proofImg, setProofImg] = useState('');
  const [uploadingProof, setUploadingProof] = useState(false);

  const userEmail = user?.email?.toLowerCase().trim() || '';

  const ordersQuery = useMemoFirebase(
    () =>
      userEmail
        ? query(
            collection(db, 'orders'),
            where('customerEmail', '==', userEmail),
            orderBy('transactionDateTime', 'desc')
          )
        : null,
    [db, userEmail]
  );
  const { data: customerOrders, isLoading: ordersLoading } =
    useCollection<SalesTransaction>(ordersQuery);

  const lookupTracking = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setSearching(true);
    try {
      const snap = await getDoc(doc(db, 'orderTracking', clean));
      if (!snap.exists()) {
        setTrackedOrder(null);
        toast({
          variant: 'destructive',
          title: 'Order Not Found',
          description: `No order found with tracking number ${clean}.`,
        });
        return;
      }
      setTrackedOrder({ ...(snap.data() as OrderTracking), id: snap.id });
    } catch {
      toast({ variant: 'destructive', title: 'Error', description: 'Could not look up order.' });
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    const paramTrack = searchParams.get('track');
    if (paramTrack) {
      setTrackInput(paramTrack);
      lookupTracking(paramTrack);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleSubmitProof = async (order: SalesTransaction) => {
    if (!proofRefNum.trim() && !proofImg) {
      toast({
        variant: 'destructive',
        title: 'Proof Required',
        description: 'Enter a reference number or upload a screenshot.',
      });
      return;
    }
    setUploadingProof(true);
    try {
      const token = user ? await user.getIdToken() : null;
      const apiRes = await fetch('/api/orders/submit-proof', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          orderId: order.id,
          referenceNumber: proofRefNum.trim(),
          proofImageDataUrl: proofImg,
        }),
      });
      const apiData = await apiRes.json();

      if (apiRes.status === 503 && apiData.code === 'ADMIN_CREDENTIALS_MISSING') {
        const nowIso = new Date().toISOString();
        await setDoc(
          doc(db, 'paymentProofs', order.id),
          {
            id: order.id,
            orderId: order.id,
            orderNumber: order.orderNumber || order.id,
            customerEmail: userEmail,
            method: order.paymentType,
            referenceNumber: proofRefNum.trim() || 'Uploaded Receipt',
            proofImageDataUrl: proofImg,
            status: 'Pending',
            submittedAt: nowIso,
          },
          { merge: true }
        );

        const nextHistory = [
          ...(order.statusHistory || []),
          {
            status: 'Payment Verification' as OrderStatus,
            note: `Proof submitted (${proofRefNum.trim() || 'screenshot'}).`,
            updatedBy: userEmail,
            timestamp: nowIso,
          },
        ];

        await updateDoc(doc(db, 'orders', order.id), {
          referenceNumber: proofRefNum.trim() || order.referenceNumber || null,
          proofOfPaymentId: order.id,
          status: 'Payment Verification',
          paymentStatus: 'Pending Verification',
          statusHistory: nextHistory,
          updatedAt: nowIso,
        });

        if (order.orderNumber) {
          await updateDoc(doc(db, 'orderTracking', order.orderNumber), {
            status: 'Payment Verification',
            paymentStatus: 'Pending Verification',
            statusHistory: nextHistory,
            updatedAt: nowIso,
          }).catch(() => {});
        }
      } else if (!apiRes.ok) {
        throw new Error(apiData.error || 'Unable to submit proof.');
      }

      toast({
        title: 'Payment Proof Submitted',
        description: 'Status updated to Payment Verification.',
      });
      setSelectedOrder(null);
      setProofRefNum('');
      setProofImg('');
    } catch {
      toast({ variant: 'destructive', title: 'Upload Failed', description: 'Please try again.' });
    } finally {
      setUploadingProof(false);
    }
  };

  return (
    <main className="flex-1 max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-10 pt-24 pb-20 space-y-12">
      <div className="space-y-2 border-b border-[#111111]/10 pb-8">
        <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-[#9B8463]">
          Live Fulfillment Status
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
          Order Tracking &amp; History
        </h1>
        <p className="text-sm text-[#292929]/70">
          Track your shipment using your HadriCo order number or manage orders in your account.
        </p>
      </div>

      <section className="rounded-2xl bg-[#F5F5F3] p-6 sm:p-8 space-y-6 border border-[#111111]/10">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookupTracking(trackInput);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-[#292929]/50" />
            <Input
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value)}
              placeholder="Enter Order Number (e.g. HDR-20261213-1234)"
              className="pl-10 h-11 bg-white font-mono text-sm uppercase"
            />
          </div>
          <Button
            type="submit"
            disabled={searching}
            className="h-11 px-8 rounded-full bg-[#111111] text-white hover:bg-[#292929] text-xs uppercase tracking-widest font-semibold"
          >
            {searching ? <Loader2 className="size-4 animate-spin" /> : 'Track Order'}
          </Button>
        </form>

        {trackedOrder && (
          <div className="bg-white rounded-2xl p-6 border border-[#111111]/10 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#F5F5F3]">
              <div>
                <p className="text-xs text-[#292929]/60">Order Reference</p>
                <h2 className="text-xl font-bold font-mono">{trackedOrder.orderNumber}</h2>
                <p className="text-xs text-[#292929]/60 mt-1">
                  {trackedOrder.maskedEmail} · {trackedOrder.paymentType} ({trackedOrder.paymentStatus})
                </p>
                {trackedOrder.trackingNumber && (
                  <p className="text-xs font-mono font-semibold text-[#9B8463] mt-1">
                    Courier Tracking: {trackedOrder.trackingNumber}
                  </p>
                )}
              </div>
              <div className="sm:text-right space-y-1">
                <Badge
                  className={cn(
                    'border text-xs px-3 py-1',
                    (ORDER_STATUS_META[trackedOrder.status] || ORDER_STATUS_META.Pending).badgeClass
                  )}
                >
                  {trackedOrder.status}
                </Badge>
                <p className="text-lg font-bold">{formatPHP(trackedOrder.totalAmount)}</p>
              </div>
            </div>

            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-[#292929]">
                Order Journey
              </p>
              {trackedOrder.status === 'Cancelled' || trackedOrder.status === 'Refunded' ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 font-medium">
                  This order has been marked as <strong>{trackedOrder.status}</strong>.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                  {TRACKING_PIPELINE.map((step, idx) => {
                    const currentIdx =
                      (ORDER_STATUS_META[trackedOrder.status] || ORDER_STATUS_META.Pending)
                        .stepIndex;
                    const reached = idx <= currentIdx;
                    return (
                      <div
                        key={step}
                        className={cn(
                          'p-2.5 rounded-xl border text-center space-y-1 transition-colors',
                          reached
                            ? 'bg-[#111111] text-white border-[#111111]'
                            : 'bg-[#F5F5F3] text-[#292929]/50 border-transparent'
                        )}
                      >
                        <div className="flex justify-center">
                          {reached ? (
                            <CheckCircle2 className="size-4 text-[#C6B293]" />
                          ) : (
                            <Clock className="size-4" />
                          )}
                        </div>
                        <p className="text-[10px] font-semibold leading-tight">{step}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2 border-t border-[#F5F5F3]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#292929]">Items</p>
              {trackedOrder.itemsSummary.map((item, i) => (
                <div key={i} className="flex justify-between text-sm">
                  <span>
                    {item.quantity}x {item.productName}{' '}
                    <span className="text-xs text-[#292929]/60">({item.variantDetails})</span>
                  </span>
                  <span className="font-semibold">{formatPHP(item.itemTotal)}</span>
                </div>
              ))}
            </div>

            {trackedOrder.statusHistory?.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-[#F5F5F3]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#292929]">
                  Status History
                </p>
                <div className="space-y-2">
                  {[...trackedOrder.statusHistory].reverse().map((h, i) => (
                    <div key={i} className="flex justify-between text-xs text-[#292929]/80">
                      <span>
                        <strong className="text-[#111111]">{h.status}</strong>
                        {h.note ? ` — ${h.note}` : ''}
                      </span>
                      <span className="text-[#292929]/55 shrink-0 ml-4">
                        {formatManilaDateTime(h.timestamp)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold tracking-tight">My Order History</h2>
          {!user && (
            <Button asChild variant="outline" className="rounded-full text-xs">
              <Link href="/login?redirect=/orders">Sign In to View History</Link>
            </Button>
          )}
        </div>

        {!user ? (
          <div className="p-10 rounded-2xl border border-dashed text-center text-sm text-[#292929]/65">
            Sign in with your customer email to view all past orders and upload payment proofs.
          </div>
        ) : ordersLoading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="size-7 animate-spin text-[#9B8463]" />
          </div>
        ) : !customerOrders || customerOrders.length === 0 ? (
          <div className="p-12 rounded-2xl border border-dashed text-center space-y-3">
            <Package className="size-9 mx-auto text-[#292929]/30" />
            <p className="text-sm font-medium">No online orders placed yet.</p>
            <Button asChild className="rounded-full bg-[#111111] text-white">
              <Link href="/collections">Shop Collection</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {customerOrders.map((order) => {
              const meta = ORDER_STATUS_META[order.status] || ORDER_STATUS_META.Pending;
              return (
                <div
                  key={order.id}
                  className="p-5 rounded-2xl border border-[#111111]/10 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#111111]/30 transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono font-bold text-sm">
                        {order.orderNumber || order.id}
                      </span>
                      <Badge className={cn('border text-[10px]', meta.badgeClass)}>
                        {meta.label}
                      </Badge>
                      {order.paymentStatus && (
                        <Badge variant="outline" className="text-[10px]">
                          Payment: {order.paymentStatus}
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-[#292929]/65">
                      {formatManilaDateTime(order.transactionDateTime)} · {order.totalQuantity}{' '}
                      item(s) · {order.paymentType}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-base font-bold">{formatPHP(order.totalAmount)}</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedOrder(order)}
                      className="rounded-full text-xs"
                    >
                      <Eye className="size-3.5 mr-1.5" /> Details
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <Dialog open={Boolean(selectedOrder)} onOpenChange={(o) => !o && setSelectedOrder(null)}>
        <DialogContent className="sm:max-w-xl bg-white max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-mono">
              {selectedOrder?.orderNumber || selectedOrder?.id}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Placed {formatManilaDateTime(selectedOrder?.transactionDateTime)}
            </DialogDescription>
          </DialogHeader>

          {selectedOrder && (
            <div className="space-y-5 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge
                  className={cn(
                    'border text-xs',
                    (ORDER_STATUS_META[selectedOrder.status] || ORDER_STATUS_META.Pending).badgeClass
                  )}
                >
                  Status: {selectedOrder.status}
                </Badge>
                <Badge variant="outline" className="text-xs">
                  {selectedOrder.paymentType} · {selectedOrder.paymentStatus || 'Unpaid'}
                </Badge>
              </div>

              <div className="space-y-2 border-y border-[#F5F5F3] py-4">
                {(selectedOrder.items || []).map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <div>
                      <p className="font-medium">{item.productName}</p>
                      <p className="text-xs text-[#292929]/60">
                        {item.variantDetails} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold">{formatPHP(item.itemTotal)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 text-xs">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{formatPHP(selectedOrder.subtotalAmount)}</span>
                </div>
                {(selectedOrder.discountAmount || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-{formatPHP(selectedOrder.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Shipping</span>
                  <span>{formatPHP(selectedOrder.shippingFee || 0)}</span>
                </div>
                <div className="flex justify-between font-bold text-base pt-2">
                  <span>Total</span>
                  <span>{formatPHP(selectedOrder.totalAmount)}</span>
                </div>
              </div>

              {selectedOrder.status === 'Awaiting Payment' && selectedOrder.paymentType !== 'COD' && (
                <div className="p-4 rounded-xl bg-[#F5F5F3] space-y-3">
                  <p className="text-xs font-bold">Submit Payment Proof</p>
                  <div className="space-y-1">
                    <Label className="text-xs">Reference Number</Label>
                    <Input
                      value={proofRefNum}
                      onChange={(e) => setProofRefNum(e.target.value)}
                      placeholder="Enter reference #"
                      className="bg-white font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Receipt Image</Label>
                    <label className="flex items-center justify-center gap-2 h-10 rounded-md border border-dashed border-[#111111]/25 bg-white cursor-pointer text-xs">
                      <Upload className="size-4" />
                      {proofImg ? 'Image Ready' : 'Upload Receipt Screenshot'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const c = await compressImageFile(file, 900, 0.78);
                          setProofImg(c);
                        }}
                      />
                    </label>
                  </div>
                  <Button
                    type="button"
                    disabled={uploadingProof}
                    onClick={() => handleSubmitProof(selectedOrder)}
                    className="w-full rounded-full bg-[#111111] text-white"
                  >
                    {uploadingProof ? <Loader2 className="size-4 animate-spin" /> : 'Submit for Verification'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}

export default function OrdersPage() {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center pt-28 pb-20">
          <Loader2 className="size-8 animate-spin text-[#9B8463]" />
        </div>
      }
    >
      <OrdersTrackingContent />
    </Suspense>
  );
}
