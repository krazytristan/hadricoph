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
  CreditCard,
  Banknote,
  Smartphone,
  FileText,
  ChevronRight,
  Search,
  FileSpreadsheet
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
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
  Pending: { label: 'Pending', color: 'bg-amber-500/10 text-amber-600', icon: Clock },
  Processing: { label: 'Processing', color: 'bg-blue-500/10 text-blue-600', icon: RefreshCw },
  Completed: { label: 'Completed', color: 'bg-emerald-500/10 text-emerald-600', icon: CheckCircle2 },
  Refunded: { label: 'Refunded', color: 'bg-purple-500/10 text-purple-600', icon: RefreshCw },
  Cancelled: { label: 'Cancelled', color: 'bg-destructive/10 text-destructive', icon: XCircle },
};

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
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

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase().trim();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const salesQuery = useMemoFirebase(() => {
    if (!mounted || !user) return null;
    return query(collection(db, 'salesTransactions'), orderBy('transactionDateTime', 'desc'));
  }, [db, mounted, user]);

  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);
  const isLoading = isSalesLoading || isProfileLoading || !mounted;

  const filteredSales = useMemo(() => {
    if (!sales) return [];
    return sales.filter(s => 
      s.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.paymentType.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.referenceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.status.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [sales, searchTerm]);

  const handleFullLedgerExport = () => {
    if (!sales || sales.length === 0) return;
    const content = filteredSales.map(s => `[${format(new Date(s.transactionDateTime), 'yyyy-MM-dd HH:mm')}] ID: ${s.id} | ${s.status} | ₱${s.totalAmount} | ${s.paymentType}`).join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HadriCo-Ledger-${format(new Date(), 'yyyy-MM-dd')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Archive Exported", description: "Text ledger saved." });
  };

  const handleExportCSV = () => {
    if (!sales || sales.length === 0) return;
    
    const headers = ['Order ID', 'Date', 'Time', 'Payment Channel', 'Status', 'Reference', 'Qty', 'Subtotal', 'Discount', 'Total Settlement'];
    const rows = filteredSales.map(s => [
      `"${s.id}"`,
      format(new Date(s.transactionDateTime), 'yyyy-MM-dd'),
      format(new Date(s.transactionDateTime), 'hh:mm a'),
      s.paymentType,
      s.status,
      `"${s.referenceNumber || 'N/A'}"`,
      s.totalQuantity || 0,
      s.subtotalAmount,
      s.discountAmount,
      s.totalAmount
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HadriCo-Sales-Export-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "CSV Exported", description: "Operational spreadsheet saved." });
  };

  const handleDeleteTransaction = (id: string) => {
    if (!isAdmin) return;
    if (!confirm(`Permanently remove transaction ${id} from archival records?`)) return;
    deleteDocumentNonBlocking(doc(db, 'salesTransactions', id));
    toast({ title: "Record Deleted", description: `Transaction ${id} purged.` });
  };

  const handleUpdateStatus = (id: string, newStatus: OrderStatus) => {
    updateDocumentNonBlocking(doc(db, 'salesTransactions', id), { status: newStatus });
    toast({ title: "Status Updated", description: `Order ${id} is now ${newStatus}.` });
  };

  return (
    <Shell>
      <div className="space-y-6 h-full flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 no-print">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tight">Sales History</h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">Complete Transaction Registry & Archive</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl h-10 px-6 uppercase text-[9px] font-bold tracking-widest bg-white" onClick={handleFullLedgerExport}>
              <Download className="size-3.5 mr-2" /> Export TXT
            </Button>
            <Button variant="outline" className="rounded-xl h-10 px-6 uppercase text-[9px] font-bold tracking-widest bg-white border-primary/20 text-primary hover:bg-primary/5" onClick={handleExportCSV}>
              <FileSpreadsheet className="size-3.5 mr-2" /> Export CSV
            </Button>
          </div>
        </div>

        <Card className="rounded-xl shadow-sm overflow-hidden border bg-white flex-1 flex flex-col no-print">
          <div className="p-6 border-b bg-muted/5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/40" />
              <Input 
                placeholder="SEARCH BY ORDER ID, METHOD, STATUS, OR REFERENCE..." 
                className="pl-10 h-10 bg-muted/20 border-none rounded-lg text-[9px] font-bold uppercase tracking-widest placeholder:text-muted-foreground/30 focus-visible:ring-primary/20"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-4">
              <Badge variant="outline" className="rounded-full px-4 h-7 text-[8px] font-bold uppercase tracking-widest border-primary/20 bg-primary/5 text-primary">
                {filteredSales.length} Transactions Found
              </Badge>
            </div>
          </div>

          <div className="flex-1 overflow-x-auto">
            {isLoading ? (
              <div className="h-64 flex flex-col items-center justify-center gap-4">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Archive...</p>
              </div>
            ) : filteredSales.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center gap-6 text-muted-foreground opacity-20">
                <ReceiptText className="size-16" />
                <p className="text-[10px] font-bold uppercase tracking-[0.3em]">No records detected</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/10 sticky top-0 z-10">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-8 py-5 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Order Identity</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Timestamp</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Payment Channel</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Qty</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Status</TableHead>
                    <TableHead className="text-right text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Amount</TableHead>
                    <TableHead className="text-right px-8 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSales.map((sale) => {
                    const status = STATUS_CONFIG[sale.status] || STATUS_CONFIG.Pending;
                    const StatusIcon = status.icon;

                    return (
                      <TableRow key={sale.id} className="hover:bg-muted/5 transition-colors group border-b last:border-0">
                        <TableCell className="px-8 py-4">
                          <div className="flex items-center gap-3">
                            <ReceiptText className="size-4 text-muted-foreground/30" />
                            <span className="font-mono font-bold text-[11px] text-black tracking-tight">{sale.id}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-black uppercase">{format(new Date(sale.transactionDateTime), 'MMM dd, yyyy')}</span>
                            <span className="text-[8px] font-bold text-muted-foreground uppercase opacity-60">{format(new Date(sale.transactionDateTime), 'hh:mm a')}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5">
                              {sale.paymentType === 'Cash' && <Banknote className="size-3 text-emerald-600" />}
                              {sale.paymentType === 'GCash' && <Smartphone className="size-3 text-blue-600" />}
                              {sale.paymentType === 'Maya' && <CreditCard className="size-3 text-emerald-500" />}
                              <span className="text-[9px] font-bold uppercase tracking-tight text-black">{sale.paymentType}</span>
                            </div>
                            {sale.referenceNumber && (
                              <span className="text-[8px] font-bold text-muted-foreground/50 font-mono">REF: {sale.referenceNumber}</span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                           <span className="text-[10px] font-bold text-black">{sale.totalQuantity || '—'}</span>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className={cn("h-7 px-3 rounded-full text-[8px] font-bold uppercase tracking-widest gap-2", status.color)}>
                                <StatusIcon className="size-3" />
                                {status.label}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-white border rounded-xl shadow-xl">
                              {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                                <DropdownMenuItem 
                                  key={key} 
                                  className="text-[9px] font-bold uppercase tracking-widest py-2 cursor-pointer hover:bg-muted"
                                  onClick={() => handleUpdateStatus(sale.id, key as OrderStatus)}
                                >
                                  {config.label}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-bold text-xs text-primary font-mono">₱{sale.totalAmount.toLocaleString()}</span>
                        </TableCell>
                        <TableCell className="text-right px-8">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                            <Button variant="ghost" size="icon" className="size-9 rounded-full text-black hover:bg-muted" onClick={() => setViewingSale(sale)}>
                              <Eye className="size-4" />
                            </Button>
                            {isAdmin && (
                              <Button variant="ghost" size="icon" className="size-9 rounded-full text-destructive hover:bg-destructive/10" onClick={() => handleDeleteTransaction(sale.id)}>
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
          </div>
        </Card>
      </div>

      <Dialog open={!!viewingSale} onOpenChange={(open) => !open && setViewingSale(null)}>
        <DialogContent className="sm:max-w-xl bg-white p-0 border-none rounded-none shadow-3xl overflow-hidden print:shadow-none">
          <DialogHeader className="sr-only">
             <DialogTitle>Sales Audit Record</DialogTitle>
             <DialogDescription>Detailed breakdown of transaction {viewingSale?.id}</DialogDescription>
          </DialogHeader>
          <ReceiptModal sale={viewingSale} />
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

function ReceiptModal({ sale }: { sale: SalesTransaction | null }) {
  const db = useFirestore();
  
  const itemsQuery = useMemoFirebase(() => {
    if (!sale) return null;
    return collection(db, 'salesTransactions', sale.id, 'salesItems');
  }, [db, sale?.id]);

  const { data: items, isLoading } = useCollection<SalesItem>(itemsQuery);

  const handlePrint = () => window.print();

  if (!sale) return null;

  return (
    <div className="flex flex-col bg-white print-section">
      <div className="p-10 space-y-10">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-black text-primary flex items-center justify-center font-bold text-3xl mx-auto rounded-xl">H</div>
          <h2 className="text-xl font-bold uppercase tracking-tight">HadriCo Clothing Ph</h2>
          <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Electronic Sales Invoice Audit</p>
        </div>

        <div className="grid grid-cols-2 gap-8 text-[10px] font-bold uppercase tracking-widest border-y border-muted py-8">
          <div className="space-y-4">
            <div className="space-y-1"><p className="opacity-30">Audit Reference</p><p className="font-mono text-black">{sale.id}</p></div>
            <div className="space-y-1"><p className="opacity-30">Payment Channel</p><p className="text-black">{sale.paymentType}</p></div>
          </div>
          <div className="space-y-4 text-right">
            <div className="space-y-1"><p className="opacity-30">Timestamp</p><p className="text-black">{format(new Date(sale.transactionDateTime), 'MMM dd, yyyy • HH:mm')}</p></div>
            <div className="space-y-1"><p className="opacity-30">Authorized By</p><p className="text-black">{sale.staffMemberId.split('@')[0]}</p></div>
          </div>
        </div>

        <div className="space-y-6">
          <h4 className="text-[10px] font-bold uppercase tracking-[0.4em] text-primary border-b pb-2">Line Items</h4>
          {isLoading ? (
            <div className="flex justify-center py-10 opacity-20"><Loader2 className="size-6 animate-spin" /></div>
          ) : (
            <div className="space-y-4">
              {items?.map((item) => (
                <div key={item.id} className="flex justify-between items-start">
                  <div className="space-y-1">
                    <p className="text-[11px] font-bold text-black uppercase">{item.productName}</p>
                    <p className="text-[8px] font-bold text-muted-foreground uppercase opacity-50">{item.variantDetails} • QTY: {item.quantity}</p>
                  </div>
                  <p className="text-[11px] font-bold text-black font-mono">₱{(item.unitPrice * item.quantity).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-3 bg-muted/20 p-8 border rounded-xl">
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest opacity-40"><span>Subtotal</span><span>₱{sale.subtotalAmount.toLocaleString()}</span></div>
          <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest opacity-40"><span>Applied Discounts</span><span>-₱{(sale.discountAmount || 0).toLocaleString()}</span></div>
          <Separator className="my-2 bg-black/5" />
          <div className="flex justify-between text-2xl font-bold text-black border-t border-black/5 pt-4">
            <span className="uppercase tracking-tighter">Net Settlement</span>
            <span className="text-primary">₱{sale.totalAmount.toLocaleString()}</span>
          </div>
          {sale.paymentType === 'Cash' && (
            <div className="pt-4 grid grid-cols-2 gap-4 text-[9px] font-bold uppercase tracking-widest">
               <div className="p-3 bg-white border rounded-lg"><span>Tendered:</span> <span className="text-black ml-1">₱{sale.amountTendered?.toLocaleString()}</span></div>
               <div className="p-3 bg-white border rounded-lg text-emerald-600"><span>Change:</span> <span className="ml-1">₱{sale.changeDue?.toLocaleString()}</span></div>
            </div>
          )}
        </div>

        <div className="pt-10 text-center border-t border-dashed space-y-6">
          <div className="flex items-center justify-center gap-3">
             <div className="h-px w-12 bg-muted-foreground/20" />
             <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground/40 italic">Verified Audit Chain</p>
             <div className="h-px w-12 bg-muted-foreground/20" />
          </div>
          <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-muted-foreground/30 leading-loose">
            Official Document of HadriCo Ph Studio Operations <br />
            Lipa City, Batangas • Philippines
          </p>
        </div>
      </div>

      <div className="p-4 bg-muted/30 border-t flex gap-3 no-print">
        <Button variant="outline" className="flex-1 rounded-none h-14 uppercase text-[10px] font-bold tracking-widest bg-white" onClick={handlePrint}>
          <Printer className="size-4 mr-2" /> PDF Archive
        </Button>
        <Button className="flex-1 rounded-none h-14 bg-black text-white hover:bg-primary hover:text-black uppercase text-[10px] font-bold tracking-widest shadow-xl transition-all">
          <Download className="size-4 mr-2" /> Save Record
        </Button>
      </div>
    </div>
  );
}
