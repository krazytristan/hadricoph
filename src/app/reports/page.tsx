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
  Activity,
  CalendarDays,
  FileText,
  Lock,
  Layers,
  ArrowUpRight
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, limit, doc } from 'firebase/firestore';
import { SalesTransaction, Product, StaffMember } from '../types';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const COLORS = ['#D4AF37', '#222222', '#10B981', '#F59E0B', '#EF4444'];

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
        day: format(day, 'EEE'), 
        revenue: daySales.reduce((acc, s) => acc + s.totalAmount, 0), 
        volume: daySales.length 
      };
    });
  }, [sales, mounted]);

  const paymentData = useMemo(() => {
    if (!sales) return [];
    const counts: Record<string, number> = {};
    sales.forEach(s => counts[s.paymentType] = (counts[s.paymentType] || 0) + s.totalAmount);
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [sales]);

  if (!isAdmin && mounted && !isProfileLoading) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-6 text-center">
          <Lock className="size-10 text-muted-foreground opacity-20" />
          <div className="space-y-1">
            <h1 className="text-xl font-bold uppercase">Restricted Access</h1>
            <p className="text-xs text-muted-foreground">Management permissions required to view business analytics.</p>
          </div>
          <Button asChild variant="outline" size="sm" className="rounded-full uppercase text-[10px] font-bold"><Link href="/dashboard">Back to Terminal</Link></Button>
        </div>
      </Shell>
    );
  }

  if (isSalesLoading || isProfileLoading || isProductsLoading || !mounted) {
    return (
      <Shell><div className="h-[60vh] flex flex-col items-center justify-center gap-4"><Loader2 className="size-6 animate-spin text-primary" /><p className="text-[10px] font-bold uppercase text-muted-foreground">Loading Analytics...</p></div></Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tight">Business Analytics</h1>
            <p className="text-xs text-muted-foreground uppercase tracking-widest font-medium">Real-time performance metrics</p>
          </div>
          <Button asChild size="sm" className="bg-black text-white hover:bg-primary rounded px-6 uppercase text-[10px] font-bold"><Link href="/generate-reports"><FileText className="size-3.5 mr-2" /> Generate Documents</Link></Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <StatItem title="Current Month" value={`₱${stats.monthlyRevenue.toLocaleString()}`} icon={CalendarDays} />
          <StatItem title="All-Time Revenue" value={`₱${stats.totalRevenue.toLocaleString()}`} icon={DollarSign} />
          <StatItem title="Total Transactions" value={stats.totalSales.toString()} icon={ShoppingCart} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8 shadow-sm">
            <CardHeader className="border-b bg-muted/10"><CardTitle className="text-sm font-bold uppercase tracking-widest">Weekly Revenue Stream</CardTitle></CardHeader>
            <CardContent className="h-[350px] p-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eee" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#888', fontWeight: 'bold' }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#888' }} tickFormatter={(val) => `₱${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`} />
                  <Tooltip cursor={{ fill: 'rgba(0,0,0,0.02)' }} contentStyle={{ borderRadius: '8px', border: '1px solid #eee', fontSize: '10px', fontWeight: 'bold' }} />
                  <Bar dataKey="revenue" fill="#D4AF37" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="lg:col-span-4 shadow-sm">
            <CardHeader className="border-b bg-muted/10"><CardTitle className="text-sm font-bold uppercase tracking-widest">Payment Methods</CardTitle></CardHeader>
            <CardContent className="h-[350px] p-4 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="80%">
                <PieChart>
                  <Pie data={paymentData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {paymentData.map((_, i) => <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip contentStyle={{ border: 'none', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }} />
                  <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: '9px', fontWeight: 'bold', textTransform: 'uppercase' }} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
           <MetricMini label="Inventory Value" value={`₱${products?.reduce((acc, p) => acc + (p.price * p.stock), 0).toLocaleString()}`} icon={Layers} />
           <MetricMini label="Stocked SKUs" value={products?.length.toString() || '0'} icon={Activity} />
           <MetricMini label="Avg Transaction" value={`₱${Math.round(stats.totalRevenue / (stats.totalSales || 1)).toLocaleString()}`} icon={TrendingUp} />
           <MetricMini label="Store Status" value="Active" icon={ArrowUpRight} />
        </div>
      </div>
    </Shell>
  );

  function StatItem({ title, value, icon: Icon }: any) {
    return (
      <Card className="border shadow-sm">
        <CardContent className="p-6 space-y-4">
          <div className="size-10 rounded bg-muted flex items-center justify-center text-primary"><Icon className="size-5" /></div>
          <div className="space-y-1">
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold text-black tracking-tight">{value}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  function MetricMini({ label, value, icon: Icon }: any) {
    return (
      <Card className="border shadow-sm">
        <CardContent className="p-4 flex items-center gap-3">
          <div className="size-8 rounded bg-muted flex items-center justify-center text-primary/60"><Icon className="size-4" /></div>
          <div>
            <p className="text-[8px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
            <p className="text-sm font-bold text-black">{value}</p>
          </div>
        </CardContent>
      </Card>
    );
  }
}