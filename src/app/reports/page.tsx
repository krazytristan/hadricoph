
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
import { TrendingUp, Users, ShoppingCart, DollarSign, Loader2, Trash2, ReceiptText, ArrowRight } from 'lucide-react';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, limit, doc } from 'firebase/firestore';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { SalesTransaction, Product, StaffMember } from '../types';
import { startOfWeek, endOfWeek, eachDayOfInterval, format, isSameDay } from 'date-fns';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function ReportsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);
  
  // Auth & Profile Check for Admin permissions
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  // Real-time query for recent sales transactions
  const salesQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(
      collection(db, 'salesTransactions'),
      orderBy('transactionDateTime', 'desc'),
      limit(1000) 
    );
  }, [db, user]);
  
  const { data: sales, isLoading: isSalesLoading } = useCollection<SalesTransaction>(salesQuery);

  // Real-time query for products to analyze inventory
  const productsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'products');
  }, [db, user]);
  
  const { data: products, isLoading: isProductsLoading } = useCollection<Product>(productsQuery);

  // Aggregated Key Performance Indicators (KPIs)
  const stats = useMemo(() => {
    if (!sales) return { totalRevenue: 0, totalSales: 0, avgOrderValue: 0 };
    const totalRevenue = sales.reduce((acc, s) => acc + s.totalAmount, 0);
    const totalSales = sales.length;
    const avgOrderValue = totalSales > 0 ? totalRevenue / totalSales : 0;
    return { totalRevenue, totalSales, avgOrderValue };
  }, [sales]);

  // Daily Revenue Distribution for the current week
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

  // Inventory breakdown by Product Category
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
      toast({ variant: "destructive", title: "Access Denied", description: "Only administrators can delete records." });
      return;
    }
    if (!confirm(`Are you sure you want to delete transaction record ${id}?`)) return;
    
    const txRef = doc(db, 'salesTransactions', id);
    deleteDocumentNonBlocking(txRef);
    toast({ title: "Record Deleted", description: "Transaction removed from database." });
  };

  const handleClearLedger = () => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Action Denied", description: "Only administrators can reset the ledger." });
      return;
    }

    if (!sales || sales.length === 0) {
      toast({ title: "No Records", description: "There are no sales records to delete." });
      return;
    }

    if (!confirm("Are you sure you want to PERMANENTLY delete all sales records? This action cannot be undone.")) return;

    // Delete all sales transactions (UI will update automatically via useCollection)
    sales.forEach(sale => {
      const txRef = doc(db, 'salesTransactions', sale.id);
      deleteDocumentNonBlocking(txRef);
    });

    toast({
      title: "Ledger Reset Initiated",
      description: "All transaction data is being removed from the system.",
    });
  };

  const COLORS = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--chart-3))', 'hsl(var(--chart-4))', 'hsl(var(--chart-5))'];

  if (isSalesLoading || isProductsLoading || !mounted) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
          <Loader2 className="size-10 animate-spin text-primary" />
          <p className="text-muted-foreground font-medium uppercase tracking-widest text-xs">Analyzing live business intelligence...</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Business Insights</h1>
            <p className="text-sm text-muted-foreground font-medium">Real-time ledger analysis for HadriCo Ph</p>
          </div>
          {isAdmin && (
            <Button 
              variant="destructive" 
              size="sm" 
              className="font-bold text-[10px] uppercase tracking-widest gap-2 h-9"
              onClick={handleClearLedger}
              disabled={!sales || sales.length === 0}
            >
              <Trash2 className="size-3.5" />
              Reset Sales Ledger
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Total Revenue" 
            value={`₱${stats.totalRevenue.toLocaleString()}`} 
            icon={DollarSign} 
            trend="Active Ledger"
            description="Sum of all completions"
          />
          <StatCard 
            title="Total Sales" 
            value={stats.totalSales.toString()} 
            icon={ShoppingCart} 
            trend="Live Counter"
            description="Total checkouts processed"
          />
          <StatCard 
            title="Avg. Order Value" 
            value={`₱${Math.round(stats.avgOrderValue).toLocaleString()}`} 
            icon={TrendingUp} 
            trend="Basket Size"
            description="Revenue per transaction"
          />
          <StatCard 
            title="SKU Count" 
            value={products?.length.toString() || "0"} 
            icon={Users} 
            trend="Inventory"
            description="Active product lines"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <CardTitle className="text-lg text-white font-headline">Weekly Revenue Flow</CardTitle>
              <CardDescription className="text-muted-foreground font-medium">Distribution of sales across the current week</CardDescription>
            </CardHeader>
            <CardContent className="h-[350px] p-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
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
                      fontWeight: 'bold'
                    }}
                    formatter={(value: any) => [`₱${value.toLocaleString()}`, 'Revenue']}
                  />
                  <Bar dataKey="total" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <CardTitle className="text-lg text-white font-headline">Category Share</CardTitle>
              <CardDescription className="text-muted-foreground font-medium">Inventory distribution metrics</CardDescription>
            </CardHeader>
            <CardContent className="h-[350px] p-6 flex flex-col justify-between">
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryStats}
                      innerRadius={70}
                      outerRadius={90}
                      paddingAngle={8}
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
                        borderRadius: '12px' 
                      }} 
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/5">
                {categoryStats.map((stat, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className="size-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                    <span className="text-[10px] font-bold text-white uppercase tracking-tighter truncate">
                      {stat.name} ({stat.value})
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Records Management Section */}
        <Card className="border-white/5 shadow-2xl bg-card overflow-hidden mt-6">
          <CardHeader className="bg-white/[0.02] border-b border-white/5 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-lg text-white font-headline">Recent Records</CardTitle>
              <CardDescription className="text-muted-foreground font-medium">Last 5 transactions processed</CardDescription>
            </div>
            <Button variant="link" asChild className="text-primary font-bold text-xs uppercase tracking-widest gap-2">
              <Link href="/history">
                View Full Ledger <ArrowRight className="size-3" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {sales && sales.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-6">ID</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Date</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Associate</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-6">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.slice(0, 5).map((sale) => (
                    <TableRow key={sale.id} className="border-white/5 hover:bg-white/[0.01]">
                      <TableCell className="font-mono font-bold text-[10px] text-white px-6">
                        <div className="flex items-center gap-2">
                          <ReceiptText className="size-3 text-primary" />
                          {sale.id}
                        </div>
                      </TableCell>
                      <TableCell className="text-[10px] text-muted-foreground font-medium">
                        {format(new Date(sale.transactionDateTime), 'MMM dd, HH:mm')}
                      </TableCell>
                      <TableCell className="text-[10px] font-bold text-white uppercase tracking-tighter">
                        {sale.staffMemberId?.split('@')[0]}
                      </TableCell>
                      <TableCell className="text-right px-6">
                        {isAdmin && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="size-7 text-destructive hover:bg-destructive/10"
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
              <div className="p-12 text-center text-muted-foreground text-xs italic">
                No transactions recorded yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}

function StatCard({ title, value, icon: Icon, trend, description }: any) {
  return (
    <Card className="border-white/5 shadow-xl bg-card group hover:bg-white/[0.02] transition-colors">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="size-12 rounded-xl bg-primary/10 flex items-center justify-center text-primary shadow-[0_0_15px_rgba(212,175,55,0.1)] group-hover:scale-110 transition-transform">
            <Icon className="size-6" />
          </div>
          <div className="text-[9px] font-bold px-2 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 uppercase tracking-widest">
            {trend}
          </div>
        </div>
        <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1">{title}</h3>
        <p className="text-3xl font-headline font-bold text-white tracking-tight">{value}</p>
        <p className="text-[10px] text-muted-foreground mt-2 font-medium uppercase tracking-tighter">{description}</p>
      </CardContent>
    </Card>
  );
}
