"use client";

import React, { useState, useMemo } from 'react';
import { Shell } from '@/components/layout/Shell';
import { useCollection, useFirestore, useMemoFirebase, useUser, useDoc } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking } from '@/firebase/non-blocking-updates';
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
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { UserPlus, Shield, Loader2, Search, Edit2, Trash2, Mail, KeyRound, ShieldAlert, Lock, UserCircle } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { StaffMember, UserRole } from '../types';
import { cn } from '@/lib/utils';

export default function StaffRegistryPage() {
  const db = useFirestore();
  const { user } = useUser();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<StaffMember | null>(null);

  const [newStaff, setNewStaff] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'Sales Associate' as UserRole,
  });

  const currentUserRef = useMemoFirebase(() => {
    return user?.email ? doc(db, 'staffMembers', user.email.toLowerCase()) : null;
  }, [db, user?.email]);
  const { data: staffProfile, isLoading: isProfileLoading } = useDoc<StaffMember>(currentUserRef);

  const isAdmin = useMemo(() => {
    const email = user?.email?.toLowerCase();
    return email === 'admin@hadrico.ph' || staffProfile?.role === 'Admin' || staffProfile?.role === 'Manager';
  }, [user?.email, staffProfile?.role]);

  const staffQuery = useMemoFirebase(() => {
    if (!user) return null;
    return collection(db, 'staffMembers');
  }, [db, user]);
  
  const { data: staff, isLoading } = useCollection<StaffMember>(staffQuery);

  const filteredStaff = staff?.filter(s => 
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddStaff = () => {
    if (!newStaff.firstName || !newStaff.lastName || !newStaff.email) {
      toast({ variant: "destructive", title: "Error", description: "All identity fields are required." });
      return;
    }
    const emailKey = newStaff.email.toLowerCase().trim();
    const staffRef = doc(db, 'staffMembers', emailKey);
    
    setDocumentNonBlocking(staffRef, {
      id: emailKey,
      firstName: newStaff.firstName,
      lastName: newStaff.lastName,
      email: emailKey,
      role: newStaff.role,
      status: 'Active',
      requiresPasswordReset: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    toast({ title: "Account Created", description: `Authorized ${newStaff.firstName}. Temporary key: password123` });
    setNewStaff({ firstName: '', lastName: '', email: '', role: 'Sales Associate' });
    setIsAdding(false);
  };

  const handleUpdateStaff = () => {
    if (!editingStaff) return;
    const staffRef = doc(db, 'staffMembers', editingStaff.id);
    setDocumentNonBlocking(staffRef, { ...editingStaff, updatedAt: new Date().toISOString() }, { merge: true });
    toast({ title: "Profile Updated", description: "Record synchronized." });
    setEditingStaff(null);
  };

  const handleDeleteStaff = () => {
    if (!staffToDelete) return;
    if (staffToDelete.email === 'admin@hadrico.ph') {
      toast({ variant: "destructive", title: "Action Denied", description: "System Administrator cannot be removed." });
      setStaffToDelete(null);
      return;
    }
    deleteDocumentNonBlocking(doc(db, 'staffMembers', staffToDelete.id));
    toast({ title: "Authority Revoked", description: "Profile removed from registry." });
    setStaffToDelete(null);
  };

  if (!isProfileLoading && !isAdmin) {
    return (
      <Shell>
        <div className="h-full flex flex-col items-center justify-center gap-6 text-center pt-48">
          <Lock className="size-12 text-muted-foreground opacity-20" />
          <div className="space-y-2">
            <h1 className="text-xl font-bold uppercase tracking-tight">Access Restricted</h1>
            <p className="text-muted-foreground text-sm max-w-sm">Administrative privileges are required to manage the staff registry.</p>
          </div>
          <Button asChild variant="outline" className="rounded-full uppercase text-[10px] font-bold"><a href="/dashboard">Back to Terminal</a></Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold uppercase tracking-tight">Staff Registry</h1>
            <p className="text-[10px] text-muted-foreground font-bold uppercase tracking-widest opacity-60">Authorized Personnel & Authority Records</p>
          </div>
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="bg-black text-white hover:bg-primary hover:text-black rounded-xl px-8 h-11 font-bold uppercase text-[10px] tracking-widest shadow-xl transition-all">
                <UserPlus className="size-4 mr-2" /> New Authorization
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md bg-white p-10 rounded-none border-none shadow-2xl">
              <DialogHeader>
                <DialogTitle className="uppercase font-bold tracking-[0.2em] text-lg border-b border-black pb-6">Authorize Staff</DialogTitle>
                <DialogDescription className="sr-only">Input staff details</DialogDescription>
              </DialogHeader>
              <div className="space-y-6 py-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1"><Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">First Name</Label><Input value={newStaff.firstName} onChange={(e) => setNewStaff({...newStaff, firstName: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                  <div className="space-y-1"><Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">Last Name</Label><Input value={newStaff.lastName} onChange={(e) => setNewStaff({...newStaff, lastName: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                </div>
                <div className="space-y-1"><Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">Professional Email</Label><Input value={newStaff.email} onChange={(e) => setNewStaff({...newStaff, email: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" placeholder="name@hadrico.ph" /></div>
                <div className="space-y-1">
                  <Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">System Role</Label>
                  <Select value={newStaff.role} onValueChange={(val: UserRole) => setNewStaff({...newStaff, role: val})}>
                    <SelectTrigger className="h-12 bg-muted/20 border-none rounded-none"><SelectValue /></SelectTrigger>
                    <SelectContent className="rounded-none"><SelectItem value="Admin">Admin</SelectItem><SelectItem value="Manager">Manager</SelectItem><SelectItem value="Sales Associate">Sales Associate</SelectItem></SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter><Button onClick={handleAddStaff} className="w-full bg-black text-white font-bold h-16 uppercase text-[11px] tracking-widest rounded-none hover:bg-primary hover:text-black transition-all">Confirm Entry</Button></DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Card className="rounded-xl border shadow-sm overflow-hidden bg-white">
          <CardHeader className="p-8 border-b bg-muted/5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-96">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-muted-foreground/30" />
              <Input placeholder="SEARCH REGISTRY..." className="pl-12 h-11 bg-muted/20 border-none rounded-xl text-[10px] font-bold uppercase tracking-widest focus-visible:ring-primary/20" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
            </div>
            <Badge variant="outline" className="rounded-full px-4 h-7 text-[8px] font-bold uppercase tracking-widest border-primary/20 bg-primary/5 text-primary">{staff?.length || 0} Registered Staff</Badge>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            {isLoading ? (
              <div className="py-32 text-center flex flex-col items-center gap-4"><Loader2 className="size-8 animate-spin text-primary" /><p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing Roster...</p></div>
            ) : (
              <Table>
                <TableHeader className="bg-muted/10 sticky top-0 z-10">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="px-8 py-5 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Staff Identity</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">System Role</TableHead>
                    <TableHead className="text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Status</TableHead>
                    <TableHead className="text-right px-8 text-[9px] uppercase font-bold text-muted-foreground tracking-widest">Management</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStaff?.map((member) => (
                    <TableRow key={member.id} className="hover:bg-muted/5 transition-colors group border-b last:border-0">
                      <TableCell className="px-8 py-5">
                        <div className="flex items-center gap-4">
                          <div className="size-10 rounded-full bg-muted flex items-center justify-center text-muted-foreground/50 border border-border shrink-0">
                            {member.firstName?.[0] || <UserCircle className="size-5" />}
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-bold text-xs uppercase tracking-tight text-black">{member.firstName} {member.lastName}</span>
                            <span className="text-[9px] text-muted-foreground font-bold lowercase opacity-60">{member.email}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className="rounded-full font-bold text-[8px] uppercase tracking-widest px-3 h-6 bg-muted/50 text-black border-none">
                          {member.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={cn("size-1.5 rounded-full", member.status === 'Active' ? 'bg-emerald-500' : 'bg-destructive')} />
                          <span className="text-[9px] font-bold uppercase text-black">{member.status}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right px-8">
                        <div className="flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-all">
                          <Button variant="ghost" size="icon" className="size-9 rounded-full text-black hover:bg-muted" onClick={() => setEditingStaff(member)}><Edit2 className="size-4" /></Button>
                          <Button 
                            variant="ghost" size="icon" 
                            className={cn("size-9 rounded-full", member.email === 'admin@hadrico.ph' ? "text-muted-foreground opacity-20" : "text-destructive hover:bg-destructive/10")}
                            disabled={member.email === 'admin@hadrico.ph'}
                            onClick={() => setStaffToDelete(member)}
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
          </CardContent>
        </Card>
      </div>

      {/* Edit Modal */}
      <Dialog open={!!editingStaff} onOpenChange={(o) => !o && setEditingStaff(null)}>
        <DialogContent className="sm:max-w-md bg-white p-10 rounded-none border-none shadow-3xl">
          <DialogHeader><DialogTitle className="uppercase font-bold tracking-[0.2em] text-lg border-b border-black pb-6">Modify Access</DialogTitle></DialogHeader>
          {editingStaff && (
            <div className="space-y-6 py-6">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1"><Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">First Name</Label><Input value={editingStaff.firstName} onChange={(e) => setEditingStaff({...editingStaff, firstName: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
                <div className="space-y-1"><Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">Last Name</Label><Input value={editingStaff.lastName} onChange={(e) => setEditingStaff({...editingStaff, lastName: e.target.value})} className="h-12 bg-muted/20 border-none rounded-none text-xs" /></div>
              </div>
              <div className="space-y-1">
                <Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">System Role</Label>
                <Select value={editingStaff.role} onValueChange={(val: UserRole) => setEditingStaff({...editingStaff, role: val})}>
                  <SelectTrigger className="h-12 bg-muted/20 border-none rounded-none"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-none"><SelectItem value="Admin">Admin</SelectItem><SelectItem value="Manager">Manager</SelectItem><SelectItem value="Sales Associate">Sales Associate</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-[9px] uppercase font-bold text-muted-foreground opacity-40">Status</Label>
                <Select value={editingStaff.status} onValueChange={(val: 'Active' | 'Inactive') => setEditingStaff({...editingStaff, status: val})}>
                  <SelectTrigger className="h-12 bg-muted/20 border-none rounded-none"><SelectValue /></SelectTrigger>
                  <SelectContent className="rounded-none"><SelectItem value="Active">Active</SelectItem><SelectItem value="Inactive">Inactive</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter><Button onClick={handleUpdateStaff} className="w-full bg-black text-white font-bold h-16 uppercase text-[11px] tracking-widest rounded-none hover:bg-primary hover:text-black transition-all">Synchronize Changes</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!staffToDelete} onOpenChange={(o) => !o && setStaffToDelete(null)}>
        <AlertDialogContent className="bg-white rounded-none border-none p-10 shadow-3xl">
          <AlertDialogHeader>
            <div className="size-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-4"><ShieldAlert className="size-6" /></div>
            <AlertDialogTitle className="uppercase font-bold tracking-tight text-xl">Revoke Access?</AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground leading-relaxed italic">Confirm permanent removal of <b>{staffToDelete?.firstName} {staffToDelete?.lastName}</b> from the studio registry. This cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="mt-8 gap-4">
            <AlertDialogCancel className="rounded-none h-12 border-muted-foreground/20 text-[10px] uppercase font-bold tracking-widest flex-1">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteStaff} className="rounded-none h-12 bg-destructive text-white hover:bg-destructive/90 text-[10px] uppercase font-bold tracking-widest flex-1">Confirm Removal</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Shell>
  );
}
