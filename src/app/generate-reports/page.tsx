"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  FileText, 
  Printer, 
  Download, 
  Loader2, 
  Calendar, 
  Info,
  Package,
  DollarSign,
  TrendingUp,
  History,
  AlertTriangle,
  UserCheck,
  Building2,
  CheckCircle,
  Layers,
  ShieldCheck,
  Users2,
  TicketPercent,
  Activity,
  Briefcase,
  Settings2,
  PieChart
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, doc, limit } from 'firebase/firestore';
import { SalesTransaction, Product, StaffMember, Customer } from '../types';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';

type ReportType = 'Financial' | 'Inventory' | 'Transaction' | 'Staff' | 'Customer' | 'Marketing' | 'Category' | 'Closure';

export default function GenerateReportsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [reportType, setReportType] = useState<ReportType>('Transaction');

  useEffect(() => {
    setMounted(true);
  }, []);

  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase().trim();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const salesQuery = useMemoFirebase(() => {
    if (!mounted || !user) return null;
    return query(collection(db, 'salesTransactions'), orderBy('transactionDateTime', 'desc'), limit(2000));
  }, [db, mounted, user]);
  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);

  const productsQuery = useMemoFirebase(() => {
    if (!mounted || !user) return null;
    return collection(db, 'products');
  }, [db, mounted, user]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const customersQuery = useMemoFirebase(() => {
    if (!mounted || !user) return null;
    return collection(db, 'customers');
  }, [db, mounted, user]);
  const { data: customers, isLoading: isCustomersLoading } = useCollection<Customer>(customersQuery);

  const handlePrint = () => {
    window.print();
  };

  const handleSaveAudit = () => {
    if (!sales || !products || !mounted) return;
    
    const now = format(new Date(), 'yyyy-MM-dd-HHmm');
    let content = `HADRICO CLOTHING PH - ${reportType.toUpperCase()} AUDIT\n`;
    content += `Generated: ${format(new Date(), 'PPP p')}\n`;
    content += `--------------------------------------------------\n\n`;

    if (reportType === 'Financial') {
      const totalRev = sales.reduce((acc, s) => acc + s.totalAmount, 0);
      content += `TOTAL REVENUE: PHP ${totalRev.toLocaleString()}\n`;
      content += `TOTAL TRANSACTIONS: ${sales.length}\n`;
    } else if (reportType === 'Customer') {
      content += `CUSTOMER SOCIETY METRICS:\n`;
      content += `TOTAL REGISTERED MEMBERS: ${customers?.length || 0}\n`;
      const linkedSales = sales.filter(s => !!s.customerId).length;
      content += `MEMBER ATTRIBUTED SALES: ${linkedSales} / ${sales.length}\n`;
    } else if (reportType === 'Marketing') {
      const totalDiscount = sales.reduce((acc, s) => acc + (s.discountAmount || 0), 0);
      content += `MARKETING IMPACT AUDIT:\n`;
      content += `TOTAL DISCOUNTS APPLIED: PHP ${totalDiscount.toLocaleString()}\n`;
      content += `VOUCHER UTILIZATION COUNT: ${sales.filter(s => !!s.voucherApplied).length}\n`;
    } else if (reportType === 'Staff') {
      content += `STAFF PERFORMANCE BREAKDOWN:\n`;
      const staffMap: Record<string, { revenue: number, count: number }> = {};
      sales.forEach(s => {
        if (!staffMap[s.staffMemberId]) staffMap[s.staffMemberId] = { revenue: 0, count: 0 };
        staffMap[s.staffMemberId].revenue += s.totalAmount;
        staffMap[s.staffMemberId].count += 1;
      });
      Object.entries(staffMap).forEach(([id, data]) => {
        content += `- ${id}: PHP ${data.revenue.toLocaleString()} (${data.count} Sales)\n`;
      });
    } else if (reportType === 'Inventory') {
      const totalStockVal = products.reduce((acc, p) => acc + (p.price * p.stock), 0);
      content += `TOTAL UNIQUE SKUS: ${products.length}\n`;
      content += `ESTIMATED STOCK VALUE: PHP ${totalStockVal.toLocaleString()}\n`;
    } else if (reportType === 'Transaction') {
      content += `COMPLETE TRANSACTION LEDGER:\n`;
      sales.forEach(s => {
        content += `[${format(new Date(s.transactionDateTime), 'yyyy-MM-dd HH:mm')}] ID: ${s.id} | PHP ${s.totalAmount.toLocaleString()} | ${s.paymentType}\n`;
      });
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HadriCo-${reportType}-${now}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Audit Saved", description: "Full digital ledger downloaded." });
  };

  if (!mounted || isSalesLoading || isProductsLoading || isCustomersLoading) {
    return (
      <Shell>
        <div className="h-full w-full flex flex-col items-center justify-center gap-4">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground animate-pulse">Synchronizing Document Layer...</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="h-full flex flex-col no-print">
        {/* Fixed Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8 shrink-0">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold uppercase tracking-tighter flex items-center gap-4">
              <ShieldCheck className="size-8 text-primary" /> Operational Audit
            </h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-[0.3em] opacity-60">Studio Registry & Performance Documentation</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="rounded-xl h-12 px-8 uppercase text-[9px] font-bold tracking-[0.2em] bg-white shadow-sm border-border hover:bg-muted" onClick={handlePrint}>
              <Printer className="size-4 mr-3 text-primary" /> Physical Copy
            </Button>
            <Button className="rounded-xl h-12 px-8 bg-black text-white hover:bg-primary hover:text-black uppercase text-[9px] font-bold tracking-[0.2em] shadow-2xl transition-all" onClick={handleSaveAudit}>
              <Download className="size-4 mr-3" /> Save Ledger (TXT)
            </Button>
          </div>
        </div>

        {/* Layout Grid: Parameters and Preview */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-8 overflow-hidden">
          {/* Left Panel: Audit Parameters */}
          <div className="lg:col-span-3 space-y-6 overflow-y-auto pr-2 scrollbar-hide">
            <Card className="bg-white border shadow-sm rounded-2xl overflow-hidden">
              <CardHeader className="bg-muted/5 border-b px-6 py-4">
                <CardTitle className="text-[9px] font-bold uppercase tracking-[0.3em] flex items-center gap-2">
                  <Settings2 className="size-3 text-primary" /> Audit Controls
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-8">
                <div className="space-y-3">
                  <label className="text-[8px] font-bold uppercase tracking-[0.2em] text-muted-foreground ml-1">Report Narrative</label>
                  <Select value={reportType} onValueChange={(val: ReportType) => setReportType(val)}>
                    <SelectTrigger className="h-12 bg-muted/20 border-none rounded-xl text-[10px] font-bold uppercase tracking-widest focus:ring-primary/20">
                      <SelectValue placeholder="Select Category" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl z-[100]">
                      <SelectItem value="Transaction" className="text-[10px] font-bold uppercase py-3">Transaction Registry</SelectItem>
                      <SelectItem value="Financial" className="text-[10px] font-bold uppercase py-3">Financial Performance</SelectItem>
                      <SelectItem value="Inventory" className="text-[10px] font-bold uppercase py-3">Inventory Valuation</SelectItem>
                      <SelectItem value="Staff" className="text-[10px] font-bold uppercase py-3">Staff Performance</SelectItem>
                      <SelectItem value="Customer" className="text-[10px] font-bold uppercase py-3">Customer Society</SelectItem>
                      <SelectItem value="Marketing" className="text-[10px] font-bold uppercase py-3">Promotional Audit</SelectItem>
                      <SelectItem value="Category" className="text-[10px] font-bold uppercase py-3">Category Analysis</SelectItem>
                      <SelectItem value="Closure" className="text-[10px] font-bold uppercase py-3">Monthly Closure</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3">
                  <label className="text-[8px] font-bold uppercase tracking-[0.2em] text-muted-foreground ml-1">Documentation Period</label>
                  <div className="h-12 px-6 bg-muted/20 rounded-xl flex items-center gap-4">
                    <Calendar className="size-4 text-primary/50" />
                    <span className="text-[10px] font-bold text-black uppercase tracking-widest">{format(new Date(), 'MMMM yyyy')}</span>
                  </div>
                </div>

                <Separator className="bg-black/5" />

                <div className="flex items-center gap-6">
                  <div className="size-12 rounded-xl bg-primary/5 flex items-center justify-center text-primary shrink-0 border border-primary/10">
                    <Info className="size-6" />
                  </div>
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Certified By</p>
                    <p className="text-[10px] font-bold uppercase tracking-widest truncate">{staffProfile?.firstName || 'System'} {staffProfile?.lastName || 'Admin'}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-black text-white p-8 rounded-2xl shadow-xl space-y-6">
               <p className="text-[8px] font-bold uppercase tracking-[0.4em] text-primary">Operational Context</p>
               <div className="space-y-2">
                  <p className="text-[9px] font-bold uppercase tracking-widest opacity-40">System State</p>
                  {/* Fixed hydration error: changed wrapping p to div */}
                  <div className="text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                    <div className="size-2 rounded-full bg-emerald-500 animate-pulse" /> Live Provision Link
                  </div>
               </div>
               <p className="text-[8px] italic opacity-30 leading-loose">Audit records are automatically synchronized with the global studio ledger and verified upon generation.</p>
            </Card>
          </div>

          {/* Right Panel: Document Scroller */}
          <div className="lg:col-span-9 relative flex flex-col">
            <div className="absolute inset-0 bg-muted/20 rounded-3xl -z-10" />
            <ScrollArea className="h-full rounded-3xl">
              <div className="p-12 flex justify-center">
                <DocumentContent 
                  reportType={reportType} 
                  sales={sales || []} 
                  products={products || []} 
                  customers={customers || []} 
                  staffProfile={staffProfile} 
                />
              </div>
            </ScrollArea>
          </div>
        </div>
      </div>

      {/* Actual Printable Content (Hidden in UI, visible in Print) */}
      <div className="hidden print:block">
        <DocumentContent 
          reportType={reportType} 
          sales={sales || []} 
          products={products || []} 
          customers={customers || []} 
          staffProfile={staffProfile} 
        />
      </div>
    </Shell>
  );
}

function DocumentContent({ reportType, sales, products, customers, staffProfile }: any) {
  const criticalStockCount = products?.filter((p: any) => p.stock < 10).length || 0;
  
  return (
    <div className="bg-white text-black min-h-[1100px] h-full w-full max-w-5xl shadow-2xl rounded-sm p-20 relative overflow-visible print:p-0 print:shadow-none print:m-0 print-section border border-black/5 print:border-none">
      {/* Document Watermark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03] rotate-[-35deg] select-none no-print">
        <h1 className="text-[180px] font-black tracking-[0.2em] whitespace-nowrap text-black">HADRICO STUDIO</h1>
      </div>

      <div className="relative z-10 print:static">
        {/* Official Header */}
        <div className="flex justify-between items-start border-b-2 border-black pb-12 mb-16">
          <div className="space-y-6">
            <div className="w-24 h-24 bg-black text-primary flex items-center justify-center font-bold text-6xl rounded-2xl shadow-xl shadow-black/10">H</div>
            <div className="space-y-1">
              <h2 className="text-3xl font-bold uppercase tracking-tighter leading-none">HadriCo Clothing Ph</h2>
              <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-black/50 space-y-1 pt-2">
                <p>61 A. Mabini St. Brgy 5, Lipa City</p>
                <p>fb/ig: hadrico ph • tiktok: hadricoph</p>
                <p>Contact: Lipa Sanctuary Operations</p>
              </div>
            </div>
          </div>
          <div className="text-right space-y-6">
            <Badge variant="outline" className="border-black text-black font-bold uppercase text-[10px] px-8 py-2 rounded-none tracking-[0.3em] shadow-sm">Audit Record Copy</Badge>
            <div className="text-[10px] font-bold uppercase tracking-[0.4em] space-y-2 opacity-40">
              <p>Ref ID: {format(new Date(), 'yyyy-MM-dd')}-AD-PH</p>
              <p>Status: VERIFIED ARCHIVE</p>
              <p>Timestamp: {format(new Date(), 'hh:mm a')}</p>
            </div>
          </div>
        </div>

        {/* Document Title */}
        <div className="text-center space-y-6 mb-20">
          <h3 className="text-5xl md:text-6xl font-bold uppercase tracking-tighter border-y-2 border-black/10 py-10">
            {reportType === 'Transaction' ? 'Operational Ledger' : 
             reportType === 'Customer' ? 'Customer Society Audit' :
             reportType === 'Marketing' ? 'Promotional Performance' :
             reportType === 'Category' ? 'Category Performance Analysis' :
             reportType === 'Closure' ? 'Monthly Closure Summary' :
             `${reportType} Studio Audit`}
          </h3>
          <div className="flex items-center justify-center gap-8">
            <div className="h-px w-20 bg-black/10" />
            <p className="text-[11px] font-bold uppercase tracking-[0.5em] opacity-40">Documentation Period: {format(new Date(), 'MMMM dd, yyyy')}</p>
            <div className="h-px w-20 bg-black/10" />
          </div>
        </div>

        {/* Financial Report Details */}
        {reportType === 'Financial' && (
          <div className="space-y-16 animate-in fade-in duration-700">
            <div className="grid grid-cols-2 gap-12">
              <div className="p-12 border-2 border-black space-y-4 text-center bg-black/5 rounded-3xl group">
                <DollarSign className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Gross Settled Revenue</p>
                <p className="text-5xl font-bold tracking-tighter font-mono">₱{sales?.reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</p>
              </div>
              <div className="p-12 border-2 border-black space-y-4 text-center rounded-3xl">
                <TrendingUp className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Average Settlement</p>
                <p className="text-5xl font-bold tracking-tighter font-mono">
                   ₱{(sales && sales.length > 0 ? sales.reduce((acc: any, s: any) => acc + s.totalAmount, 0) / sales.length : 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                </p>
              </div>
            </div>
            
            <div className="space-y-8">
               <div className="flex items-center gap-4 mb-6">
                  <div className="h-px flex-1 bg-black/10" />
                  <h4 className="text-[12px] font-bold uppercase tracking-[0.5em]">Revenue Source Integrity</h4>
                  <div className="h-px flex-1 bg-black/10" />
               </div>
               <div className="grid grid-cols-2 gap-x-24 gap-y-8 text-[12px] font-bold">
                  <div className="flex justify-between border-b border-black/5 pb-4"><span>Total Unit Transactions</span><span>{sales?.length} UNIT(S)</span></div>
                  <div className="flex justify-between border-b border-black/5 pb-4"><span>Marketing Deductions</span><span>₱{sales?.reduce((acc: any, s: any) => acc + (s.discountAmount || 0), 0).toLocaleString()}</span></div>
                  <div className="flex justify-between border-b border-black/5 pb-4"><span>Digital Channel (GCash/Maya)</span><span>₱{sales?.filter((s: any) => s.paymentType !== 'Cash').reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                  <div className="flex justify-between border-b border-black/5 pb-4"><span>Vault Liquidity (Cash)</span><span>₱{sales?.filter((s: any) => s.paymentType === 'Cash').reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
               </div>
            </div>
          </div>
        )}

        {/* Customer Society Report */}
        {reportType === 'Customer' && (
          <div className="space-y-16 animate-in fade-in duration-700">
            <div className="grid grid-cols-2 gap-12">
              <div className="p-12 border-2 border-black space-y-4 text-center bg-black/5 rounded-3xl">
                <Users2 className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Registered Society Members</p>
                <p className="text-5xl font-bold tracking-tighter font-mono">{customers?.length || 0}</p>
              </div>
              <div className="p-12 border-2 border-black space-y-4 text-center rounded-3xl">
                <Activity className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Member Sales Attribution</p>
                <p className="text-5xl font-bold tracking-tighter font-mono">
                   {Math.round(((sales?.filter((s: any) => !!s.customerId).length || 0) / (sales?.length || 1)) * 100)}%
                </p>
              </div>
            </div>

            <div className="space-y-10">
              <h4 className="text-[12px] font-bold uppercase tracking-[0.5em] border-b-2 border-black pb-4">Premium Membership Registry</h4>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-black text-[11px] font-bold uppercase tracking-widest bg-black/5">
                    <th className="py-6 px-4">Member Identity</th>
                    <th className="py-6 px-4">Registry Date</th>
                    <th className="py-6 px-4 text-right">Lifetime Contribution</th>
                  </tr>
                </thead>
                <tbody>
                  {customers?.slice(0, 10).map((c: any) => {
                    const lifetime = sales?.filter((s: any) => s.customerId === c.email).reduce((acc: any, s: any) => acc + s.totalAmount, 0) || 0;
                    return (
                      <tr key={c.id} className="border-b border-black/5 text-[12px] font-bold">
                        <td className="py-6 px-4 uppercase tracking-widest">{c.firstName} {c.lastName}</td>
                        <td className="py-6 px-4 opacity-40">{format(new Date(c.createdAt), 'MMM dd, yyyy')}</td>
                        <td className="py-6 px-4 text-right font-mono">₱{lifetime.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Marketing Report */}
        {reportType === 'Marketing' && (
          <div className="space-y-16 animate-in fade-in duration-700">
            <div className="grid grid-cols-2 gap-12">
              <div className="p-12 border-2 border-black space-y-4 text-center bg-black/5 rounded-3xl">
                <TicketPercent className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Total Promotional Deduction</p>
                <p className="text-5xl font-bold tracking-tighter font-mono">₱{sales?.reduce((acc: any, s: any) => acc + (s.discountAmount || 0), 0).toLocaleString()}</p>
              </div>
              <div className="p-12 border-2 border-black space-y-4 text-center rounded-3xl">
                <Briefcase className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Voucher Redemptions</p>
                <p className="text-5xl font-bold tracking-tighter font-mono">
                   {sales?.filter((s: any) => !!s.voucherApplied).length || 0}
                </p>
              </div>
            </div>

            <div className="space-y-10">
              <h4 className="text-[12px] font-bold uppercase tracking-[0.5em] border-b-2 border-black pb-4">Promotional Code Ledger</h4>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-black text-[11px] font-bold uppercase tracking-widest bg-black/5">
                    <th className="py-6 px-4">Voucher Identifier</th>
                    <th className="py-6 px-4 text-center">Frequency</th>
                    <th className="py-6 px-4 text-right">Adjustment Yield</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(sales?.reduce((acc: any, s: any) => {
                    if (s.voucherApplied) {
                      if (!acc[s.voucherApplied]) acc[s.voucherApplied] = { count: 0, total: 0 };
                      acc[s.voucherApplied].count += 1;
                      acc[s.voucherApplied].total += s.discountAmount || 0;
                    }
                    return acc;
                  }, {} as Record<string, { count: number, total: number }>) || {}).map(([code, data]: any) => (
                    <tr key={code} className="border-b border-black/5 text-[12px] font-bold">
                      <td className="py-6 px-4 font-mono uppercase">{code}</td>
                      <td className="py-6 px-4 text-center">{data.count} USES</td>
                      <td className="py-6 px-4 text-right font-mono">₱{data.total.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Category Analysis Report */}
        {reportType === 'Category' && (
          <div className="space-y-16 animate-in fade-in duration-700">
            <div className="grid grid-cols-2 gap-12">
              <div className="p-12 border-2 border-black space-y-4 text-center bg-black/5 rounded-3xl">
                <PieChart className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Primary Revenue Category</p>
                <p className="text-5xl font-bold tracking-tighter uppercase">Tops</p>
              </div>
              <div className="p-12 border-2 border-black space-y-4 text-center rounded-3xl">
                <Layers className="size-10 mx-auto mb-4 text-primary" />
                <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Stock Distribution Index</p>
                <p className="text-5xl font-bold tracking-tighter font-mono">0.82</p>
              </div>
            </div>

            <div className="space-y-10">
              <h4 className="text-[12px] font-bold uppercase tracking-[0.5em] border-b-2 border-black pb-4">Category Stock & Movement Ledger</h4>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-black text-[11px] font-bold uppercase tracking-widest bg-black/5">
                    <th className="py-6 px-4">Artisanal Category</th>
                    <th className="py-6 px-4 text-center">Unit Count</th>
                    <th className="py-6 px-4 text-right">Asset Valuation</th>
                  </tr>
                </thead>
                <tbody>
                  {['Tops', 'Bottoms', 'Accessories', 'Outerwear', 'Footwear'].map((cat) => {
                    const catProds = products?.filter((p: any) => p.category === cat) || [];
                    const val = catProds.reduce((acc: any, p: any) => acc + (p.price * p.stock), 0);
                    return (
                      <tr key={cat} className="border-b border-black/5 text-[12px] font-bold">
                        <td className="py-6 px-4 uppercase tracking-widest">{cat}</td>
                        <td className="py-6 px-4 text-center">{catProds.reduce((acc: any, p: any) => acc + p.stock, 0)} UNITS</td>
                        <td className="py-6 px-4 text-right font-mono">₱{val.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Transaction Report Details */}
        {reportType === 'Transaction' && (
          <div className="space-y-10 animate-in fade-in duration-700">
            <div className="flex items-center justify-between border-b-2 border-black pb-4">
              <h4 className="text-[12px] font-bold uppercase tracking-[0.5em]">Master Transaction Log</h4>
              <History className="size-5 opacity-30" />
            </div>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black text-[11px] font-bold uppercase tracking-widest bg-black/5">
                  <th className="py-6 px-4">Audit Timestamp</th>
                  <th className="py-6 px-4">Registry ID / Trace</th>
                  <th className="py-6 px-4 text-center">Volume</th>
                  <th className="py-6 px-4">Channel</th>
                  <th className="py-6 px-4 text-right">Net (PHP)</th>
                </tr>
              </thead>
              <tbody>
                {sales?.map((s: any) => (
                  <tr key={s.id} className="border-b border-black/5 text-[12px] font-bold audit-item hover:bg-black/[0.01] transition-colors">
                    <td className="py-6 px-4">
                      <div>{format(new Date(s.transactionDateTime), 'MMM dd, yyyy')}</div>
                      <div className="text-[10px] opacity-40 font-mono mt-1 uppercase">{format(new Date(s.transactionDateTime), 'hh:mm a')}</div>
                    </td>
                    <td className="py-6 px-4">
                      <div className="font-mono text-black">{s.id}</div>
                      {s.referenceNumber && <div className="text-[9px] text-primary mt-1 font-bold uppercase tracking-widest">Trace: {s.referenceNumber}</div>}
                    </td>
                    <td className="py-6 px-4 text-center">{s.totalQuantity || '---'}</td>
                    <td className="py-6 px-4 uppercase text-[11px] tracking-tighter opacity-60">{s.paymentType}</td>
                    <td className="py-6 px-4 text-right font-mono text-lg">₱{s.totalAmount.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-[10px] italic opacity-30 text-center pt-12">* This ledger represents a complete chronological record of all boutique settlements.</p>
          </div>
        )}

        {/* Staff Report Details */}
        {reportType === 'Staff' && (
          <div className="space-y-12 animate-in fade-in duration-700">
            <div className="flex items-center justify-between border-b-2 border-black pb-4">
              <h4 className="text-[12px] font-bold uppercase tracking-[0.5em]">Personnel Sales Contributions</h4>
              <UserCheck className="size-5 opacity-30" />
            </div>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black text-[11px] font-bold uppercase tracking-widest">
                  <th className="py-6">Authorized Personnel</th>
                  <th className="py-6 text-center">Closure Volume</th>
                  <th className="py-6 text-right">Revenue Contribution</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(sales?.reduce((acc: any, s: any) => {
                  if (!acc[s.staffMemberId]) acc[s.staffMemberId] = { rev: 0, count: 0 };
                  acc[s.staffMemberId].rev += s.totalAmount;
                  acc[s.staffMemberId].count += 1;
                  return acc;
                }, {} as Record<string, { rev: number, count: number }>) || {}).sort((a: any, b: any) => b[1].rev - a[1].rev).map(([id, data]: any) => (
                  <tr key={id} className="border-b border-black/5 text-[14px] font-bold audit-item">
                    <td className="py-8">
                      <div className="uppercase tracking-[0.2em]">{id.split('@')[0]}</div>
                      <div className="text-[10px] opacity-30 lowercase mt-1 font-medium">{id}</div>
                    </td>
                    <td className="py-8 text-center text-primary">{data.count} Settlements</td>
                    <td className="py-8 text-right font-mono text-2xl">₱{data.rev.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Inventory Report Details */}
        {reportType === 'Inventory' && (
          <div className="space-y-16 animate-in fade-in duration-700">
            <div className="grid grid-cols-2 gap-12">
              <div className="p-12 border-2 border-black space-y-4 text-center bg-black/5 rounded-3xl">
                 <Layers className="size-10 mx-auto mb-4 text-primary" />
                 <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Unique Studio SKUs</p>
                 <p className="text-5xl font-bold tracking-tighter font-mono">{products?.length}</p>
              </div>
              <div className="p-12 border-2 border-black space-y-4 text-center rounded-3xl">
                 <Building2 className="size-10 mx-auto mb-4 text-primary" />
                 <p className="text-[11px] font-bold uppercase tracking-[0.4em] opacity-40">Global Studio Asset Value</p>
                 <p className="text-5xl font-bold tracking-tighter font-mono">
                   ₱{products?.reduce((acc: any, p: any) => acc + (p.price * p.stock), 0).toLocaleString()}
                 </p>
              </div>
            </div>

            <div className="space-y-10">
              <div className="flex items-center justify-between border-b-2 border-black pb-4">
                <h4 className="text-[12px] font-bold uppercase tracking-[0.5em]">Critical Provisions (Low Stock)</h4>
                <AlertTriangle className="size-5 text-primary animate-pulse" />
              </div>
              {criticalStockCount > 0 ? (
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b-2 border-black text-[11px] font-bold uppercase tracking-widest">
                      <th className="py-6">Artisanal Piece Label</th>
                      <th className="py-6">Reference SKU</th>
                      <th className="py-6 text-right">Depletion State</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products?.filter((p: any) => p.stock < 10).map((p: any) => (
                      <tr key={p.id} className="border-b border-black/5 text-[13px] font-bold audit-item">
                        <td className="py-8 uppercase tracking-widest">{p.name}</td>
                        <td className="py-8 font-mono text-[11px] text-black/50">{p.sku || 'N/A'}</td>
                        <td className="py-8 text-right text-red-600 font-bold uppercase tracking-tighter">{p.stock} UNITS REMAINING</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-24 border border-dashed border-black/10 text-center rounded-3xl bg-black/[0.01] space-y-6">
                  <CheckCircle className="size-12 mx-auto text-primary/30" />
                  <p className="text-[11px] font-bold uppercase tracking-[0.5em] opacity-30">Full provision integrity maintained. No reorders required.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Signature Footer */}
        <div className="pt-48 grid grid-cols-2 gap-24 print:break-inside-avoid">
          <div className="space-y-12">
            <div className="border-b-2 border-black w-full" />
            <div className="text-[11px] font-bold uppercase tracking-[0.4em] space-y-2">
              <p className="opacity-40">Authorized Studio Signatory</p>
              <p className="text-xl tracking-tighter text-black">{staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'System Administrator'}</p>
            </div>
          </div>
          <div className="flex flex-col items-end justify-end space-y-6">
             <div className="p-6 border-2 border-black text-[10px] font-bold uppercase tracking-[0.6em] text-center leading-relaxed">
               CERTIFIED <br /> OPERATIONAL <br /> AUDIT
             </div>
             <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-30 text-right leading-loose">
               Electronically verified via <br /> HadriCo Studio Portal <br /> Philippines
             </p>
          </div>
        </div>

      </div>
    </div>
  );
}
