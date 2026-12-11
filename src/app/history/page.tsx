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
  Calendar as CalendarIcon, 
  Printer, 
  Loader2, 
  ReceiptText, 
  Download, 
  Trash2, 
  CheckCircle2, 
  RefreshCw, 
  XCircle, 
  Clock,
  Banknote,
  Smartphone,
  CreditCard,
  Search,
  FileSpreadsheet,
  TrendingUp,
  UserCircle2,
  Layers,
  FilterX
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { SalesTransaction, StaffMember, OrderStatus, SalesItem } from '../types';
import { format, isWithinInterval, startOfDay, endOfDay } from 'date-fns';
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
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const STATUS_CONFIG: Record<OrderStatus, { label: string, color: string, icon: any }> = {
  Pending: { label: 'Pending', color: 'bg-amber-500/10 text-amber-600', icon: Clock },
  Processing: { label: 'Processing', color: 'bg-blue-500/10 text-blue-600', icon: RefreshCw },
  Completed: { label: 'Completed', color: 'bg-emerald-500/10 text-emerald-600', icon: CheckCircle2 },
  Refunded: { label: 'Refunded', color: 'bg-purple-500/10 text-purple-600', icon: RefreshCw },
  Cancelled: { label: 'Cancelled', color: 'bg-destructive/10 text-destructive', icon: XCircle },
  'Awaiting Payment': { label: 'Wait Pay', color: 'bg-amber-500/10 text-amber-600', icon: Clock },
  'Payment Verification': { label: 'Verifying', color: 'bg-blue-500/10 text-blue-600', icon: RefreshCw },
  Confirmed: { label: 'Confirmed', color: 'bg-emerald-500/10 text-emerald-600', icon: CheckCircle2 },
  'Ready to Ship': { label: 'Ready', color: 'bg-indigo-500/10 text-indigo-600', icon: Layers },
  Shipped: { label: 'Shipped', color: 'bg-indigo-600/10 text-indigo-700', icon: Layers },
  Delivered: { label: 'Delivered', color: 'bg-emerald-600/10 text-emerald-700', icon: CheckCircle2 },
};

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [dateFilter, setDateFilter] = useState<Date | undefined>(undefined);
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
    return sales.filter(s => {
      const matchesSearch = s.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.paymentType.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.customerId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.referenceNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.status.toLowerCase().includes(searchTerm.toLowerCase());

      const txDate = new Date(s.transactionDateTime);
      const matchesDate = !dateFilter || isWithinInterval(txDate, {
        start: startOfDay(dateFilter),
        end: endOfDay(dateFilter)
      });

      return matchesSearch && matchesDate;
    });
  }, [sales, searchTerm, dateFilter]);

  const stats = useMemo(() => {
    const rev = filteredSales.reduce((acc, s) => acc + s.totalAmount, 0);
    return {
      revenue: rev,
      count: filteredSales.length,
      avg: filteredSales.length > 0 ? rev / filteredSales.length : 0
    };
  }, [filteredSales]);

  const handleExportCSV = () => {
    if (filteredSales.length === 0) return;
    const headers = ['Order ID', 'Date', 'Time', 'Customer', 'Payment', 'Status', 'Total'];
    const rows = filteredSales.map(s => [
      s.id,
      format(new Date(s.transactionDateTime), 'yyyy-MM-dd'),
      format(new Date(s.transactionDateTime), 'HH:mm'),
      s.customerId || 'Guest',
      s.paymentType,
      s.status,
      s.totalAmount
    ]);
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HadriCo-Export-${format(new Date(), 'yyyyMMdd')}.csv`;
    link.click();
    toast({ title: "CSV Dispatched", description: "Audit data saved to device." });
  };

  const handleUpdateStatus = (id: string, newStatus: OrderStatus) => {
    updateDocumentNonBlocking(doc(db, 'salesTransactions', id), { status: newStatus });
    toast({ title: "Status Updated", description: `Order ${id} synchronization complete.` });
  };

  const handleDelete = (id: string) => {
    if (!isAdmin) return;
    if (!confirm('Permanently remove this archival record?')) return;
    deleteDocumentNonBlocking(doc(db, 'salesTransactions', id));
    toast({ title: "Record Purged", description: "Audit entry removed from ledger." });
  };

  return (
    <Shell>
      <div className="space-y-10 h-full flex flex-col">
        {/* Header & Export Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 no-print">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold uppercase tracking-tighter">Sales History</h1>
            <p className="text-[11px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">Complete Transaction Registry & Archival Ledger</p>
          </div>
          <div className="flex gap-3">
             <Button variant="outline" onClick={() => setDateFilter(undefined)} className={cn("rounded-xl h-11 px-6 uppercase text-[10px] font-bold tracking-widest bg-white border-border", !dateFilter && "hidden")}>
                <FilterX className="size-3.5 mr-2" /> Clear Dates
             </Button>
            <Button variant="outline" className="rounded-xl h-11 px-8 uppercase text-[10px] font-bold tracking-widest bg-white border-primary/20 text-primary hover:bg-primary/5" onClick={handleExportCSV}>
              <FileSpreadsheet className="size-3.5 mr-2.5" /> CSV Archive
            </Button>
          </div>
        </div>

        {/* Performance Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 no-print">
          <HistoryStat label="Filtered Revenue" value={`₱${stats.revenue.toLocaleString()}`} icon={TrendingUp} subtitle="Gross Settlement in View" />
          <HistoryStat label="Audit Volume" value={stats.count.toString()} icon={Layers} subtitle="Transactions Processed" />
          <HistoryStat label="Avg Settlement" value={`₱${Math.round(stats.avg).toLocaleString()}`} icon={ReceiptText} subtitle="Mean Value per Selection" />
        </div>

        {/* Ledger Control & Table */}
        <Card className="rounded-[2rem] border shadow-xl overflow-hidden bg-white flex-1 flex flex-col no-print">
          <div className="p-8 border-b bg-muted/5 flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
              <div className="relative w-full sm:w-80">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/30" />
                <Input 
                  placeholder="SEARCH BY ID, CUSTOMER..." 
                  className="pl-12 h-12 bg-muted/20 border-none rounded-xl text-[11px] font-bold uppercase tracking-widest focus-visible:ring-primary/20"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className="w-full sm:w-64 h-12 rounded-xl bg-muted/20 border-none text-[11px] font-bold uppercase tracking-widest justify-start px-5 gap-3">
                    <CalendarIcon className="size-4 text-primary" />
                    {dateFilter ? format(dateFilter, 'PPP') : "Filter by Date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0 rounded-2xl border-none shadow-3xl" align="start">
                  <Calendar
                    mode="single"
                    selected={dateFilter}
                    onSelect={setDateFilter}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
            <Badge variant="outline" className="rounded-full px-6 h-8 text-[10px] font-bold uppercase tracking-widest border-primary/20 bg-primary/5 text-primary">
              {filteredSales.length} Verified Records
            </Badge>
          </div>

          <div className="flex-1 overflow-x-auto">
            {isLoading ? (
              <div className="py-48 flex flex-col items-center justify-center gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Ledger Archive...</p>
              </div>
            ) : filteredSales.length === 0 ? (
              <div className="py-48 flex flex-col items-center justify-center gap-6 text-muted-foreground opacity-20">
                <ReceiptText className="size-20" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em]">No archival records detected</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/10 sticky top-0 z-10 border-b">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-8 py-6 text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Order Identity</TableHead>
                    <TableHead className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Archival Time</TableHead>
                    <TableHead className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Shopper Identity</TableHead>
                    <TableHead className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Channel</TableHead>
                    <TableHead className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Status</TableHead>
                    <TableHead className="text-right text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Gross</TableHead>
                    <TableHead className="text-right px-8 text-[10px] uppercase font-bold text-muted-foreground tracking-widest">Audit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredSales.map((sale) => {
                    const status = STATUS_CONFIG[sale.status] || STATUS_CONFIG.Pending;
                    const StatusIcon = status.icon;

                    return (
                      <TableRow key={sale.id} className="hover:bg-muted/5 transition-all group border-b last:border-0">
                        <TableCell className="px-8 py-5">
                          <div className="flex items-center gap-3">
                            <ReceiptText className="size-4 text-muted-foreground/30" />
                            <span className="font-mono font-bold text-[11px] text-black tracking-tight">{sale.id}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col">
                            <span className="text-[11px] font-bold text-black uppercase">{format(new Date(sale.transactionDateTime), 'MMM dd, yyyy')}</span>
                            <span className="text-[10px] font-bold text-muted-foreground uppercase opacity-60">{format(new Date(sale.transactionDateTime), 'hh:mm a')}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                             <UserCircle2 className="size-3.5 text-primary/40" />
                             <span className="text-[11px] font-bold uppercase text-black truncate max-w-[150px]">
                               {sale.customerId || 'Guest Transaction'}
                             </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                             {sale.paymentType === 'Cash' && <Banknote className="size-3.5 text-emerald-600" />}
                             {sale.paymentType === 'GCash' && <Smartphone className="size-3.5 text-blue-600" />}
                             {sale.paymentType === 'Maya' && <CreditCard className="size-3.5 text-emerald-500" />}
                             <span className="text-[11px] font-bold uppercase tracking-tight text-black">{sale.paymentType}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" className={cn("h-8 px-4 rounded-full text-[10px] font-bold uppercase tracking-widest gap-2.5", status.color)}>
                                <StatusIcon className="size-3.5" />
                                {status.label}
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent className="bg-white border-none rounded-2xl shadow-3xl p-2 min-w-[160px]">
                              {Object.entries(STATUS_CONFIG).map(([key, config]) => (
                                <DropdownMenuItem 
                                  key={key} 
                                  className="text-[10px] font-bold uppercase tracking-widest py-3 cursor-pointer rounded-xl px-4 hover:bg-muted"
                                  onClick={() => handleUpdateStatus(sale.id, key as OrderStatus)}
                                >
                                  {config.label}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                        <TableCell className="text-right">
                          <span className="font-bold text-[12px] text-primary font-mono">₱{sale.totalAmount.toLocaleString()}</span>
                        </TableCell>
                        <TableCell className="text-right px-8">
                          <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                            <Button variant="ghost" size="icon" className="size-10 rounded-full text-black hover:bg-muted" onClick={() => setViewingSale(sale)}>
                              <Eye className="size-4.5" />
                            </Button>
                            {isAdmin && (
                              <Button variant="ghost" size="icon" className="size-10 rounded-full text-destructive hover:bg-destructive/10" onClick={() => handleDelete(sale.id)}>
                                <Trash2 className="size-4.5" />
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
        <DialogContent className="sm:max-w-xl bg-white p-0 border-none rounded-[2rem] shadow-3xl overflow-hidden print:shadow-none">
          <DialogHeader className="sr-only">
             <DialogTitle>Sales Audit Record</DialogTitle>
             <DialogDescription>Detailed breakdown of transaction {viewingSale?.id}</DialogDescription>
          </DialogHeader>
          <ReceiptModal sale={viewingSale} />
        </DialogContent>
      </Dialog>
    </Shell>
  );

  function HistoryStat({ label, value, icon: Icon, subtitle }: any) {
    return (
      <Card className="rounded-[2rem] border border-black/5 shadow-lg bg-white p-8 space-y-6 group hover:border-primary/30 transition-all duration-500">
        <div className="size-14 rounded-2xl bg-muted/50 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all duration-500 shadow-inner border border-black/5">
          <Icon className="size-7" />
        </div>
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground/60">{label}</p>
          <p className="text-3xl font-bold tracking-tighter text-black">{value}</p>
          <p className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-[0.2em]">{subtitle}</p>
        </div>
      </Card>
    );
  }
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
    <div className="flex flex-col bg-white print-section max-h-[90vh] overflow-y-auto scrollbar-hide text-[11px] font-body">
      <div className="p-12 space-y-12">
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-black text-primary flex items-center justify-center font-bold text-4xl mx-auto rounded-2xl">H</div>
          <h2 className="text-xl font-bold uppercase tracking-tight text-black">HadriCo Clothing Ph</h2>
          <p className="uppercase tracking-[0.3em] text-muted-foreground font-bold text-[10px]">Electronic Sales Invoice Audit</p>
        </div>

        <div className="grid grid-cols-2 gap-10 font-bold uppercase tracking-widest border-y border-muted py-10 text-[11px]">
          <div className="space-y-4">
            <div className="space-y-1"><p className="opacity-30">Audit Reference</p><p className="font-mono text-black">{sale.id}</p></div>
            <div className="space-y-1"><p className="opacity-30">Settlement Channel</p><p className="text-black">{sale.paymentType}</p></div>
          </div>
          <div className="space-y-4 text-right">
            <div className="space-y-1"><p className="opacity-30">Verification Time</p><p className="text-black">{format(new Date(sale.transactionDateTime), 'MMM dd, yyyy • HH:mm')}</p></div>
            <div className="space-y-1"><p className="opacity-30">Authorized Auth</p><p className="text-black">{sale.staffMemberId?.split('@')[0] || 'ADMIN'}</p></div>
          </div>
        </div>

        <div className="space-y-8">
          <h4 className="font-bold uppercase tracking-[0.4em] text-primary border-b border-black/10 pb-2 text-[10px]">Line Item Registry</h4>
          {isLoading ? (
            <div className="flex justify-center py-10 opacity-20"><Loader2 className="size-8 animate-spin" /></div>
          ) : (
            <div className="space-y-6">
              {items?.map((item) => (
                <div key={item.id} className="flex justify-between items-start font-bold text-[11px]">
                  <div className="space-y-1">
                    <p className="text-black uppercase">{item.productName}</p>
                    <p className="text-[10px] text-muted-foreground uppercase opacity-50">{item.variantDetails} • QUANTITY: {item.quantity}</p>
                  </div>
                  <p className="text-black font-mono">₱{(item.unitPrice * item.quantity).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4 bg-muted/20 p-10 rounded-[1.5rem] border border-black/5 font-bold text-[11px]">
          <div className="flex justify-between uppercase tracking-widest opacity-40"><span>Subtotal Gross</span><span>₱{sale.subtotalAmount.toLocaleString()}</span></div>
          <div className="flex justify-between uppercase tracking-widest text-primary"><span>Voucher Adjustment</span><span>-₱{(sale.discountAmount || 0).toLocaleString()}</span></div>
          <Separator className="my-4 bg-black/5" />
          <div className="flex justify-between text-2xl font-bold text-black pt-4">
            <span className="uppercase tracking-tighter">Net Settlement</span>
            <span className="text-primary font-mono">₱{sale.totalAmount.toLocaleString()}</span>
          </div>
          {sale.paymentType === 'Cash' && (
            <div className="pt-6 grid grid-cols-2 gap-6 text-[10px] uppercase tracking-widest">
               <div className="p-4 bg-white border border-black/5 rounded-xl shadow-sm"><span>Amount Tendered:</span> <span className="text-black ml-1">₱{sale.amountTendered?.toLocaleString()}</span></div>
               <div className="p-4 bg-white border border-black/5 rounded-xl shadow-sm text-emerald-600"><span>Audit Change:</span> <span className="ml-1">₱{sale.changeDue?.toLocaleString()}</span></div>
            </div>
          )}
        </div>

        <div className="pt-12 text-center border-t border-dashed border-black/10 space-y-8">
          <p className="uppercase tracking-[0.4em] text-muted-foreground/40 italic font-bold text-[10px]">Verified Operational Proof</p>
          <p className="uppercase tracking-[0.3em] text-muted-foreground/30 leading-loose font-bold text-[9px]">
            OFFICIAL DIGITAL RECORD • HADRICO PH STUDIO <br />
            LIPA CITY, BATANGAS • PHILIPPINES
          </p>
        </div>
      </div>

      <div className="p-6 bg-muted/30 border-t border-black/10 flex gap-4 no-print">
        <Button variant="outline" className="flex-1 rounded-xl h-14 uppercase text-[10px] font-bold tracking-widest bg-white border-black" onClick={handlePrint}>
          <Printer className="size-4 mr-3" /> Export Audit PDF
        </Button>
        <Button className="flex-1 rounded-xl h-14 bg-black text-white hover:bg-primary hover:text-black uppercase text-[10px] font-bold tracking-widest shadow-2xl transition-all">
          <Download className="size-4 mr-3" /> Archive Record
        </Button>
      </div>
    </div>
  );
}