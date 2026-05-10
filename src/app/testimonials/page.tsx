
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
  User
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
    author: '',
    location: 'Lipa City',
    quote: ''
  });

  // Role check for management permissions
  const staffDocRef = useMemoFirebase(() => {
    const email = user?.email?.toLowerCase();
    return email ? doc(db, 'staffMembers', email) : null;
  }, [db, user?.email]);
  const { data: staffProfile } = useDoc<StaffMember>(staffDocRef);

  const isAdmin = staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager' || user?.email === 'admin@hadrico.ph';

  // Fetch Testimonials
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
            <p className="text-sm text-muted-foreground">Manage feedback published on the boutique landing page.</p>
          </div>
          
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-primary text-black font-bold uppercase text-[10px] tracking-widest px-6 h-11">
                <Plus className="size-4" /> New Reflection
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[500px] bg-card border-white/10 text-white">
              <DialogHeader>
                <DialogTitle className="text-white font-headline">Add Client Reflection</DialogTitle>
                <DialogDescription className="text-muted-foreground text-xs">
                  Create a new testimonial to showcase on your public catalog.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-6 py-4">
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Client Name</Label>
                  <Input 
                    value={formData.author} 
                    onChange={(e) => setFormData({...formData, author: e.target.value})} 
                    className="bg-background border-white/10" 
                    placeholder="e.g. Maria Clara"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Location</Label>
                  <Input 
                    value={formData.location} 
                    onChange={(e) => setFormData({...formData, location: e.target.value})} 
                    className="bg-background border-white/10" 
                    placeholder="e.g. Lipa City"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-white text-[10px] font-bold uppercase tracking-widest">Reflection Narrative</Label>
                  <Textarea 
                    value={formData.quote} 
                    onChange={(e) => setFormData({...formData, quote: e.target.value})} 
                    placeholder="Type the client's experience or feedback..."
                    className="bg-background border-white/10 min-h-[120px] text-xs italic leading-relaxed"
                  />
                </div>
              </div>
              <DialogFooter>
                <Button onClick={handleAdd} className="bg-primary text-black font-bold w-full h-12 uppercase tracking-widest text-xs shadow-lg">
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
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing reflections...</p>
              </div>
            ) : testimonials && testimonials.length > 0 ? (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 bg-white/[0.03]">
                    <TableHead className="text-[10px] font-bold uppercase text-muted-foreground px-6 py-5">Client</TableHead>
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
                          <span className="text-sm font-bold text-white uppercase tracking-tight">{t.author || 'Unknown Client'}</span>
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
                  <p className="text-xs text-muted-foreground">Publish client feedback to feature it on the boutique landing page.</p>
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
              Updating the reflection for {editingTestimonial?.author}.
            </DialogDescription>
          </DialogHeader>
          {editingTestimonial && (
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase text-muted-foreground">Author</Label>
                <Input 
                  value={editingTestimonial.author} 
                  onChange={(e) => setEditingTestimonial({...editingTestimonial, author: e.target.value})} 
                  className="bg-background border-white/10"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-bold uppercase text-muted-foreground">Revised Narrative</Label>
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
