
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
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { 
  TrendingUp, 
  ShoppingCart, 
  DollarSign, 
  Loader2, 
  Zap, 
  Activity,
  CalendarDays,
  Sparkles,
  Lock,
  FileText,
  Package,
  Users,
  Layers
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, limit, doc } from 'firebase/firestore';
import { SalesTransaction, Product, StaffMember } from '../types';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const COLORS = ['#D4AF37', '#10B981', '#007DFE', '#7C3AED', '#F59E0B', '#EF4444'];

export default function IntelligencePage() {
  const db = useFirestore();
  const { user } = useUser();
  const [mounted, setMounted] = useState(false);
  const [syncTime, setSyncTime] = useState<string>('');

  useEffect(() => {
    setMounted(true);
    setSyncTime(format(new Date(), 'hh:mm:ss a'));
  }, []);
  
  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase().trim();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(staffDocRef);

  const isAuthorizedStaff = useMemo(() => {
    if (!mounted || isProfileLoading || !user) return false;
    const userEmail = user.email?.toLowerCase().trim();
    return userEmail === 'admin@hadrico.ph' || !!staffProfile;
  }, [mounted, isProfileLoading, user, staffProfile]);

  // Sales Query
  const salesQuery = useMemoFirebase(() => {
    if (!mounted || isProfileLoading || !user || !isAuthorizedStaff) return null;
    return query(collection(db, 'salesTransactions'), orderBy('transactionDateTime', 'desc'), limit(1000));
  }, [db, isAuthorizedStaff, isProfileLoading, mounted, user]);
  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);

  // Products Query for Inventory Analytics
  const productsQuery = useMemoFirebase(() => {
    if (!mounted || !user || !isAuthorizedStaff) return null;
    return collection(db, 'products');
  }, [db, mounted, user, isAuthorizedStaff]);
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const stats = useMemo(() => {
    if (!sales) return { totalRevenue: 0, totalSales: 0, avgOrderValue: 0, monthlyRevenue: 0, annualRevenue: 0 };
    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    let totalRevenue = 0, monthlyRevenue = 0, annualRevenue = 0;

    sales.forEach(s => {
      const txDate = new Date(s.transactionDateTime);
      totalRevenue += s.totalAmount;
      if (txDate.getFullYear() === currentYear) {
        annualRevenue += s.totalAmount;
        if (txDate.getMonth() === currentMonth) monthlyRevenue += s.totalAmount;
      }
    });
    return { totalRevenue, totalSales: sales.length, avgOrderValue: sales.length > 0 ? totalRevenue / sales.length : 0, monthlyRevenue, annualRevenue };
  }, [sales]);

  const chartData = useMemo(() => {
    if (!sales || !mounted) return [];
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    const end = endOfWeek(new Date(), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    return days.map(day => {
      const daySales = sales.filter(s => isSameDay(new Date(s.transactionDateTime), day));
      return { 
        day: format(day, 'EEE dd'), 
        revenue: daySales.reduce((acc, s) => acc + s.totalAmount, 0), 
        volume: daySales.length 
      };
    });
  }, [sales, mounted]);

  const categoryDistribution = useMemo(() => {
    if (!products) return [];
    const dist: Record<string, number> = {};
    products.forEach(p => dist[p.category] = (dist[p.category] || 0) + p.stock);
    return Object.entries(dist).map(([name, value]) => ({ name, value }));
  }, [products]);

  const staffPerformance = useMemo(() => {
    if (!sales) return [];
    const perf: Record<string, { revenue: number, sales: number }> = {};
    sales.forEach(s => {
      const staffKey = s.staffMemberId.split('@')[0];
      if (!perf[staffKey]) perf[staffKey] = { revenue: 0, sales: 0 };
      perf[staffKey].revenue += s.totalAmount;
      perf[staffKey].sales += 1;
    });
    return Object.entries(perf)
      .map(([name, data]) => ({ name, revenue: data.revenue, sales: data.sales }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [sales]);

  const paymentData = useMemo(() => {
    if (!sales) return [];
    const counts: Record<string, number> = {};
    sales.forEach(s => counts[s.paymentType] = (counts[s.paymentType] || 0) + s.totalAmount);
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [sales]);

  if (!isAuthorizedStaff && mounted && !isProfileLoading) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-6 text-center">
          <div className="size-20 rounded-full bg-destructive/10 flex items-center justify-center text-destructive"><Lock className="size-10" /></div>
          <div className="space-y-2">
            <h1 className="text-2xl font-headline font-bold text-white uppercase">Access Restricted</h1>
            <p className="text-muted-foreground text-sm max-w-[400px]">Unauthorized session. Analytics are restricted to management.</p>
          </div>
          <Button asChild variant="outline" className="border-white/10 text-white"><Link href="/dashboard">Back to Home</Link></Button>
        </div>
      </Shell>
    );
  }

  if (isSalesLoading || isProfileLoading || isProductsLoading || !mounted) {
    return (
      <Shell><div className="h-[60vh] flex flex-col items-center justify-center gap-4"><Loader2 className="size-10 animate-spin text-primary" /><p className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Syncing Intelligence...</p></div></Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight flex items-center gap-3">
              <Sparkles className="size-6 text-primary" /> Studio Intelligence
            </h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest mt-1">Luxe Performance Insights • Updated: {syncTime}</p>
          </div>
          <Button asChild className="bg-primary text-black font-bold text-[10px] uppercase tracking-widest h-9 px-6 rounded-full shadow-lg">
            <Link href="/generate-reports"><FileText className="size-3.5 mr-2" /> Document Generator</Link>
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <StatCard title="Monthly Performance" value={`₱${stats.monthlyRevenue.toLocaleString()}`} icon={CalendarDays} trend="Current Period" isHighlight />
          <StatCard title="Annual Revenue" value={`₱${stats.annualRevenue.toLocaleString()}`} icon={TrendingUp} trend="Year to Date" />
          <StatCard title="Lifetime Total" value={`₱${stats.totalRevenue.toLocaleString()}`} icon={DollarSign} trend="All Time" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8 border-white/5 bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <CardTitle className="text-lg text-white font-headline">Weekly Revenue Flow</CardTitle>
              <CardDescription className="text-[10px] uppercase tracking-widest">Performance period: {format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'MMM dd')} - {format(endOfWeek(new Date(), { weekStartsOn: 1 }), 'MMM dd, yyyy')}</CardDescription>
            </CardHeader>
            <CardContent className="h-[350px] p-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.4)' }} tickFormatter={(val) => `₱${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`} />
                  <Tooltip cursor={{ fill: 'rgba(255,255,255,0.03)' }} contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '12px', border: 'none', color: 'white', fontSize: '10px' }} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-4 border-white/5 bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <CardTitle className="text-sm text-white font-headline uppercase tracking-widest">Inventory Share</CardTitle>
            </CardHeader>
            <CardContent className="h-[350px] p-4 flex flex-col items-center justify-center">
              <ResponsiveContainer width="100%" height="70%">
                <PieChart>
                  <Pie data={categoryDistribution} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {categoryDistribution.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: 'none', borderRadius: '10px' }} itemStyle={{ color: 'white', fontSize: '10px' }} />
                  <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '9px', textTransform: 'uppercase', fontWeight: 'bold' }} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-6 border-white/5 bg-card overflow-hidden">
             <CardHeader className="bg-white/[0.02] border-b border-white/5 flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-lg text-white font-headline">Order Traffic</CardTitle>
                  <CardDescription className="text-[10px] uppercase tracking-widest">Transaction velocity</CardDescription>
                </div>
                <Activity className="size-4 text-emerald-500" />
             </CardHeader>
             <CardContent className="h-[300px] p-6">
                <ResponsiveContainer width="100%" height="100%">
                   <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                      <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.4)' }} />
                      <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '12px', border: 'none' }} itemStyle={{ color: 'white', fontWeight: 'bold' }} />
                      <Line type="monotone" dataKey="volume" stroke="hsl(var(--primary))" strokeWidth={4} dot={{ r: 6, fill: 'hsl(var(--primary))', strokeWidth: 2, stroke: 'hsl(var(--card))' }} />
                   </LineChart>
                </ResponsiveContainer>
             </CardContent>
          </Card>

          <Card className="lg:col-span-6 border-white/5 bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg text-white font-headline">Staff Leaderboard</CardTitle>
                <CardDescription className="text-[10px] uppercase tracking-widest">Top contributors by revenue</CardDescription>
              </div>
              <Users className="size-4 text-primary" />
            </CardHeader>
            <CardContent className="h-[300px] p-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={staffPerformance} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="rgba(255,255,255,0.05)" />
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'white', fontWeight: 'bold' }} width={80} />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: 'none', borderRadius: '10px' }} />
                  <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <MetricItem label="Total Transactions" value={stats.totalSales.toString()} icon={ShoppingCart} />
          <MetricItem label="Avg Basket Value" value={`₱${Math.round(stats.avgOrderValue).toLocaleString()}`} icon={Zap} />
          <MetricItem label="Stocked SKUs" value={products?.length.toString() || '0'} icon={Layers} />
          <MetricItem label="Studio Capacity" value="High" icon={TrendingUp} />
        </div>
      </div>
    </Shell>
  );

  function StatCard({ title, value, icon: Icon, trend, isHighlight = false }: any) {
    return (
      <Card className={cn("border-white/5 bg-card group transition-all duration-500 overflow-hidden relative", isHighlight ? "ring-1 ring-primary/20 bg-primary/[0.02]" : "hover:bg-white/[0.02]")}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div className={cn("size-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110", isHighlight ? "bg-primary text-black" : "bg-primary/10 text-primary")}><Icon className="size-6" /></div>
            <div className="text-[9px] font-bold px-3 py-1 rounded-full bg-white/5 text-muted-foreground border border-white/10 uppercase tracking-widest">{trend}</div>
          </div>
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] mb-2">{title}</h3>
          <p className={cn("text-3xl font-headline font-bold tracking-tight", isHighlight ? "text-primary" : "text-white")}>{value}</p>
        </CardContent>
      </Card>
    );
  }

  function MetricItem({ label, value, icon: Icon }: any) {
    return (
      <Card className="border-white/5 bg-card/50">
        <CardContent className="p-4 flex items-center justify-between group">
          <div className="flex items-center gap-3">
            <div className="size-8 rounded-lg bg-white/5 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-black transition-all"><Icon className="size-4" /></div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
          </div>
          <span className="text-sm font-headline font-bold text-white">{value}</span>
        </CardContent>
      </Card>
    );
  }
}
