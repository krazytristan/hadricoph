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
import { Card, CardContent } from '@/components/ui/card';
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
  MapPin,
  User,
  Sparkles
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { Testimonial, StaffMember } from '../types';
import { cn } from '@/lib/utils';

export default function TestimonialsPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [isAdding, setIsAdding] = useState(false);
  const [editingTestimonial, setEditingTestimonial] = useState<Testimonial | null>(null);
  
  const [formData, setFormData] = useState({
    author: '',
    location: 'Lipa City',
    quote: ''
  });

  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager' || user?.email === 'admin@hadrico.ph';

  const testimonialsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'testimonials');
  }, [db, user]);
  const { data: testimonials, isLoading } = useCollection<Testimonial>(testimonialsQuery);

  const handleAdd = () => {
    if (!formData.author.trim() || !formData.quote.trim()) {
      toast({ variant: "destructive", title: "Missing Information", description: "Please provide both the author and the reflection narrative." });
      return;
    }

    const colRef = collection(db, 'testimonials');
    addDocumentNonBlocking(colRef, {
      ...formData,
      role: 'Verified Client',
      createdAt: new Date().toISOString()
    });

    toast({ title: "Reflection Published", description: "The feedback is now live on the landing page." });
    setIsAdding(false);
    setFormData({ author: '', location: 'Lipa City', quote: '' });
  };

  const handleUpdate = () => {
    if (!editingTestimonial || !editingTestimonial.id) return;
    const docRef = doc(db, 'testimonials', editingTestimonial.id);
    updateDocumentNonBlocking(docRef, {
      ...editingTestimonial,
      author: editingTestimonial.author.trim(),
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

  return (
    <Shell>
      <div className="space-y-6 h-full flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tight flex items-center gap-3">
              <Sparkles className="size-6 text-primary" /> Client Reflections
            </h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">Manage feedback published on the public landing page</p>
          </div>
          
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-black text-white hover:bg-primary hover:text-black rounded-xl px-8 h-11 font-bold uppercase text-[9px] tracking-widest shadow-xl transition-all">
                <Plus className="size-3.5" /> New Provision
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] bg-white p-10 rounded-none border-none shadow-3xl">
              <DialogHeader>
                <DialogTitle className="uppercase font-bold tracking-[0.2em] text-xl border-b border-black pb-8">Add Reflection</DialogTitle>
                <DialogDescription className="sr-only">New testimonial details</DialogDescription>
              </DialogHeader>
              <div className="space-y-8 py-8">
                <div className="space-y-2">
                  <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Client Identity</Label>
                  <Input 
                    value={formData.author} 
                    onChange={(e) => setFormData({...formData, author: e.target.value})} 
                    className="h-12 bg-muted/20 border-none rounded-none text-xs" 
                    placeholder="e.g. Maria Clara"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Location Context</Label>
                  <Input 
                    value={formData.location} 
                    onChange={(e) => setFormData({...formData, location: e.target.value})} 
                    className="h-12 bg-muted/20 border-none rounded-none text-xs" 
                    placeholder="e.g. Lipa City"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Reflection Narrative</Label>
                  <Textarea 
                    value={formData.quote} 
                    onChange={(e) => setFormData({...formData, quote: e.target.value})} 
                    placeholder="Type the client's experience or feedback..."
                    className="bg-muted/20 border-none rounded-none min-h-[120px] text-xs italic leading-relaxed"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleAdd} className="bg-black text-white font-bold w-full h-16 rounded-none shadow-2xl tracking-[0.2em] hover:bg-primary hover:text-black transition-all text-[11px] uppercase">
                  Publish to Landing Page
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="rounded-xl shadow-sm overflow-hidden border bg-white flex-1 flex flex-col">
          <div className="flex-1 overflow-x-auto">
            {isLoading ? (
              <div className="h-64 flex flex-col items-center justify-center gap-4">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Database...</p>
              </div>
            ) : !testimonials || testimonials.length === 0 ? (
              <div className="h-64 flex flex-col items-center justify-center gap-6 text-muted-foreground opacity-20">
                <Quote className="size-16" />
                <p className="text-[10px] font-bold uppercase tracking-[0.3em]">No reflections detected</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/10 sticky top-0 z-10">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-8 py-5 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Client Identity</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Reflection Narrative</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Location</TableHead>
                    <TableHead className="text-right px-8 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testimonials.map((t) => (
                    <TableRow key={t.id} className="hover:bg-muted/5 transition-colors group border-b last:border-0">
                      <TableCell className="px-8 py-6">
                        <div className="flex items-center gap-4">
                          <div className="size-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-xs uppercase shadow-inner border border-primary/20 shrink-0">
                            {t.author ? t.author[0] : <User className="size-4" />}
                          </div>
                          <span className="font-bold text-[11px] text-black uppercase tracking-tight">{t.author || 'Unknown Client'}</span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-md">
                        <p className="text-[10px] text-muted-foreground italic leading-relaxed line-clamp-2">
                          "{t.quote}"
                        </p>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2 text-[9px] font-bold text-black uppercase tracking-widest">
                          <MapPin className="size-3 text-primary opacity-50" />
                          {t.location || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right px-8">
                        <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="size-9 rounded-full text-black hover:bg-muted" 
                            onClick={() => setEditingTestimonial(t)}
                          >
                            <Edit2 className="size-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="size-9 rounded-full text-destructive hover:bg-destructive/10" 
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
            )}
          </div>
        </Card>
      </div>

      {/* Edit Dialog */}
      <Dialog open={!!editingTestimonial} onOpenChange={(open) => !open && setEditingTestimonial(null)}>
        <DialogContent className="sm:max-w-[500px] bg-white p-10 rounded-none border-none shadow-3xl">
          <DialogHeader>
            <DialogTitle className="uppercase font-bold tracking-[0.2em] text-xl border-b border-black pb-8">Edit Record</DialogTitle>
          </DialogHeader>
          {editingTestimonial && (
            <div className="space-y-8 py-8">
              <div className="space-y-2">
                <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Client Label</Label>
                <Input 
                  value={editingTestimonial.author} 
                  onChange={(e) => setEditingTestimonial({...editingTestimonial, author: e.target.value})} 
                  className="h-12 bg-muted/20 border-none rounded-none text-xs" 
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[9px] font-bold uppercase tracking-widest opacity-40">Revised Narrative</Label>
                <Textarea 
                  value={editingTestimonial.quote} 
                  onChange={(e) => setEditingTestimonial({...editingTestimonial, quote: e.target.value})} 
                  className="bg-muted/20 border-none rounded-none min-h-[120px] text-xs italic leading-relaxed" 
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button 
              onClick={handleUpdate} 
              className="bg-black text-white font-bold w-full h-16 rounded-none shadow-2xl tracking-[0.2em] hover:bg-primary hover:text-black transition-all text-[11px] uppercase"
            >
              Synchronize Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Shell>
  );
}
