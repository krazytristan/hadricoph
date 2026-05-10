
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
  Cell,
  PieChart,
  Pie
} from 'recharts';
import { 
  TrendingUp, 
  ShoppingCart, 
  DollarSign, 
  Loader2, 
  Trash2, 
  ReceiptText, 
  ArrowRight,
  PackageCheck,
  Zap,
  Download,
  Lock,
  CalendarDays,
  History
} from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, limit, doc } from 'firebase/firestore';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { SalesTransaction, Product, StaffMember } from '../types';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';

export default function ReportsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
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
    const isMasterAdmin = userEmail === 'admin@hadrico.ph';
    return isMasterAdmin || !!staffProfile;
  }, [mounted, isProfileLoading, user, staffProfile]);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase().trim();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const salesQuery = useMemoFirebase(() => {
    if (!mounted || isProfileLoading || !user || !isAuthorizedStaff) return null;
    return query(
      collection(db, 'salesTransactions'),
      orderBy('transactionDateTime', 'desc'),
      limit(1000) 
    );
  }, [db, isAuthorizedStaff, isProfileLoading, mounted, user]);
  
  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);

  const productsQuery = useMemoFirebase(() => {
    if (!mounted || isProfileLoading || !user || !isAuthorizedStaff) return null;
    return collection(db, 'products');
  }, [db, isAuthorizedStaff, isProfileLoading, mounted, user]);
  
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const stats = useMemo(() => {
    if (!sales) return { 
      totalRevenue: 0, 
      totalSales: 0, 
      avgOrderValue: 0, 
      totalDiscounts: 0,
      monthlyRevenue: 0,
      annualRevenue: 0
    };

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    let totalRevenue = 0;
    let totalDiscounts = 0;
    let monthlyRevenue = 0;
    let annualRevenue = 0;

    sales.forEach(s => {
      const txDate = new Date(s.transactionDateTime);
      const amount = s.totalAmount || 0;
      
      totalRevenue += amount;
      totalDiscounts += (s.discountAmount || 0);

      if (txDate.getFullYear() === currentYear) {
        annualRevenue += amount;
        if (txDate.getMonth() === currentMonth) {
          monthlyRevenue += amount;
        }
      }
    });

    const totalSales = sales.length;
    const avgOrderValue = totalSales > 0 ? totalRevenue / totalSales : 0;

    return { totalRevenue, totalSales, avgOrderValue, totalDiscounts, monthlyRevenue, annualRevenue };
  }, [sales]);

  const lowStockItems = useMemo(() => {
    return products?.filter(p => p.stock >= 0 && p.stock <= 10) || [];
  }, [products]);

  const chartData = useMemo(() => {
    if (!sales || !mounted) return [];
    
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    const end = endOfWeek(new Date(), { weekStartsOn: 1 });
    const days = eachDayOfInterval({ start, end });

    return days.map(day => {
      const daySales = sales.filter(s => {
        try {
          return isSameDay(new Date(s.transactionDateTime), day);
        } catch (e) {
          return false;
        }
      });
      
      const total = daySales.reduce((acc, s) => acc + s.totalAmount, 0);
      return {
        day: format(day, 'EEE'),
        total: total
      };
    });
  }, [sales, mounted]);

  const categoryStats = useMemo(() => {
    if (!products) return [];
    const counts: Record<string, number> = {};
    products.forEach(p => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [products]);

  const handleDeleteTransaction = (id: string) => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Access Denied", description: "Insufficient permissions." });
      return;
    }
    const txRef = doc(db, 'salesTransactions', id);
    deleteDocumentNonBlocking(txRef);
    toast({ title: "Record Deleted", description: "Transaction removed." });
  };

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', '#D4AF37', '#8B4513', '#696969'];

  if (!isAuthorizedStaff && mounted && !isProfileLoading) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-6 text-center">
          <div className="size-20 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
            <Lock className="size-10" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-headline font-bold text-white uppercase">Access Restricted</h1>
            <p className="text-muted-foreground text-sm max-w-[400px]">Only administrators and managers can view boutique performance reports and business intelligence.</p>
          </div>
          <Button asChild variant="outline" className="border-white/10 text-white">
            <Link href="/collections">Return to Boutique</Link>
          </Button>
        </div>
      </Shell>
    );
  }

  if (isSalesLoading || isProductsLoading || isProfileLoading || !mounted) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
          <Loader2 className="size-10 animate-spin text-primary" />
          <p className="text-muted-foreground font-medium uppercase tracking-widest text-[10px]">Generating Intelligence Reports...</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Business Intelligence</h1>
            <div className="flex items-center gap-2 mt-1">
              <div className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                Luxe performance insights • Last Synced: {syncTime}
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button 
              variant="outline" 
              size="sm" 
              className="font-bold text-[10px] uppercase border-white/10 text-white tracking-widest gap-2 h-9 rounded-full px-6"
              onClick={() => {
                setSyncTime(format(new Date(), 'hh:mm:ss a'));
                toast({ title: "Ledger Synced", description: "The intelligence report has been refreshed." });
              }}
            >
              <History className="size-3.5" />
              Sync Ledger
            </Button>
            <Button 
              className="font-bold text-[10px] uppercase tracking-widest bg-primary text-black gap-2 h-9 rounded-full px-6 shadow-[0_4px_20px_rgba(212,175,55,0.2)]"
              onClick={() => toast({ title: "Report Generated", description: "CSV export ready for download." })}
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <StatCard 
            title={`Monthly Revenue (${format(new Date(), 'MMM yyyy')})`} 
            value={`₱${stats.monthlyRevenue.toLocaleString()}`} 
            icon={CalendarDays} 
            trend="Current Period"
            description="Net revenue for the active month"
            isHighlight
          />
          <StatCard 
            title={`Annual Revenue (${format(new Date(), 'yyyy')})`} 
            value={`₱${stats.annualRevenue.toLocaleString()}`} 
            icon={TrendingUp} 
            trend="Year to Date"
            description="Cumulative revenue for current fiscal year"
          />
          <StatCard 
            title="Total Lifetime Revenue" 
            value={`₱${stats.totalRevenue.toLocaleString()}`} 
            icon={DollarSign} 
            trend="All Time"
            description="Gross revenue recorded since launch"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Card className="lg:col-span-8 border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg text-white font-headline">Weekly Revenue Flow</CardTitle>
                  <CardDescription className="text-muted-foreground font-medium uppercase text-[10px] tracking-widest">Performance trend by day</CardDescription>
                </div>
                <Zap className="size-4 text-primary animate-pulse" />
              </div>
            </CardHeader>
            <CardContent className="h-[350px] p-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.8}/>
                      <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0.2}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
                  <XAxis 
                    dataKey="day" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.4)', fontWeight: 'bold' }} 
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.4)' }} 
                    tickFormatter={(val) => `₱${val >= 1000 ? (val / 1000).toFixed(0) + 'k' : val}`} 
                  />
                  <Tooltip 
                    cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))', 
                      borderColor: 'rgba(255,255,255,0.1)', 
                      borderRadius: '12px',
                      color: 'white',
                      fontWeight: 'bold',
                      fontSize: '10px'
                    }}
                    formatter={(value: any) => [`₱${value.toLocaleString()}`, 'Daily Revenue']}
                  />
                  <Bar dataKey="total" fill="url(#barGradient)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <div className="lg:col-span-4 space-y-6">
            <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
              <CardHeader className="bg-white/[0.02] border-b border-white/5">
                <CardTitle className="text-sm text-white font-headline uppercase tracking-widest">Efficiency Metrics</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                <MetricItem label="Total Sales Volume" value={stats.totalSales.toString()} icon={ShoppingCart} />
                <MetricItem label="Average Basket Value" value={`₱${Math.round(stats.avgOrderValue).toLocaleString()}`} icon={TrendingUp} />
                <MetricItem label="Marketing Discounts" value={`₱${stats.totalDiscounts.toLocaleString()}`} icon={Zap} />
              </CardContent>
            </Card>

            <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
              <CardHeader className="bg-white/[0.02] border-b border-white/5">
                <CardTitle className="text-sm text-white font-headline uppercase tracking-widest">Inventory Health</CardTitle>
              </CardHeader>
              <CardContent className="p-4">
                {lowStockItems.length > 0 ? (
                  <div className="space-y-3">
                    {lowStockItems.slice(0, 3).map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between group bg-white/[0.02] p-2 rounded-lg border border-white/5">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded bg-secondary/50 overflow-hidden border border-white/5">
                            <img src={item.imageUrl} className="object-cover w-full h-full" alt={item.name} />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-[10px] font-bold text-white truncate max-w-[100px] uppercase">{item.name}</span>
                            <span className="text-[8px] text-destructive font-bold uppercase tracking-tighter">Low Stock</span>
                          </div>
                        </div>
                        <Badge variant="destructive" className="text-[8px] font-bold h-4 px-1.5">
                          {item.stock} LEFT
                        </Badge>
                      </div>
                    ))}
                    <Button variant="link" asChild className="w-full text-[10px] font-bold uppercase tracking-widest text-primary h-auto p-0 pt-2 border-t border-white/5 rounded-none">
                      <Link href="/inventory">Replenish Stock <ArrowRight className="size-3 ml-2" /></Link>
                    </Button>
                  </div>
                ) : (
                  <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground italic">
                    <PackageCheck className="size-6 opacity-20" />
                    <p className="text-[10px] font-bold uppercase tracking-widest opacity-40">Stock Levels Optimal</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
          <CardHeader className="bg-white/[0.02] border-b border-white/5 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg text-white font-headline">Recent Studio Activity</CardTitle>
              <CardDescription className="text-muted-foreground font-medium text-[10px] uppercase tracking-widest">Latest transactions recorded</CardDescription>
            </div>
            <Button variant="link" asChild className="text-primary font-bold text-[10px] uppercase tracking-widest gap-2">
              <Link href="/history">
                View Ledger <ArrowRight className="size-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {sales && sales.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-8 py-5">Order Reference</TableHead>
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Session Timestamp</TableHead>
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Payment</TableHead>
                    <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground text-right">Net Total</TableHead>
                    <TableHead className="text-right text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-8">Audit</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.slice(0, 5).map((sale) => (
                    <TableRow key={sale.id} className="border-white/5 hover:bg-white/[0.01] transition-colors group">
                      <TableCell className="font-mono font-bold text-[10px] text-white px-8">
                        <div className="flex items-center gap-2">
                          <ReceiptText className="size-3 text-primary opacity-50" />
                          {sale.id}
                        </div>
                      </TableCell>
                      <TableCell className="text-[10px] text-muted-foreground font-bold uppercase">
                        {format(new Date(sale.transactionDateTime), 'HH:mm • MMM dd')}
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[8px] uppercase font-bold border-white/10 text-white bg-white/5">
                          {sale.paymentType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[11px] font-bold text-primary text-right">
                        ₱{sale.totalAmount.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right px-8">
                        {isAdmin && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="size-7 text-destructive hover:bg-destructive/10 rounded-full opacity-40 group-hover:opacity-100 transition-opacity"
                            onClick={() => handleDeleteTransaction(sale.id)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="p-24 text-center text-muted-foreground text-[10px] font-bold uppercase tracking-widest opacity-20">
                Awaiting first transaction...
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );

  function StatCard({ title, value, icon: Icon, trend, description, isHighlight = false }: any) {
    return (
      <Card className={cn(
        "border-white/5 shadow-2xl bg-card group transition-all duration-500 overflow-hidden relative",
        isHighlight ? "ring-1 ring-primary/20 bg-primary/[0.02]" : "hover:bg-white/[0.02]"
      )}>
        <CardContent className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div className={cn(
              "size-12 rounded-2xl flex items-center justify-center shadow-lg transition-transform group-hover:scale-110",
              isHighlight ? "bg-primary text-black" : "bg-primary/10 text-primary"
            )}>
              <Icon className="size-6" />
            </div>
            <div className="text-[9px] font-bold px-3 py-1 rounded-full bg-white/5 text-muted-foreground border border-white/10 uppercase tracking-widest">
              {trend}
            </div>
          </div>
          <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] mb-2">{title}</h3>
          <p className={cn(
            "text-3xl font-headline font-bold tracking-tight",
            isHighlight ? "text-primary" : "text-white"
          )}>{value}</p>
          <p className="text-[10px] text-muted-foreground mt-3 font-medium uppercase tracking-tighter opacity-40 group-hover:opacity-100 transition-opacity">
            {description}
          </p>
        </CardContent>
        {isHighlight && (
          <div className="absolute top-0 right-0 p-2">
            <div className="size-2 rounded-full bg-primary animate-ping" />
          </div>
        )}
      </Card>
    );
  }

  function MetricItem({ label, value, icon: Icon }: any) {
    return (
      <div className="flex items-center justify-between group">
        <div className="flex items-center gap-3">
          <div className="size-8 rounded-lg bg-white/5 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-black transition-all">
            <Icon className="size-4" />
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{label}</span>
        </div>
        <span className="text-sm font-headline font-bold text-white">{value}</span>
      </div>
    );
  }
}
