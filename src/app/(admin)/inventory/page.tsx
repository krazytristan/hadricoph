'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownUp,
  Boxes,
  Download,
  History,
  Loader2,
  PackagePlus,
  Search,
  Sparkles,
} from 'lucide-react';
import { collection, limit, orderBy, query } from 'firebase/firestore';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { InventoryMovement, InventoryMovementType, Product } from '@/app/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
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
import { PaginationControls } from '@/components/ui/pagination-controls';
import { TablePageSkeleton } from '@/components/ui/page-skeletons';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { useDebounce } from '@/hooks/use-debounce';
import { adjustInventoryAtomic, initializeStarterStore } from '@/lib/commerce-service';
import { downloadCSV } from '@/lib/export-utils';
import { formatManilaDateTime, formatPHP } from '@/lib/format';
import { getLowStockThreshold, getProductVariants } from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';

const PAGE_SIZE = 20;

export default function InventoryPage() {
  const db = useFirestore();
  const { settings } = useStoreSettings();
  const { userEmail, role, isStaff, isAdmin, permissions } = useStaffAccess();
  const { products, isProductsLoading } = useAdminData();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [stockPage, setStockPage] = useState(1);
  const [movPage, setMovPage] = useState(1);
  const [seeding, setSeeding] = useState(false);

  const [adjustTarget, setAdjustTarget] = useState<{
    product: Product;
    variantId: string;
    variantLabel: string;
    currentStock: number;
  } | null>(null);
  const [movementType, setMovementType] = useState<InventoryMovementType>('Restock');
  const [qtyAmount, setQtyAmount] = useState('10');
  const [adjustReason, setAdjustReason] = useState('');
  const [adjusting, setAdjusting] = useState(false);

  const movementsQuery = useMemoFirebase(
    () =>
      isStaff && permissions.canManageInventory
        ? query(collection(db, 'inventoryMovements'), orderBy('createdAt', 'desc'), limit(250))
        : null,
    [db, isStaff, permissions.canManageInventory]
  );
  const { data: movements, isLoading: movLoading } =
    useCollection<InventoryMovement>(movementsQuery);

  const variantRows = useMemo(() => {
    const rows: Array<{
      product: Product;
      variantId: string;
      size: string;
      color: string;
      sku: string;
      stock: number;
      threshold: number;
    }> = [];

    products.forEach((p) => {
      const threshold = getLowStockThreshold(p, settings);
      const variants = getProductVariants(p);
      variants.forEach((v) => {
        rows.push({
          product: p,
          variantId: v.id,
          size: v.size,
          color: v.color || 'Standard',
          sku: v.sku || p.sku || 'N/A',
          stock: v.stock,
          threshold,
        });
      });
    });

    const q = debouncedSearch.trim().toLowerCase();
    return rows.filter((r) => {
      const matchesSearch =
        !q ||
        r.product.name.toLowerCase().includes(q) ||
        r.sku.toLowerCase().includes(q) ||
        r.color.toLowerCase().includes(q) ||
        r.size.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (stockFilter === 'out') return r.stock <= 0;
      if (stockFilter === 'low') return r.stock > 0 && r.stock <= r.threshold;
      return true;
    });
  }, [products, debouncedSearch, stockFilter, settings]);

  useEffect(() => {
    setStockPage(1);
  }, [debouncedSearch, stockFilter]);

  const paginatedRows = useMemo(
    () => variantRows.slice((stockPage - 1) * PAGE_SIZE, stockPage * PAGE_SIZE),
    [variantRows, stockPage]
  );

  const paginatedMovements = useMemo(
    () => (movements || []).slice((movPage - 1) * PAGE_SIZE, movPage * PAGE_SIZE),
    [movements, movPage]
  );

  const stats = useMemo(() => {
    let totalUnits = 0;
    let totalRetail = 0;
    let totalCost = 0;
    let lowCount = 0;
    let outCount = 0;
    products.forEach((p) => {
      totalUnits += p.stock || 0;
      totalRetail += (p.price || 0) * (p.stock || 0);
      totalCost += (p.costPrice || 0) * (p.stock || 0);
      const thresh = getLowStockThreshold(p, settings);
      if ((p.stock || 0) <= 0) outCount++;
      else if ((p.stock || 0) <= thresh) lowCount++;
    });
    return { totalUnits, totalRetail, totalCost, lowCount, outCount };
  }, [products, settings]);

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget || adjusting) return;
    const rawQty = Math.abs(Number(qtyAmount) || 0);
    if (rawQty <= 0) {
      toast({
        variant: 'destructive',
        title: 'Invalid Quantity',
        description: 'Enter a quantity greater than 0.',
      });
      return;
    }

    const isNegative = movementType === 'Damaged';
    const delta =
      movementType === 'Adjustment'
        ? Number(qtyAmount)
        : isNegative
          ? -rawQty
          : rawQty;

    setAdjusting(true);
    try {
      await adjustInventoryAtomic(db, {
        productId: adjustTarget.product.id,
        variantId: adjustTarget.variantId,
        movementType,
        quantityDelta: delta,
        reason: adjustReason.trim() || `${movementType} recorded by ${userEmail}`,
        actorEmail: userEmail,
        actorRole: role,
      });
      toast({ title: 'Inventory Updated', description: 'Stock level & movement log saved.' });
      setAdjustTarget(null);
      setAdjustReason('');
      setQtyAmount('10');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Stock adjustment failed.';
      toast({ variant: 'destructive', title: 'Adjustment Error', description: msg });
    } finally {
      setAdjusting(false);
    }
  };

  const handleExportInventory = () => {
    downloadCSV(
      `HadriCo-Inventory-${new Date().toISOString().slice(0, 10)}`,
      ['Product', 'Category', 'Size', 'Color', 'SKU', 'Stock', 'Threshold', 'Price', 'Cost'],
      variantRows.map((r) => [
        r.product.name,
        r.product.category,
        r.size,
        r.color,
        r.sku,
        r.stock,
        r.threshold,
        r.product.price,
        r.product.costPrice || 0,
      ])
    );
    toast({ title: 'Inventory CSV Exported' });
  };

  const handleInitializeStore = async () => {
    setSeeding(true);
    try {
      const res = await initializeStarterStore(db, userEmail, role);
      toast({
        title: 'Starter Catalog Ready',
        description: `Added ${res.productsAdded} starter products and ${res.categoriesAdded} categories.`,
      });
    } finally {
      setSeeding(false);
    }
  };

  if (!permissions.canManageInventory) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Insufficient permissions to manage inventory.
      </div>
    );
  }

  if (isProductsLoading && products.length === 0) {
    return <TablePageSkeleton columns={6} rows={8} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Inventory Control</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Unified variant-level stock for Online Storefront &amp; Physical POS
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isAdmin && products.length === 0 && (
            <Button
              variant="outline"
              onClick={handleInitializeStore}
              disabled={seeding}
              className="rounded-full bg-white text-xs"
            >
              <Sparkles className="size-3.5 mr-1.5" />
              {seeding ? 'Seeding...' : 'Seed Starter Catalog'}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={handleExportInventory}
            className="rounded-full bg-white text-xs"
          >
            <Download className="size-3.5 mr-1.5" /> Export CSV
          </Button>
          {permissions.canManageProducts && (
            <Button asChild className="rounded-full bg-[#111111] text-white text-xs">
              <Link href="/admin/products">
                <PackagePlus className="size-3.5 mr-1.5" /> Manage Products
              </Link>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-white border-[#111111]/10">
          <CardContent className="p-5">
            <p className="text-xs text-[#292929]/60">Retail Stock Value</p>
            <p className="text-2xl font-bold mt-1">{formatPHP(stats.totalRetail)}</p>
            <p className="text-[11px] text-[#292929]/55 mt-0.5">
              Cost basis: {formatPHP(stats.totalCost)}
            </p>
          </CardContent>
        </Card>
        <Card className="bg-white border-[#111111]/10">
          <CardContent className="p-5">
            <p className="text-xs text-[#292929]/60">Total Units on Hand</p>
            <p className="text-2xl font-bold mt-1">{stats.totalUnits}</p>
            <p className="text-[11px] text-[#292929]/55 mt-0.5">Across all variants</p>
          </CardContent>
        </Card>
        <Card className="bg-white border-[#111111]/10">
          <CardContent className="p-5">
            <p className="text-xs text-[#292929]/60">Low Stock Products</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">{stats.lowCount}</p>
            <p className="text-[11px] text-[#292929]/55 mt-0.5">Below product threshold</p>
          </CardContent>
        </Card>
        <Card className="bg-white border-[#111111]/10">
          <CardContent className="p-5">
            <p className="text-xs text-[#292929]/60">Out of Stock</p>
            <p className="text-2xl font-bold text-red-600 mt-1">{stats.outCount}</p>
            <p className="text-[11px] text-[#292929]/55 mt-0.5">Requires restocking</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="stock" className="space-y-4">
        <TabsList className="bg-white border border-[#111111]/10 p-1 rounded-full">
          <TabsTrigger value="stock" className="rounded-full text-xs px-5">
            <Boxes className="size-3.5 mr-2" /> Variant Stock Levels
          </TabsTrigger>
          <TabsTrigger value="movements" className="rounded-full text-xs px-5">
            <History className="size-3.5 mr-2" /> Movement History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="stock" className="space-y-4">
          <Card className="p-4 bg-white border-[#111111]/10 flex flex-col sm:flex-row gap-3 justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
              <Input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search product, SKU, size, or color..."
                className="pl-9 bg-[#F5F5F3] border-none"
              />
            </div>
            <div className="flex gap-2">
              {[
                { id: 'all', label: 'All' },
                { id: 'low', label: 'Low Stock' },
                { id: 'out', label: 'Out of Stock' },
              ].map((f) => (
                <Button
                  key={f.id}
                  variant={stockFilter === f.id ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => setStockFilter(f.id as typeof stockFilter)}
                  className={stockFilter === f.id ? 'bg-[#111111] text-white' : ''}
                >
                  {f.label}
                </Button>
              ))}
            </div>
          </Card>

          <Card className="bg-white border-[#111111]/10 overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-[#F5F5F3]">
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>Variant</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead className="text-center">Available</TableHead>
                    <TableHead className="text-center">Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center py-12 text-xs text-[#292929]/60">
                        No variants match your filter.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedRows.map((row) => (
                      <TableRow key={`${row.product.id}-${row.variantId}`}>
                        <TableCell className="font-semibold text-sm">{row.product.name}</TableCell>
                        <TableCell className="text-xs">
                          Size <strong>{row.size}</strong> · {row.color}
                        </TableCell>
                        <TableCell className="font-mono text-xs text-[#292929]/65">
                          {row.sku}
                        </TableCell>
                        <TableCell className="text-center font-bold text-sm">{row.stock}</TableCell>
                        <TableCell className="text-center">
                          {row.stock <= 0 ? (
                            <Badge className="bg-red-100 text-red-700 text-[10px]">
                              Out of Stock
                            </Badge>
                          ) : row.stock <= row.threshold ? (
                            <Badge className="bg-amber-100 text-amber-800 text-[10px]">
                              <AlertTriangle className="size-3 mr-1" /> Low Stock
                            </Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-800 text-[10px]">
                              Healthy
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setMovementType('Restock');
                              setQtyAmount('10');
                              setAdjustTarget({
                                product: row.product,
                                variantId: row.variantId,
                                variantLabel: `${row.size} / ${row.color}`,
                                currentStock: row.stock,
                              });
                            }}
                            className="text-xs h-8"
                          >
                            <ArrowDownUp className="size-3.5 mr-1.5" /> Adjust / Restock
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
            <PaginationControls
              page={stockPage}
              totalItems={variantRows.length}
              pageSize={PAGE_SIZE}
              onPageChange={setStockPage}
            />
          </Card>
        </TabsContent>

        <TabsContent value="movements">
          <Card className="bg-white border-[#111111]/10 overflow-hidden">
            {movLoading && !movements ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="size-6 animate-spin text-[#9B8463]" />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader className="bg-[#F5F5F3]">
                      <TableRow>
                        <TableHead>Timestamp</TableHead>
                        <TableHead>Product / Variant</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead className="text-center">Delta</TableHead>
                        <TableHead className="text-center">Stock Change</TableHead>
                        <TableHead>Reason / Reference</TableHead>
                        <TableHead>Staff / User</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedMovements.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-12 text-xs text-[#292929]/60">
                            No inventory movements logged yet.
                          </TableCell>
                        </TableRow>
                      ) : (
                        paginatedMovements.map((m) => (
                          <TableRow key={m.id}>
                            <TableCell className="text-xs whitespace-nowrap">
                              {formatManilaDateTime(m.createdAt)}
                            </TableCell>
                            <TableCell>
                              <p className="text-xs font-semibold">{m.productName}</p>
                              <p className="text-[11px] text-[#292929]/60">
                                {m.variantLabel || m.sku}
                              </p>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px]">
                                {m.type}
                              </Badge>
                            </TableCell>
                            <TableCell
                              className={`text-center font-bold text-xs ${
                                m.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-600'
                              }`}
                            >
                              {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                            </TableCell>
                            <TableCell className="text-center text-xs font-mono">
                              {m.previousStock} → {m.newStock}
                            </TableCell>
                            <TableCell className="text-xs text-[#292929]/75">
                              {m.referenceId ? `[${m.referenceId}] ` : ''}
                              {m.reason}
                            </TableCell>
                            <TableCell className="text-xs">{m.performedBy}</TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
                <PaginationControls
                  page={movPage}
                  totalItems={(movements || []).length}
                  pageSize={PAGE_SIZE}
                  onPageChange={setMovPage}
                />
              </>
            )}
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={Boolean(adjustTarget)} onOpenChange={(o) => !o && setAdjustTarget(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Adjust Stock Level</DialogTitle>
            <DialogDescription className="text-xs">
              {adjustTarget?.product.name} ({adjustTarget?.variantLabel}) · Current:{' '}
              <strong>{adjustTarget?.currentStock}</strong>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAdjustSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label className="text-xs">Movement Type</Label>
              <Select
                value={movementType}
                onValueChange={(v) => setMovementType(v as InventoryMovementType)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Restock">Restock (+)</SelectItem>
                  <SelectItem value="Return">Customer Return (+)</SelectItem>
                  <SelectItem value="Damaged">Damaged / Write-off (-)</SelectItem>
                  <SelectItem value="Adjustment">Manual Adjustment (+/-)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">
                {movementType === 'Adjustment'
                  ? 'Quantity Delta (use - for reduction)'
                  : 'Quantity'}
              </Label>
              <Input
                type="number"
                required
                value={qtyAmount}
                onChange={(e) => setQtyAmount(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Reason / Supplier / Note</Label>
              <Input
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g. Batch delivery #14, damaged seam"
              />
            </div>
            <DialogFooter>
              <Button type="submit" disabled={adjusting} className="w-full bg-[#111111] text-white">
                {adjusting ? <Loader2 className="size-4 animate-spin" /> : 'Confirm Stock Update'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
