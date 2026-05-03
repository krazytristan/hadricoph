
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
  Users, 
  ShoppingCart, 
  DollarSign, 
  Loader2, 
  Trash2, 
  ReceiptText, 
  ArrowRight,
  AlertTriangle,
  Gift,
  PackageCheck,
  Zap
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

  useEffect(() => {
    setMounted(true);
  }, []);
  
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const salesQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(
      collection(db, 'salesTransactions'),
      orderBy('transactionDateTime', 'desc'),
      limit(500) 
    );
  }, [db, user]);
  
  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);

  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  const stats = useMemo(() => {
    if (!sales) return { totalRevenue: 0, totalSales: 0, avgOrderValue: 0, totalDiscounts: 0 };
    const totalRevenue = sales.reduce((acc, s) => acc + s.totalAmount, 0);
    const totalDiscounts = sales.reduce((acc, s) => acc + (s.discountAmount || 0), 0);
    const totalSales = sales.length;
    const avgOrderValue = totalSales > 0 ? totalRevenue / totalSales : 0;
    return { totalRevenue, totalSales, avgOrderValue, totalDiscounts };
  }, [sales]);

  const lowStockItems = useMemo(() => {
    return products?.filter(p => p.stock > 0 && p.stock <= 5) || [];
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

  const handleClearLedger = async () => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Action Denied", description: "Only administrators can reset the ledger." });
      return;
    }

    if (!sales || sales.length === 0) {
      toast({ title: "No Records", description: "There are no sales records to delete." });
      return;
    }

    if (!confirm(`Are you sure you want to PERMANENTLY delete all ${sales.length} transactions? This cannot be undone.`)) return;

    sales.forEach(sale => {
      const txRef = doc(db, 'salesTransactions', sale.id);
      deleteDocumentNonBlocking(txRef);
    });

    toast({
      title: "Ledger Reset Initiated",
      description: "Clearing all transaction data...",
    });
  };

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

  if (isSalesLoading || isProductsLoading || !mounted) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
          <Loader2 className="size-10 animate-spin text-primary" />
          <p className="text-muted-foreground font-medium uppercase tracking-widest text-xs">Analyzing live intelligence...</p>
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
            <p className="text-sm text-muted-foreground font-medium">Luxe performance insights for HadriCo Ph</p>
          </div>
          {isAdmin && (
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                size="sm" 
                className="font-bold text-[10px] uppercase border-white/10 text-white tracking-widest gap-2 h-9"
                asChild
              >
                <Link href="/history">
                  Full Ledger
                </Link>
              </Button>
              <Button 
                variant="destructive" 
                size="sm" 
                className="font-bold text-[10px] uppercase tracking-widest gap-2 h-9"
                onClick={handleClearLedger}
                disabled={!sales || sales.length === 0}
              >
                <Trash2 className="size-3.5" />
                Reset Ledger
              </Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Total Revenue" 
            value={`₱${stats.totalRevenue.toLocaleString()}`} 
            icon={DollarSign} 
            trend="Active"
            description="Lifetime earnings"
          />
          <StatCard 
            title="Total Sales" 
            value={stats.totalSales.toString()} 
            icon={ShoppingCart} 
            trend="Live"
            description="Processed checkouts"
          />
          <StatCard 
            title="Total Discounts" 
            value={`₱${stats.totalDiscounts.toLocaleString()}`} 
            icon={Gift} 
            trend="Promo"
            description="Value of markdowns"
          />
          <StatCard 
            title="Avg Ticket" 
            value={`₱${Math.round(stats.avgOrderValue).toLocaleString()}`} 
            icon={TrendingUp} 
            trend="Basket"
            description="Mean order value"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg text-white font-headline">Weekly Revenue Flow</CardTitle>
                  <CardDescription className="text-muted-foreground font-medium uppercase text-[10px]">Sales performance by day</CardDescription>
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

          <div className="space-y-6">
            <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
              <CardHeader className="bg-white/[0.02] border-b border-white/5">
                <CardTitle className="text-sm text-white font-headline uppercase tracking-widest">Stock Health</CardTitle>
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2">
                  <span>Product Line</span>
                  <span>Stock</span>
                </div>
                {lowStockItems.length > 0 ? (
                  <div className="space-y-3">
                    {lowStockItems.slice(0, 4).map((item, idx) => (
                      <div key={idx} className="flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded bg-secondary/50 overflow-hidden border border-white/5">
                            <img src={item.imageUrl} className="object-cover w-full h-full" alt={item.name} />
                          </div>
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-white truncate max-w-[120px]">{item.name}</span>
                            <span className="text-[9px] text-destructive font-bold uppercase">Critical Alert</span>
                          </div>
                        </div>
                        <Badge variant="destructive" className="text-[10px] font-bold px-2 h-5">
                          {item.stock}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground italic">
                    <PackageCheck className="size-6 opacity-20" />
                    <p className="text-[10px] font-bold uppercase">Inventory Optimal</p>
                  </div>
                )}
                {lowStockItems.length > 4 && (
                  <Button variant="link" asChild className="w-full text-[10px] font-bold uppercase tracking-widest text-primary h-auto p-0 pt-2">
                    <Link href="/inventory">View All Alerts ({lowStockItems.length})</Link>
                  </Button>
                )}
              </CardContent>
            </Card>

            <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
              <CardHeader className="bg-white/[0.02] border-b border-white/5">
                <CardTitle className="text-sm text-white font-headline uppercase tracking-widest">Category Share</CardTitle>
              </CardHeader>
              <CardContent className="h-[200px] p-4 flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryStats}
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                    >
                      {categoryStats.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))', 
                        borderColor: 'rgba(255,255,255,0.1)', 
                        borderRadius: '12px',
                        fontSize: '10px'
                      }} 
                    />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5 flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg text-white font-headline">Recent Transactions</CardTitle>
                <CardDescription className="text-muted-foreground font-medium text-[10px] uppercase">Direct ledger management</CardDescription>
              </div>
              <Button variant="link" asChild className="text-primary font-bold text-xs uppercase tracking-widest gap-2">
                <Link href="/history">
                  All Records <ArrowRight className="size-3" />
                </Link>
              </Button>
            </CardHeader>
            <CardContent className="p-0">
              {sales && sales.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/5 hover:bg-transparent">
                      <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-6">ID</TableHead>
                      <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Time</TableHead>
                      <TableHead className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Amount</TableHead>
                      <TableHead className="text-right text-[9px] font-bold uppercase tracking-widest text-muted-foreground px-6">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sales.slice(0, 6).map((sale) => (
                      <TableRow key={sale.id} className="border-white/5 hover:bg-white/[0.01] transition-colors">
                        <TableCell className="font-mono font-bold text-[10px] text-white px-6">
                          <div className="flex items-center gap-2">
                            <ReceiptText className="size-3 text-primary opacity-50" />
                            {sale.id}
                          </div>
                        </TableCell>
                        <TableCell className="text-[10px] text-muted-foreground font-medium">
                          {format(new Date(sale.transactionDateTime), 'HH:mm')}
                        </TableCell>
                        <TableCell className="text-[10px] font-bold text-white">
                          ₱{sale.totalAmount.toLocaleString()}
                        </TableCell>
                        <TableCell className="text-right px-6">
                          {isAdmin && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="size-7 text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeleteTransaction(sale.id)}
                            >
                              <Trash2 className="size-3" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="p-12 text-center text-muted-foreground text-xs italic">
                  No activity recorded today.
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <CardTitle className="text-lg text-white font-headline">Staff Overview</CardTitle>
              <CardDescription className="text-muted-foreground font-medium text-[10px] uppercase">Active session monitoring</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
               <div className="p-6 flex flex-col items-center justify-center text-center gap-4">
                  <div className="size-16 rounded-full bg-primary/10 flex items-center justify-center text-primary border border-primary/20 shadow-[0_0_20px_rgba(212,175,55,0.1)]">
                    <Users className="size-8" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white mb-1">Administrative Team Portal</h4>
                    <p className="text-xs text-muted-foreground max-w-[250px]">
                      Monitor authorized personnel, manage roles, and review session activity logs.
                    </p>
                  </div>
                  <Button className="bg-primary text-black font-bold text-xs uppercase tracking-widest h-10 px-8" asChild>
                    <Link href="/staff">Enter Team Management</Link>
                  </Button>
               </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Shell>
  );
}

function StatCard({ title, value, icon: Icon, trend, description }: any) {
  return (
    <Card className="border-white/5 shadow-xl bg-card group hover:bg-white/[0.02] transition-all duration-300">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-[0_0_15px_rgba(212,175,55,0.05)] group-hover:scale-110 transition-transform">
            <Icon className="size-6" />
          </div>
          <div className="text-[9px] font-bold px-2 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 uppercase tracking-widest">
            {trend}
          </div>
        </div>
        <h3 className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.2em] mb-1">{title}</h3>
        <p className="text-3xl font-headline font-bold text-white tracking-tight">{value}</p>
        <p className="text-[10px] text-muted-foreground mt-2 font-medium uppercase tracking-tighter opacity-60 group-hover:opacity-100 transition-opacity">
          {description}
        </p>
      </CardContent>
    </Card>
  );
}
