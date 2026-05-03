"use client";

import React from 'react';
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
import { TrendingUp, Users, ShoppingCart, DollarSign, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const SALES_DATA = [
  { day: 'Mon', total: 12400 },
  { day: 'Tue', total: 15600 },
  { day: 'Wed', total: 18200 },
  { day: 'Thu', total: 14800 },
  { day: 'Fri', total: 22400 },
  { day: 'Sat', total: 31200 },
  { day: 'Sun', total: 28900 },
];

const CATEGORY_STATS = [
  { name: 'Tops', value: 45 },
  { name: 'Bottoms', value: 30 },
  { name: 'Outerwear', value: 15 },
  { name: 'Accessories', value: 10 },
];

const COLORS = ['#4D8060', '#42BFCB', '#8ABF9F', '#C4DFCC'];

export default function ReportsPage() {
  return (
    <Shell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-headline font-bold">Business Insights</h1>
          <p className="text-sm text-muted-foreground">Analyze your sales performance and trends</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard 
            title="Total Revenue" 
            value="₱143,500" 
            icon={DollarSign} 
            trend="+12.5%" 
            isPositive={true}
            description="vs. last 7 days"
          />
          <StatCard 
            title="Total Sales" 
            value="248" 
            icon={ShoppingCart} 
            trend="+8.2%" 
            isPositive={true}
            description="Transactions completed"
          />
          <StatCard 
            title="Avg. Order Value" 
            value="₱578" 
            icon={TrendingUp} 
            trend="-2.1%" 
            isPositive={false}
            description="Per customer trip"
          />
          <StatCard 
            title="New Customers" 
            value="42" 
            icon={Users} 
            trend="+14%" 
            isPositive={true}
            description="Since Monday"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="lg:col-span-2 border-none shadow-sm bg-card">
            <CardHeader>
              <CardTitle className="text-lg">Daily Sales Revenue</CardTitle>
              <CardDescription>Track income throughout the week</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={SALES_DATA}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--muted))" />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} tickFormatter={(val) => `₱${val / 1000}k`} />
                  <Tooltip 
                    cursor={{ fill: 'hsl(var(--secondary))', opacity: 0.4 }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  />
                  <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card className="border-none shadow-sm bg-card">
            <CardHeader>
              <CardTitle className="text-lg">Sales by Category</CardTitle>
              <CardDescription>Distribution of product groups</CardDescription>
            </CardHeader>
            <CardContent className="h-[300px] flex flex-col justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={CATEGORY_STATS}
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {CATEGORY_STATS.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div className="grid grid-cols-2 gap-2 mt-4">
                {CATEGORY_STATS.map((stat, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <div className="size-3 rounded-full" style={{ backgroundColor: COLORS[idx] }} />
                    <span className="text-xs font-medium">{stat.name}</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Shell>
  );
}

function StatCard({ title, value, icon: Icon, trend, isPositive, description }: any) {
  return (
    <Card className="border-none shadow-sm bg-card">
      <CardContent className="p-6">
        <div className="flex items-center justify-between mb-2">
          <div className="size-10 rounded-lg bg-secondary flex items-center justify-center text-primary">
            <Icon className="size-5" />
          </div>
          <div className={cn(
            "flex items-center text-xs font-bold px-2 py-1 rounded-full",
            isPositive ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive"
          )}>
            {isPositive ? <ArrowUpRight className="size-3 mr-1" /> : <ArrowDownRight className="size-3 mr-1" />}
            {trend}
          </div>
        </div>
        <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
        <p className="text-2xl font-headline font-bold mt-1">{value}</p>
        <p className="text-[10px] text-muted-foreground mt-1 uppercase tracking-wider font-semibold">{description}</p>
      </CardContent>
    </Card>
  );
}