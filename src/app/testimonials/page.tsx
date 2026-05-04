
"use client";

import React, { useState } from 'react';
import { Shell } from '@/components/layout/Shell';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { addDocumentNonBlocking, deleteDocumentNonBlocking, updateDocumentNonBlocking } from '@/firebase/non-blocking-updates';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from '@/components/ui/table';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from '@/components/ui/select';
import { 
  Quote, 
  Plus, 
  Trash2, 
  Edit2, 
  Loader2, 
  MessageSquare,
  UserCircle,
  Search,
  Check
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Testimonial, StaffMember, Customer } from '../types';
import { cn } from '@/lib/utils';

export default function TestimonialsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<Testimonial | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');

  const [formData, setFormData] = useState({
    quote: '',
    author: '',
    location: '',
    role: 'Society Member'
  });

  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager' || user?.email === 'admin@hadrico.ph';

  // Fetch Testimonials
  const testimonialsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'testimonials');
  }, [db, user]);
  const { data: testimonials, isLoading } = useCollection<Testimonial>(testimonialsQuery);

  // Fetch Customers for selection
  const customersQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'customers');
  }, [db, user]);
  const { data: customers } = useCollection<Customer>(customersQuery);

  const filteredCustomers = customers?.filter(c => 
    `${c.firstName} ${c.lastName}`.toLowerCase().includes(customerSearch.toLowerCase()) ||
    c.email.toLowerCase().includes(customerSearch.toLowerCase())
  );

  const handleSelectCustomer = (customer: Customer) => {
    setFormData({
      ...formData,
      author: `${customer.firstName} ${customer.lastName}`,
      location: customer.address || 'Lipa City',
    });
    setCustomerSearch('');
    toast({ title: "Customer Selected", description: `${customer.firstName}'s details applied.` });
  };

  const handleAdd = () => {
    if (!formData.quote || !formData.author) {
      toast({ variant: "destructive", title: "Incomplete", description: "Author and Quote are required." });
      return;
    }
    const colRef = collection(db, 'testimonials');
    addDocumentNonBlocking(colRef, {
      ...formData,
      createdAt: new Date().toISOString()
    });
    toast({ title: "Feedback Published", description: "Client reflection is now live." });
    setIsAdding(false);
    setFormData({ quote: '', author: '', location: '', role: 'Society Member' });
  };

  const handleUpdate = () => {
    if (!editingTestimonial) return;
    const docRef = doc(db, 'testimonials', editingTestimonial.id);
    updateDocumentNonBlocking(docRef, editingTestimonial);
    toast({ title: "Changes Saved", description: "Reflection updated." });
    setEditingTestimonial(null);
  };

  const handleDelete = (id: string) => {
    if (!confirm('Permanently remove this client reflection?')) return;
    const docRef = doc(db, 'testimonials', id);
    deleteDocumentNonBlocking(docRef);
    toast({ title: "Removed", description: "Testimonial deleted." });
  };

  if (!isAdmin && !isLoading) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-4 text-center">
          <MessageSquare className="size-12 text-muted-foreground opacity-20" />
          <p className="text-sm font-bold uppercase tracking-widest text-muted-foreground">Access Restricted</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase tracking-tight">Client Reflections</h1>
            <p className="text-sm text-muted-foreground">Manage artisanal feedback from your society members.</p>
          </div>
          
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-primary text-black font-bold uppercase text-[10px] tracking-widest px-6 h-11">
                <Plus className="size-4" /> New Reflection
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] bg-card border-white/10 text-white">
              <DialogHeader>
                <DialogTitle className="text-white font-headline">Add Society Reflection</DialogTitle>
                <DialogDescription className="text-muted-foreground text-xs">
                  Select a registered customer to auto-populate their profile.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-6 py-4">
                <div className="space-y-3">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">1. Identify Customer</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input 
                      placeholder="Search society members..." 
                      className="pl-10 bg-background border-white/10 h-11"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                    />
                  </div>
                  {customerSearch && (
                    <Card className="absolute z-50 w-full max-w-[450px] mt-1 bg-popover border-white/10 shadow-2xl overflow-hidden">
                      <div className="max-h-[200px] overflow-y-auto divide-y divide-white/5">
                        {filteredCustomers?.length ? filteredCustomers.map(c => (
                          <button 
                            key={c.id} 
                            className="w-full p-3 text-left hover:bg-white/5 transition-colors flex items-center justify-between group"
                            onClick={() => handleSelectCustomer(c)}
                          >
                            <div className="flex items-center gap-3">
                              <UserCircle className="size-5 text-primary opacity-50" />
                              <div className="flex flex-col">
                                <span className="text-xs font-bold text-white">{c.firstName} {c.lastName}</span>
                                <span className="text-[10px] text-muted-foreground">{c.email}</span>
                              </div>
                            </div>
                            <Check className="size-4 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
                          </button>
                        )) : (
                          <div className="p-4 text-center text-xs text-muted-foreground italic">No members found</div>
                        )}
                      </div>
                    </Card>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase text-muted-foreground">Author Name</Label>
                    <Input value={formData.author} onChange={(e) => setFormData({...formData, author: e.target.value})} className="bg-background border-white/10 h-10 text-xs font-bold" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-bold uppercase text-muted-foreground">Designation/Role</Label>
                    <Input value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})} className="bg-background border-white/10 h-10 text-xs" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase text-muted-foreground">Location</Label>
                  <Input value={formData.location} onChange={(e) => setFormData({...formData, location: e.target.value})} className="bg-background border-white/10 h-10 text-xs" />
                </div>

                <div className="space-y-2">
                  <Label className="text-[10px] font-bold uppercase text-muted-foreground">2. Artisanal Quote</Label>
                  <Textarea 
                    value={formData.quote} 
                    onChange={(e) => setFormData({...formData, quote: e.target.value})} 
                    placeholder="Describe their experience with our craft..."
                    className="bg-background border-white/10 min-h-[120px] text-xs italic"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleAdd} className="bg-primary text-black font-bold w-full h-12 uppercase tracking-widest text-xs">Publish Reflection</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="border-white/5 bg-card shadow-2xl overflow-hidden">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center p-32 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing society reflections...</p>
              </div>
            ) : testimonials && testimonials.length > 0 ? (
              <Table>
                <TableHeader className="bg-white/[0.03]">
                  <TableRow className="border-white/5">
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground px-6 py-5">Society Member</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground">Artisanal Narrative</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground">Provenance</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase text-muted-foreground px-6">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testimonials.map((t) => (
                    <TableRow key={t.id} className="border-white/5 hover:bg-white/[0.01] transition-colors group">
                      <TableCell className="px-6">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs uppercase">
                            {t.author[0]}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-white uppercase tracking-tight">{t.author}</span>
                            <span className="text-[10px] text-primary font-bold uppercase tracking-tighter opacity-70">{t.role}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-muted-foreground italic max-w-[400px] line-clamp-2">
                          "{t.quote}"
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                          <MapPin className="size-3 text-primary opacity-50" />
                          {t.location}
                        </div>
                      </TableCell>
                      <TableCell className="text-right px-6">
                        <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button size="icon" variant="ghost" className="size-8 text-primary hover:bg-primary/10" onClick={() => setEditingTestimonial(t)}>
                            <Edit2 className="size-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="size-8 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(t.id)}>
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ) : (
              <div className="p-32 text-center space-y-6">
                <div className="size-20 rounded-full bg-secondary/50 flex items-center justify-center mx-auto">
                  <Quote className="size-10 text-muted-foreground opacity-10" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-bold uppercase tracking-widest text-white">No Reflections Managed</p>
                  <p className="text-xs text-muted-foreground">Start adding feedback to showcase your boutique's impact.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingTestimonial} onOpenChange={(open) => !open && setEditingTestimonial(null)}>
        <DialogContent className="bg-card border-white/10 text-white shadow-2xl">
          <DialogHeader>
            <DialogTitle className="font-headline text-white">Edit Reflection</DialogTitle>
          </DialogHeader>
          {editingTestimonial && (
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label className="text-[10px] font-bold uppercase text-muted-foreground">Customer Name</Label>
                <Input value={editingTestimonial.author} onChange={(e) => setEditingTestimonial({...editingTestimonial, author: e.target.value})} className="bg-background border-white/10" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label className="text-[10px] font-bold uppercase text-muted-foreground">Role</Label>
                  <Input value={editingTestimonial.role} onChange={(e) => setEditingTestimonial({...editingTestimonial, role: e.target.value})} className="bg-background border-white/10" />
                </div>
                <div className="grid gap-2">
                  <Label className="text-[10px] font-bold uppercase text-muted-foreground">Location</Label>
                  <Input value={editingTestimonial.location} onChange={(e) => setEditingTestimonial({...editingTestimonial, location: e.target.value})} className="bg-background border-white/10" />
                </div>
              </div>
              <div className="grid gap-2">
                <Label className="text-[10px] font-bold uppercase text-muted-foreground">Reflection Content</Label>
                <Textarea value={editingTestimonial.quote} onChange={(e) => setEditingTestimonial({...editingTestimonial, quote: e.target.value})} className="bg-background border-white/10 min-h-[120px] text-xs italic" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={handleUpdate} className="bg-primary text-black font-bold w-full h-11 uppercase tracking-widest text-xs">Update Reflection</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}

import { MapPin } from 'lucide-react';
