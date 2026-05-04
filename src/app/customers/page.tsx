"use client";

import React, { useState } from 'react';
import { Shell } from '@/components/layout/Shell';
import { useCollection, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Search, Trash2, Mail, UserCircle, Loader2, Phone, Calendar } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Customer } from '../types';
import { format } from 'date-fns';

export default function CustomersPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');

  const customersQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'customers');
  }, [db, user]);
  
  const { data: customers, isLoading } = useCollection<Customer>(customersQuery);

  const filteredCustomers = customers?.filter(c => 
    `${c.firstName} ${c.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleDelete = (id: string) => {
    if (!confirm('Are you sure you want to remove this customer profile?')) return;
    const ref = doc(db, 'customers', id);
    deleteDocumentNonBlocking(ref);
    toast({ title: "Customer Removed", description: "Shopper profile deleted from database." });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-headline font-bold text-white uppercase">Customer Society</h1>
          <p className="text-sm text-muted-foreground">Manage registered shoppers and online boutique members.</p>
        </div>

        <Card className="border-white/5 bg-card shadow-xl overflow-hidden">
          <CardHeader className="pb-3 border-b border-white/5 bg-white/[0.02]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input 
                  placeholder="Search shoppers..." 
                  className="pl-10 bg-background border-white/10 text-white h-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center p-24 gap-4">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground font-medium uppercase tracking-widest text-[10px]">Syncing society database...</p>
              </div>
            ) : filteredCustomers && filteredCustomers.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Shopper</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Contact Info</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Joined Date</TableHead>
                    <TableHead className="text-right text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.map((customer) => (
                    <TableRow key={customer.id} className="border-white/5 hover:bg-white/[0.02] transition-colors">
                      <TableCell className="font-bold text-white">
                        <div className="flex items-center gap-3">
                          <UserCircle className="size-5 text-primary opacity-50" />
                          {customer.firstName} {customer.lastName}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase font-bold">
                            <Mail className="size-3" /> {customer.email}
                          </div>
                          {customer.phoneNumber && (
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase font-bold">
                              <Phone className="size-3" /> {customer.phoneNumber}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-[11px] text-muted-foreground font-medium">
                        <div className="flex items-center gap-2">
                          <Calendar className="size-3 text-primary opacity-50" />
                          {customer.createdAt ? format(new Date(customer.createdAt), 'MMM dd, yyyy') : 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="text-destructive hover:bg-destructive/10"
                          onClick={() => handleDelete(customer.id)}
                        >
                          <Trash2 className="size-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="p-24 text-center text-muted-foreground italic text-xs uppercase tracking-widest font-bold opacity-40">
                No society members found.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
