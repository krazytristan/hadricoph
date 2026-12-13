'use client';

import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatPHP } from '@/lib/format';

interface DashboardChartsProps {
  revenueTrendData: Array<{ date: string; online: number; pos: number; total: number }>;
  salesByCategory: Array<{ category: string; revenue: number }>;
}

export default function DashboardCharts({
  revenueTrendData,
  salesByCategory,
}: DashboardChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-8 bg-white border-[#111111]/10">
        <CardHeader>
          <CardTitle className="text-base font-bold">Revenue Trend (Last 14 Days)</CardTitle>
          <CardDescription className="text-xs">
            Daily comparison between Online Store and Physical POS sales
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[296px]">
          <ResponsiveContainer width="100%" height={272}>
            <AreaChart data={revenueTrendData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ECECE9" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `₱${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
              />
              <Tooltip
                formatter={(val: number) => formatPHP(val)}
                contentStyle={{ fontSize: 12, borderRadius: 8 }}
              />
              <Area
                type="monotone"
                dataKey="online"
                name="Online"
                stackId="1"
                stroke="#111111"
                fill="#111111"
                fillOpacity={0.85}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="pos"
                name="POS"
                stackId="1"
                stroke="#C6B293"
                fill="#C6B293"
                fillOpacity={0.85}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="lg:col-span-4 bg-white border-[#111111]/10">
        <CardHeader>
          <CardTitle className="text-base font-bold">Sales by Category</CardTitle>
          <CardDescription className="text-xs">Actual gross item revenue</CardDescription>
        </CardHeader>
        <CardContent className="h-[296px]">
          {salesByCategory.length === 0 ? (
            <div className="h-full flex items-center justify-center text-xs text-[#292929]/55">
              No completed sales recorded yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={272}>
              <BarChart data={salesByCategory} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#ECECE9" />
                <XAxis type="number" hide />
                <YAxis dataKey="category" type="category" width={90} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(val: number) => formatPHP(val)} />
                <Bar
                  dataKey="revenue"
                  fill="#111111"
                  radius={[0, 4, 4, 0]}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
