"use client";

import React, { useState, useEffect } from 'react';
import { Shell } from '@/components/layout/Shell';
import { Card, CardContent } from '@/components/ui/card';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { MOCK_SALES } from '../lib/mock-store';
import { Badge } from '@/components/ui/badge';
import { Eye, Calendar, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-headline font-bold">Sales History</h1>
            <p className="text-sm text-muted-foreground">Review your recent store transactions</p>
          </div>
          <Button variant="outline" className="gap-2">
            <Calendar className="size-4" />
            Select Dates
          </Button>
        </div>

        <Card className="border-none shadow-sm bg-card">
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transaction ID</TableHead>
                  <TableHead>Date & Time</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead className="text-right">Total Amount</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {MOCK_SALES.map((sale) => (
                  <TableRow key={sale.id}>
                    <TableCell className="font-mono font-medium text-xs">{sale.id}</TableCell>
                    <TableCell>
                      {mounted ? new Date(sale.timestamp).toLocaleString() : 'Loading...'}
                    </TableCell>
                    <TableCell>
                      <div className="flex -space-x-2">
                        {sale.items.map((item, idx) => (
                          <div key={idx} className="size-8 rounded-full border-2 border-background overflow-hidden bg-secondary" title={item.name}>
                            <img src={item.imageUrl} alt={item.name} className="object-cover" />
                          </div>
                        ))}
                        {sale.items.length > 3 && (
                          <div className="size-8 rounded-full border-2 border-background bg-muted flex items-center justify-center text-[10px] font-bold">
                            +{sale.items.length - 3}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="font-normal border-accent/30 text-accent-foreground bg-accent/5">
                        {sale.paymentMethod}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-bold text-primary">₱{sale.total.toLocaleString()}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon" className="size-8">
                          <Eye className="size-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="size-8">
                          <Printer className="size-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}