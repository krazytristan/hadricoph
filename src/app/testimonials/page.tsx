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
  Quote, 
  Plus, 
  Trash2, 
  Edit2, 
  Loader2, 
  MessageSquare,
  UserCircle,
  Search,
  Check,
  X,
  MapPin,
  User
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
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [quote, setQuote] = useState('');

  // Role check for management permissions
  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager' || user?.email === 'admin@hadrico.ph';

  // Fetch Testimonials for the management table
  const testimonialsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'testimonials');
  }, [db, user]);
  const { data: testimonials, isLoading } = useCollection<Testimonial>(testimonialsQuery);

  // Fetch Customers for identity linking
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
    setSelectedCustomer(customer);
    setCustomerSearch('');
  };

  const handleAdd = () => {
    if (!selectedCustomer) {
      toast({ variant: "destructive", title: "Member Required", description: "Please identify the customer first." });
      return;
    }
    if (!quote.trim()) {
      toast({ variant: "destructive", title: "Feedback Missing", description: "Please type the client's reflection." });
      return;
    }

    const colRef = collection(db, 'testimonials');
    addDocumentNonBlocking(colRef, {
      quote: quote.trim(),
      author: `${selectedCustomer.firstName} ${selectedCustomer.lastName}`,
      location: selectedCustomer.address || 'Lipa City',
      role: 'Premium Society Member',
      customerId: selectedCustomer.id,
      createdAt: new Date().toISOString()
    });

    toast({ title: "Feedback Published", description: "The reflection is now live on the landing page." });
    setIsAdding(false);
    setSelectedCustomer(null);
    setQuote('');
  };

  const handleUpdate = () => {
    if (!editingTestimonial || !editingTestimonial.id) return;
    const docRef = doc(db, 'testimonials', editingTestimonial.id);
    updateDocumentNonBlocking(docRef, {
      ...editingTestimonial,
      quote: editingTestimonial.quote.trim()
    });
    toast({ title: "Changes Saved", description: "Reflection narrative updated." });
    setEditingTestimonial(null);
  };

  const handleDelete = (testimonialId: string) => {
    if (!testimonialId) return;
    if (!confirm('Are you sure you want to permanently remove this client reflection?')) return;
    
    const docRef = doc(db, 'testimonials', testimonialId);
    deleteDocumentNonBlocking(docRef);
    toast({ title: "Removed", description: "Testimonial deleted from landing page." });
  };

  if (!isAdmin && !isLoading && staffProfile) {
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
            <p className="text-sm text-muted-foreground">Manage feedback from your registered society members.</p>
          </div>
          
          <Dialog open={isAdding} onOpenChange={(open) => {
            setIsAdding(open);
            if (!open) { setSelectedCustomer(null); setQuote(''); setCustomerSearch(''); }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-primary text-black font-bold uppercase text-[10px] tracking-widest px-6 h-11">
                <Plus className="size-4" /> New Reflection
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] bg-card border-white/10 text-white">
              <DialogHeader>
                <DialogTitle className="text-white font-headline">Add Society Reflection</DialogTitle>
                <DialogDescription className="text-muted-foreground text-xs">
                  Link this feedback to a registered customer. Details will be pulled from their profile.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-6 py-4">
                {!selectedCustomer ? (
                  <div className="space-y-3">
                    <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Identify Member</Label>
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                      <Input 
                        placeholder="Search by name or email..." 
                        className="pl-10 bg-background border-white/10 h-11"
                        value={customerSearch}
                        onChange={(e) => setCustomerSearch(e.target.value)}
                      />
                    </div>
                    {customerSearch && (
                      <div className="relative">
                        <Card className="absolute z-50 w-full bg-popover border-white/10 shadow-2xl overflow-hidden mt-1">
                          <div className="max-h-[200px] overflow-y-auto divide-y divide-white/5">
                            {filteredCustomers?.length ? filteredCustomers.map(c => (
                              <button 
                                key={c.id} 
                                className="w-full p-3 text-left hover:bg-white/5 transition-colors flex items-center justify-between group"
                                onClick={() => handleSelectCustomer(c)}
                              >
                                <div className="flex items-center gap-3">
                                  <UserCircle className="size-5 text-primary opacity-50" />
                                  <div className="flex flex-col text-left">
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
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Selected Member</Label>
                    <div className="flex items-center justify-between p-4 bg-primary/5 border border-primary/20 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className="size-10 rounded-full bg-primary flex items-center justify-center text-black font-bold">
                          {selectedCustomer.firstName[0]}
                        </div>
                        <div>
                          <p className="text-sm font-bold text-white">{selectedCustomer.firstName} {selectedCustomer.lastName}</p>
                          <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-tighter">
                            {selectedCustomer.address || 'Lipa City Society'}
                          </p>
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="size-8 text-muted-foreground hover:text-white" onClick={() => setSelectedCustomer(null)}>
                        <X className="size-4" />
                      </Button>
                    </div>
                  </div>
                )}

                <div className={cn("space-y-2", !selectedCustomer && "opacity-20 pointer-events-none")}>
                  <Label className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">Reflection Narrative</Label>
                  <Textarea 
                    value={quote} 
                    onChange={(e) => setQuote(e.target.value)} 
                    placeholder="Type the customer's experience or feedback..."
                    className="bg-background border-white/10 min-h-[120px] text-xs italic leading-relaxed"
                  />
                  <p className="text-[10px] text-muted-foreground/60 italic">This content will be featured exactly as typed on the public landing page.</p>
                </div>
              </div>
              <DialogFooter>
                <Button 
                  onClick={handleAdd} 
                  disabled={!selectedCustomer || !quote.trim()}
                  className="bg-primary text-black font-bold w-full h-12 uppercase tracking-widest text-xs shadow-lg"
                >
                  Publish to Landing Page
                </Button>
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
                <TableHeader>
                  <TableRow className="border-white/5 bg-white/[0.03]">
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground px-6 py-5">Society Member</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground">Reflection Narrative</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground">Location</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase text-muted-foreground px-6">Manage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testimonials.map((t) => (
                    <TableRow key={t.id} className="border-white/5 hover:bg-white/[0.01] transition-colors group">
                      <TableCell className="px-6">
                        <div className="flex items-center gap-3">
                          <div className="size-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs uppercase">
                            {t.author ? t.author[0] : 'U'}
                          </div>
                          <div className="flex flex-col">
                            <span className="text-sm font-bold text-white uppercase tracking-tight">{t.author || 'Unknown Member'}</span>
                            <span className="text-[10px] text-primary font-bold uppercase tracking-tighter opacity-70">Premium Society</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-muted-foreground italic max-w-[400px] line-clamp-2 leading-relaxed">
                          "{t.quote}"
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                          <MapPin className="size-3 text-primary opacity-50" />
                          {t.location || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right px-6">
                        <div className="flex justify-end gap-2">
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="size-8 text-primary hover:bg-primary/10" 
                            onClick={() => setEditingTestimonial(t)}
                          >
                            <Edit2 className="size-4" />
                          </Button>
                          <Button 
                            size="icon" 
                            variant="ghost" 
                            className="size-8 text-destructive hover:bg-destructive/10" 
                            onClick={() => handleDelete(t.id)}
                          >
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
                  <p className="text-sm font-bold uppercase tracking-widest text-white">No Reflections Found</p>
                  <p className="text-xs text-muted-foreground">Select a registered member to publish their feedback to the landing page.</p>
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
            <DialogTitle className="font-headline text-white uppercase tracking-tight">Edit Narrative</DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              Updating the reflection for {editingTestimonial?.author}. Member identity details are preserved.
            </DialogDescription>
          </DialogHeader>
          {editingTestimonial && (
            <div className="grid gap-4 py-4">
              <div className="flex items-center gap-3 p-3 bg-white/5 rounded-lg border border-white/5">
                <User className="size-4 text-primary" />
                <span className="text-xs font-bold uppercase tracking-widest text-white">{editingTestimonial.author}</span>
              </div>
              <div className="grid gap-2">
                <Label className="text-[10px] font-bold uppercase text-muted-foreground tracking-widest">Revised Narrative</Label>
                <Textarea 
                  value={editingTestimonial.quote} 
                  onChange={(e) => setEditingTestimonial({...editingTestimonial, quote: e.target.value})} 
                  className="bg-background border-white/10 min-h-[120px] text-xs italic leading-relaxed" 
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button 
              onClick={handleUpdate} 
              className="bg-primary text-black font-bold w-full h-11 uppercase tracking-widest text-xs shadow-lg"
            >
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
