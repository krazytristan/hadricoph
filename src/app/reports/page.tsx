"use client";

import React, { useMemo, useState, useEffect } from 'react';
import Link from 'next/link';
import { Shell } from '@/components/layout/Shell';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart,
  Pie,
  Cell,
  Legend,
  AreaChart,
  Area
} from 'recharts';
import { 
  TrendingUp, 
  ShoppingCart, 
  DollarSign, 
  Loader2, 
  Activity,
  CalendarDays,
  FileText,
  Lock,
  Layers,
  ArrowUpRight,
  Package
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, limit, doc } from 'firebase/firestore';
import { SalesTransaction, Product, StaffMember } from '../types';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

const COLORS = ['#D4AF37', '#000000', '#71717a', '#a1a1aa', '#d4d4d8'];

export default function IntelligencePage() {
  const db = useFirestore();
  const { user } = useUser();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  
  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase().trim();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    if (!mounted || isProfileLoading || !user) return false;
    const userEmail = user.email?.toLowerCase().trim();
    return userEmail === 'admin@hadrico.ph' || (staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager');
  }, [mounted, isProfileLoading, user, staffProfile]);

  const salesQuery = useMemoFirebase(() => {
    if (!mounted || isProfileLoading || !user || !isAdmin) return null;
    return query(collection(db, 'salesTransactions'), orderBy('transactionDateTime', 'desc'), limit(1000));
  }, [db, isAdmin, isProfileLoading, mounted, user]);
  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);

  const productsQuery = useMemoFirebase(() => {
    if (!mounted || !user || !isAdmin) return null;
    return collection(db, 'products');
  }, [db, mounted, user, isAdmin]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const stats = useMemo(() => {
    if (!sales) return { totalRevenue: 0, totalSales: 0, monthlyRevenue: 0 };
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    let totalRevenue = 0, monthlyRevenue = 0;

    sales.forEach(s => {
      const txDate = new Date(s.transactionDateTime);
      totalRevenue += s.totalAmount;
      if (txDate.getFullYear() === currentYear && txDate.getMonth() === currentMonth) {
        monthlyRevenue += s.totalAmount;
      }
    });
    return { totalRevenue, totalSales: sales.length, monthlyRevenue };
  }, [sales]);

  const chartData = useMemo(() => {
    if (!sales || !mounted) return [];
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    const end = endOfWeek(new Date(), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    return days.map(day => {
      const daySales = sales.filter(s => isSameDay(new Date(s.transactionDateTime), day));
      return { 
        day: format(day, 'EEE').toUpperCase(), 
        revenue: daySales.reduce((acc, s) => acc + s.totalAmount, 0), 
        volume: daySales.length 
      };
    });
  }, [sales, mounted]);

  const categoryDistribution = useMemo(() => {
    if (!products) return [];
    const dist: Record<string, number> = {};
    products.forEach(p => {
      dist[p.category] = (dist[p.category] || 0) + p.stock;
    });
    return Object.entries(dist).map(([category, count]) => ({ category, count }));
  }, [products]);

  const paymentData = useMemo(() => {
    if (!sales) return [];
    const counts: Record<string, number> = {};
    sales.forEach(s => counts[s.paymentType] = (counts[s.paymentType] || 0) + s.totalAmount);
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [sales]);

  if (!isAdmin && mounted && !isProfileLoading) {
    return (
      <Shell>
        <div className="h-full flex flex-col items-center justify-center gap-6 text-center py-48">
          <Lock className="size-12 text-muted-foreground opacity-20" />
          <div className="space-y-1">
            <h1 className="text-xl font-bold uppercase tracking-tight">Restricted Access</h1>
            <p className="text-xs text-muted-foreground max-sm uppercase tracking-widest font-bold opacity-60">Management permissions required to view business analytics.</p>
          </div>
          <Button asChild variant="outline" className="rounded-full uppercase text-[10px] font-bold tracking-widest h-11 px-8"><Link href="/dashboard">Back to Terminal</Link></Button>
        </div>
      </Shell>
    );
  }

  if (isSalesLoading || isProfileLoading || isProductsLoading || !mounted) {
    return (
      <Shell>
        <div className="h-full flex flex-col items-center justify-center gap-4 py-48">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Synchronizing Analytics...</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-8 h-full flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tight">Business Intelligence</h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">Real-time Performance Metrics & Studio Insights</p>
          </div>
          <Button asChild className="bg-black text-white hover:bg-primary hover:text-black rounded-xl px-8 h-11 font-bold uppercase text-[10px] tracking-widest shadow-xl transition-all">
            <Link href="/generate-reports">
              <FileText className="size-4 mr-2" /> Generate Audit Documents
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <StatItem title="Monthly Liquidity" value={`₱${stats.monthlyRevenue.toLocaleString()}`} icon={CalendarDays} subtitle="Current Billing Period" />
          <StatItem title="Gross Revenue" value={`₱${stats.totalRevenue.toLocaleString()}`} icon={DollarSign} subtitle="Historical Cumulative" />
          <StatItem title="Transaction Volume" value={stats.totalSales.toString()} icon={ShoppingCart} subtitle="Total Completed Sales" />
          <StatItem title="Inventory Value" value={`₱${products?.reduce((acc, p) => acc + (p.price * p.stock), 0).toLocaleString()}`} icon={Package} subtitle="Current Asset Value" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8 rounded-2xl shadow-sm border bg-white flex flex-col">
            <CardHeader className="px-8 py-6 border-b bg-muted/5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em]">Weekly Revenue Stream</CardTitle>
                <CardDescription className="text-[9px] uppercase tracking-widest mt-1">Daily settlement breakdown</CardDescription>
              </div>
              <Badge variant="outline" className="rounded-full px-3 h-6 border-primary/20 bg-primary/5 text-primary text-[8px] font-bold uppercase tracking-widest">Live Sync</Badge>
            </CardHeader>
            <CardContent className="flex-1 p-8">
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="day" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#000', fontWeight: 800, letterSpacing: '0.1em' }} 
                    dy={10}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#888', fontWeight: 600 }} 
                    tickFormatter={(val) => `₱${val >= 1000 ? (val / 1000).toFixed(0) + 'K' : val}`}
                  />
                  <Tooltip 
                    cursor={{ fill: 'rgba(212, 175, 55, 0.05)' }} 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #eee', fontSize: '10px', fontWeight: 'bold', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }} 
                  />
                  <Bar dataKey="revenue" fill="#D4AF37" radius={[4, 4, 0, 0]} barSize={40} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-4 rounded-2xl shadow-sm border bg-white flex flex-col">
            <CardHeader className="px-8 py-6 border-b bg-muted/5">
              <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em]">Payment Channel Mix</CardTitle>
              <CardDescription className="text-[9px] uppercase tracking-widest mt-1">Revenue distribution by method</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-8 flex flex-col items-center justify-center">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie 
                    data={paymentData} 
                    cx="50%" 
                    cy="50%" 
                    innerRadius={65} 
                    outerRadius={90} 
                    paddingAngle={8} 
                    dataKey="value"
                  >
                    {paymentData.map((_, i) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} stroke="none" />)}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ border: 'none', borderRadius: '12px', boxShadow: '0 10px 25px rgba(0,0,0,0.1)', fontSize: '10px', fontWeight: 'bold' }} 
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    iconType="circle" 
                    wrapperStyle={{ fontSize: '9px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.1em', paddingTop: '20px' }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 flex-1">
          <Card className="lg:col-span-6 rounded-2xl shadow-sm border bg-white flex flex-col">
            <CardHeader className="px-8 py-6 border-b bg-muted/5">
              <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em]">Sales Volume Trend</CardTitle>
              <CardDescription className="text-[9px] uppercase tracking-widest mt-1">Total transactions over time</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-8">
              <ResponsiveContainer width="100%" height={300}>
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="day" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#000', fontWeight: 800, letterSpacing: '0.1em' }} 
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#888', fontWeight: 600 }} 
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #eee', fontSize: '10px', fontWeight: 'bold' }} 
                  />
                  <Area type="monotone" dataKey="volume" stroke="#D4AF37" fill="rgba(212, 175, 55, 0.1)" strokeWidth={3} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6 rounded-2xl shadow-sm border bg-white flex flex-col">
            <CardHeader className="px-8 py-6 border-b bg-muted/5">
              <CardTitle className="text-[10px] font-bold uppercase tracking-[0.3em]">Inventory Category Distribution</CardTitle>
              <CardDescription className="text-[9px] uppercase tracking-widest mt-1">Stock levels per fashion category</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-8">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={categoryDistribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0f0f0" />
                  <XAxis type="number" hide />
                  <YAxis 
                    dataKey="category" 
                    type="category" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#000', fontWeight: 800, letterSpacing: '0.1em' }} 
                    width={100}
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #eee', fontSize: '10px', fontWeight: 'bold' }} 
                  />
                  <Bar dataKey="count" fill="#000" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pb-12">
           <MetricMini label="Avg Settlement Size" value={`₱${Math.round(stats.totalRevenue / (stats.totalSales || 1)).toLocaleString()}`} icon={TrendingUp} />
           <MetricMini label="Unique Catalog SKUs" value={products?.length.toString() || '0'} icon={Activity} />
           <MetricMini label="Total Studio Assets" value={products?.reduce((acc, p) => acc + p.stock, 0).toString() || '0'} icon={Layers} />
           <MetricMini label="Operational Status" value="Online" icon={ArrowUpRight} statusColor="text-emerald-500" />
        </div>
      </div>
    </Shell>
  );

  function StatItem({ title, value, icon: Icon, subtitle }: any) {
    return (
      <Card className="rounded-2xl border shadow-sm bg-white overflow-hidden group">
        <CardContent className="p-8 space-y-4">
          <div className="flex justify-between items-start">
            <div className="size-12 rounded-xl bg-muted/50 flex items-center justify-center text-primary border border-black/5 group-hover:bg-primary group-hover:text-black transition-colors duration-300">
              <Icon className="size-6" />
            </div>
            <TrendingUp className="size-4 text-emerald-500 opacity-20" />
          </div>
          <div className="space-y-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground/60">{title}</p>
            <p className="text-3xl font-bold text-black tracking-tight">{value}</p>
            <p className="text-[8px] font-bold text-muted-foreground/40 uppercase tracking-widest">{subtitle}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  function MetricMini({ label, value, icon: Icon, statusColor }: any) {
    return (
      <Card className="rounded-xl border shadow-sm bg-white hover:border-primary/20 transition-all">
        <CardContent className="p-5 flex items-center gap-5">
          <div className="size-10 rounded-lg bg-muted flex items-center justify-center text-primary/40">
            <Icon className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50">{label}</p>
            <p className={cn("text-[11px] font-bold uppercase tracking-tight truncate", statusColor || "text-black")}>{value}</p>
          </div>
        </CardContent>
      </Card>
    );
  }
}
