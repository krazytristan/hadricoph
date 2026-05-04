"use client";

import React, { useState, useEffect, useMemo } from 'react';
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
import { Eye, Calendar, Printer, Loader2, ShoppingBag, ReceiptText, Download, Trash2, CheckCircle2, RefreshCw, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { SalesTransaction, StaffMember, OrderStatus } from '../types';
import { format } from 'date-fns';
import { deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const STATUS_CONFIG: Record<OrderStatus, { label: string, color: string, icon: any }> = {
  Pending: { label: 'Pending', color: 'bg-yellow-500/10 text-yellow-500', icon: Clock },
  Processing: { label: 'Processing', color: 'bg-blue-500/10 text-blue-500', icon: RefreshCw },
  Completed: { label: 'Completed', color: 'bg-emerald-500/10 text-emerald-500', icon: CheckCircle2 },
  Refunded: { label: 'Refunded', color: 'bg-purple-500/10 text-purple-500', icon: Printer },
  Cancelled: { label: 'Cancelled', color: 'bg-destructive/10 text-destructive', icon: XCircle },
};

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

  useEffect(() => {
    setMounted(true);
  }, []);

  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  const isAuthorized = useMemo(() => {
    if (!mounted || isProfileLoading || !user) return false;
    const userEmail = user.email?.toLowerCase();
    return userEmail === 'admin@hadrico.ph' || !!staffProfile;
  }, [mounted, isProfileLoading, user, staffProfile]);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const salesQuery = useMemoFirebase(() => {
    // CRITICAL: Only fire query if user is explicitly authorized and mounted
    if (!mounted || !isAuthorized || !user) return null;
    
    return query(
      collection(db, 'salesTransactions'),
      orderBy('transactionDateTime', 'desc')
    );
  }, [db, isAuthorized, mounted, user]);

  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);
  const isLoading = isSalesLoading || isProfileLoading || !mounted;

  const handleDeleteTransaction = (id: string) => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Access Denied", description: "Only administrators can delete records." });
      return;
    }
    if (!confirm(`Are you sure you want to delete transaction ${id}?`)) return;
    
    const txRef = doc(db, 'salesTransactions', id);
    deleteDocumentNonBlocking(txRef);
    toast({ title: "Transaction Deleted", description: `Record ${id} removed.` });
  };

  const handleUpdateStatus = (id: string, newStatus: OrderStatus) => {
    const txRef = doc(db, 'salesTransactions', id);
    updateDocumentNonBlocking(txRef, { status: newStatus });
    toast({ title: "Status Updated", description: `Order ${id} is now ${newStatus}.` });
  };

  if (mounted && !isProfileLoading && !isAuthorized) {
    return (
      <Shell>
        <div className="flex flex-col items-center justify-center py-48 text-muted-foreground italic">
          Access Restricted. Only staff members can view the order ledger.
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Order Management</h1>
            <p className="text-sm text-muted-foreground font-medium">Boutique transaction ledger and fulfillment</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2 border-white/10 hover:bg-white/5 text-xs font-bold uppercase tracking-widest">
              <Calendar className="size-4 text-primary" />
              Filter
            </Button>
            <Button className="gap-2 bg-primary text-black font-bold shadow-[0_0_15px_rgba(212,175,55,0.2)] text-xs uppercase tracking-widest">
              <Download className="size-4" />
              Export
            </Button>
          </div>
        </div>

        <Card className="border-white/5 bg-card shadow-2xl overflow-hidden">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-32 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-muted-foreground font-medium uppercase tracking-widest text-[10px]">Syncing live ledger...</p>
              </div>
            ) : !sales || sales.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 gap-6 text-muted-foreground">
                <div className="size-20 rounded-full bg-secondary/30 flex items-center justify-center">
                  <ShoppingBag className="size-10 opacity-10" />
                </div>
                <p className="font-bold text-white">No Sales Records Found</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-white/[0.03]">
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground py-5 px-6">ID</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Date / Time</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Channel</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Status</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Amount</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-6">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => {
                    const status = STATUS_CONFIG[sale.status] || STATUS_CONFIG.Pending;
                    const StatusIcon = status.icon;

                    return (
                      <TableRow key={sale.id} className="border-white/5 hover:bg-white/[0.01] transition-colors group">
                        <TableCell className="font-mono font-bold text-[10px] text-white px-6">
                          <div className="flex items-center gap-2">
                            <ReceiptText className="size-3 text-primary" />
                            {sale.id}
                          </div>
                        </TableCell>
                        <TableCell className="text-[11px] text-muted-foreground font-medium">
                          {mounted ? format(new Date(sale.transactionDateTime), 'MMM dd, yyyy • hh:mm a') : '...'}
                        </TableCell>
                        <TableCell>
                          <span className="text-xs font-bold text-white uppercase tracking-tighter">
                            {sale.staffMemberId === 'ONLINE_ORDER' ? 'Online' : 'In-Store'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className={cn("h-7 px-3 rounded-full text-[9px] font-bold uppercase tracking-widest gap-2", status.color)}>
                                <StatusIcon className="size-3" />
                                {status.label}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-card border-white/10">
                              {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                                <DropdownMenuItem 
                                  key={key} 
                                  className="text-[10px] font-bold uppercase tracking-widest text-white hover:bg-white/5"
                                  onClick={() => handleUpdateStatus(sale.id, key as OrderStatus)}
                                >
                                  {config.label}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                        <TableCell className="text-right font-bold text-primary">
                          ₱{sale.totalAmount.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right px-6">
                          <div className="flex justify-end gap-1 opacity-50 group-hover:opacity-100 transition-opacity">
                            <Button variant="ghost" size="icon" className="size-8 text-white hover:text-primary transition-all">
                              <Eye className="size-4" />
                            </Button>
                            {isAdmin && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="size-8 text-destructive hover:bg-destructive/10 transition-all"
                                onClick={() => handleDeleteTransaction(sale.id)}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}