'use client';

import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatPHP } from '@/lib/format';

const CHART_COLORS = ['#111111', '#C6B293', '#525252', '#8C765A', '#A3A3A3'];

interface ReportsChartsProps {
  onlineSales: number;
  posSales: number;
  onlineCount: number;
  posCount: number;
  paymentChart: Array<{ name: string; value: number }>;
}

export default function ReportsCharts({
  onlineSales,
  posSales,
  onlineCount,
  posCount,
  paymentChart,
}: ReportsChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <Card className="lg:col-span-6 bg-white border-[#111111]/10">
        <CardHeader>
          <CardTitle className="text-base">Channel Comparison</CardTitle>
          <CardDescription className="text-xs">
            Online ({onlineCount} orders) vs Physical POS ({posCount} sales)
          </CardDescription>
        </CardHeader>
        <CardContent className="h-[260px]">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart
              data={[
                { channel: 'Online Store', sales: onlineSales },
                { channel: 'Physical POS', sales: posSales },
              ]}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="channel" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v: number) => formatPHP(v)} />
              <Bar
                dataKey="sales"
                fill="#111111"
                radius={[4, 4, 0, 0]}
                barSize={56}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <Card className="lg:col-span-6 bg-white border-[#111111]/10">
        <CardHeader>
          <CardTitle className="text-base">Sales by Payment Method</CardTitle>
          <CardDescription className="text-xs">Settled revenue breakdown</CardDescription>
        </CardHeader>
        <CardContent className="h-[260px]">
          {paymentChart.length === 0 ? (
            <p className="text-xs text-[#292929]/55 py-20 text-center">
              No settled payments in period.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie
                  data={paymentChart}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  isAnimationActive={false}
                >
                  {paymentChart.map((_, idx) => (
                    <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => formatPHP(v)} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
