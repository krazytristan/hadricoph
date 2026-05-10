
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
import { 
  Eye, 
  Calendar, 
  Printer, 
  Loader2, 
  ShoppingBag, 
  ReceiptText, 
  Download, 
  Trash2, 
  CheckCircle2, 
  RefreshCw, 
  XCircle, 
  Clock,
  User,
  CreditCard,
  Banknote,
  Smartphone,
  FileText,
  UserCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { SalesTransaction, StaffMember, OrderStatus, SalesItem } from '../types';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from '@/components/ui/separator';

const STATUS_CONFIG: Record<OrderStatus, { label: string, color: string, icon: any }> = {
  Pending: { label: 'Pending', color: 'bg-yellow-500/10 text-yellow-500', icon: Clock },
  Processing: { label: 'Processing', color: 'bg-blue-500/10 text-blue-500', icon: RefreshCw },
  Completed: { label: 'Completed', color: 'bg-emerald-500/10 text-emerald-500', icon: CheckCircle2 },
  Refunded: { label: 'Refunded', color: 'bg-purple-500/10 text-purple-500', icon: RefreshCw },
  Cancelled: { label: 'Cancelled', color: 'bg-destructive/10 text-destructive', icon: XCircle },
};

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [viewingSale, setViewingSale] = useState<SalesTransaction | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase().trim();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  const isAuthorizedStaff = useMemo(() => {
    if (!mounted || isProfileLoading || !user) return false;
    const userEmail = user.email?.toLowerCase().trim();
    if (userEmail === 'admin@hadrico.ph') return true;
    return !!staffProfile;
  }, [mounted, isProfileLoading, user, staffProfile]);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase().trim();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const salesQuery = useMemoFirebase(() => {
    if (!mounted || isProfileLoading || !user || !isAuthorizedStaff) return null;
    
    return query(
      collection(db, 'salesTransactions'),
      orderBy('transactionDateTime', 'desc')
    );
  }, [db, isAuthorizedStaff, isProfileLoading, mounted, user]);

  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);
  const isLoading = isSalesLoading || isProfileLoading || !mounted;

  const handleFullLedgerExport = () => {
    if (!sales || sales.length === 0) return;

    const header = "TRANSACTION LEDGER EXPORT - HADRICO CLOTHING PH\n";
    const subheader = `Generated: ${format(new Date(), 'yyyy-MM-dd HH:mm:ss')}\n`;
    const separator = "--------------------------------------------------\n";
    
    const content = sales.map(s => {
      return `[${format(new Date(s.transactionDateTime), 'yyyy-MM-dd HH:mm')}] ID: ${s.id} | Member: ${s.customerName || 'Guest'} | Status: ${s.status} | Total: ₱${s.totalAmount} | Payment: ${s.paymentType} ${s.referenceNumber ? `(Ref: ${s.referenceNumber})` : ''}`;
    }).join('\n');

    const totalRevenue = sales.reduce((acc, s) => acc + s.totalAmount, 0);
    const summary = `\n${separator}Total Transactions: ${sales.length}\nGross Revenue: ₱${totalRevenue.toLocaleString()}\n${separator}`;

    const blob = new Blob([header + subheader + separator + content + summary], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Studio-Ledger-${format(new Date(), 'yyyy-MM-dd')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast({ title: "Ledger Exported", description: "The full transaction history has been saved." });
  };

  const handleDeleteTransaction = (id: string) => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Denied", description: "Insufficient credentials." });
      return;
    }
    if (!confirm(`Confirm deletion of transaction ${id}?`)) return;
    
    const txRef = doc(db, 'salesTransactions', id);
    deleteDocumentNonBlocking(txRef);
    toast({ title: "Purged", description: `Transaction ${id} removed.` });
  };

  const handleUpdateStatus = (id: string, newStatus: OrderStatus) => {
    const txRef = doc(db, 'salesTransactions', id);
    updateDocumentNonBlocking(txRef, { status: newStatus });
    toast({ title: "Updated", description: `Order ${id} marked as ${newStatus}.` });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tighter">Transaction Ledger</h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-[0.3em]">Studio Order History</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2 border-white/10 hover:bg-white/5 text-[9px] font-bold uppercase tracking-widest h-9 px-6 rounded-full">
              <Calendar className="size-3.5 text-primary" />
              Filter Records
            </Button>
            <Button 
              className="gap-2 bg-primary text-black font-bold shadow-[0_0_15px_rgba(212,175,55,0.1)] text-[9px] uppercase tracking-widest h-9 px-6 rounded-full"
              onClick={handleFullLedgerExport}
            >
              <Download className="size-3.5" />
              Export Bulk Audit
            </Button>
          </div>
        </div>

        <Card className="border-white/5 bg-card/50 backdrop-blur-sm shadow-2xl overflow-hidden">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-32 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-muted-foreground font-bold uppercase tracking-widest text-[9px]">Syncing Live Audit...</p>
              </div>
            ) : !sales || sales.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 gap-6 text-muted-foreground">
                <div className="size-20 rounded-full bg-secondary/30 flex items-center justify-center border border-white/5">
                  <ShoppingBag className="size-10 opacity-10" />
                </div>
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">No transactions recorded</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-white/[0.03]">
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground py-5 px-6">Order ID</TableHead>
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Identity</TableHead>
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Timestamp</TableHead>
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Payment</TableHead>
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Status</TableHead>
                    <TableHead className="text-right text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Total</TableHead>
                    <TableHead className="text-right text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-6">Audit</TableHead>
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
                            <ReceiptText className="size-3 text-primary opacity-50" />
                            {sale.id}
                          </div>
                        </TableCell>
                        <TableCell>
                           <div className="flex items-center gap-2">
                              <UserCircle className={cn("size-3.5", sale.customerId ? "text-primary" : "text-muted-foreground/30")} />
                              <div className="flex flex-col">
                                <span className="text-[10px] font-bold text-white uppercase tracking-tight">{sale.customerName || 'Guest Shopper'}</span>
                                {sale.customerId && <span className="text-[8px] text-primary/60 font-bold uppercase tracking-widest">Society Member</span>}
                              </div>
                           </div>
                        </TableCell>
                        <TableCell className="text-[10px] text-muted-foreground font-bold uppercase tracking-tight">
                          {mounted ? format(new Date(sale.transactionDateTime), 'MMM dd, yyyy • hh:mm a') : '...'}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <Badge variant="outline" className="text-[8px] font-bold text-white uppercase tracking-tighter border-white/10 bg-white/5 w-fit">
                              {sale.paymentType}
                            </Badge>
                            {sale.referenceNumber && (
                              <span className="text-[8px] text-primary font-mono opacity-60">Ref: {sale.referenceNumber}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className={cn("h-7 px-3 rounded-full text-[9px] font-bold uppercase tracking-widest gap-2", status.color)}>
                                <StatusIcon className="size-3" />
                                {status.label}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-card border-white/10 shadow-2xl">
                              {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                                <DropdownMenuItem 
                                  key={key} 
                                  className="text-[9px] font-bold uppercase tracking-widest text-white hover:bg-white/5 cursor-pointer"
                                  onClick={() => handleUpdateStatus(sale.id, key as OrderStatus)}
                                >
                                  {config.label}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                        <TableCell className="text-right font-bold text-primary text-xs">
                          ₱{sale.totalAmount.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right px-6">
                          <div className="flex justify-end gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="size-8 text-white hover:text-primary rounded-full"
                              onClick={() => setViewingSale(sale)}
                            >
                              <Eye className="size-3.5" />
                            </Button>
                            {isAdmin && (
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="size-8 text-destructive hover:bg-destructive/10 rounded-full"
                                onClick={() => handleDeleteTransaction(sale.id)}
                              >
                                <Trash2 className="size-3.5" />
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

      {/* Invoice Modal */}
      <Dialog open={!!viewingSale} onOpenChange={(open) => !open && setViewingSale(null)}>
        <DialogContent className="sm:max-w-[500px] bg-card border-white/10 text-white p-0 overflow-hidden print-receipt">
          <DialogHeader className="p-0 h-0 overflow-hidden">
             <DialogTitle className="sr-only">Electronic Sales Invoice Audit</DialogTitle>
             <DialogDescription className="sr-only">Detailed breakdown of transaction record.</DialogDescription>
          </DialogHeader>
          <ReceiptModal sale={viewingSale} />
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function ReceiptModal({ sale }: { sale: SalesTransaction | null }) {
  const db = useFirestore();
  const { toast } = useToast();
  
  const itemsQuery = useMemoFirebase(() => {
    if (!sale) return null;
    return collection(db, 'salesTransactions', sale.id, 'salesItems');
  }, [db, sale?.id]);

  const { data: items, isLoading } = useCollection<SalesItem>(itemsQuery);

  const handlePrint = () => {
    window.print();
  };

  const handleSaveAudit = () => {
    if (!sale || !items) return;
    
    const auditText = `
HADRICO CLOTHING PH - SALES AUDIT
---------------------------------
Invoice Ref: ${sale.id}
Shopper: ${sale.customerName || 'Guest'}
Date: ${format(new Date(sale.transactionDateTime), 'MMM dd, yyyy • HH:mm')}
Authorized: ${sale.staffMemberId}
Payment: ${sale.paymentType} ${sale.referenceNumber ? `(Ref: ${sale.referenceNumber})` : ''}

ITEMS:
${items.map(item => `- ${item.productName} (${item.variantDetails}): ${item.quantity}x @ ₱${item.unitPrice} = ₱${item.unitPrice * item.quantity}`).join('\n')}

SUMMARY:
Subtotal: ₱${sale.subtotalAmount}
Discount: ₱${sale.discountAmount || 0}
Total: ₱${sale.totalAmount}
${sale.paymentType === 'Cash' ? `
Amount Received: ₱${sale.amountTendered || sale.totalAmount}
Change Due: ₱${sale.changeDue || 0}` : ''}
---------------------------------
Generated for Boutique Portal Archive.
    `;

    const blob = new Blob([auditText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Audit-${sale.id}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast({ title: "Audit Saved", description: `Transaction record ${sale.id} downloaded.` });
  };

  if (!sale) return null;

  return (
    <div className="flex flex-col h-full bg-card">
      <div className="p-8 space-y-8 max-h-[80vh] overflow-y-auto scrollbar-hide">
        {/* Boutique Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center text-black font-bold text-2xl mx-auto shadow-[0_0_20px_rgba(212,175,55,0.2)]">
            H
          </div>
          <h2 className="text-xl font-headline font-bold uppercase tracking-tighter">HadriCo Clothing Ph</h2>
          <div className="text-[9px] text-muted-foreground font-bold uppercase tracking-[0.2em] space-y-1">
            <p>61 A. Mabini St. Brgy 5, Lipa City</p>
            <p>ELECTRONIC SALES INVOICE</p>
          </div>
        </div>

        <Separator className="bg-white/5" />

        {/* Transaction Metadata */}
        <div className="grid grid-cols-2 gap-4 text-[10px] font-bold uppercase tracking-widest">
          <div className="space-y-1">
            <p className="text-muted-foreground">Invoice Ref.</p>
            <p className="text-white font-mono">{sale.id}</p>
          </div>
          <div className="space-y-1 text-right">
            <p className="text-muted-foreground">Session Timestamp</p>
            <p className="text-white">{format(new Date(sale.transactionDateTime), 'MMM dd, yyyy • HH:mm')}</p>
          </div>
          <div className="space-y-1">
            <p className="text-muted-foreground">Shopper Identity</p>
            <div className="flex items-center gap-1.5 text-white">
              <UserCircle className={cn("size-3", sale.customerId ? "text-primary" : "text-muted-foreground/30")} />
              <span>{sale.customerName || 'Guest'}</span>
            </div>
          </div>
          <div className="space-y-1 text-right">
            <p className="text-muted-foreground">Payment Channel</p>
            <div className="flex items-center justify-end gap-1.5 text-white">
              {sale.paymentType === 'Cash' && <Banknote className="size-3" />}
              {sale.paymentType === 'GCash' && <Smartphone className="size-3 text-[#007DFE]" />}
              {sale.paymentType === 'Maya' && <CreditCard className="size-3 text-emerald-500" />}
              <span>{sale.paymentType}</span>
            </div>
            {sale.referenceNumber && (
              <p className="text-[9px] text-primary font-mono mt-1">Ref: {sale.referenceNumber}</p>
            )}
          </div>
        </div>

        <Separator className="bg-white/5" />

        {/* Line Items */}
        <div className="space-y-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary">Audit Summary</p>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-6 animate-spin text-primary opacity-20" />
            </div>
          ) : (
            <div className="space-y-4">
              {items?.map((item) => (
                <div key={item.id} className="flex justify-between items-start group">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-white uppercase tracking-tight">{item.productName}</p>
                    <p className="text-[9px] text-muted-foreground font-bold uppercase tracking-tighter opacity-60">
                      {item.variantDetails} • Qty: {item.quantity}
                    </p>
                  </div>
                  <p className="text-xs font-bold text-white font-mono">
                    ₱{(item.unitPrice * item.quantity).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <Separator className="bg-white/5" />

        {/* Totals */}
        <div className="space-y-2">
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <span>Subtotal</span>
            <span>₱{sale.subtotalAmount.toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            <span>Discounts</span>
            <span>-₱{(sale.discountAmount || 0).toLocaleString()}</span>
          </div>
          <div className="flex justify-between text-xl font-headline font-bold text-white border-t border-white/5 pt-4">
            <span className="uppercase tracking-tighter">Net Total</span>
            <span className="text-primary">₱{sale.totalAmount.toLocaleString()}</span>
          </div>

          {sale.paymentType === 'Cash' && sale.amountTendered !== undefined && (
            <div className="pt-4 space-y-2 border-t border-white/5 border-dashed">
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                <span>Amount Received</span>
                <span className="text-white">₱{sale.amountTendered.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-emerald-500">
                <span>Change Due</span>
                <span>₱{sale.changeDue?.toLocaleString() || '0'}</span>
              </div>
            </div>
          )}
        </div>

        {/* Policy Footer */}
        <div className="pt-8 text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/5 text-[8px] font-bold uppercase tracking-widest text-muted-foreground">
             <CheckCircle2 className="size-2.5 text-emerald-500" /> Verified Audit Record
          </div>
          <p className="text-[9px] text-muted-foreground/40 font-bold uppercase tracking-[0.2em] leading-loose">
            Boutique Studio Exclusive. <br />
            Lipa City Ph Operations.
          </p>
        </div>
      </div>

      <div className="p-4 bg-white/5 border-t border-white/5 flex gap-2 no-print">
        <Button variant="outline" className="flex-1 rounded-full border-white/10 text-[10px] font-bold uppercase tracking-widest h-11" onClick={handlePrint}>
          <Printer className="size-4 mr-2" /> Print PDF
        </Button>
        <Button className="flex-1 rounded-full bg-primary text-black font-bold text-[10px] uppercase tracking-widest h-11 shadow-[0_4px_20px_rgba(212,175,55,0.2)]" onClick={handleSaveAudit}>
          <Download className="size-4 mr-2" /> Save Audit
        </Button>
      </div>
    </div>
  );
}
