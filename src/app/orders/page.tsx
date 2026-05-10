
"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Shell } from '@/components/layout/Shell';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { 
  ShoppingBag, 
  ReceiptText, 
  Loader2, 
  Clock, 
  CheckCircle2, 
  RefreshCw, 
  XCircle,
  Eye,
  Calendar,
  CreditCard
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, query, where, orderBy, limit } from 'firebase/firestore';
import { SalesTransaction, OrderStatus } from '../types';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

const STATUS_CONFIG: Record<OrderStatus, { label: string, color: string, icon: any }> = {
  Pending: { label: 'Pending', color: 'bg-yellow-500/10 text-yellow-500', icon: Clock },
  Processing: { label: 'Processing', color: 'bg-blue-500/10 text-blue-500', icon: RefreshCw },
  Completed: { label: 'Completed', color: 'bg-emerald-500/10 text-emerald-500', icon: CheckCircle2 },
  Refunded: { label: 'Refunded', color: 'bg-purple-500/10 text-purple-500', icon: RefreshCw },
  Cancelled: { label: 'Cancelled', color: 'bg-destructive/10 text-destructive', icon: XCircle },
};

export default function MyOrdersPage() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { user } = useUser();

  useEffect(() => {
    setMounted(true);
  }, []);

  const ordersQuery = useMemoFirebase(() => {
    // Strictly wait for identity confirmation
    if (!mounted || !user || !user.email) return null;
    
    const customerId = user.email.toLowerCase().trim();
    
    return query(
      collection(db, 'salesTransactions'),
      where('customerId', '==', customerId),
      orderBy('transactionDateTime', 'desc'),
      limit(50)
    );
  }, [db, user, mounted]);

  const { data: orders, isLoading } = useCollection<SalesTransaction>(ordersQuery);

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight flex items-center gap-3">
              <ShoppingBag className="size-6 text-primary" /> My Order Portal
            </h1>
            <p className="text-sm text-muted-foreground font-medium">Track your premium HadriCo Ph selections</p>
          </div>
          <Button variant="outline" className="border-white/10 text-white font-bold text-[10px] uppercase tracking-widest h-10 px-6 rounded-full">
            <Calendar className="size-4 mr-2 text-primary" /> Filter History
          </Button>
        </div>

        <Card className="border-white/5 bg-card/30 shadow-2xl overflow-hidden backdrop-blur-xl">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-48 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Order Ledger...</p>
              </div>
            ) : !orders || orders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-48 gap-8 text-center">
                <div className="size-24 rounded-full bg-white/5 flex items-center justify-center border border-white/5">
                  <ShoppingBag className="size-12 opacity-10 text-primary" />
                </div>
                <div className="space-y-2">
                  <p className="text-lg font-bold text-white font-headline uppercase">No Orders Found</p>
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto">Your boutique history is currently empty. Start your journey by browsing our collections.</p>
                </div>
                <Button asChild className="bg-primary text-black font-bold uppercase tracking-widest text-[10px] px-8 rounded-full h-11">
                  <Link href="/collections">Shop New Arrivals</Link>
                </Button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-white/[0.03]">
                    <TableRow className="border-white/5 hover:bg-transparent">
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground py-6 px-8">Reference</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Order Date</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Status</TableHead>
                      <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Payment</TableHead>
                      <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total</TableHead>
                      <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-8">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => {
                      const status = STATUS_CONFIG[order.status] || STATUS_CONFIG.Pending;
                      const StatusIcon = status.icon;

                      return (
                        <TableRow key={order.id} className="border-white/5 hover:bg-white/[0.01] transition-colors group">
                          <TableCell className="font-mono font-bold text-[11px] text-white px-8">
                            <div className="flex items-center gap-2">
                              <ReceiptText className="size-3.5 text-primary opacity-50" />
                              {order.id}
                            </div>
                          </TableCell>
                          <TableCell className="text-[11px] text-muted-foreground font-medium">
                            {mounted ? format(new Date(order.transactionDateTime), 'MMM dd, yyyy') : '...'}
                          </TableCell>
                          <TableCell>
                            <div className={cn("inline-flex items-center px-4 py-1.5 rounded-full text-[9px] font-bold uppercase tracking-widest gap-2", status.color)}>
                              <StatusIcon className="size-3" />
                              {status.label}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2 text-[10px] font-bold text-white uppercase tracking-tighter">
                              <CreditCard className="size-3 text-primary opacity-50" />
                              {order.paymentType}
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-bold text-primary text-sm">
                            ₱{order.totalAmount.toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right px-8">
                            <Button variant="ghost" size="icon" className="size-8 text-white hover:text-primary transition-all rounded-full hover:bg-white/5">
                              <Eye className="size-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
