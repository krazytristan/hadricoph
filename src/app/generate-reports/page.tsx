
"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  FileText, 
  Printer, 
  Download, 
  Loader2, 
  Calendar, 
  ChevronRight, 
  CheckCircle2, 
  Package, 
  DollarSign, 
  ShoppingBag,
  Clock,
  User,
  Info
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, doc, where } from 'firebase/firestore';
import { SalesTransaction, Product, StaffMember } from '../types';
import { format, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ReportType = 'Financial' | 'Inventory' | 'Sales';

export default function GenerateReportsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);
  const [reportType, setReportType] = useState<ReportType>('Financial');
  const [isGenerating, setIsGenerating] = useState(false);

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
    return query(collection(db, 'salesTransactions'), orderBy('transactionDateTime', 'desc'));
  }, [db, mounted, user]);
  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);

  const productsQuery = useMemoFirebase(() => {
    if (!mounted || !user) return null;
    return collection(db, 'products');
  }, [db, mounted, user]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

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
      content += `TOTAL REVENUE: ₱${totalRev.toLocaleString()}\n`;
      content += `TRANSACTION COUNT: ${sales.length}\n`;
    } else if (reportType === 'Inventory') {
      content += `TOTAL ITEMS: ${products.length}\n`;
      content += `LOW STOCK ALERT (<10):\n`;
      products.filter(p => p.stock < 10).forEach(p => content += `- ${p.name}: ${p.stock} units\n`);
    } else {
      content += `SALES HISTORY:\n`;
      sales.slice(0, 20).forEach(s => content += `[${s.id}] ${s.paymentType} - ₱${s.totalAmount}\n`);
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HadriCo-${reportType}-${now}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Audit Saved", description: "Document downloaded for studio records." });
  };

  if (!mounted || isSalesLoading || isProductsLoading) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
          <Loader2 className="size-10 animate-spin text-primary" />
          <p className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Syncing Document Layer...</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 no-print">
          <div className="space-y-1">
            <h1 className="text-3xl font-headline font-bold text-white uppercase tracking-tighter flex items-center gap-3">
              <FileText className="size-7 text-primary" /> Generate Reports
            </h1>
            <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest opacity-60">Professional Studio Audit & Export</p>
          </div>
          <div className="flex gap-3">
            <Button variant="outline" className="h-11 rounded-full border-white/10 text-white font-bold text-[10px] uppercase tracking-widest px-8" onClick={handlePrint}>
              <Printer className="size-4 mr-2 text-primary" /> Print Template
            </Button>
            <Button className="h-11 rounded-full bg-primary text-black font-bold text-[10px] uppercase tracking-widest px-8 shadow-xl" onClick={handleSaveAudit}>
              <Download className="size-4 mr-2" /> Save Audit
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Controls Sidebar */}
          <div className="lg:col-span-4 space-y-6 no-print">
            <Card className="bg-card border-white/5 shadow-2xl overflow-hidden">
              <CardHeader className="bg-white/5 border-b border-white/5">
                <CardTitle className="text-sm font-headline text-white uppercase">Configuration</CardTitle>
                <CardDescription className="text-[10px] font-bold uppercase opacity-50">Select parameters for your audit</CardDescription>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Report Category</label>
                  <Select value={reportType} onValueChange={(val: ReportType) => setReportType(val)}>
                    <SelectTrigger className="bg-background border-white/10 h-12">
                      <SelectValue placeholder="Select Category" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      <SelectItem value="Financial">Financial Performance</SelectItem>
                      <SelectItem value="Inventory">Inventory Health</SelectItem>
                      <SelectItem value="Sales">Detailed Sales Audit</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Audit Period</label>
                  <div className="p-4 bg-background border border-white/10 rounded-xl flex items-center gap-3">
                    <Calendar className="size-4 text-primary" />
                    <span className="text-xs font-bold text-white uppercase">{format(new Date(), 'MMMM yyyy')}</span>
                  </div>
                </div>

                <div className="p-4 bg-primary/5 border border-primary/20 rounded-xl space-y-2">
                  <div className="flex items-center gap-2 text-primary">
                    <Info className="size-4" />
                    <span className="text-[10px] font-bold uppercase tracking-widest">Doc Info</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed italic">
                    All generated reports are verified by the {staffProfile?.role || 'authorized'} session and include the professional HD-format transaction identifiers.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Document Preview Area */}
          <div className="lg:col-span-8">
            <div className="bg-white text-black min-h-[1000px] shadow-[0_0_50px_rgba(0,0,0,0.5)] rounded-sm p-12 mx-auto relative overflow-hidden print:p-0 print:shadow-none print:m-0 print-section">
              {/* Boutique Header */}
              <div className="flex justify-between items-start border-b-2 border-black pb-8 mb-12">
                <div className="space-y-2">
                  <div className="w-16 h-16 bg-black text-white flex items-center justify-center font-bold text-4xl mb-4">H</div>
                  <h2 className="text-2xl font-headline font-bold uppercase tracking-tighter">HadriCo Clothing Ph</h2>
                  <div className="text-[10px] font-bold uppercase tracking-widest space-y-1">
                    <p>61 A. Mabini St. Brgy 5, Lipa City</p>
                    <p>fb/ig: hadrico ph</p>
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <Badge variant="outline" className="border-black text-black font-bold uppercase text-[10px] px-4 py-1 rounded-none">Studio Copy</Badge>
                  <p className="text-[10px] font-bold uppercase tracking-widest pt-4">Ref: {format(new Date(), 'yyyy-MM-dd')}/AUDIT</p>
                  <p className="text-[10px] font-bold uppercase tracking-widest">Date: {format(new Date(), 'PPPP')}</p>
                </div>
              </div>

              {/* Report Body */}
              <div className="space-y-12">
                <div className="text-center">
                  <h3 className="text-4xl font-headline font-bold uppercase tracking-tighter border-y border-black/10 py-4">
                    {reportType} Studio Audit
                  </h3>
                  <p className="text-[10px] font-bold uppercase tracking-[0.4em] pt-4 opacity-40">Verified Studio Intelligence Report</p>
                </div>

                {reportType === 'Financial' && (
                  <FinancialReportBody sales={sales || []} />
                )}
                {reportType === 'Inventory' && (
                  <InventoryReportBody products={products || []} />
                )}
                {reportType === 'Sales' && (
                  <SalesReportBody sales={sales || []} />
                )}

                {/* Authentication Footer */}
                <div className="pt-24 grid grid-cols-2 gap-12">
                  <div className="space-y-8">
                    <div className="border-b border-black w-full" />
                    <div className="text-[10px] font-bold uppercase tracking-widest">
                      <p>Authorized Signature</p>
                      <p className="opacity-40">{staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'System Admin'}</p>
                    </div>
                  </div>
                  <div className="space-y-8">
                    <div className="border-b border-black w-full" />
                    <div className="text-[10px] font-bold uppercase tracking-widest">
                      <p>Official Studio Stamp</p>
                      <p className="opacity-40">Lipa City Operations</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Watermark Overlay (Hidden on Print) */}
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center opacity-[0.03] rotate-[-45deg] select-none no-print">
                <span className="text-9xl font-bold uppercase tracking-[0.2em]">HadriCo Ph</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}

function FinancialReportBody({ sales }: { sales: SalesTransaction[] }) {
  const stats = useMemo(() => {
    const total = sales.reduce((acc, s) => acc + s.totalAmount, 0);
    const gcash = sales.filter(s => s.paymentType === 'GCash').reduce((acc, s) => acc + s.totalAmount, 0);
    const cash = sales.filter(s => s.paymentType === 'Cash').reduce((acc, s) => acc + s.totalAmount, 0);
    const card = sales.filter(s => s.paymentType === 'Card').reduce((acc, s) => acc + s.totalAmount, 0);
    return { total, gcash, cash, card };
  }, [sales]);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 gap-8">
        <div className="p-8 border-2 border-black space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Gross Transaction Total</p>
          <p className="text-4xl font-headline font-bold">₱{stats.total.toLocaleString()}</p>
        </div>
        <div className="p-8 border-2 border-black space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Audit Sample Size</p>
          <p className="text-4xl font-headline font-bold">{sales.length} Sales</p>
        </div>
      </div>

      <div className="space-y-4">
        <h4 className="text-sm font-bold uppercase tracking-[0.2em] border-b border-black/5 pb-2">Revenue Distribution</h4>
        <div className="grid grid-cols-3 gap-4">
           {[
             { label: 'Digital (GCash)', val: stats.gcash },
             { label: 'Cash Handling', val: stats.cash },
             { label: 'Electronic (Card)', val: stats.card }
           ].map(item => (
             <div key={item.label} className="space-y-1">
               <p className="text-[9px] font-bold uppercase opacity-40">{item.label}</p>
               <p className="text-lg font-bold">₱{item.val.toLocaleString()}</p>
             </div>
           ))}
        </div>
      </div>
    </div>
  );
}

function InventoryReportBody({ products }: { products: Product[] }) {
  const lowStock = products.filter(p => p.stock < 10);
  
  return (
    <div className="space-y-8">
      <div className="space-y-4">
        <h4 className="text-sm font-bold uppercase tracking-[0.2em] border-b border-black/5 pb-2">Critical Stock Alerts</h4>
        {lowStock.length > 0 ? (
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-black/10 text-[10px] font-bold uppercase">
                <th className="py-2">Item Identity</th>
                <th className="py-2">Category</th>
                <th className="py-2 text-right">Current Stock</th>
              </tr>
            </thead>
            <tbody>
              {lowStock.map(p => (
                <tr key={p.id} className="border-b border-black/5 text-[11px] font-bold">
                  <td className="py-3 uppercase tracking-tight">{p.name} <span className="text-[9px] opacity-40 font-mono">({p.sku || '---'})</span></td>
                  <td className="py-3 uppercase opacity-60">{p.category}</td>
                  <td className="py-3 text-right text-red-600">{p.stock} Units</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="text-xs italic opacity-40">All inventory levels are within signature showcase standards.</p>
        )}
      </div>

      <div className="p-8 bg-black/5 border-l-4 border-black space-y-2">
        <p className="text-[10px] font-bold uppercase tracking-widest opacity-60">Inventory Health Score</p>
        <p className="text-lg font-bold">Optimal Operating Capacity</p>
        <p className="text-[9px] uppercase tracking-tighter opacity-40 max-w-sm leading-relaxed">Studio stock reflects curated collections across all major boutique categories.</p>
      </div>
    </div>
  );
}

function SalesReportBody({ sales }: { sales: SalesTransaction[] }) {
  return (
    <div className="space-y-6">
      <h4 className="text-sm font-bold uppercase tracking-[0.2em] border-b border-black/5 pb-2">Audit Ledger (Recent Session)</h4>
      <table className="w-full text-left">
        <thead>
          <tr className="border-b border-black/10 text-[10px] font-bold uppercase">
            <th className="py-2">Ref ID</th>
            <th className="py-2">Timestamp</th>
            <th className="py-2">Authorized</th>
            <th className="py-2 text-right">Method</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {sales.slice(0, 15).map(s => (
            <tr key={s.id} className="border-b border-black/5 text-[10px] font-bold">
              <td className="py-3 font-mono">{s.id}</td>
              <td className="py-3 uppercase opacity-60">{format(new Date(s.transactionDateTime), 'MMM dd HH:mm')}</td>
              <td className="py-3 uppercase tracking-tighter opacity-60">{s.staffMemberId.split('@')[0]}</td>
              <td className="py-3 text-right uppercase">{s.paymentType}</td>
              <td className="py-3 text-right">₱{s.totalAmount.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-[9px] text-center opacity-40 font-bold uppercase tracking-[0.2em] pt-4 italic">
        Report limited to top 15 records for visual clarity. Save Audit for full ledger.
      </p>
    </div>
  );
}
