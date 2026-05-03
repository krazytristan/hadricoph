
"use client";

import React, { useState, useEffect, useMemo } from 'react';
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
import { Eye, Calendar, Printer, Loader2, ShoppingBag, ReceiptText, Download, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, query, orderBy, doc } from 'firebase/firestore';
import { SalesTransaction, StaffMember } from '../types';
import { format } from 'date-fns';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { useToast } from '@/hooks/use-toast';

export default function HistoryPage() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();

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

  // Real-time query for sales transactions, ordered by most recent
  const salesQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(
      collection(db, 'salesTransactions'),
      orderBy('transactionDateTime', 'desc')
    );
  }, [db, user]);

  const { data: sales, isLoading } = useCollection<SalesTransaction>(salesQuery);

  const handleDeleteTransaction = (id: string) => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Access Denied", description: "Only administrators can delete records." });
      return;
    }
    if (!confirm(`Are you sure you want to delete transaction ${id}?`)) return;
    
    const txRef = doc(db, 'salesTransactions', id);
    deleteDocumentNonBlocking(txRef);
    toast({ title: "Transaction Deleted", description: `Record ${id} has been removed from the database.` });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Sales History</h1>
            <p className="text-sm text-muted-foreground font-medium">Live transaction ledger for HadriCo Ph</p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="gap-2 border-white/10 hover:bg-white/5 text-xs font-bold uppercase tracking-widest">
              <Calendar className="size-4 text-primary" />
              Filter Ledger
            </Button>
            <Button className="gap-2 bg-primary text-black font-bold shadow-[0_0_15px_rgba(212,175,55,0.2)] text-xs uppercase tracking-widest">
              <Download className="size-4" />
              Export CSV
            </Button>
          </div>
        </div>

        <Card className="border-white/5 bg-card shadow-2xl overflow-hidden">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-32 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-muted-foreground font-medium animate-pulse uppercase tracking-widest text-[10px]">Syncing live ledger records...</p>
              </div>
            ) : !sales || sales.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-32 gap-6 text-muted-foreground">
                <div className="size-20 rounded-full bg-secondary/30 flex items-center justify-center">
                  <ShoppingBag className="size-10 opacity-10" />
                </div>
                <div className="text-center space-y-1">
                   <p className="font-bold text-white">No Sales Records Found</p>
                   <p className="text-xs">Complete a checkout in the POS to generate a transaction log.</p>
                </div>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-white/[0.03]">
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground py-5 px-6">Ref. ID</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Date / Time</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Associate</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Payment Type</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Revenue</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground px-6">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sales.map((sale) => (
                    <TableRow key={sale.id} className="border-white/5 hover:bg-white/[0.01] transition-colors group">
                      <TableCell className="font-mono font-bold text-[10px] text-white px-6">
                        <div className="flex items-center gap-2">
                          <ReceiptText className="size-3 text-primary" />
                          {sale.id}
                        </div>
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground font-medium">
                        {mounted ? format(new Date(sale.transactionDateTime), 'MMM dd, yyyy • hh:mm a') : 'Loading...'}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                           <span className="text-xs font-bold text-white uppercase tracking-tighter">
                             {sale.staffMemberId?.includes('@') ? sale.staffMemberId.split('@')[0] : 'System'}
                           </span>
                           <span className="text-[9px] text-muted-foreground opacity-50 truncate max-w-[150px]">{sale.staffMemberId}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="bg-white/5 text-white border-none font-bold text-[10px] uppercase tracking-tighter px-2.5">
                          {sale.paymentType}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-bold text-primary">
                        ₱{sale.totalAmount.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right px-6">
                        <div className="flex justify-end gap-1 opacity-50 group-hover:opacity-100 transition-opacity">
                          <Button variant="ghost" size="icon" className="size-8 text-white hover:bg-primary/20 hover:text-primary transition-all">
                            <Eye className="size-4" />
                          </Button>
                          <Button variant="ghost" size="icon" className="size-8 text-white hover:bg-primary/20 hover:text-primary transition-all">
                            <Printer className="size-4" />
                          </Button>
                          {isAdmin && (
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="size-8 text-destructive hover:bg-destructive/10 transition-all"
                              onClick={() => handleDeleteTransaction(sale.id)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          )}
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
