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
  Trash2, 
  ReceiptText, 
  ArrowRight,
  PackageCheck,
  Zap,
  Download,
  Lock,
  CalendarDays,
  History,
  Activity,
  CreditCard,
  PieChartIcon,
  FileText,
  Printer,
  Sparkles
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
import { cn } from '@/lib/utils';

const COLORS = ['#D4AF37', '#7C3AED', '#007DFE', '#10B981', '#F59E0B'];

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

  const weekRange = useMemo(() => {
    if (!mounted) return '';
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    const end = endOfWeek(new Date(), { weekStartsOn: 1 });
    return `${format(start, 'MMM dd')} - ${format(end, 'MMM dd, yyyy')}`;
  }, [mounted]);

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
      
      const totalRevenue = daySales.reduce((acc, s) => acc + s.totalAmount, 0);
      const totalCount = daySales.length;

      return {
        day: format(day, 'EEE dd'),
        revenue: totalRevenue,
        volume: totalCount
      };
    });
  }, [sales, mounted]);

  const paymentData = useMemo(() => {
    if (!sales) return [];
    const counts: Record<string, number> = {};
    sales.forEach(s => {
      counts[s.paymentType] = (counts[s.paymentType] || 0) + s.totalAmount;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [sales]);

  const handlePrintReport = () => {
    window.print();
  };

  const handleGenerateFullAudit = () => {
    if (!sales || !products || !mounted) return;

    const financialSummary = `
FINANCIAL SUMMARY
-----------------
Total Revenue: ₱${stats.totalRevenue.toLocaleString()}
Annual Revenue (${format(new Date(), 'yyyy')}): ₱${stats.annualRevenue.toLocaleString()}
Monthly Revenue (${format(new Date(), 'MMM')}): ₱${stats.monthlyRevenue.toLocaleString()}
Average Order Value: ₱${Math.round(stats.avgOrderValue).toLocaleString()}
Total Sales Volume: ${stats.totalSales}
Total Discounts Given: ₱${stats.totalDiscounts.toLocaleString()}
    `;

    const inventoryAudit = `
INVENTORY HEALTH
----------------
Total Products: ${products.length}
Low Stock Items (<10):
${products.filter(p => p.stock < 10).map(p => `- ${p.name}: ${p.stock} units left`).join('\n') || 'None'}
    `;

    const fullReport = `
HADRICO CLOTHING SHOP - CONSOLIDATED STUDIO AUDIT
Generated: ${format(new Date(), 'yyyy-MM-dd HH:mm:ss')}
--------------------------------------------------
${financialSummary}
${inventoryAudit}
--------------------------------------------------
END OF AUDIT
    `;

    const blob = new Blob([fullReport], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Full-Studio-Audit-${format(new Date(), 'yyyy-MM-dd')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    
    toast({ title: "Audit Generated", description: "Consolidated studio report has been downloaded." });
  };

  const handleDeleteTransaction = (id: string) => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Access Denied", description: "Insufficient permissions." });
      return;
    }
    const txRef = doc(db, 'salesTransactions', id);
    deleteDocumentNonBlocking(txRef);
    toast({ title: "Record Deleted", description: "Transaction removed." });
  };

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
        {/* Report Header for Screen and Print */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2 print-section">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-black font-bold text-lg">H</div>
              <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Intelligence Reports</h1>
            </div>
            <div className="flex items-center gap-2 mt-1 no-print">
              <div className="size-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest">
                Luxe performance insights • Last Synced: {syncTime}
              </p>
            </div>
          </div>
          <div className="flex gap-2 no-print">
            <Button 
              variant="outline" 
              size="sm" 
              className="font-bold text-[10px] uppercase border-white/10 text-white tracking-widest gap-2 h-9 rounded-full px-6"
              onClick={handlePrintReport}
            >
              <Printer className="size-3.5 text-primary" />
              Print Audit Template
            </Button>
            <Button 
              className="font-bold text-[10px] uppercase tracking-widest bg-primary text-black gap-2 h-9 rounded-full px-6 shadow-[0_4px_20px_rgba(212,175,55,0.2)]"
              onClick={handleGenerateFullAudit}
            >
              <FileText className="size-3.5" />
              Export Full Audit
            </Button>
          </div>
        </div>

        {/* Studio Branding for Print Only */}
        <div className="hidden print:block text-center border-b pb-8 mb-8">
           <h2 className="text-3xl font-headline font-bold uppercase tracking-tighter">HadriCo Clothing Ph</h2>
           <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-muted-foreground mt-2">
             Studio Audit Report • Lipa City Operations
           </p>
           <p className="text-[9px] uppercase font-bold mt-4 opacity-40">Generated on {format(new Date(), 'PPP p')}</p>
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
          {/* Main Revenue Chart */}
          <Card className="lg:col-span-8 border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg text-white font-headline">Weekly Revenue Flow</CardTitle>
                  <CardDescription className="text-muted-foreground font-medium uppercase text-[10px] tracking-widest">
                    Performance Period: {weekRange}
                  </CardDescription>
                </div>
                <Zap className="size-4 text-primary animate-pulse no-print" />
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
                  <Bar dataKey="revenue" fill="url(#barGradient)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Payment Method Pie Chart */}
          <Card className="lg:col-span-4 border-white/5 shadow-2xl bg-card overflow-hidden">
            <CardHeader className="bg-white/[0.02] border-b border-white/5">
              <CardTitle className="text-sm text-white font-headline uppercase tracking-widest">Payment Distribution</CardTitle>
              <CardDescription className="text-[10px] uppercase font-bold text-muted-foreground opacity-50">Revenue by channel</CardDescription>
            </CardHeader>
            <CardContent className="h-[350px] p-4 flex flex-col items-center justify-center">
              <ResponsiveContainer width="100%" height="70%">
                <PieChart>
                  <Pie
                    data={paymentData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {paymentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '10px' }}
                    itemStyle={{ color: 'white', fontSize: '10px', fontWeight: 'bold' }}
                  />
                  <Legend 
                    verticalAlign="bottom" 
                    iconType="circle" 
                    wrapperStyle={{ fontSize: '10px', fontWeight: 'bold', textTransform: 'uppercase', paddingBottom: '20px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="w-full space-y-3 px-4">
                 {paymentData.map((d, i) => (
                   <div key={i} className="flex items-center justify-between border-b border-white/5 pb-2 last:border-0">
                      <div className="flex items-center gap-2">
                         <div className="size-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                         <span className="text-[10px] font-bold text-muted-foreground uppercase">{d.name}</span>
                      </div>
                      <span className="text-[11px] font-bold text-white">₱{d.value.toLocaleString()}</span>
                   </div>
                 ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sales Volume Trend */}
          <Card className="lg:col-span-8 border-white/5 shadow-2xl bg-card overflow-hidden">
             <CardHeader className="bg-white/[0.02] border-b border-white/5">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg text-white font-headline">Order Volume Cycle</CardTitle>
                    <CardDescription className="text-muted-foreground font-medium uppercase text-[10px] tracking-widest">Transaction count per day</CardDescription>
                  </div>
                  <Activity className="size-4 text-emerald-500 no-print" />
                </div>
             </CardHeader>
             <CardContent className="h-[300px] p-6">
                <ResponsiveContainer width="100%" height="100%">
                   <LineChart data={chartData}>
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
                      />
                      <Tooltip 
                        contentStyle={{ backgroundColor: 'hsl(var(--card))', borderRadius: '12px', border: 'none' }}
                        itemStyle={{ color: 'white', fontWeight: 'bold' }}
                      />
                      <Line 
                        type="monotone" 
                        dataKey="volume" 
                        stroke="hsl(var(--primary))" 
                        strokeWidth={4} 
                        dot={{ r: 6, fill: 'hsl(var(--primary))', strokeWidth: 2, stroke: 'hsl(var(--card))' }} 
                        activeDot={{ r: 8 }}
                      />
                   </LineChart>
                </ResponsiveContainer>
             </CardContent>
          </Card>

          {/* Key Metric Blocks */}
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
                <CardTitle className="text-sm text-white font-headline uppercase tracking-widest">Studio Ratios</CardTitle>
              </CardHeader>
              <CardContent className="p-6 space-y-4">
                 <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                       <span className="text-[10px] font-bold text-muted-foreground uppercase">Cash Preference</span>
                       <span className="text-[10px] font-bold text-white">
                         {Math.round((paymentData.find(d => d.name === 'Cash')?.value || 0) / (stats.totalRevenue || 1) * 100)}%
                       </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                       <div 
                        className="h-full bg-primary" 
                        style={{ width: `${Math.round((paymentData.find(d => d.name === 'Cash')?.value || 0) / (stats.totalRevenue || 1) * 100)}%` }} 
                       />
                    </div>
                 </div>
                 <div className="flex flex-col gap-2">
                    <div className="flex justify-between items-center">
                       <span className="text-[10px] font-bold text-muted-foreground uppercase">Digital Preference</span>
                       <span className="text-[10px] font-bold text-white">
                         {Math.round((paymentData.filter(d => d.name !== 'Cash').reduce((acc, d) => acc + d.value, 0)) / (stats.totalRevenue || 1) * 100)}%
                       </span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                       <div 
                        className="h-full bg-[#007DFE]" 
                        style={{ width: `${Math.round((paymentData.filter(d => d.name !== 'Cash').reduce((acc, d) => acc + d.value, 0)) / (stats.totalRevenue || 1) * 100)}%` }} 
                       />
                    </div>
                 </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Recent Activity Ledger - Hidden on Print */}
        <Card className="border-white/5 shadow-2xl bg-card overflow-hidden no-print">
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
          <div className="absolute top-0 right-0 p-2 no-print">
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
