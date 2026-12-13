'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CalendarDays,
  CreditCard,
  DollarSign,
  Loader2,
  Package,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { format, isSameDay, subDays } from 'date-fns';
import { useFirestore } from '@/firebase';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { DashboardSkeleton } from '@/components/ui/page-skeletons';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { initializeStarterStore } from '@/lib/commerce-service';
import { ORDER_STATUS_META } from '@/lib/constants';
import { formatManilaDateTime, formatPHP } from '@/lib/format';
import { getLowStockThreshold } from '@/lib/product-utils';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const DashboardCharts = dynamic(() => import('@/components/admin/DashboardCharts'), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Skeleton className="lg:col-span-8 h-[370px] rounded-xl" />
      <Skeleton className="lg:col-span-4 h-[370px] rounded-xl" />
    </div>
  ),
});

export default function AdminDashboardPage() {
  const db = useFirestore();
  const { settings, hasPersistedSettings } = useStoreSettings();
  const { userEmail, role, isAdmin, permissions } = useStaffAccess();
  const {
    products,
    transactions,
    customers,
    isProductsLoading,
    isTransactionsLoading,
  } = useAdminData();
  const { toast } = useToast();
  const [initializingStore, setInitializingStore] = useState(false);

  const metrics = useMemo(() => {
    const validSales = transactions.filter(
      (t) => t.status !== 'Cancelled' && t.status !== 'Refunded'
    );
    const now = new Date();
    const todayStr = format(now, 'yyyy-MM-dd');
    const monthPrefix = format(now, 'yyyy-MM');

    let totalRevenue = 0;
    let todaySales = 0;
    let monthlySales = 0;

    validSales.forEach((t) => {
      totalRevenue += t.totalAmount || 0;
      const dt = new Date(t.transactionDateTime);
      if (format(dt, 'yyyy-MM-dd') === todayStr) todaySales += t.totalAmount || 0;
      if (format(dt, 'yyyy-MM') === monthPrefix) monthlySales += t.totalAmount || 0;
    });

    const pendingOrders = transactions.filter((t) =>
      ['Pending', 'Awaiting Payment', 'Payment Verification'].includes(t.status)
    );

    const lowStockProducts = products.filter(
      (p) => p.stock > 0 && p.stock <= getLowStockThreshold(p, settings)
    );
    const outOfStockProducts = products.filter((p) => p.stock <= 0);

    return {
      totalRevenue,
      todaySales,
      monthlySales,
      totalOrders: transactions.length,
      pendingOrdersCount: pendingOrders.length,
      totalProducts: products.length,
      lowStockProducts,
      outOfStockProducts,
      totalCustomers: customers.length,
    };
  }, [transactions, products, customers, settings]);

  const revenueTrendData = useMemo(() => {
    const validSales = transactions.filter(
      (t) => t.status !== 'Cancelled' && t.status !== 'Refunded'
    );
    const days = Array.from({ length: 14 }, (_, idx) => subDays(new Date(), 13 - idx));
    return days.map((day) => {
      const dayTx = validSales.filter((t) => isSameDay(new Date(t.transactionDateTime), day));
      const online = dayTx
        .filter((t) => t.type === 'Online')
        .reduce((s, t) => s + t.totalAmount, 0);
      const pos = dayTx
        .filter((t) => t.type === 'POS')
        .reduce((s, t) => s + t.totalAmount, 0);
      return {
        date: format(day, 'MMM dd'),
        online,
        pos,
        total: online + pos,
      };
    });
  }, [transactions]);

  const { salesByCategory, topProducts } = useMemo(() => {
    const catRevenue: Record<string, number> = {};
    const productAgg: Record<string, { name: string; qty: number; revenue: number }> = {};

    transactions
      .filter((t) => t.status !== 'Cancelled' && t.status !== 'Refunded')
      .forEach((tx) => {
        (tx.items || []).forEach((item) => {
          const cat = item.category || 'Uncategorized';
          catRevenue[cat] = (catRevenue[cat] || 0) + item.itemTotal;
          const key = item.productId || item.productName;
          if (!productAgg[key]) {
            productAgg[key] = { name: item.productName, qty: 0, revenue: 0 };
          }
          productAgg[key].qty += item.quantity;
          productAgg[key].revenue += item.itemTotal;
        });
      });

    return {
      salesByCategory: Object.entries(catRevenue)
        .map(([category, revenue]) => ({ category, revenue }))
        .sort((a, b) => b.revenue - a.revenue),
      topProducts: Object.values(productAgg)
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5),
    };
  }, [transactions]);

  const handleInitializeStore = async () => {
    if (initializingStore) return;
    setInitializingStore(true);
    try {
      const res = await initializeStarterStore(db, userEmail, role);
      toast({
        title: 'Store Initialized',
        description: `Created default settings, ${res.categoriesAdded} categories, and ${res.productsAdded} starter products.`,
      });
    } catch {
      toast({
        variant: 'destructive',
        title: 'Initialization Failed',
        description: 'Ensure updated Firestore rules are deployed.',
      });
    } finally {
      setInitializingStore(false);
    }
  };

  if (!permissions.canViewDashboard) {
    return (
      <div className="max-w-lg mx-auto py-24 text-center space-y-4">
        <CreditCard className="size-12 mx-auto text-[#9B8463]" />
        <h1 className="text-2xl font-bold">Cashier Workspace</h1>
        <p className="text-sm text-[#292929]/70">
          Your role ({role}) has direct access to the Point-of-Sale Terminal and Customer lookup.
        </p>
        <Button asChild className="rounded-full bg-[#111111] text-white px-8">
          <Link href="/pos">Open POS Terminal</Link>
        </Button>
      </div>
    );
  }

  if ((isProductsLoading || isTransactionsLoading) && products.length === 0 && transactions.length === 0) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Overview Dashboard</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Live figures synchronized across Online Store &amp; Physical POS
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {permissions.canAccessPOS && (
            <Button asChild variant="outline" className="rounded-full bg-white border-[#111111]/20 text-xs font-semibold">
              <Link href="/pos">
                <CreditCard className="size-3.5 mr-2" /> Open POS
              </Link>
            </Button>
          )}
          {permissions.canManageProducts && (
            <Button asChild className="rounded-full bg-[#111111] text-white hover:bg-[#292929] text-xs font-semibold">
              <Link href="/admin/products">
                <ShoppingBag className="size-3.5 mr-2" /> Manage Products
              </Link>
            </Button>
          )}
        </div>
      </div>

      {isAdmin && (products.length === 0 || !hasPersistedSettings) && (
        <Card className="border-[#C6B293] bg-[#111111] text-white">
          <CardContent className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#C6B293] flex items-center gap-2">
                <Sparkles className="size-4" /> Store Setup Utility
              </p>
              <p className="text-base font-semibold">
                Initialize Store Settings, Default Categories &amp; Starter Catalog
              </p>
              <p className="text-xs text-white/70">
                Populates empty collections with HadriCo default settings, 5 categories, sample promos, and variant-enabled garments.
              </p>
            </div>
            <Button
              onClick={handleInitializeStore}
              disabled={initializingStore}
              className="rounded-full bg-[#C6B293] text-[#111111] hover:bg-white font-semibold text-xs px-6 shrink-0"
            >
              {initializingStore ? <Loader2 className="size-4 animate-spin mr-2" /> : null}
              Initialize Store &amp; Starter Catalog
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <KpiCard
          label="Total Revenue"
          value={formatPHP(metrics.totalRevenue)}
          sub="Online + POS settled"
          icon={DollarSign}
          dark
        />
        <KpiCard
          label="Today's Sales"
          value={formatPHP(metrics.todaySales)}
          sub={format(new Date(), 'MMM dd, yyyy')}
          icon={TrendingUp}
        />
        <KpiCard
          label="Monthly Sales"
          value={formatPHP(metrics.monthlySales)}
          sub={format(new Date(), 'MMMM yyyy')}
          icon={CalendarDays}
        />
        <KpiCard
          label="Total Orders"
          value={String(metrics.totalOrders)}
          sub={`${metrics.pendingOrdersCount} pending action`}
          icon={Package}
        />
        <KpiCard
          label="Total Customers"
          value={String(metrics.totalCustomers)}
          sub="Registered & POS clients"
          icon={Users}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="bg-white border-[#111111]/10">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#292929]/60 font-medium">Total Products</p>
              <p className="text-2xl font-bold mt-1">{metrics.totalProducts}</p>
            </div>
            <Boxes className="size-7 text-[#9B8463]" />
          </CardContent>
        </Card>
        <Card className="bg-white border-[#111111]/10">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#292929]/60 font-medium">Low Stock Alerts</p>
              <p className="text-2xl font-bold text-amber-700 mt-1">
                {metrics.lowStockProducts.length}
              </p>
            </div>
            <AlertTriangle className="size-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card className="bg-white border-[#111111]/10">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-[#292929]/60 font-medium">Out of Stock</p>
              <p className="text-2xl font-bold text-red-600 mt-1">
                {metrics.outOfStockProducts.length}
              </p>
            </div>
            <AlertTriangle className="size-7 text-red-500" />
          </CardContent>
        </Card>
      </div>

      <DashboardCharts revenueTrendData={revenueTrendData} salesByCategory={salesByCategory} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 bg-white border-[#111111]/10">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold">Recent Transactions</CardTitle>
              <CardDescription className="text-xs">Latest Online &amp; POS activity</CardDescription>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-[#9B8463] hover:text-[#111111] flex items-center gap-1"
            >
              View All <ArrowRight className="size-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {transactions.length === 0 ? (
              <p className="text-xs text-[#292929]/55 py-8 text-center">
                No orders or POS transactions yet.
              </p>
            ) : (
              transactions.slice(0, 6).map((tx) => {
                const meta = ORDER_STATUS_META[tx.status] || ORDER_STATUS_META.Pending;
                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between py-2.5 border-b border-[#F5F5F3] last:border-none"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold">
                          {tx.orderNumber || tx.id}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {tx.type}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-[#292929]/60 truncate">
                        {formatManilaDateTime(tx.transactionDateTime)} · {tx.paymentType}
                      </p>
                    </div>
                    <div className="text-right shrink-0 ml-3">
                      <p className="text-xs font-bold">{formatPHP(tx.totalAmount)}</p>
                      <Badge className={cn('text-[9px] border mt-0.5', meta.badgeClass)}>
                        {meta.label}
                      </Badge>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-4 bg-white border-[#111111]/10">
          <CardHeader>
            <CardTitle className="text-base font-bold">Best-Selling Products</CardTitle>
            <CardDescription className="text-xs">Ranked by units sold</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {topProducts.length === 0 ? (
              <p className="text-xs text-[#292929]/55 py-8 text-center">
                No sales data recorded yet.
              </p>
            ) : (
              topProducts.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between py-2 border-b border-[#F5F5F3] last:border-none"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="size-6 rounded-full bg-[#F5F5F3] text-xs font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{item.name}</p>
                      <p className="text-[11px] text-[#292929]/60">{item.qty} units sold</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold shrink-0 ml-2">
                    {formatPHP(item.revenue)}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3 bg-white border-[#111111]/10">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold">Inventory Alerts</CardTitle>
              <CardDescription className="text-xs">Needs restocking</CardDescription>
            </div>
            <Link href="/inventory" className="text-xs font-semibold text-[#9B8463] hover:underline">
              Restock
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {[...metrics.outOfStockProducts, ...metrics.lowStockProducts].length === 0 ? (
              <p className="text-xs text-[#292929]/55 py-8 text-center">
                All products are above low-stock thresholds.
              </p>
            ) : (
              [...metrics.outOfStockProducts, ...metrics.lowStockProducts]
                .slice(0, 6)
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-2.5 rounded-lg bg-[#F5F5F3]"
                  >
                    <span className="text-xs font-medium truncate pr-2">{p.name}</span>
                    <Badge
                      className={cn(
                        'text-[10px] shrink-0',
                        p.stock <= 0
                          ? 'bg-red-600 text-white'
                          : 'bg-amber-100 text-amber-800 border-amber-200'
                      )}
                    >
                      {p.stock <= 0 ? 'Out' : `${p.stock} left`}
                    </Badge>
                  </div>
                ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  dark = false,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  dark?: boolean;
}) {
  return (
    <Card
      className={cn(
        'border-[#111111]/10',
        dark ? 'bg-[#111111] text-white border-none' : 'bg-white text-[#111111]'
      )}
    >
      <CardContent className="p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span
            className={cn(
              'text-xs font-medium',
              dark ? 'text-white/65' : 'text-[#292929]/65'
            )}
          >
            {label}
          </span>
          <Icon className={cn('size-4', dark ? 'text-[#C6B293]' : 'text-[#9B8463]')} />
        </div>
        <div>
          <p className="text-2xl font-bold tracking-tight">{value}</p>
          <p
            className={cn(
              'text-[11px] mt-1',
              dark ? 'text-white/50' : 'text-[#292929]/55'
            )}
          >
            {sub}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
