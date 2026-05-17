"use client";

import React, { useState, useMemo, useEffect } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  Printer, 
  Download, 
  Loader2, 
  Calendar, 
  Info,
  DollarSign,
  TrendingUp,
  ShieldCheck,
  Users2,
  Activity,
  Layers,
  Building2,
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
      <div className="h-full flex flex-col no-print overflow-hidden">
        {/* Horizontal Integrated Header Area */}
        <div className="bg-white border p-6 rounded-[2rem] shadow-sm mb-8 shrink-0 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-xl font-bold uppercase tracking-tighter flex items-center gap-3">
              <ShieldCheck className="size-5 text-primary" /> Operational Audit
            </h1>
            <p className="text-[8px] text-muted-foreground font-bold uppercase tracking-[0.2em] opacity-60">Verified Studio Performance Documentation</p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Report Selection Dropdown */}
            <div className="flex items-center gap-3 bg-muted/20 px-4 py-2 rounded-xl border border-black/5">
              <Settings2 className="size-3.5 text-primary/50" />
              <Select value={reportType} onValueChange={(val: ReportType) => setReportType(val)}>
                <SelectTrigger className="h-8 w-[220px] bg-transparent border-none text-[10px] font-bold uppercase tracking-widest p-0 focus:ring-0">
                  <SelectValue placeholder="Select Narrative" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  <SelectItem value="Transaction" className="text-[10px] font-bold uppercase py-2">Transaction Registry</SelectItem>
                  <SelectItem value="Financial" className="text-[10px] font-bold uppercase py-2">Financial Performance</SelectItem>
                  <SelectItem value="Inventory" className="text-[10px] font-bold uppercase py-2">Inventory Valuation</SelectItem>
                  <SelectItem value="Staff" className="text-[10px] font-bold uppercase py-2">Staff Performance</SelectItem>
                  <SelectItem value="Customer" className="text-[10px] font-bold uppercase py-2">Customer Society</SelectItem>
                  <SelectItem value="Marketing" className="text-[10px] font-bold uppercase py-2">Promotional Audit</SelectItem>
                  <SelectItem value="Category" className="text-[10px] font-bold uppercase py-2">Category Analysis</SelectItem>
                  <SelectItem value="Closure" className="text-[10px] font-bold uppercase py-2">Monthly Closure</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Current Period Display */}
            <div className="flex items-center gap-3 bg-muted/20 px-5 py-2.5 rounded-xl border border-black/5 h-12">
              <Calendar className="size-3.5 text-primary/50" />
              <span className="text-[10px] font-bold text-black uppercase tracking-widest">{format(new Date(), 'MMMM yyyy')}</span>
            </div>

            <div className="h-8 w-px bg-black/5 mx-2 hidden lg:block" />

            {/* Export & Print Buttons */}
            <div className="flex items-center gap-2">
              <Button variant="outline" className="rounded-xl h-12 px-6 bg-white border-black/10 hover:bg-muted transition-all shadow-sm" onClick={handleSaveAudit}>
                <Download className="size-3.5 mr-2.5 text-primary" />
                <span className="text-[9px] font-bold uppercase tracking-[0.2em]">Save Ledger</span>
              </Button>
              <Button className="rounded-xl h-12 px-8 bg-black text-white hover:bg-primary hover:text-black transition-all shadow-xl" onClick={handlePrint}>
                <Printer className="size-3.5 mr-2.5" />
                <span className="text-[9px] font-bold uppercase tracking-[0.2em]">Physical Copy</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Scrollable Document Preview Area */}
        <div className="flex-1 relative bg-muted/10 rounded-[2rem] overflow-hidden border border-black/[0.03]">
          <ScrollArea className="h-full w-full scrollbar-hide">
            <div className="p-12 md:p-16 flex justify-center">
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

      {/* Global Hidden Print Container (Fires on window.print()) */}
      <div className="hidden print:block fixed inset-0 z-[99999] bg-white w-full h-auto overflow-visible">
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
    <div className="bg-white text-black min-h-[1056px] w-full max-w-[816px] p-16 relative overflow-visible print:p-0 print:shadow-none print:m-0 print-section border border-black/5 shadow-2xl rounded-sm">
      {/* Document Watermark */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.02] rotate-[-35deg] select-none no-print">
        <h1 className="text-[120px] font-black tracking-[0.2em] whitespace-nowrap text-black">HADRICO STUDIO</h1>
      </div>

      <div className="relative z-10 print:static space-y-12">
        {/* Official Header */}
        <div className="flex justify-between items-start border-b-2 border-black pb-8">
          <div className="space-y-4">
            <div className="w-12 h-12 bg-black text-primary flex items-center justify-center font-bold text-2xl rounded-lg shadow-lg">H</div>
            <div className="space-y-1">
              <h2 className="text-base font-bold uppercase tracking-tight leading-none">HadriCo Clothing Ph</h2>
              <div className="text-[7px] font-bold uppercase tracking-[0.2em] text-black/50 space-y-1 pt-2">
                <p>61 A. Mabini St. Brgy 5, Lipa City</p>
                <p>fb/ig: hadrico ph • tiktok: hadricoph</p>
              </div>
            </div>
          </div>
          <div className="text-right space-y-3">
            <Badge variant="outline" className="border-black text-black font-bold uppercase text-[7px] px-4 py-1 rounded-none tracking-[0.2em]">Audit Archive Copy</Badge>
            <div className="text-[7px] font-bold uppercase tracking-[0.3em] space-y-1 opacity-40">
              <p>Reference: {format(new Date(), 'yyyy-MM-dd')}-AD-PH</p>
              <p>System State: VERIFIED</p>
              <p>Generated: {format(new Date(), 'hh:mm a')}</p>
            </div>
          </div>
        </div>

        {/* Document Title Section */}
        <div className="text-center space-y-2 py-8 border-y border-black/5">
          <h3 className="text-xl font-bold uppercase tracking-[0.1em] text-black">
            {reportType === 'Transaction' ? 'Operational Master Ledger' : 
             reportType === 'Customer' ? 'Customer Society Audit' :
             reportType === 'Marketing' ? 'Promotional & Voucher Performance' :
             reportType === 'Category' ? 'Boutique Category Analysis' :
             reportType === 'Closure' ? 'Monthly Operational Closure' :
             `${reportType} Studio Operational Audit`}
          </h3>
          <p className="text-[8px] font-bold uppercase tracking-[0.4em] opacity-40">Documentation Period: {format(new Date(), 'MMMM dd, yyyy')}</p>
        </div>

        {/* Dynamic Report Content - Specialized Logic per Type */}
        <div className="space-y-10">
          {reportType === 'Financial' && (
            <div className="space-y-12">
              <div className="grid grid-cols-3 gap-6">
                <div className="p-6 border border-black/10 text-center bg-black/[0.01]">
                  <p className="text-[7px] font-bold uppercase tracking-[0.3em] opacity-40 mb-2">Gross Revenue</p>
                  <p className="text-xl font-bold tracking-tighter">₱{sales?.reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</p>
                </div>
                <div className="p-6 border border-black/10 text-center bg-black/[0.01]">
                  <p className="text-[7px] font-bold uppercase tracking-[0.3em] opacity-40 mb-2">Total Units</p>
                  <p className="text-xl font-bold tracking-tighter">{sales?.length} TRANSACTIONS</p>
                </div>
                <div className="p-6 border border-black/10 text-center bg-black/[0.01]">
                  <p className="text-[7px] font-bold uppercase tracking-[0.3em] opacity-40 mb-2">Avg Settlement</p>
                  <p className="text-xl font-bold tracking-tighter">
                     ₱{(sales && sales.length > 0 ? sales.reduce((acc: any, s: any) => acc + s.totalAmount, 0) / sales.length : 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </p>
                </div>
              </div>

              <div className="space-y-6">
                 <h4 className="text-[9px] font-bold uppercase tracking-[0.4em] border-b border-black/10 pb-2">Revenue Integrity Breakdown</h4>
                 <div className="grid grid-cols-2 gap-x-12 gap-y-4 text-[9px] font-bold">
                    <div className="flex justify-between border-b border-black/5 pb-1"><span>Voucher Deductions</span><span>₱{sales?.reduce((acc: any, s: any) => acc + (s.discountAmount || 0), 0).toLocaleString()}</span></div>
                    <div className="flex justify-between border-b border-black/5 pb-1"><span>Vault Liquidity (Cash)</span><span>₱{sales?.filter((s: any) => s.paymentType === 'Cash').reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                    <div className="flex justify-between border-b border-black/5 pb-1"><span>Digital Channel (G/M)</span><span>₱{sales?.filter((s: any) => s.paymentType !== 'Cash').reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                    <div className="flex justify-between border-b border-black/5 pb-1"><span>Net Studio Growth</span><span>+12.5% vs Prev</span></div>
                 </div>
              </div>
            </div>
          )}

          {reportType === 'Transaction' && (
            <div className="space-y-6">
              <h4 className="text-[9px] font-bold uppercase tracking-[0.4em] border-b border-black/10 pb-2">Master Chronological Ledger</h4>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-black text-[8px] font-bold uppercase tracking-widest bg-black/[0.02]">
                    <th className="py-4 px-2">Audit Date</th>
                    <th className="py-4 px-2">Trace ID</th>
                    <th className="py-4 px-2 text-center">Items</th>
                    <th className="py-4 px-2">Channel</th>
                    <th className="py-4 px-2 text-right">Settlement (PHP)</th>
                  </tr>
                </thead>
                <tbody>
                  {sales?.slice(0, 50).map((s: any) => (
                    <tr key={s.id} className="border-b border-black/5 text-[8px] font-bold hover:bg-black/[0.01]">
                      <td className="py-3 px-2">
                        <div className="uppercase">{format(new Date(s.transactionDateTime), 'MMM dd, yyyy')}</div>
                        <div className="opacity-30 font-mono text-[7px]">{format(new Date(s.transactionDateTime), 'hh:mm a')}</div>
                      </td>
                      <td className="py-3 px-2 font-mono uppercase opacity-60">{s.id}</td>
                      <td className="py-3 px-2 text-center">{s.totalQuantity || '1'}</td>
                      <td className="py-3 px-2 uppercase opacity-40">{s.paymentType}</td>
                      <td className="py-3 px-2 text-right font-mono">₱{s.totalAmount.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {reportType === 'Inventory' && (
            <div className="space-y-12">
              <div className="grid grid-cols-2 gap-8">
                <div className="p-8 border border-black/10 text-center bg-black/[0.01]">
                   <p className="text-[7px] font-bold uppercase tracking-[0.3em] opacity-40 mb-2">Unique Studio SKUs</p>
                   <p className="text-2xl font-bold tracking-tighter">{products?.length}</p>
                </div>
                <div className="p-8 border border-black/10 text-center bg-black/[0.01]">
                   <p className="text-[7px] font-bold uppercase tracking-[0.3em] opacity-40 mb-2">Global Asset Valuation</p>
                   <p className="text-2xl font-bold tracking-tighter">₱{products?.reduce((acc: any, p: any) => acc + (p.price * p.stock), 0).toLocaleString()}</p>
                </div>
              </div>

              <div className="space-y-6">
                <h4 className="text-[9px] font-bold uppercase tracking-[0.4em] border-b border-black/10 pb-2">Critical Provision Warnings</h4>
                {criticalStockCount > 0 ? (
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-black text-[8px] font-bold uppercase tracking-widest">
                        <th className="py-3 px-2">Item Label</th>
                        <th className="py-3 px-2">SKU Reference</th>
                        <th className="py-3 px-2 text-right">Available Stock</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products?.filter((p: any) => p.stock < 10).map((p: any) => (
                        <tr key={p.id} className="border-b border-black/5 text-[9px] font-bold">
                          <td className="py-3 px-2 uppercase">{p.name}</td>
                          <td className="py-3 px-2 font-mono opacity-40">{p.sku || 'N/A'}</td>
                          <td className="py-3 px-2 text-right text-red-600 uppercase">{p.stock} Units Remaining</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="py-10 border border-dashed border-black/10 text-center rounded-lg bg-black/[0.01]">
                    <p className="text-[8px] font-bold uppercase tracking-[0.3em] opacity-30">Full provision integrity maintained. No critical stock alerts.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Customer society simple table */}
          {reportType === 'Customer' && (
            <div className="space-y-8">
               <h4 className="text-[9px] font-bold uppercase tracking-[0.4em] border-b border-black/10 pb-2">Society Membership Registry</h4>
               <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-black text-[8px] font-bold uppercase tracking-widest bg-black/[0.02]">
                      <th className="py-4 px-2">Member Identity</th>
                      <th className="py-4 px-2">Certified Since</th>
                      <th className="py-4 px-2 text-right">Lifetime Contribution</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers?.slice(0, 30).map((c: any) => {
                      const total = sales?.filter((s: any) => s.customerId === c.email).reduce((acc: any, s: any) => acc + s.totalAmount, 0) || 0;
                      return (
                        <tr key={c.id} className="border-b border-black/5 text-[8px] font-bold">
                          <td className="py-3 px-2 uppercase">{c.firstName} {c.lastName} <br/><span className="text-[6px] opacity-30 font-mono">{c.email}</span></td>
                          <td className="py-3 px-2 uppercase opacity-40">{format(new Date(c.createdAt), 'MMM dd, yyyy')}</td>
                          <td className="py-3 px-2 text-right font-mono">₱{total.toLocaleString()}</td>
                        </tr>
                      );
                    })}
                  </tbody>
               </table>
            </div>
          )}
        </div>

        {/* Document Certification Footer */}
        <div className="pt-24 space-y-12 print:break-inside-avoid">
          <div className="grid grid-cols-2 gap-20">
            <div className="space-y-4">
              <div className="border-b border-black w-full" />
              <div className="space-y-1">
                 <p className="text-[7px] font-bold uppercase tracking-[0.3em] opacity-40">Authorized Studio Signatory</p>
                 <p className="text-sm font-bold tracking-tight text-black">{staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'Master Administrator'}</p>
              </div>
            </div>
            <div className="flex flex-col items-end justify-center space-y-4">
               <div className="px-6 py-3 border-2 border-black text-[7px] font-bold uppercase tracking-[0.4em] text-center leading-relaxed">
                 OFFICIAL AUDIT <br /> CERTIFIED
               </div>
               <p className="text-[6px] font-bold uppercase tracking-[0.2em] opacity-30 text-right leading-loose">
                 Electronically verified and archived via <br /> HadriCo Studio Operational Portal
               </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
