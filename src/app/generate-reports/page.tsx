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
  FileSearch,
  CheckCircle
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
import { cn } from '@/lib/utils';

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
      content += `TOTAL REVENUE: ₱${totalRev.toLocaleString()}\n`;
      content += `TOTAL TRANSACTIONS: ${sales.length}\n`;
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
      content += `TOTAL UNIQUE SKUS: ${products.length}\n`;
      content += `ESTIMATED STOCK VALUE: ₱${totalStockVal.toLocaleString()}\n`;
    } else if (reportType === 'Transaction') {
      content += `COMPLETE TRANSACTION LEDGER:\n`;
      sales.forEach(s => {
        content += `[${format(new Date(s.transactionDateTime), 'yyyy-MM-dd HH:mm')}] ID: ${s.id} | ₱${s.totalAmount.toLocaleString()} | ${s.paymentType}\n`;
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

  if (!mounted || isSalesLoading || isProductsLoading) {
    return (
      <Shell>
        <div className="h-screen w-full flex flex-col items-center justify-center gap-4">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground animate-pulse">Synchronizing Document Layer...</p>
        </div>
      </Shell>
    );
  }

  const criticalStockCount = products?.filter(p => p.stock < 10).length || 0;

  return (
    <Shell>
      <div className="space-y-10 h-full flex flex-col pb-20 print:pb-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 no-print">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tight flex items-center gap-3">
              <FileSearch className="size-6 text-primary" /> Audit Documents
            </h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">Professional Studio Registry & Archive Generation</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="rounded-xl h-11 px-8 uppercase text-[9px] font-bold tracking-widest bg-white shadow-sm" onClick={handlePrint}>
              <Printer className="size-3.5 mr-2 text-primary" /> Print Audit
            </Button>
            <Button className="rounded-xl h-11 px-8 bg-black text-white hover:bg-primary hover:text-black uppercase text-[9px] font-bold tracking-widest shadow-xl transition-all" onClick={handleSaveAudit}>
              <Download className="size-3.5 mr-2" /> Save Audit (TXT)
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 flex-1 print:block">
          {/* Configuration Panel */}
          <div className="lg:col-span-4 space-y-6 no-print">
            <Card className="bg-white border shadow-sm rounded-2xl overflow-hidden">
              <CardHeader className="bg-muted/5 border-b px-8 py-6">
                <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em] flex items-center gap-2">
                  <Package className="size-3.5 text-primary" /> Audit Parameters
                </CardTitle>
              </CardHeader>
              <CardContent className="p-8 space-y-8">
                <div className="space-y-3">
                  <label className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground ml-1">Report Category</label>
                  <Select value={reportType} onValueChange={(val: ReportType) => setReportType(val)}>
                    <SelectTrigger className="h-12 bg-muted/20 border-none rounded-xl text-[10px] font-bold uppercase tracking-widest focus:ring-primary/20">
                      <SelectValue placeholder="Select Category" />
                    </SelectTrigger>
                    <SelectContent className="rounded-xl border-none shadow-2xl">
                      <SelectItem value="Transaction" className="text-[10px] font-bold uppercase py-3">Transaction Registry</SelectItem>
                      <SelectItem value="Financial" className="text-[10px] font-bold uppercase py-3">Financial Performance</SelectItem>
                      <SelectItem value="Inventory" className="text-[10px] font-bold uppercase py-3">Inventory Valuation</SelectItem>
                      <SelectItem value="Staff" className="text-[10px] font-bold uppercase py-3">Staff Performance</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3">
                  <label className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground ml-1">Audit Period</label>
                  <div className="p-4 bg-muted/20 rounded-xl flex items-center gap-4">
                    <Calendar className="size-4 text-primary/50" />
                    <span className="text-[10px] font-bold text-black uppercase tracking-widest">{format(new Date(), 'MMMM yyyy')}</span>
                    <Badge className="ml-auto bg-primary text-black text-[7px] font-bold rounded-sm h-5">CURRENT</Badge>
                  </div>
                </div>

                <div className="p-5 bg-primary/5 border border-primary/10 rounded-xl space-y-3">
                  <div className="flex items-center gap-2 text-primary">
                    <Info className="size-3.5" />
                    <span className="text-[9px] font-bold uppercase tracking-widest">Document Status</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed italic opacity-80">
                    Reports are generated in real-time based on the latest verified transactions. Authenticated by {staffProfile?.firstName || 'System'}.
                  </p>
                </div>

                {reportType === 'Inventory' && criticalStockCount > 0 && (
                  <div className="p-5 bg-destructive/5 border border-destructive/10 rounded-xl space-y-3">
                    <div className="flex items-center gap-2 text-destructive">
                      <AlertTriangle className="size-3.5" />
                      <span className="text-[9px] font-bold uppercase tracking-widest">Reorder Alert</span>
                    </div>
                    <p className="text-[10px] text-destructive leading-relaxed font-bold opacity-80 uppercase tracking-tighter">
                      {criticalStockCount} items have fallen below the 10-unit reorder threshold.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Audit Preview */}
          <div className="lg:col-span-8 print:w-full print:block">
            <div className="bg-white text-black min-h-[1050px] print:min-h-0 shadow-2xl rounded-sm p-16 mx-auto relative overflow-hidden print:p-0 print:shadow-none print:m-0 print-section border border-black/5 print:border-none">
              {/* Document Watermark */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03] rotate-[-45deg] select-none no-print">
                <h1 className="text-[160px] font-black tracking-[0.2em] whitespace-nowrap text-black">HADRICO STUDIO</h1>
              </div>

              <div className="relative z-10 print:static">
                {/* Header */}
                <div className="flex justify-between items-start border-b-2 border-black pb-12 mb-16">
                  <div className="space-y-4">
                    <div className="w-20 h-20 bg-black text-primary flex items-center justify-center font-bold text-5xl rounded-xl">H</div>
                    <div className="space-y-1">
                      <h2 className="text-2xl font-bold uppercase tracking-tighter leading-none">HadriCo Clothing Ph</h2>
                      <div className="text-[9px] font-bold uppercase tracking-[0.2em] text-black/50 space-y-0.5">
                        <p>61 A. Mabini St. Brgy 5, Lipa City</p>
                        <p>fb/ig: hadrico ph • tiktok: hadricoph</p>
                      </div>
                    </div>
                  </div>
                  <div className="text-right space-y-3">
                    <Badge variant="outline" className="border-black text-black font-bold uppercase text-[9px] px-5 py-1.5 rounded-none tracking-widest shadow-sm">Audit Archive Copy</Badge>
                    <div className="text-[9px] font-bold uppercase tracking-[0.3em] space-y-1 opacity-40">
                      <p>Document REF: {format(new Date(), 'yyyy-MM-dd')}-AD</p>
                      <p>System Ver: 1.0.4-LIPA</p>
                    </div>
                  </div>
                </div>

                {/* Content */}
                <div className="space-y-16">
                  <div className="text-center space-y-4">
                    <h3 className="text-5xl font-bold uppercase tracking-tighter border-y-2 border-black/5 py-8">
                      {reportType === 'Transaction' ? 'Transaction Registry' : `${reportType} Studio Audit`}
                    </h3>
                    <p className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-40">Period: {format(new Date(), 'MMMM 01, yyyy')} — {format(new Date(), 'MMMM dd, yyyy')}</p>
                  </div>

                  {reportType === 'Financial' && (
                    <div className="space-y-12">
                      <div className="grid grid-cols-2 gap-12">
                        <div className="p-10 border-2 border-black space-y-3 text-center bg-black/5 rounded-2xl">
                          <DollarSign className="size-7 mx-auto mb-2 text-primary" />
                          <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-40">Settled Revenue</p>
                          <p className="text-4xl font-bold tracking-tighter font-mono">₱{sales?.reduce((acc, s) => acc + s.totalAmount, 0).toLocaleString()}</p>
                        </div>
                        <div className="p-10 border-2 border-black space-y-3 text-center rounded-2xl">
                          <TrendingUp className="size-7 mx-auto mb-2 text-primary" />
                          <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-40">Avg Transaction</p>
                          <p className="text-4xl font-bold tracking-tighter font-mono">
                             ₱{(sales && sales.length > 0 ? sales.reduce((acc, s) => acc + s.totalAmount, 0) / sales.length : 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </p>
                        </div>
                      </div>
                      
                      <div className="space-y-6">
                         <h4 className="text-[11px] font-bold uppercase tracking-[0.3em] border-b border-black pb-3">Financial Channel Integrity</h4>
                         <div className="grid grid-cols-2 gap-x-16 gap-y-6 text-[11px] font-bold">
                            <div className="flex justify-between border-b border-black/5 pb-3"><span>Total Sales Count</span><span>{sales?.length} UNIT(S)</span></div>
                            <div className="flex justify-between border-b border-black/5 pb-3"><span>Applied Concessions</span><span>₱{sales?.reduce((acc, s) => acc + (s.discountAmount || 0), 0).toLocaleString()}</span></div>
                            <div className="flex justify-between border-b border-black/5 pb-3"><span>Digital Settlement (GCash/Maya)</span><span>₱{sales?.filter(s => s.paymentType !== 'Cash').reduce((acc, s) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                            <div className="flex justify-between border-b border-black/5 pb-3"><span>Vault Liquidity (Cash)</span><span>₱{sales?.filter(s => s.paymentType === 'Cash').reduce((acc, s) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                         </div>
                      </div>
                    </div>
                  )}

                  {reportType === 'Transaction' && (
                    <div className="space-y-8">
                      <div className="flex items-center justify-between border-b-2 border-black pb-3">
                        <h4 className="text-[11px] font-bold uppercase tracking-[0.3em]">Operational Ledger (Historical)</h4>
                        <History className="size-4 opacity-30" />
                      </div>
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b-2 border-black text-[10px] font-bold uppercase tracking-widest">
                            <th className="py-4">Timestamp</th>
                            <th className="py-4">Audit ID / Ref</th>
                            <th className="py-4 text-center">Qty</th>
                            <th className="py-4">Method</th>
                            <th className="py-4 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {sales?.map(s => (
                            <tr key={s.id} className="border-b border-black/5 text-[11px] font-bold audit-item">
                              <td className="py-5">
                                <div>{format(new Date(s.transactionDateTime), 'MMM dd, yyyy')}</div>
                                <div className="text-[9px] opacity-40 font-mono mt-0.5">{format(new Date(s.transactionDateTime), 'hh:mm a')}</div>
                              </td>
                              <td className="py-5">
                                <div className="font-mono text-black">{s.id}</div>
                                {s.referenceNumber && <div className="text-[8px] text-primary mt-1 font-bold uppercase">EXT: {s.referenceNumber}</div>}
                              </td>
                              <td className="py-5 text-center">{s.totalQuantity || '---'}</td>
                              <td className="py-5 uppercase text-[10px] tracking-tight">{s.paymentType}</td>
                              <td className="py-5 text-right font-mono">₱{s.totalAmount.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <p className="text-[9px] italic opacity-30 text-center pt-8">* This ledger contains verified boutique transactions only.</p>
                    </div>
                  )}

                  {reportType === 'Staff' && (
                    <div className="space-y-10">
                      <div className="flex items-center justify-between border-b-2 border-black pb-3">
                        <h4 className="text-[11px] font-bold uppercase tracking-[0.3em]">Staff Sales Contribution Audit</h4>
                        <UserCheck className="size-4 opacity-30" />
                      </div>
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b-2 border-black text-[10px] font-bold uppercase tracking-widest">
                            <th className="py-4">Personnel Identity</th>
                            <th className="py-4 text-center">Volume</th>
                            <th className="py-4 text-right">Contribution (PHP)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(sales?.reduce((acc, s) => {
                            if (!acc[s.staffMemberId]) acc[s.staffMemberId] = { rev: 0, count: 0 };
                            acc[s.staffMemberId].rev += s.totalAmount;
                            acc[s.staffMemberId].count += 1;
                            return acc;
                          }, {} as Record<string, { rev: number, count: number }>) || {}).sort((a, b) => b[1].rev - a[1].rev).map(([id, data]) => (
                            <tr key={id} className="border-b border-black/5 text-[12px] font-bold audit-item">
                              <td className="py-6">
                                <div className="uppercase tracking-widest">{id.split('@')[0]}</div>
                                <div className="text-[9px] opacity-30 lowercase mt-1 font-medium">{id}</div>
                              </td>
                              <td className="py-6 text-center">{data.count} Sales</td>
                              <td className="py-6 text-right font-mono text-lg">₱{data.rev.toLocaleString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {reportType === 'Inventory' && (
                    <div className="space-y-12">
                      <div className="grid grid-cols-2 gap-12">
                        <div className="p-10 border-2 border-black space-y-3 text-center bg-black/5 rounded-2xl">
                           <Package className="size-7 mx-auto mb-2 text-primary" />
                           <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-40">Unique SKUs</p>
                           <p className="text-4xl font-bold tracking-tighter font-mono">{products?.length}</p>
                        </div>
                        <div className="p-10 border-2 border-black space-y-3 text-center rounded-2xl">
                           <Building2 className="size-7 mx-auto mb-2 text-primary" />
                           <p className="text-[10px] font-bold uppercase tracking-[0.3em] opacity-40">Studio Asset Value</p>
                           <p className="text-4xl font-bold tracking-tighter font-mono">
                             ₱{products?.reduce((acc, p) => acc + (p.price * p.stock), 0).toLocaleString()}
                           </p>
                        </div>
                      </div>

                      <div className="space-y-8">
                        <div className="flex items-center justify-between border-b-2 border-black pb-3">
                          <h4 className="text-[11px] font-bold uppercase tracking-[0.3em]">Critical Asset Alert (Reorder Threshold)</h4>
                          <AlertTriangle className="size-4 text-primary" />
                        </div>
                        {criticalStockCount > 0 ? (
                          <table className="w-full text-left">
                            <thead>
                              <tr className="border-b-2 border-black text-[10px] font-bold uppercase tracking-widest">
                                <th className="py-4">Item Identity</th>
                                <th className="py-4">SKU / REF</th>
                                <th className="py-4 text-right">Available Assets</th>
                              </tr>
                            </thead>
                            <tbody>
                              {products?.filter(p => p.stock < 10).map(p => (
                                <tr key={p.id} className="border-b border-black/5 text-[12px] font-bold audit-item">
                                  <td className="py-6 uppercase tracking-wider">{p.name}</td>
                                  <td className="py-6 font-mono text-[10px] text-black/50">{p.sku || 'N/A'}</td>
                                  <td className="py-6 text-right text-red-600 font-bold">{p.stock} UNITS REMAINING</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        ) : (
                          <div className="py-20 border border-dashed border-black/10 text-center rounded-2xl bg-black/[0.01] space-y-4">
                            <CheckCircle className="size-10 mx-auto opacity-10" />
                            <p className="text-[10px] font-bold uppercase tracking-[0.4em] opacity-40">No critical stock levels detected.</p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Footer Signature */}
                  <div className="pt-40 grid grid-cols-2 gap-20 print:break-inside-avoid">
                    <div className="space-y-10">
                      <div className="border-b-2 border-black w-full" />
                      <div className="text-[10px] font-bold uppercase tracking-[0.3em] space-y-1.5">
                        <p className="opacity-40">Authorized Studio Signatory</p>
                        <p className="text-lg tracking-tighter">{staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'System Administrator'}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end justify-end space-y-4">
                       <div className="p-4 border-2 border-black text-[9px] font-bold uppercase tracking-[0.4em] text-center">
                         CERTIFIED <br /> AUDIT
                       </div>
                       <p className="text-[9px] font-bold uppercase tracking-[0.2em] opacity-30 text-right leading-loose">
                         Electronically verified via <br /> HadriCo Studio Operational Portal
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
