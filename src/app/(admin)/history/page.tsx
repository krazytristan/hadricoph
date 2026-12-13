'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Printer, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { SalesTransaction } from '@/app/types';
import { useAdminData } from '@/context/AdminDataContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useDebounce } from '@/hooks/use-debounce';
import { ORDER_STATUS_META } from '@/lib/constants';
import {
  downloadCSV,
  downloadReceiptFile,
  printThermalReceipt,
} from '@/lib/export-utils';
import { formatManilaDateTime, formatPHP } from '@/lib/format';
import { cn } from '@/lib/utils';

const PAGE_SIZE = 20;

export default function HistoryPage() {
  const { settings } = useStoreSettings();
  const { transactions, isTransactionsLoading } = useAdminData();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [page, setPage] = useState(1);
  const [viewingSale, setViewingSale] = useState<SalesTransaction | null>(null);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return transactions.filter((s) => {
      if (!q) return true;
      return (
        (s.orderNumber || s.id).toLowerCase().includes(q) ||
        s.paymentType.toLowerCase().includes(q) ||
        (s.customerEmail || s.customerId || '').toLowerCase().includes(q) ||
        s.status.toLowerCase().includes(q)
      );
    });
  }, [transactions, debouncedSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const paginatedTransactions = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const handleExportCSV = () => {
    downloadCSV(
      `HadriCo-Transactions-${new Date().toISOString().slice(0, 10)}`,
      ['Reference', 'Channel', 'Date', 'Customer', 'Payment', 'Status', 'Total'],
      filtered.map((s) => [
        s.orderNumber || s.id,
        s.type,
        formatManilaDateTime(s.transactionDateTime),
        s.customerEmail || s.customerId || 'Guest',
        s.paymentType,
        s.status,
        s.totalAmount,
      ])
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Transaction History</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Complete chronological ledger across Online &amp; POS channels
          </p>
        </div>
        <Button variant="outline" onClick={handleExportCSV} className="bg-white rounded-full text-xs">
          <Download className="size-3.5 mr-2" /> Export CSV
        </Button>
      </div>

      <Card className="p-4 bg-white border-[#111111]/10">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search receipt #, customer, or payment method..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
      </Card>

      {isTransactionsLoading ? (
        <TablePageSkeleton columns={8} rows={6} />
      ) : (
        <Card className="bg-white border-[#111111]/10 overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-[#F5F5F3]">
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Date &amp; Time</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Receipt</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedTransactions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-12 text-xs text-[#292929]/60">
                      No transactions match your search.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedTransactions.map((sale) => {
                    const meta = ORDER_STATUS_META[sale.status] || ORDER_STATUS_META.Pending;
                    return (
                      <TableRow key={sale.id}>
                        <TableCell className="font-mono text-xs font-bold">
                          {sale.orderNumber || sale.id}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px]">
                            {sale.type}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs whitespace-nowrap">
                          {formatManilaDateTime(sale.transactionDateTime)}
                        </TableCell>
                        <TableCell className="text-xs">
                          {sale.customerName || sale.customerEmail || sale.customerId || 'Guest'}
                        </TableCell>
                        <TableCell className="text-xs">{sale.paymentType}</TableCell>
                        <TableCell>
                          <Badge className={cn('text-[10px] border', meta.badgeClass)}>
                            {meta.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right font-bold text-xs">
                          {formatPHP(sale.totalAmount)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setViewingSale(sale)}
                          >
                            <Eye className="size-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
          <PaginationControls
            page={page}
            pageSize={PAGE_SIZE}
            totalItems={filtered.length}
            onPageChange={setPage}
          />
        </Card>
      )}

      <Dialog open={Boolean(viewingSale)} onOpenChange={(o) => !o && setViewingSale(null)}>
        <DialogContent className="sm:max-w-lg bg-white">
          <DialogHeader>
            <DialogTitle className="font-mono">
              {viewingSale?.orderNumber || viewingSale?.id}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {formatManilaDateTime(viewingSale?.transactionDateTime)} · {viewingSale?.type}
            </DialogDescription>
          </DialogHeader>
          {viewingSale && (
            <div className="space-y-4">
              <div className="space-y-2 border-y py-3 text-xs">
                {(viewingSale.items || []).map((item) => (
                  <div key={item.id} className="flex justify-between">
                    <span>
                      {item.quantity}x {item.productName} ({item.variantDetails})
                    </span>
                    <span className="font-bold">{formatPHP(item.itemTotal)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between font-bold text-base">
                <span>Total</span>
                <span>{formatPHP(viewingSale.totalAmount)}</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Button
                  variant="outline"
                  onClick={() =>
                    downloadReceiptFile({
                      transaction: viewingSale,
                      items: viewingSale.items || [],
                      settings,
                      widthMm: 80,
                    })
                  }
                >
                  <Download className="size-4 mr-2" /> Save Receipt
                </Button>
                <Button
                  className="bg-[#111111] text-white"
                  onClick={() =>
                    printThermalReceipt({
                      transaction: viewingSale,
                      items: viewingSale.items || [],
                      settings,
                      widthMm: 80,
                    })
                  }
                >
                  <Printer className="size-4 mr-2" /> Print 80mm
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
