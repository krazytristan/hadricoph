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

const COLORS = ['#B38B1D', '#111111', '#3F3F46', '#71717A', '#A1A1AA'];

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
        day: format(day, 'MMM dd').toUpperCase(), 
        fullDate: format(day, 'MMMM dd, yyyy'),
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
            <h1 className="text-xl font-bold uppercase tracking-tight text-black">Restricted Access</h1>
            <p className="text-[10px] text-muted-foreground max-sm uppercase tracking-widest font-bold opacity-60">Management permissions required to view business analytics.</p>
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
      <div className="space-y-10 h-full flex flex-col pb-20">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold uppercase tracking-tighter text-black">Business Intelligence</h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-[0.3em] opacity-60">
              Real-time Performance Metrics • {format(new Date(), 'MMMM yyyy').toUpperCase()}
            </p>
          </div>
          <Button asChild className="bg-black text-white hover:bg-primary hover:text-black rounded-xl px-10 h-12 font-bold uppercase text-[10px] tracking-[0.2em] shadow-2xl transition-all duration-500">
            <Link href="/generate-reports">
              <FileText className="size-4 mr-3" /> Generate Audit Documents
            </Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <StatItem title="Monthly Liquidity" value={`₱${stats.monthlyRevenue.toLocaleString()}`} icon={CalendarDays} subtitle={format(new Date(), 'MMMM yyyy').toUpperCase()} trend="+12.5%" />
          <StatItem title="Gross Revenue" value={`₱${stats.totalRevenue.toLocaleString()}`} icon={DollarSign} subtitle="Historical Cumulative" />
          <StatItem title="Transaction Volume" value={stats.totalSales.toString()} icon={ShoppingCart} subtitle="Total Completed Sales" />
          <StatItem title="Inventory Value" value={`₱${products?.reduce((acc, p) => acc + (p.price * p.stock), 0).toLocaleString()}`} icon={Package} subtitle="Current Asset Value" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Card className="lg:col-span-8 rounded-[2rem] shadow-xl shadow-black/5 border border-black/5 bg-white flex flex-col">
            <CardHeader className="px-8 py-8 border-b bg-muted/5 flex flex-row items-center justify-between">
              <div className="space-y-1">
                <CardTitle className="text-[10px] font-bold uppercase tracking-[0.4em] text-black">Weekly Revenue Stream</CardTitle>
                <CardDescription className="text-[9px] uppercase tracking-widest text-muted-foreground">
                  Performance for {format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'MMM dd')} - {format(endOfWeek(new Date(), { weekStartsOn: 1 }), 'MMM dd, yyyy')}
                </CardDescription>
              </div>
              <Badge variant="outline" className="rounded-none px-4 h-7 border-primary/20 bg-primary/5 text-primary text-[8px] font-bold uppercase tracking-[0.3em]">Live Sync</Badge>
            </CardHeader>
            <CardContent className="flex-1 p-8">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis 
                    dataKey="day" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#000', fontWeight: 800, letterSpacing: '0.1em' }} 
                    dy={15}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#888', fontWeight: 600 }} 
                    tickFormatter={(val) => `₱${val >= 1000 ? (val / 1000).toFixed(0) + 'K' : val}`}
                  />
                  <Tooltip 
                    cursor={{ fill: 'rgba(179, 139, 29, 0.03)' }} 
                    contentStyle={{ borderRadius: '0', border: '1px solid #000', fontSize: '10px', fontWeight: 'bold', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)', textTransform: 'uppercase' }} 
                    labelFormatter={(value, payload) => payload[0]?.payload?.fullDate || value}
                  />
                  <Bar dataKey="revenue" fill="#B38B1D" radius={[2, 2, 0, 0]} barSize={45} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-4 rounded-[2rem] shadow-xl shadow-black/5 border border-black/5 bg-white flex flex-col">
            <CardHeader className="px-8 py-8 border-b bg-muted/5">
              <CardTitle className="text-[10px] font-bold uppercase tracking-[0.4em] text-black">Payment Channel Mix</CardTitle>
              <CardDescription className="text-[9px] uppercase tracking-widest text-muted-foreground">Revenue distribution by method</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-8 flex flex-col items-center justify-center">
              <ResponsiveContainer width="100%" height={320}>
                <PieChart>
                  <Pie 
                    data={paymentData} 
                    cx="50%" 
                    cy="50%" 
                    innerRadius={70} 
                    outerRadius={100} 
                    paddingAngle={10} 
                    dataKey="value"
                  >
                    {paymentData.map((_, i) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} stroke="none" />)}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ border: 'none', borderRadius: '0', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} 
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    iconType="rect" 
                    wrapperStyle={{ fontSize: '9px', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.2em', paddingTop: '30px' }} 
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1">
          <Card className="lg:col-span-6 rounded-[2rem] shadow-xl shadow-black/5 border border-black/5 bg-white flex flex-col">
            <CardHeader className="px-8 py-8 border-b bg-muted/5">
              <CardTitle className="text-[10px] font-bold uppercase tracking-[0.4em] text-black">Sales Volume Trend</CardTitle>
              <CardDescription className="text-[9px] uppercase tracking-widest text-muted-foreground">Historical transaction density</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-8">
              <ResponsiveContainer width="100%" height={320}>
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="colorVolume" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#B38B1D" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#B38B1D" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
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
                    contentStyle={{ borderRadius: '0', border: '1px solid #000', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} 
                    labelFormatter={(value, payload) => payload[0]?.payload?.fullDate || value}
                  />
                  <Area type="monotone" dataKey="volume" stroke="#B38B1D" fillOpacity={1} fill="url(#colorVolume)" strokeWidth={3} />
                </AreaChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6 rounded-[2rem] shadow-xl shadow-black/5 border border-black/5 bg-white flex flex-col">
            <CardHeader className="px-8 py-8 border-b bg-muted/5">
              <CardTitle className="text-[10px] font-bold uppercase tracking-[0.4em] text-black">Inventory Category Distribution</CardTitle>
              <CardDescription className="text-[9px] uppercase tracking-widest text-muted-foreground">Stock units per boutique category</CardDescription>
            </CardHeader>
            <CardContent className="flex-1 p-8">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={categoryDistribution} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0f0f0" />
                  <XAxis type="number" hide />
                  <YAxis 
                    dataKey="category" 
                    type="category" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 9, fill: '#000', fontWeight: 800, letterSpacing: '0.1em' }} 
                    width={110}
                  />
                  <Tooltip 
                    cursor={{ fill: 'transparent' }}
                    contentStyle={{ borderRadius: '0', border: '1px solid #000', fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase' }} 
                  />
                  <Bar dataKey="count" fill="#111111" radius={[0, 2, 2, 0]} barSize={25} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pb-12">
           <MetricMini label="Avg Settlement Size" value={`₱${Math.round(stats.totalRevenue / (stats.totalSales || 1)).toLocaleString()}`} icon={TrendingUp} />
           <MetricMini label="Unique Catalog SKUs" value={products?.length.toString() || '0'} icon={Activity} />
           <MetricMini label="Total Studio Assets" value={products?.reduce((acc, p) => acc + p.stock, 0).toString() || '0'} icon={Layers} />
           <MetricMini label="Operational Status" value="System Online" icon={ArrowUpRight} statusColor="text-emerald-600" />
        </div>
      </div>
    </Shell>
  );

  function StatItem({ title, value, icon: Icon, subtitle, trend }: any) {
    return (
      <Card className="rounded-[2rem] border border-black/5 shadow-xl shadow-black/[0.02] bg-white overflow-hidden group hover:border-primary/30 transition-all duration-500">
        <CardContent className="p-8 space-y-6">
          <div className="flex justify-between items-start">
            <div className="size-14 rounded-2xl bg-muted/50 flex items-center justify-center text-primary border border-black/5 group-hover:bg-primary group-hover:text-white transition-all duration-500">
              <Icon className="size-7" />
            </div>
            {trend && <div className="text-[10px] font-bold text-emerald-600 flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-full uppercase tracking-widest">{trend} <ArrowUpRight className="size-3" /></div>}
          </div>
          <div className="space-y-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground/60">{title}</p>
            <p className="text-4xl font-bold text-black tracking-tighter leading-none">{value}</p>
            <p className="text-[8px] font-bold text-muted-foreground/40 uppercase tracking-[0.2em] pt-1">{subtitle}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  function MetricMini({ label, value, icon: Icon, statusColor }: any) {
    return (
      <Card className="rounded-xl border border-black/5 shadow-md bg-white hover:border-primary/20 transition-all duration-300">
        <CardContent className="p-6 flex items-center gap-6">
          <div className="size-11 rounded-xl bg-muted flex items-center justify-center text-primary/40 shrink-0">
            <Icon className="size-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[8px] font-bold uppercase tracking-[0.3em] text-muted-foreground/50">{label}</p>
            <p className={cn("text-[12px] font-bold uppercase tracking-widest truncate mt-0.5", statusColor || "text-black")}>{value}</p>
          </div>
        </CardContent>
      </Card>
    );
  }
}