"use client";

import React, { useState, useMemo } from 'react';
import { Shell } from '@/components/layout/Shell';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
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
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Search, Trash2, Mail, UserCircle, Loader2, Phone, Calendar, Users2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Customer, StaffMember } from '../types';
import { format } from 'date-fns';

export default function CustomersPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');

  // Role check for administrative actions
  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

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
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Access Denied", description: "Insufficient privileges." });
      return;
    }
    if (!confirm('Are you sure you want to remove this customer profile?')) return;
    
    // The ID in the customers collection is always the lowercase email
    const ref = doc(db, 'customers', id.toLowerCase().trim());
    deleteDocumentNonBlocking(ref);
    toast({ title: "Customer Removed", description: "Shopper profile deleted from database." });
  };

  const handleResetSociety = () => {
    if (!isAdmin) {
      toast({ variant: "destructive", title: "Action Denied", description: "Only administrators can reset the registry." });
      return;
    }
    
    if (!customers || customers.length === 0) {
      toast({ title: "Registry Empty", description: "No records to purge." });
      return;
    }
    
    if (!confirm(`Are you sure you want to PERMANENTLY delete all ${customers.length} shopper records? This action is irreversible.`)) return;

    // Explicitly delete each document using its identity (lowercase email)
    customers.forEach(customer => {
      const ref = doc(db, 'customers', customer.id.toLowerCase().trim());
      deleteDocumentNonBlocking(ref);
    });

    toast({ title: "Society Reset", description: "Clearing all records from the society ledger..." });
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Customer Society</h1>
            <p className="text-sm text-muted-foreground font-medium">Manage registered shoppers and boutique members.</p>
          </div>
          {isAdmin && customers && customers.length > 0 && (
            <Button 
              variant="destructive" 
              size="sm" 
              className="gap-2 font-bold text-[10px] uppercase tracking-widest h-9 px-6 rounded-full"
              onClick={handleResetSociety}
            >
              <Trash2 className="size-3.5" />
              Reset Society Ledger
            </Button>
          )}
        </div>

        <Card className="border-white/5 bg-card shadow-xl overflow-hidden">
          <CardHeader className="pb-3 border-b border-white/5 bg-white/[0.02]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input 
                  placeholder="Search shoppers by name or email..." 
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
                  <TableRow className="border-white/5 hover:bg-transparent bg-white/[0.01]">
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px] py-5 px-6">Shopper Identity</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Contact Channel</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Membership Date</TableHead>
                    <TableHead className="text-right text-muted-foreground font-bold uppercase tracking-widest text-[10px] px-6">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCustomers.map((customer) => (
                    <TableRow key={customer.id} className="border-white/5 hover:bg-white/[0.02] transition-colors group">
                      <TableCell className="font-bold text-white px-6">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs">
                            {customer.firstName?.[0] || <UserCircle className="size-4" />}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm uppercase tracking-tight">{customer.firstName} {customer.lastName}</span>
                            <span className="text-[9px] text-primary font-bold uppercase tracking-tighter opacity-70">Premium Member</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase font-bold">
                            <Mail className="size-3 text-primary opacity-50" /> {customer.email}
                          </div>
                          {customer.phoneNumber && (
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground uppercase font-bold">
                              <Phone className="size-3 text-primary opacity-50" /> {customer.phoneNumber}
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-[10px] text-muted-foreground font-bold uppercase tracking-tight">
                        <div className="flex items-center gap-2">
                          <Calendar className="size-3 text-primary opacity-50" />
                          {customer.createdAt ? format(new Date(customer.createdAt), 'MMM dd, yyyy') : 'Archival Record'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right px-6">
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="size-8 text-destructive hover:bg-destructive/10 rounded-full opacity-40 group-hover:opacity-100 transition-opacity"
                          onClick={() => handleDelete(customer.id)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="p-32 text-center space-y-6">
                <div className="size-20 rounded-full bg-secondary/50 flex items-center justify-center mx-auto border border-white/5">
                  <Users2 className="size-10 text-muted-foreground opacity-10" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-bold uppercase tracking-widest text-white">Society Registry Empty</p>
                  <p className="text-xs text-muted-foreground max-w-xs mx-auto">No shopper records currently exist in the database ledger.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
