'use client';

import React, { useMemo, useState } from 'react';
import { Download, Printer, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { downloadCSV } from '@/lib/export-utils';
import { formatManilaDate, formatPHP } from '@/lib/format';

type ReportType =
  | 'Financial'
  | 'Inventory'
  | 'Transaction'
  | 'Staff'
  | 'Customer'
  | 'Category'
  | 'Closure';

export default function GenerateReportsPage() {
  const { settings } = useStoreSettings();
  const { staffProfile, permissions } = useStaffAccess();
  const {
    transactions,
    products,
    customers,
    staffMembers,
    expenses,
    isTransactionsLoading,
  } = useAdminData();

  const [reportType, setReportType] = useState<ReportType>('Financial');

  const settled = useMemo(
    () => transactions.filter((t) => t.status !== 'Cancelled' && t.status !== 'Refunded'),
    [transactions]
  );

  const financial = useMemo(() => {
    const netSales = settled.reduce((s, t) => s + t.totalAmount, 0);
    const totalDiscounts = settled.reduce((s, t) => s + (t.discountAmount || 0), 0);
    const totalCogs = settled.reduce((s, t) => s + (t.totalCost || 0), 0);
    const totalExpenses = expenses.reduce((s, e) => s + e.amount, 0);
    const online = settled.filter((t) => t.type === 'Online').reduce((s, t) => s + t.totalAmount, 0);
    const pos = settled.filter((t) => t.type === 'POS').reduce((s, t) => s + t.totalAmount, 0);
    return {
      netSales,
      totalDiscounts,
      totalCogs,
      grossProfit: netSales - totalCogs,
      totalExpenses,
      netProfit: netSales - totalCogs - totalExpenses,
      online,
      pos,
    };
  }, [settled, expenses]);

  const handleSaveCsv = () => {
    downloadCSV(
      `HadriCo-${reportType}-Audit`,
      ['Type', 'Generated', 'Total Settled', 'Online', 'POS', 'COGS', 'Expenses', 'Net Profit'],
      [
        [
          reportType,
          formatManilaDate(new Date()),
          financial.netSales,
          financial.online,
          financial.pos,
          financial.totalCogs,
          financial.totalExpenses,
          financial.netProfit,
        ],
      ]
    );
  };

  if (!permissions.canViewReports) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions for audit documents.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3">
          <ShieldCheck className="size-6 text-[#9B8463]" />
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Printable Audit Document</h1>
            <p className="text-xs text-[#292929]/65">
              Formatted 11px operational record for PDF &amp; physical filing
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={reportType} onValueChange={(v) => setReportType(v as ReportType)}>
            <SelectTrigger className="w-52 bg-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Financial">Financial &amp; P&amp;L Audit</SelectItem>
              <SelectItem value="Transaction">Transaction Ledger</SelectItem>
              <SelectItem value="Inventory">Inventory Valuation</SelectItem>
              <SelectItem value="Category">Category Performance</SelectItem>
              <SelectItem value="Customer">Customer Directory</SelectItem>
              <SelectItem value="Staff">Staff Performance</SelectItem>
              <SelectItem value="Closure">Daily / Monthly Closure</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={handleSaveCsv} className="bg-white text-xs">
            <Download className="size-4 mr-2" /> CSV
          </Button>
          <Button onClick={() => window.print()} className="bg-[#111111] text-white text-xs">
            <Printer className="size-4 mr-2" /> Print / Save PDF
          </Button>
        </div>
      </div>

      {isTransactionsLoading ? (
        <TablePageSkeleton columns={5} rows={6} />
      ) : (
        <div className="bg-white border border-[#111111]/10 rounded-2xl p-8 sm:p-12 max-w-5xl mx-auto text-[11px] space-y-8 print-section">
          <div className="flex justify-between items-start border-b-2 border-[#111111] pb-6">
            <div>
              <h2 className="text-lg font-bold uppercase tracking-wider">{settings.storeName}</h2>
              <p>{settings.address}, {settings.city}, {settings.province}</p>
              <p>{settings.email} · {settings.phone}</p>
            </div>
            <div className="text-right">
              <span className="inline-block border border-[#111111] px-3 py-1 font-bold uppercase tracking-widest">
                {reportType} Audit
              </span>
              <p className="mt-2">Date: {formatManilaDate(new Date())}</p>
            </div>
          </div>

          {(reportType === 'Financial' || reportType === 'Closure') && (
            <div className="space-y-4">
              <h3 className="font-bold uppercase tracking-widest border-b pb-2">
                Profit &amp; Loss Statement
              </h3>
              <table className="w-full text-left">
                <tbody>
                  <tr className="border-b"><td className="py-2">Online Store Sales</td><td className="text-right font-mono">{formatPHP(financial.online, 2)}</td></tr>
                  <tr className="border-b"><td className="py-2">Physical POS Sales</td><td className="text-right font-mono">{formatPHP(financial.pos, 2)}</td></tr>
                  <tr className="border-b font-bold"><td className="py-2">Total Net Sales</td><td className="text-right font-mono">{formatPHP(financial.netSales, 2)}</td></tr>
                  <tr className="border-b"><td className="py-2">Discounts Applied</td><td className="text-right font-mono">-{formatPHP(financial.totalDiscounts, 2)}</td></tr>
                  <tr className="border-b"><td className="py-2">Cost of Goods Sold (COGS)</td><td className="text-right font-mono">-{formatPHP(financial.totalCogs, 2)}</td></tr>
                  <tr className="border-b font-bold"><td className="py-2">Estimated Gross Profit</td><td className="text-right font-mono">{formatPHP(financial.grossProfit, 2)}</td></tr>
                  <tr className="border-b"><td className="py-2">Operating Expenses</td><td className="text-right font-mono">-{formatPHP(financial.totalExpenses, 2)}</td></tr>
                  <tr className="border-b-2 border-black font-bold text-sm"><td className="py-3">Net Operating Profit</td><td className="text-right font-mono">{formatPHP(financial.netProfit, 2)}</td></tr>
                </tbody>
              </table>
            </div>
          )}

          {reportType === 'Transaction' && (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black uppercase">
                  <th className="py-2">Ref #</th>
                  <th className="py-2">Channel</th>
                  <th className="py-2">Date</th>
                  <th className="py-2">Payment</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((t) => (
                  <tr key={t.id} className="border-b">
                    <td className="py-2 font-mono">{t.orderNumber || t.id}</td>
                    <td className="py-2">{t.type}</td>
                    <td className="py-2">{formatManilaDate(t.transactionDateTime)}</td>
                    <td className="py-2">{t.paymentType}</td>
                    <td className="py-2 text-right font-mono">{formatPHP(t.totalAmount, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'Inventory' && (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black uppercase">
                  <th className="py-2">Product</th>
                  <th className="py-2">SKU</th>
                  <th className="py-2 text-center">Stock</th>
                  <th className="py-2 text-right">Retail Value</th>
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id} className="border-b">
                    <td className="py-2">{p.name}</td>
                    <td className="py-2 font-mono">{p.sku || 'N/A'}</td>
                    <td className="py-2 text-center">{p.stock}</td>
                    <td className="py-2 text-right font-mono">{formatPHP(p.price * p.stock, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'Category' && (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black uppercase">
                  <th className="py-2">Category</th>
                  <th className="py-2 text-center">SKU Count</th>
                  <th className="py-2 text-center">Stock Units</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(
                  products.reduce<Record<string, { skus: number; units: number }>>((acc, p) => {
                    if (!acc[p.category]) acc[p.category] = { skus: 0, units: 0 };
                    acc[p.category].skus += 1;
                    acc[p.category].units += p.stock;
                    return acc;
                  }, {})
                ).map(([cat, info]) => (
                  <tr key={cat} className="border-b">
                    <td className="py-2 font-bold">{cat}</td>
                    <td className="py-2 text-center">{info.skus}</td>
                    <td className="py-2 text-center">{info.units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'Customer' && (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black uppercase">
                  <th className="py-2">Customer</th>
                  <th className="py-2">Email</th>
                  <th className="py-2 text-center">Orders</th>
                  <th className="py-2 text-right">Total Spent</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id} className="border-b">
                    <td className="py-2">{c.firstName} {c.lastName}</td>
                    <td className="py-2">{c.email}</td>
                    <td className="py-2 text-center">{c.orderCount || 0}</td>
                    <td className="py-2 text-right font-mono">{formatPHP(c.totalSpent || 0, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {reportType === 'Staff' && (
            <table className="w-full text-left">
              <thead>
                <tr className="border-b-2 border-black uppercase">
                  <th className="py-2">Staff Member</th>
                  <th className="py-2">Email</th>
                  <th className="py-2">Role</th>
                  <th className="py-2 text-right">POS Sales Handled</th>
                </tr>
              </thead>
              <tbody>
                {staffMembers.map((st) => {
                  const handled = settled
                    .filter((t) => (t.staffMemberId || '').toLowerCase() === st.email.toLowerCase())
                    .reduce((s, t) => s + t.totalAmount, 0);
                  return (
                    <tr key={st.id} className="border-b">
                      <td className="py-2">{st.firstName} {st.lastName}</td>
                      <td className="py-2">{st.email}</td>
                      <td className="py-2">{st.role}</td>
                      <td className="py-2 text-right font-mono">{formatPHP(handled, 2)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}

          <div className="pt-10 border-t border-dashed flex justify-between items-end">
            <div>
              <p className="text-[10px] uppercase text-[#292929]/60">Prepared By</p>
              <p className="font-bold mt-1">
                {staffProfile ? `${staffProfile.firstName} ${staffProfile.lastName}` : 'Master Administrator'}
              </p>
            </div>
            <p className="text-[10px] uppercase tracking-widest text-[#292929]/50">
              {settings.storeName} · Official Audit Copy
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
