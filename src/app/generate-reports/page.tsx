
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
  AlertTriangle
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, doc, limit } from 'firebase/firestore';
import { SalesTransaction, Product, StaffMember } from '../types';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ReportType = 'Financial' | 'Inventory' | 'Transaction' | 'Staff';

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
    return query(collection(db, 'salesTransactions'), orderBy('transactionDateTime', 'desc'), limit(1000));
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
      const totalDiscounts = sales.reduce((acc, s) => acc + (s.discountAmount || 0), 0);
      content += `TOTAL REVENUE: ₱${totalRev.toLocaleString()}\n`;
      content += `TOTAL DISCOUNTS: ₱${totalDiscounts.toLocaleString()}\n`;
      content += `TOTAL TRANSACTIONS: ${sales.length}\n`;
      content += `AVG ORDER VALUE: ₱${(sales.length > 0 ? totalRev / sales.length : 0).toLocaleString()}\n`;
    } else if (reportType === 'Staff') {
      content += `STAFF PERFORMANCE BREAKDOWN:\n`;
      const staffMap: Record<string, { revenue: number, count: number }> = {};
      sales.forEach(s => {
        if (!staffMap[s.staffMemberId]) staffMap[s.staffMemberId] = { revenue: 0, count: 0 };
        staffMap[s.staffMemberId].revenue += s.totalAmount;
        staffMap[s.staffMemberId].count += 1;
      });
      Object.entries(staffMap).forEach(([id, data]) => {
        content += `- ${id}: ₱${data.revenue.toLocaleString()} (${data.count} Sales)\n`;
      });
    } else if (reportType === 'Inventory') {
      const totalStockVal = products.reduce((acc, p) => acc + (p.price * p.stock), 0);
      const criticalItems = products.filter(p => p.stock < 10);
      content += `TOTAL UNIQUE SKUS: ${products.length}\n`;
      content += `ESTIMATED STOCK VALUE: ₱${totalStockVal.toLocaleString()}\n\n`;
      content += `CRITICAL STOCK ALERT (UNDER 10 UNITS):\n`;
      if (criticalItems.length > 0) {
        criticalItems.forEach(p => content += `- ${p.name} [SKU: ${p.sku || 'N/A'}]: ${p.stock} units remaining\n`);
      } else {
        content += `NO CRITICAL STOCK ALERTS DETECTED.\n`;
      }
    } else if (reportType === 'Transaction') {
      content += `COMPLETE TRANSACTION LEDGER:\n`;
      sales.forEach(s => {
        content += `[${format(new Date(s.transactionDateTime), 'MMMM dd, yyyy • HH:mm')}] ID: ${s.id} | Qty: ${s.totalQuantity || '---'} | ${s.paymentType} ${s.referenceNumber ? `(Ref: ${s.referenceNumber})` : ''} | ₱${s.totalAmount.toLocaleString()} | Status: ${s.status}\n`;
      });
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `HadriCo-${reportType}-${now}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Audit Saved", description: "Full digital ledger downloaded for studio records." });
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

  const criticalStockCount = products?.filter(p => p.stock < 10).length || 0;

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
              <Printer className="size-4 mr-2 text-primary" /> Print Audit
            </Button>
            <Button className="h-11 rounded-full bg-primary text-black font-bold text-[10px] uppercase tracking-widest px-8 shadow-xl" onClick={handleSaveAudit}>
              <Download className="size-4 mr-2" /> Save Audit (TXT)
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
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
                      <SelectItem value="Transaction">Transaction Report (Full Ledger)</SelectItem>
                      <SelectItem value="Financial">Financial Performance Audit</SelectItem>
                      <SelectItem value="Inventory">Inventory Health & Liquidity</SelectItem>
                      <SelectItem value="Staff">Staff Performance Breakdown</SelectItem>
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
                    All reports are generated in real-time and verified by the authorized session of {staffProfile?.firstName || 'System'}.
                  </p>
                </div>

                {reportType === 'Inventory' && criticalStockCount > 0 && (
                  <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-xl space-y-2">
                    <div className="flex items-center gap-2 text-destructive">
                      <AlertTriangle className="size-4" />
                      <span className="text-[10px] font-bold uppercase tracking-widest">Stock Alert</span>
                    </div>
                    <p className="text-[10px] text-destructive leading-relaxed font-bold">
                      {criticalStockCount} studio pieces are currently below reorder threshold.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-8">
            <div className="bg-white text-black min-h-[1050px] shadow-[0_0_50px_rgba(0,0,0,0.5)] rounded-sm p-12 mx-auto relative overflow-hidden print:p-0 print:shadow-none print:m-0 print-section">
              {/* Professional Watermark */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.04] rotate-[-45deg] select-none">
                <h1 className="text-[140px] font-black tracking-[0.2em] whitespace-nowrap text-black">HADRICO PH</h1>
              </div>

              <div className="relative z-10">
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
                    <Badge variant="outline" className="border-black text-black font-bold uppercase text-[10px] px-4 py-1 rounded-none">Studio Archive Copy</Badge>
                    <p className="text-[10px] font-bold uppercase tracking-widest pt-4">Ref: {format(new Date(), 'yyyy-MM-dd')}/AUDIT-{reportType.toUpperCase()}</p>
                  </div>
                </div>

                <div className="space-y-12">
                  <div className="text-center">
                    <h3 className="text-4xl font-headline font-bold uppercase tracking-tighter border-y border-black/10 py-4">
                      {reportType === 'Transaction' ? 'Complete Transaction Report' : `${reportType} Studio Audit`}
                    </h3>
                    <p className="text-[9px] font-bold uppercase tracking-[0.3em] mt-4 opacity-60">Reporting Period: {format(new Date(), 'MMMM 01')} - {format(new Date(), 'MMMM dd, yyyy')}</p>
                  </div>

                  {reportType === 'Financial' && (
                    <div className="space-y-10">
                      <div className="grid grid-cols-2 gap-8">
                        <div className="p-8 border-2 border-black space-y-2 text-center bg-black/5">
                          <DollarSign className="size-6 mx-auto mb-2" />
                          <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Gross Revenue</p>
                          <p className="text-3xl font-headline font-bold">₱{sales?.reduce((acc, s) => acc + s.totalAmount, 0).toLocaleString()}</p>
                        </div>
                        <div className="p-8 border-2 border-black space-y-2 text-center">
                          <TrendingUp className="size-6 mx-auto mb-2" />
                          <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Avg Order Value</p>
                          <p className="text-3xl font-headline font-bold">
                             ₱{(sales && sales.length > 0 ? sales.reduce((acc, s) => acc + s.totalAmount, 0) / sales.length : 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </p>
                        </div>
                      </div>
                      
                      <div className="space-y-4">
                         <h4 className="text-xs font-bold uppercase tracking-widest border-b border-black pb-2">Financial Breakdown</h4>
                         <div className="grid grid-cols-2 gap-x-12 gap-y-4 text-[11px] font-medium">
                            <div className="flex justify-between border-b border-black/5 pb-2"><span>Total Transactions</span><span className="font-bold">{sales?.length}</span></div>
                            <div className="flex justify-between border-b border-black/5 pb-2"><span>Applied Discounts</span><span className="font-bold">₱{sales?.reduce((acc, s) => acc + (s.discountAmount || 0), 0).toLocaleString()}</span></div>
                            <div className="flex justify-between border-b border-black/5 pb-2"><span>Digital Channel (Maya/GCash)</span><span className="font-bold">₱{sales?.filter(s => s.paymentType !== 'Cash').reduce((acc, s) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                            <div className="flex justify-between border-b border-black/5 pb-2"><span>Physical Cash (Vault)</span><span className="font-bold">₱{sales?.filter(s => s.paymentType === 'Cash').reduce((acc, s) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                         </div>
                      </div>
                    </div>
                  )}

                  {reportType === 'Transaction' && (
                    <div className="space-y-6">
                      <div className="flex items-center justify-between border-b border-black pb-2">
                        <h4 className="text-sm font-bold uppercase tracking-[0.2em]">Transaction Ledger (Historical)</h4>
                        <History className="size-4 opacity-20" />
                      </div>
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b-2 border-black text-[9px] font-bold uppercase">
                            <th className="py-3">Date & Time</th>
                            <th className="py-3">Ref ID / Ref #</th>
                            <th className="py-3 text-center">Qty</th>
                            <th className="py-3">Method</th>
                            <th className="py-3 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sales?.map(s => (
                            <tr key={s.id} className="border-b border-black/5 text-[10px] font-bold">
                              <td className="py-3">
                                <div>{format(new Date(s.transactionDateTime), 'MMMM dd, yyyy')}</div>
                                <div className="text-[8px] opacity-40">{format(new Date(s.transactionDateTime), 'hh:mm a')}</div>
                              </td>
                              <td className="py-3 font-mono">
                                <div>{s.id}</div>
                                {s.referenceNumber && <div className="text-[8px] text-primary">Ext Ref: {s.referenceNumber}</div>}
                              </td>
                              <td className="py-3 text-center">{s.totalQuantity || '---'}</td>
                              <td className="py-3 uppercase">{s.paymentType}</td>
                              <td className="py-3 text-right">₱{s.totalAmount.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="text-[8px] italic opacity-40 text-center mt-4">* Full archival ledger spanning all recorded boutique history.</p>
                    </div>
                  )}

                  {reportType === 'Staff' && (
                    <div className="space-y-8">
                      <h4 className="text-sm font-bold uppercase tracking-[0.2em] border-b border-black pb-2">Staff Sales Performance Audit</h4>
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b-2 border-black text-[9px] font-bold uppercase">
                            <th className="py-3">Staff Identity</th>
                            <th className="py-3 text-center">Sales Volume</th>
                            <th className="py-3 text-right">Net Revenue Contribution</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(sales?.reduce((acc, s) => {
                            if (!acc[s.staffMemberId]) acc[s.staffMemberId] = { rev: 0, count: 0 };
                            acc[s.staffMemberId].rev += s.totalAmount;
                            acc[s.staffMemberId].count += 1;
                            return acc;
                          }, {} as Record<string, { rev: number, count: number }>) || {}).sort((a, b) => b[1].rev - a[1].rev).map(([id, data]) => (
                            <tr key={id} className="border-b border-black/5 text-[11px] font-bold">
                              <td className="py-4 uppercase">{id.split('@')[0]}</td>
                              <td className="py-4 text-center">{data.count} Sales</td>
                              <td className="py-4 text-right font-headline">₱{data.rev.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {reportType === 'Inventory' && (
                    <div className="space-y-10">
                      <div className="grid grid-cols-2 gap-8">
                        <div className="p-8 border-2 border-black space-y-2 text-center bg-black/5">
                           <Package className="size-6 mx-auto mb-2" />
                           <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Unique SKUs</p>
                           <p className="text-3xl font-headline font-bold">{products?.length}</p>
                        </div>
                        <div className="p-8 border-2 border-black space-y-2 text-center">
                           <DollarSign className="size-6 mx-auto mb-2" />
                           <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Total Stock Value</p>
                           <p className="text-3xl font-headline font-bold">
                             ₱{products?.reduce((acc, p) => acc + (p.price * p.stock), 0).toLocaleString()}
                           </p>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <h4 className="text-sm font-bold uppercase tracking-[0.2em] border-b border-black pb-2">Critical Stock Levels (Reorder Threshold)</h4>
                        {criticalStockCount > 0 ? (
                          <table className="w-full text-left">
                            <thead>
                              <tr className="border-b-2 border-black text-[9px] font-bold uppercase">
                                <th className="py-3">Item Name</th>
                                <th className="py-3">SKU</th>
                                <th className="py-3 text-right">Available Units</th>
                              </tr>
                            </thead>
                            <tbody>
                              {products?.filter(p => p.stock < 10).map(p => (
                                <tr key={p.id} className="border-b border-black/5 text-[11px] font-bold">
                                  <td className="py-4 uppercase">{p.name}</td>
                                  <td className="py-4 font-mono text-[9px]">{p.sku || 'N/A'}</td>
                                  <td className="py-4 text-right text-red-600 font-bold">{p.stock} Units Remaining</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <div className="py-12 border border-dashed border-black/10 text-center rounded-xl bg-black/[0.01]">
                            <Package className="size-8 mx-auto opacity-10 mb-4" />
                            <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">No Critical stock levels detected at this time.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  <div className="pt-32 grid grid-cols-2 gap-12">
                    <div className="space-y-8">
                      <div className="border-b border-black w-full" />
                      <div className="text-[9px] font-bold uppercase tracking-widest">
                        <p>Authorized Studio Signature</p>
                        <p className="opacity-40">{staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'System Administrator'}</p>
                      </div>
                    </div>
                    <div className="space-y-8 flex flex-col items-end justify-end">
                       <p className="text-[8px] font-bold uppercase tracking-widest opacity-30 text-right">
                         Document Authenticated via <br /> HadriCo Luxe Cloud Portal
                       </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Shell>
  );
}
