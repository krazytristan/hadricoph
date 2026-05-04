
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
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogFooter, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from '@/components/ui/dialog';
import { 
  Quote, 
  Plus, 
  Trash2, 
  Edit2, 
  Loader2, 
  MapPin, 
  UserCircle,
  MessageSquare
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Testimonial, StaffMember } from '../types';

export default function TestimonialsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<Testimonial | null>(null);

  const [formData, setFormData] = useState({
    quote: '',
    author: '',
    location: '',
    role: ''
  });

  const staffDocRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager' || user?.email === 'admin@hadrico.ph';

  const testimonialsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'testimonials');
  }, [db, user]);
  
  const { data: testimonials, isLoading } = useCollection<Testimonial>(testimonialsQuery);

  const handleAdd = () => {
    if (!formData.quote || !formData.author) {
      toast({ variant: "destructive", title: "Missing Info", description: "Quote and Author are required." });
      return;
    }
    const colRef = collection(db, 'testimonials');
    addDocumentNonBlocking(colRef, {
      ...formData,
      createdAt: new Date().toISOString()
    });
    toast({ title: "Feedback Added", description: "Testimonial published to landing page." });
    setIsAdding(false);
    setFormData({ quote: '', author: '', location: '', role: '' });
  };

  const handleUpdate = () => {
    if (!editingTestimonial) return;
    const docRef = doc(db, 'testimonials', editingTestimonial.id);
    updateDocumentNonBlocking(docRef, editingTestimonial);
    toast({ title: "Feedback Updated", description: "Changes saved successfully." });
    setEditingTestimonial(null);
  };

  const handleDelete = (id: string) => {
    if (!confirm('Are you sure you want to remove this client reflection?')) return;
    const docRef = doc(db, 'testimonials', id);
    deleteDocumentNonBlocking(docRef);
    toast({ title: "Feedback Removed", description: "Testimonial deleted from database." });
  };

  if (!isAdmin && !isLoading) {
    return (
      <Shell>
        <div className="h-[60vh] flex items-center justify-center">
          <p className="text-muted-foreground font-bold uppercase tracking-widest">Access Restricted</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white uppercase">Client Reflections</h1>
            <p className="text-sm text-muted-foreground">Manage real customer feedback displayed on the landing page.</p>
          </div>
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-primary text-black font-bold">
                <Plus className="size-4" /> Add Reflection
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-white/10 text-white">
              <DialogHeader>
                <DialogTitle>Add New Reflection</DialogTitle>
                <DialogDescription className="text-muted-foreground">Share an authentic quote from a HadriCo Luxe patron.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="author">Customer Name</Label>
                  <Input id="author" value={formData.author} onChange={(e) => setFormData({...formData, author: e.target.value})} className="bg-background border-white/10" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="role">Role / Title</Label>
                    <Input id="role" placeholder="e.g. Architect" value={formData.role} onChange={(e) => setFormData({...formData, role: e.target.value})} className="bg-background border-white/10" />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="location">Location</Label>
                    <Input id="location" placeholder="e.g. Lipa City" value={formData.location} onChange={(e) => setFormData({...formData, location: e.target.value})} className="bg-background border-white/10" />
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="quote">Client Quote</Label>
                  <Textarea id="quote" value={formData.quote} onChange={(e) => setFormData({...formData, quote: e.target.value})} className="bg-background border-white/10 min-h-[100px]" />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleAdd} className="bg-primary text-black font-bold w-full">Publish Feedback</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="border-white/5 bg-card overflow-hidden">
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center p-24 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing reflections...</p>
              </div>
            ) : testimonials && testimonials.length > 0 ? (
              <Table>
                <TableHeader className="bg-white/5">
                  <TableRow className="border-white/5">
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground">Author</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground">Quote Snippet</TableHead>
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground">Location</TableHead>
                    <TableHead className="text-right text-[10px] font-bold uppercase text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testimonials.map((t) => (
                    <TableRow key={t.id} className="border-white/5 hover:bg-white/[0.02]">
                      <TableCell className="font-bold text-white">
                        <div className="flex flex-col">
                          <span>{t.author}</span>
                          <span className="text-[10px] text-primary uppercase font-bold tracking-tighter opacity-70">{t.role}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground italic">
                        "{t.quote.substring(0, 60)}..."
                      </TableCell>
                      <TableCell className="text-[10px] font-bold text-muted-foreground uppercase">{t.location}</TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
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
              <div className="p-24 text-center space-y-4">
                <MessageSquare className="size-12 mx-auto text-muted-foreground opacity-10" />
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground opacity-40">No reflections managed yet.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingTestimonial} onOpenChange={(open) => !open && setEditingTestimonial(null)}>
        <DialogContent className="bg-card border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Edit Reflection</DialogTitle>
          </DialogHeader>
          {editingTestimonial && (
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label>Customer Name</Label>
                <Input value={editingTestimonial.author} onChange={(e) => setEditingTestimonial({...editingTestimonial, author: e.target.value})} className="bg-background border-white/10" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label>Role</Label>
                  <Input value={editingTestimonial.role} onChange={(e) => setEditingTestimonial({...editingTestimonial, role: e.target.value})} className="bg-background border-white/10" />
                </div>
                <div className="grid gap-2">
                  <Label>Location</Label>
                  <Input value={editingTestimonial.location} onChange={(e) => setEditingTestimonial({...editingTestimonial, location: e.target.value})} className="bg-background border-white/10" />
                </div>
              </div>
              <div className="grid gap-2">
                <Label>Quote</Label>
                <Textarea value={editingTestimonial.quote} onChange={(e) => setEditingTestimonial({...editingTestimonial, quote: e.target.value})} className="bg-background border-white/10 min-h-[100px]" />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={handleUpdate} className="bg-primary text-black font-bold w-full">Save Changes</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
