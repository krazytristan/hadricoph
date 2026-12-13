'use client';

import React, { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  BarChart3,
  Download,
  FileSpreadsheet,
  FileText,
  Printer,
} from 'lucide-react';
import {
  endOfDay,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  isWithinInterval,
  startOfDay,
  startOfMonth,
  startOfWeek,
  startOfYear,
} from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { DashboardSkeleton } from '@/components/ui/page-skeletons';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { downloadCSV, downloadExcelWorkbook } from '@/lib/export-utils';
import { formatManilaDate, formatPHP } from '@/lib/format';
import { useToast } from '@/hooks/use-toast';

const ReportsCharts = dynamic(() => import('@/components/admin/ReportsCharts'), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-6 h-[340px] rounded-xl bg-white border border-[#111111]/10 animate-pulse" />
      <div className="lg:col-span-6 h-[340px] rounded-xl bg-white border border-[#111111]/10 animate-pulse" />
    </div>
  ),
});

type DatePreset = 'daily' | 'weekly' | 'monthly' | 'annual' | 'all' | 'custom';
const PRODUCT_PAGE_SIZE = 15;

export default function ReportsPage() {
  const { permissions } = useStaffAccess();
  const { transactions, products, expenses, isTransactionsLoading } = useAdminData();
  const { toast } = useToast();

  const [preset, setPreset] = useState<DatePreset>('monthly');
  const [channelFilter, setChannelFilter] = useState<'All' | 'Online' | 'POS'>('All');
  const [customStart, setCustomStart] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [customEnd, setCustomEnd] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [productPage, setProductPage] = useState(1);

  const productCostLookup = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      map.set(p.id, p.costPrice || 0);
    });
    return map;
  }, [products]);

  const dateBounds = useMemo(() => {
    const now = new Date();
    if (preset === 'daily') return { start: startOfDay(now), end: endOfDay(now) };
    if (preset === 'weekly') {
      return { start: startOfWeek(now, { weekStartsOn: 1 }), end: endOfWeek(now, { weekStartsOn: 1 }) };
    }
    if (preset === 'monthly') return { start: startOfMonth(now), end: endOfMonth(now) };
    if (preset === 'annual') return { start: startOfYear(now), end: endOfYear(now) };
    if (preset === 'custom') {
      return {
        start: startOfDay(new Date(customStart || now)),
        end: endOfDay(new Date(customEnd || now)),
      };
    }
    return null;
  }, [preset, customStart, customEnd]);

  const filteredTx = useMemo(() => {
    return transactions.filter((t) => {
      if (channelFilter !== 'All' && t.type !== channelFilter) return false;
      if (!dateBounds) return true;
      const dt = new Date(t.transactionDateTime);
      return isWithinInterval(dt, dateBounds);
    });
  }, [transactions, channelFilter, dateBounds]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (!dateBounds) return true;
      const dt = new Date(e.date || e.createdAt);
      return isWithinInterval(dt, dateBounds);
    });
  }, [expenses, dateBounds]);

  const financialSummary = useMemo(() => {
    let grossRevenue = 0;
    let totalDiscounts = 0;
    let totalRefunds = 0;
    let netSales = 0;
    let totalCogs = 0;
    let onlineSales = 0;
    let posSales = 0;
    let onlineCount = 0;
    let posCount = 0;

    const byPayment: Record<string, number> = {};
    const byCategory: Record<string, { qty: number; revenue: number }> = {};
    const byProduct: Record<string, { name: string; qty: number; revenue: number; cost: number }> =
      {};

    filteredTx.forEach((tx) => {
      if (tx.status === 'Cancelled') return;
      if (tx.status === 'Refunded') {
        totalRefunds += tx.refundedAmount || tx.totalAmount || 0;
        return;
      }

      const sub = tx.subtotalAmount || tx.totalAmount || 0;
      const disc = tx.discountAmount || 0;
      const net = tx.totalAmount || 0;

      grossRevenue += sub;
      totalDiscounts += disc;
      netSales += net;

      if (tx.type === 'Online') {
        onlineSales += net;
        onlineCount++;
      } else {
        posSales += net;
        posCount++;
      }

      byPayment[tx.paymentType] = (byPayment[tx.paymentType] || 0) + net;

      let txCost = tx.totalCost || 0;
      const items = tx.items || [];
      if (txCost === 0 && items.length > 0) {
        txCost = items.reduce((s, item) => {
          const fallbackCost = item.productId ? productCostLookup.get(item.productId) || 0 : 0;
          return s + (item.unitCost ?? fallbackCost) * item.quantity;
        }, 0);
      }
      totalCogs += txCost;

      items.forEach((item) => {
        const cat = item.category || 'Uncategorized';
        if (!byCategory[cat]) byCategory[cat] = { qty: 0, revenue: 0 };
        byCategory[cat].qty += item.quantity;
        byCategory[cat].revenue += item.itemTotal;

        const pKey = item.productId || item.productName;
        const unitCost =
          item.unitCost ?? (item.productId ? productCostLookup.get(item.productId) || 0 : 0);
        if (!byProduct[pKey]) {
          byProduct[pKey] = { name: item.productName, qty: 0, revenue: 0, cost: 0 };
        }
        byProduct[pKey].qty += item.quantity;
        byProduct[pKey].revenue += item.itemTotal;
        byProduct[pKey].cost += unitCost * item.quantity;
      });
    });

    const totalExpenses = filteredExpenses.reduce((s, e) => s + (e.amount || 0), 0);
    const estimatedGrossProfit = netSales - totalCogs;
    const netOperatingProfit = estimatedGrossProfit - totalExpenses;

    return {
      grossRevenue,
      totalDiscounts,
      totalRefunds,
      netSales,
      totalCogs,
      estimatedGrossProfit,
      totalExpenses,
      netOperatingProfit,
      onlineSales,
      posSales,
      onlineCount,
      posCount,
      paymentChart: Object.entries(byPayment).map(([name, value]) => ({ name, value })),
      categoryRows: Object.entries(byCategory)
        .map(([category, v]) => ({ category, ...v }))
        .sort((a, b) => b.revenue - a.revenue),
      productRows: Object.values(byProduct).sort((a, b) => b.revenue - a.revenue),
    };
  }, [filteredTx, filteredExpenses, productCostLookup]);

  useEffect(() => {
    setProductPage(1);
  }, [preset, channelFilter, customStart, customEnd]);

  const paginatedProductRows = useMemo(() => {
    const start = (productPage - 1) * PRODUCT_PAGE_SIZE;
    return financialSummary.productRows.slice(start, start + PRODUCT_PAGE_SIZE);
  }, [financialSummary.productRows, productPage]);

  const handleExportCSV = () => {
    downloadCSV(
      `HadriCo-Sales-Report-${preset}-${new Date().toISOString().slice(0, 10)}`,
      ['Order/TX', 'Channel', 'Date', 'Payment', 'Status', 'Subtotal', 'Discount', 'Net Total', 'COGS'],
      filteredTx.map((t) => [
        t.orderNumber || t.id,
        t.type,
        formatManilaDate(t.transactionDateTime),
        t.paymentType,
        t.status,
        t.subtotalAmount,
        t.discountAmount || 0,
        t.totalAmount,
        t.totalCost || 0,
      ])
    );
    toast({ title: 'CSV Report Downloaded' });
  };

  const handleExportExcel = () => {
    downloadExcelWorkbook(`HadriCo-Financial-Report-${preset}`, [
      {
        name: 'Financial Summary',
        headers: ['Metric', 'Amount (PHP)'],
        rows: [
          ['Gross Revenue', financialSummary.grossRevenue],
          ['Discounts', financialSummary.totalDiscounts],
          ['Refunds', financialSummary.totalRefunds],
          ['Net Sales', financialSummary.netSales],
          ['Online Sales', financialSummary.onlineSales],
          ['Physical POS Sales', financialSummary.posSales],
          ['Cost of Goods Sold (COGS)', financialSummary.totalCogs],
          ['Estimated Gross Profit', financialSummary.estimatedGrossProfit],
          ['Operating Expenses', financialSummary.totalExpenses],
          ['Net Operating Profit', financialSummary.netOperatingProfit],
        ],
      },
      {
        name: 'Sales by Product',
        headers: ['Product', 'Units Sold', 'Revenue (PHP)', 'COGS (PHP)', 'Gross Margin (PHP)'],
        rows: financialSummary.productRows.map((p) => [
          p.name,
          p.qty,
          p.revenue,
          p.cost,
          p.revenue - p.cost,
        ]),
      },
      {
        name: 'Transactions',
        headers: ['ID', 'Channel', 'Date', 'Payment', 'Status', 'Total (PHP)'],
        rows: filteredTx.map((t) => [
          t.orderNumber || t.id,
          t.type,
          formatManilaDate(t.transactionDateTime),
          t.paymentType,
          t.status,
          t.totalAmount,
        ]),
      },
      {
        name: 'Expenses',
        headers: ['Date', 'Title', 'Category', 'Amount (PHP)'],
        rows: filteredExpenses.map((e) => [e.date, e.title, e.category, e.amount]),
      },
    ]);
    toast({ title: 'Excel Workbook Downloaded' });
  };

  if (!permissions.canViewReports) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Management or Admin privileges are required to access Financial Reports.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="size-7 text-[#9B8463]" /> Sales &amp; Financial Reports
          </h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            True profit &amp; loss derived from settled sales, COGS, refunds, and operating expenses
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV} className="bg-white text-xs">
            <Download className="size-3.5 mr-1.5" /> CSV
          </Button>
          <Button variant="outline" size="sm" onClick={handleExportExcel} className="bg-white text-xs">
            <FileSpreadsheet className="size-3.5 mr-1.5" /> Excel (.xls)
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.print()}
            className="bg-white text-xs"
          >
            <Printer className="size-3.5 mr-1.5" /> Print / PDF
          </Button>
          <Button asChild size="sm" className="bg-[#111111] text-white text-xs">
            <Link href="/generate-reports">
              <FileText className="size-3.5 mr-1.5" /> Audit Documents
            </Link>
          </Button>
        </div>
      </div>

      {/* Date & Channel Filters */}
      <Card className="p-4 bg-white border-[#111111]/10 flex flex-wrap items-end gap-4 no-print">
        <div className="space-y-1">
          <Label className="text-xs">Reporting Period</Label>
          <Select value={preset} onValueChange={(v) => setPreset(v as DatePreset)}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="daily">Daily (Today)</SelectItem>
              <SelectItem value="weekly">Weekly</SelectItem>
              <SelectItem value="monthly">Monthly</SelectItem>
              <SelectItem value="annual">Annual</SelectItem>
              <SelectItem value="all">All Time</SelectItem>
              <SelectItem value="custom">Custom Range</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {preset === 'custom' && (
          <>
            <div className="space-y-1">
              <Label className="text-xs">From</Label>
              <Input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">To</Label>
              <Input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
          </>
        )}

        <div className="space-y-1">
          <Label className="text-xs">Channel</Label>
          <Select
            value={channelFilter}
            onValueChange={(v) => setChannelFilter(v as 'All' | 'Online' | 'POS')}
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="All">All Channels</SelectItem>
              <SelectItem value="Online">Online Store</SelectItem>
              <SelectItem value="POS">Physical POS</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      {isTransactionsLoading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6 print-section">
          {/* Financial Waterfall Metrics */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <MetricBox label="Gross Revenue" value={formatPHP(financialSummary.grossRevenue)} />
            <MetricBox label="Discounts Given" value={`-${formatPHP(financialSummary.totalDiscounts)}`} />
            <MetricBox label="Refunds" value={`-${formatPHP(financialSummary.totalRefunds)}`} />
            <MetricBox label="Net Sales" value={formatPHP(financialSummary.netSales)} highlight />
            <MetricBox label="Cost of Goods Sold (COGS)" value={formatPHP(financialSummary.totalCogs)} />
            <MetricBox
              label="Estimated Gross Profit"
              value={formatPHP(financialSummary.estimatedGrossProfit)}
            />
            <MetricBox label="Operating Expenses" value={`-${formatPHP(financialSummary.totalExpenses)}`} />
            <MetricBox
              label="Net Operating Profit"
              value={formatPHP(financialSummary.netOperatingProfit)}
              highlight
            />
          </div>

          {/* Online vs POS + Payment Mix */}
          <ReportsCharts
            onlineSales={financialSummary.onlineSales}
            posSales={financialSummary.posSales}
            onlineCount={financialSummary.onlineCount}
            posCount={financialSummary.posCount}
            paymentChart={financialSummary.paymentChart}
          />

          {/* Sales by Product & Sales by Category */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 bg-white border-[#111111]/10 overflow-hidden">
              <CardHeader>
                <CardTitle className="text-base">Sales by Product</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-[#F5F5F3]">
                    <TableRow>
                      <TableHead>Product</TableHead>
                      <TableHead className="text-center">Units</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                      <TableHead className="text-right">COGS</TableHead>
                      <TableHead className="text-right">Gross Profit</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedProductRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-xs text-[#292929]/60">
                          No product sales in selected range.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedProductRows.map((p) => (
                        <TableRow key={p.name}>
                          <TableCell className="text-xs font-semibold">{p.name}</TableCell>
                          <TableCell className="text-center text-xs">{p.qty}</TableCell>
                          <TableCell className="text-right text-xs">{formatPHP(p.revenue)}</TableCell>
                          <TableCell className="text-right text-xs text-[#292929]/65">
                            {formatPHP(p.cost)}
                          </TableCell>
                          <TableCell className="text-right text-xs font-bold">
                            {formatPHP(p.revenue - p.cost)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
                <PaginationControls
                  page={productPage}
                  pageSize={PRODUCT_PAGE_SIZE}
                  totalItems={financialSummary.productRows.length}
                  onPageChange={setProductPage}
                />
              </CardContent>
            </Card>

            <Card className="lg:col-span-5 bg-white border-[#111111]/10 overflow-hidden">
              <CardHeader>
                <CardTitle className="text-base">Sales by Category</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <Table>
                  <TableHeader className="bg-[#F5F5F3]">
                    <TableRow>
                      <TableHead>Category</TableHead>
                      <TableHead className="text-center">Units</TableHead>
                      <TableHead className="text-right">Revenue</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {financialSummary.categoryRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-8 text-xs text-[#292929]/60">
                          No category sales in range.
                        </TableCell>
                      </TableRow>
                    ) : (
                      financialSummary.categoryRows.map((c) => (
                        <TableRow key={c.category}>
                          <TableCell className="text-xs font-semibold">{c.category}</TableCell>
                          <TableCell className="text-center text-xs">{c.qty}</TableCell>
                          <TableCell className="text-right text-xs font-bold">
                            {formatPHP(c.revenue)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricBox({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? 'bg-[#111111] text-white border-none' : 'bg-white border-[#111111]/10'}>
      <CardContent className="p-4">
        <p className={`text-[11px] font-medium ${highlight ? 'text-white/70' : 'text-[#292929]/65'}`}>
          {label}
        </p>
        <p className={`text-xl font-bold mt-1 ${highlight ? 'text-[#C6B293]' : 'text-[#111111]'}`}>
          {value}
        </p>
      </CardContent>
    </Card>
  );
}
