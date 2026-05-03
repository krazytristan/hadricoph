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
import { Badge } from '@/components/ui/badge';
import { Eye, Calendar, Printer, Loader2, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, query, orderBy } from 'firebase/firestore';
import { SalesTransaction } from '../types';

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { user } = useUser();

  // Guard the query with authentication state
  const salesQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(
      collection(db, 'salesTransactions'),
      orderBy('transactionDateTime', 'desc')
    );
  }, [db, user]);

  const { data: sales, isLoading } = useCollection<SalesTransaction>(salesQuery);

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

        <Card className="border-none shadow-sm bg-card overflow-hidden">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground">Fetching transaction records...</p>
              </div>
            ) : sales?.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4 text-muted-foreground">
                <ShoppingBag className="size-12 opacity-20" />
                <p>No transactions found.</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Transaction ID</TableHead>
                    <TableHead>Date & Time</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Total Amount</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales?.map((sale) => (
                    <TableRow key={sale.id}>
                      <TableCell className="font-mono font-medium text-xs">{sale.id}</TableCell>
                      <TableCell>
                        {mounted ? new Date(sale.transactionDateTime).toLocaleString() : 'Loading...'}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs">{sale.customerId || 'Walk-in Guest'}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="font-normal border-accent/30 text-accent-foreground bg-accent/5">
                          {sale.paymentType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary">₱{sale.totalAmount.toLocaleString()}</TableCell>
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
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}