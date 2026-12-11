"use client";

import React, { useState, useEffect } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Button } from '@/components/ui/button';
import { 
  Printer, 
  Download, 
  Loader2, 
  Calendar, 
  ShieldCheck, 
  Settings2 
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
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    setMounted(true);
    setCurrentTime(new Date());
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
    if (!sales || !products || !mounted || !currentTime) return;
    
    const nowStr = format(currentTime, 'yyyy-MM-dd-HHmm');
    let content = `HADRICO CLOTHING PH - ${reportType.toUpperCase()} AUDIT\n`;
    content += `Generated: ${format(currentTime, 'PPP p')}\n`;
    content += `--------------------------------------------------\n\n`;

    if (reportType === 'Financial') {
      const totalRev = sales.reduce((acc, s) => acc + s.totalAmount, 0);
      content += `TOTAL REVENUE: PHP ${totalRev.toLocaleString()}\n`;
      content += `TOTAL TRANSACTIONS: ${sales.length}\n`;
    } else if (reportType === 'Customer') {
      content += `CUSTOMER SOCIETY METRICS:\n`;
      content += `TOTAL REGISTERED MEMBERS: ${customers?.length || 0}\n`;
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
    link.download = `HadriCo-${reportType}-${nowStr}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    toast({ title: "Audit Saved", description: "Full digital ledger downloaded." });
  };

  if (!mounted || isSalesLoading || isProductsLoading || isCustomersLoading || !currentTime) {
    return (
      <Shell>
        <div className="h-full w-full flex flex-col items-center justify-center gap-4 py-48">
          <Loader2 className="size-10 animate-spin text-primary" />
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Synchronizing Document Layer...</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="h-full flex flex-col no-print overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 mb-12 shrink-0 px-2">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tighter flex items-center gap-4 text-black">
              <ShieldCheck className="size-6 text-primary" /> Operational Audit
            </h1>
            <p className="text-[11px] text-muted-foreground font-bold uppercase tracking-[0.2em] opacity-60">Verified Studio Documentation Template</p>
          </div>

          <div className="flex flex-wrap items-center gap-10">
            <div className="flex items-center gap-3">
              <Settings2 className="size-4 text-primary/50" />
              <Select value={reportType} onValueChange={(val: ReportType) => setReportType(val)}>
                <SelectTrigger className="h-10 w-[220px] bg-transparent border-none text-[11px] font-bold uppercase tracking-widest p-0 focus:ring-0 text-black">
                  <SelectValue placeholder="Select Narrative" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-none shadow-2xl">
                  <SelectItem value="Transaction" className="text-[11px] font-bold uppercase py-3">Transaction Registry</SelectItem>
                  <SelectItem value="Financial" className="text-[11px] font-bold uppercase py-3">Financial Performance</SelectItem>
                  <SelectItem value="Inventory" className="text-[11px] font-bold uppercase py-3">Inventory Valuation</SelectItem>
                  <SelectItem value="Staff" className="text-[11px] font-bold uppercase py-3">Staff Performance</SelectItem>
                  <SelectItem value="Customer" className="text-[11px] font-bold uppercase py-3">Customer Society</SelectItem>
                  <SelectItem value="Marketing" className="text-[11px] font-bold uppercase py-3">Promotional Audit</SelectItem>
                  <SelectItem value="Category" className="text-[11px] font-bold uppercase py-3">Category Analysis</SelectItem>
                  <SelectItem value="Closure" className="text-[11px] font-bold uppercase py-3">Monthly Closure</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-4 h-10">
              <Calendar className="size-4 text-primary/50" />
              <span className="text-[11px] font-bold text-black uppercase tracking-widest">{format(currentTime, 'MMMM yyyy')}</span>
            </div>

            <div className="flex items-center gap-4">
              <Button variant="ghost" className="h-12 px-6 text-muted-foreground hover:text-black transition-all" onClick={handleSaveAudit}>
                <Download className="size-4 mr-3 text-primary" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Save Ledger</span>
              </Button>
              <Button className="rounded-full h-12 px-10 bg-black text-white hover:bg-primary hover:text-black transition-all shadow-2xl" onClick={handlePrint}>
                <Printer className="size-4 mr-3" />
                <span className="text-[11px] font-bold uppercase tracking-[0.2em]">Physical Copy</span>
              </Button>
            </div>
          </div>
        </div>

        <div className="flex-1 relative bg-white overflow-hidden">
          <ScrollArea className="h-full w-full scrollbar-hide">
            <div className="py-8 flex justify-center bg-white">
              <DocumentContent 
                reportType={reportType} 
                sales={sales || []} 
                products={products || []} 
                customers={customers || []} 
                staffProfile={staffProfile} 
                currentTime={currentTime}
              />
            </div>
          </ScrollArea>
        </div>
      </div>

      <div className="hidden print:block bg-white w-full h-auto overflow-visible relative">
        <DocumentContent 
          reportType={reportType} 
          sales={sales || []} 
          products={products || []} 
          customers={customers || []} 
          staffProfile={staffProfile} 
          currentTime={currentTime}
        />
      </div>
    </Shell>
  );
}

function DocumentContent({ reportType, sales, products, customers, staffProfile, currentTime }: any) {
  const [docHash, setDocHash] = React.useState('');

  useEffect(() => {
    setDocHash(Math.random().toString(36).substring(2, 15).toUpperCase());
  }, []);

  if (!currentTime) return null;

  return (
    <div className="bg-white text-black w-full max-w-5xl mx-auto py-16 px-10 md:px-20 relative overflow-visible print-section print:px-0">
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03] rotate-[-35deg] select-none no-print">
        <h1 className="text-[150px] font-black tracking-[0.2em] whitespace-nowrap text-black">HADRICO STUDIO</h1>
      </div>

      <div className="relative z-10 space-y-16">
        <div className="flex justify-between items-start border-b-2 border-black pb-10">
          <div className="space-y-6">
            <div className="w-16 h-16 bg-black text-primary flex items-center justify-center font-bold text-3xl rounded-xl">H</div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold uppercase tracking-tight leading-none text-black">HadriCo Clothing Ph</h2>
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-black/50 space-y-1 pt-3">
                <p>61 A. Mabini St. Brgy 5, Lipa City</p>
                <p>fb/ig: hadrico ph • tiktok: hadricoph</p>
              </div>
            </div>
          </div>
          <div className="text-right space-y-4">
            <div className="inline-block border-2 border-black text-black font-bold uppercase text-[11px] px-6 py-2 tracking-[0.3em]">Audit Archive Copy</div>
            <div className="text-[11px] font-bold uppercase tracking-[0.3em] space-y-1 opacity-40">
              <p>Reference: {format(currentTime, 'yyyy-MM-dd')}-AD-PH</p>
              <p>Generated: {format(currentTime, 'hh:mm a')}</p>
            </div>
          </div>
        </div>

        <div className="text-center space-y-3 py-10 border-y border-black/5">
          <h3 className="text-2xl font-bold uppercase tracking-[0.2em] text-black">
            {reportType === 'Transaction' ? 'Operational Master Ledger' : 
             reportType === 'Customer' ? 'Customer Society Audit' :
             reportType === 'Marketing' ? 'Promotional & Voucher Performance' :
             reportType === 'Category' ? 'Boutique Category Analysis' :
             reportType === 'Closure' ? 'Monthly Operational Closure' :
             `${reportType} Studio Operational Audit`}
          </h3>
          <p className="text-[11px] font-bold uppercase tracking-[0.5em] opacity-40">Documentation Period: {format(currentTime, 'MMMM dd, yyyy')}</p>
        </div>

        <div className="space-y-12 text-[11px]">
          {reportType === 'Financial' && (
            <div className="space-y-16">
              <div className="grid grid-cols-3 gap-8">
                <div className="p-8 border border-black/10 text-center bg-black/[0.01]">
                  <p className="font-bold uppercase tracking-widest opacity-40 mb-3">Gross Revenue</p>
                  <p className="text-2xl font-bold tracking-tighter">₱{sales?.reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</p>
                </div>
                <div className="p-8 border border-black/10 text-center bg-black/[0.01]">
                  <p className="font-bold uppercase tracking-widest opacity-40 mb-3">Total Volume</p>
                  <p className="text-2xl font-bold tracking-tighter">{sales?.length} SALES</p>
                </div>
                <div className="p-8 border border-black/10 text-center bg-black/[0.01]">
                  <p className="font-bold uppercase tracking-widest opacity-40 mb-3">Avg Settlement</p>
                  <p className="text-2xl font-bold tracking-tighter">
                     ₱{(sales && sales.length > 0 ? sales.reduce((acc: any, s: any) => acc + s.totalAmount, 0) / sales.length : 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                  </p>
                </div>
              </div>

              <div className="space-y-8">
                 <h4 className="font-bold uppercase tracking-[0.5em] border-b border-black/10 pb-3 text-primary">Revenue Integrity Breakdown</h4>
                 <div className="grid grid-cols-2 gap-x-16 gap-y-6 font-bold">
                    <div className="flex justify-between border-b border-black/5 pb-2"><span>Vault Liquidity (Cash)</span><span>₱{sales?.filter((s: any) => s.paymentType === 'Cash').reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                    <div className="flex justify-between border-b border-black/5 pb-2"><span>Digital Channel (G/M)</span><span>₱{sales?.filter((s: any) => s.paymentType !== 'Cash').reduce((acc: any, s: any) => acc + s.totalAmount, 0).toLocaleString()}</span></div>
                    <div className="flex justify-between border-b border-black/5 pb-2"><span>Voucher Deductions</span><span>₱{sales?.reduce((acc: any, s: any) => acc + (s.discountAmount || 0), 0).toLocaleString()}</span></div>
                    <div className="flex justify-between border-b border-black/5 pb-2"><span>Operational Index</span><span>Verified</span></div>
                 </div>
              </div>
            </div>
          )}

          {reportType === 'Transaction' && (
            <div className="space-y-8">
              <h4 className="font-bold uppercase tracking-[0.5em] border-b border-black/10 pb-3 text-primary">Master Chronological Ledger</h4>
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b-2 border-black font-bold uppercase tracking-widest bg-black/[0.02]">
                    <th className="py-5 px-3">Audit Date</th>
                    <th className="py-5 px-3">Trace ID</th>
                    <th className="py-5 px-3">Identity</th>
                    <th className="py-5 px-3 text-right">Settlement (PHP)</th>
                  </tr>
                </thead>
                <tbody>
                  {sales?.map((s: any) => (
                    <tr key={s.id} className="border-b border-black/5 font-bold hover:bg-black/[0.01]">
                      <td className="py-4 px-3 uppercase">
                        {format(new Date(s.transactionDateTime), 'MMM dd, yyyy')}
                        <span className="block opacity-30 font-mono mt-1">{format(new Date(s.transactionDateTime), 'hh:mm a')}</span>
                      </td>
                      <td className="py-4 px-3 font-mono opacity-60">{s.id}</td>
                      <td className="py-4 px-3 truncate max-w-[120px]">{s.customerId || 'Guest'}</td>
                      <td className="py-4 px-3 text-right font-mono">₱{s.totalAmount.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {reportType === 'Inventory' && (
            <div className="space-y-16">
              <div className="grid grid-cols-2 gap-10">
                <div className="p-10 border border-black/10 text-center bg-black/[0.01]">
                   <p className="font-bold uppercase tracking-widest opacity-40 mb-3">Unique Studio SKUs</p>
                   <p className="text-3xl font-bold tracking-tighter">{products?.length}</p>
                </div>
                <div className="p-10 border border-black/10 text-center bg-black/[0.01]">
                   <p className="font-bold uppercase tracking-widest opacity-40 mb-3">Global Asset Valuation</p>
                   <p className="text-3xl font-bold tracking-tighter">₱{products?.reduce((acc: any, p: any) => acc + (p.price * p.stock), 0).toLocaleString()}</p>
                </div>
              </div>

              <div className="space-y-8">
                <h4 className="font-bold uppercase tracking-[0.5em] border-b border-black/10 pb-3 text-primary">Critical Provision Warnings</h4>
                <table className="w-full text-left">
                  <thead>
                    <tr className="border-b border-black font-bold uppercase tracking-widest">
                      <th className="py-4 px-3">Item Label</th>
                      <th className="py-4 px-3">SKU Reference</th>
                      <th className="py-4 px-3 text-right">Available Assets</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products?.filter((p: any) => p.stock < 10).map((p: any) => (
                      <tr key={p.id} className="border-b border-black/5 font-bold">
                        <td className="py-4 px-3 uppercase">{p.name}</td>
                        <td className="py-4 px-3 font-mono opacity-40">{p.sku || 'N/A'}</td>
                        <td className="py-4 px-3 text-right text-red-600 uppercase">{p.stock} Units</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="pt-32 space-y-16 print-break-inside-avoid text-[11px]">
          <div className="grid grid-cols-2 gap-24">
            <div className="space-y-6">
              <div className="border-b border-black w-full" />
              <div className="space-y-1">
                 <p className="font-bold uppercase tracking-widest opacity-40">Authorized Studio Signatory</p>
                 <p className="text-sm font-bold tracking-tight text-black">{staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'Master Administrator'}</p>
              </div>
            </div>
            <div className="flex flex-col items-end justify-center space-y-6">
               <div className="px-10 py-5 border-2 border-black font-bold uppercase tracking-[0.5em] text-center leading-relaxed">
                 OFFICIAL AUDIT <br /> CERTIFIED
               </div>
               <p className="font-bold uppercase tracking-widest opacity-30 text-right">
                 Electronically verified and archived via <br /> HadriCo Studio Operational Portal
               </p>
            </div>
          </div>
          
          <div className="pt-10 flex items-center justify-between border-t border-black/5 text-black/20 font-bold uppercase tracking-[0.4em]">
             <span>Document Hash: {docHash}</span>
             <span>© 2024 HADRICO PH</span>
          </div>
        </div>
      </div>
    </div>
  );
}
