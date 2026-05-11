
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
import { UserPlus, Shield, Loader2, Search, Edit2, Trash2, Mail, KeyRound, ShieldAlert, Lock } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { StaffMember, UserRole } from '../types';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function StaffManagementPage() {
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

  // Current user role check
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
      toast({
        variant: "destructive",
        title: "Validation Error",
        description: "Please fill in all identity fields.",
      });
      return;
    }

    if (!newStaff.email.includes('@')) {
      toast({ variant: "destructive", title: "Invalid Email", description: "Provide a valid professional email address." });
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

    toast({
      title: "Staff Profile Created",
      description: `Access authorized for ${newStaff.firstName}. Initial key: password123`,
    });
    
    setNewStaff({ firstName: '', lastName: '', email: '', role: 'Sales Associate' });
    setIsAdding(false);
  };

  const handleUpdateStaff = () => {
    if (!editingStaff) return;

    const staffRef = doc(db, 'staffMembers', editingStaff.id);
    setDocumentNonBlocking(staffRef, {
      ...editingStaff,
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    toast({
      title: "Profile Updated",
      description: `Changes for ${editingStaff.firstName} have been synchronized.`,
    });
    
    setEditingStaff(null);
  };

  const handleDeleteStaff = () => {
    if (!staffToDelete) return;

    if (staffToDelete.email === 'admin@hadrico.ph') {
      toast({ variant: "destructive", title: "Action Denied", description: "The System Administrator cannot be purged." });
      setStaffToDelete(null);
      return;
    }

    const staffRef = doc(db, 'staffMembers', staffToDelete.id);
    deleteDocumentNonBlocking(staffRef);

    toast({
      title: "Authority Revoked",
      description: `Staff profile for ${staffToDelete.firstName} has been removed.`,
    });

    setStaffToDelete(null);
  };

  if (!isProfileLoading && !isAdmin) {
    return (
      <Shell>
        <div className="h-[60vh] flex flex-col items-center justify-center gap-6 text-center">
          <div className="size-20 rounded-full bg-destructive/10 flex items-center justify-center text-destructive">
            <Lock className="size-10" />
          </div>
          <div className="space-y-2">
            <h1 className="text-2xl font-headline font-bold text-white uppercase">Access Restricted</h1>
            <p className="text-muted-foreground text-sm max-w-[400px]">Unauthorized session. Team management is restricted to administrative personnel.</p>
          </div>
          <Button asChild variant="outline" className="border-white/10 text-white rounded-full">
            <a href="/dashboard">Return to Terminal</a>
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-1">
            <h1 className="text-3xl font-headline font-bold text-white uppercase tracking-tighter">Team Management</h1>
            <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest opacity-60">Authorized Personnel & Permission Registry</p>
          </div>
          
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-primary text-black hover:bg-primary/90 rounded-full px-8 h-11 font-bold uppercase text-[10px] tracking-widest shadow-lg transition-all hover:scale-105">
                <UserPlus className="size-4" />
                Add Staff Profile
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[480px] bg-card border-white/10 p-8 rounded-3xl">
              <DialogHeader>
                <DialogTitle className="text-white font-headline uppercase text-xl">Authorize Staff</DialogTitle>
                <DialogDescription className="text-muted-foreground text-xs italic">
                  New personnel will use their email and the default key <b>password123</b> for their first session.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-6 py-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-white text-[10px] font-bold uppercase tracking-widest">First Name</Label>
                    <Input 
                      id="firstName" 
                      placeholder="Juan"
                      className="bg-background border-white/10 text-white rounded-xl h-12"
                      value={newStaff.firstName}
                      onChange={(e) => setNewStaff({...newStaff, firstName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName" className="text-white text-[10px] font-bold uppercase tracking-widest">Last Name</Label>
                    <Input 
                      id="lastName" 
                      placeholder="Dela Cruz"
                      className="bg-background border-white/10 text-white rounded-xl h-12"
                      value={newStaff.lastName}
                      onChange={(e) => setNewStaff({...newStaff, lastName: e.target.value})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-white text-[10px] font-bold uppercase tracking-widest">Studio Email (@hadrico.ph)</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input 
                      id="email" 
                      type="email"
                      placeholder="juan@hadrico.ph"
                      className="bg-background border-white/10 text-white pl-10 rounded-xl h-12"
                      value={newStaff.email}
                      onChange={(e) => setNewStaff({...newStaff, email: e.target.value})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role" className="text-white text-[10px] font-bold uppercase tracking-widest">System Permission</Label>
                  <Select 
                    value={newStaff.role} 
                    onValueChange={(val: UserRole) => setNewStaff({...newStaff, role: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10 text-white h-12 rounded-xl">
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      <SelectItem value="Admin">Admin (Full Control)</SelectItem>
                      <SelectItem value="Manager">Manager (Inventory & History)</SelectItem>
                      <SelectItem value="Sales Associate">Sales Associate (POS Terminal Only)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter className="flex-col sm:flex-row gap-3">
                <Button variant="ghost" className="text-muted-foreground hover:text-white order-2 sm:order-1 font-bold text-[10px] uppercase" onClick={() => setIsAdding(false)}>Cancel</Button>
                <Button onClick={handleAddStaff} className="bg-primary text-black font-bold text-[10px] uppercase tracking-widest h-12 px-8 rounded-full order-1 sm:order-2 shadow-xl">Confirm Authorization</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Alert className="bg-primary/5 border-primary/20 rounded-2xl p-6">
            <KeyRound className="size-5 text-primary" />
            <AlertTitle className="text-primary font-bold uppercase tracking-widest text-xs mb-2">Initial Session Key</AlertTitle>
            <AlertDescription className="text-muted-foreground text-[11px] leading-relaxed">
              Newly authorized staff use <b>password123</b> for their first login. The system will force a secret key update immediately upon entry.
            </AlertDescription>
          </Alert>

          <Alert className="bg-white/[0.02] border-white/10 rounded-2xl p-6">
            <Shield className="size-5 text-white opacity-60" />
            <AlertTitle className="text-white font-bold uppercase tracking-widest text-xs mb-2">Access Control Policy</AlertTitle>
            <AlertDescription className="text-muted-foreground text-[11px] leading-relaxed">
              Only profiles listed in the <b>Boutique Registry</b> can access management views. Updates to status or roles propagate in real-time.
            </AlertDescription>
          </Alert>
        </div>

        <Card className="border-white/5 bg-card/50 backdrop-blur-xl shadow-2xl rounded-[2rem] overflow-hidden">
          <CardHeader className="p-8 border-b border-white/5 bg-white/[0.02]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <CardTitle className="text-xl text-white font-headline uppercase tracking-tighter">Boutique Registry</CardTitle>
                <CardDescription className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-50">Authorized Personnel Database</CardDescription>
              </div>
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input 
                  placeholder="Search staff identity..." 
                  className="pl-10 bg-background border-white/10 text-white h-11 rounded-full"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center p-32 gap-4">
                <Loader2 className="size-10 animate-spin text-primary" />
                <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Syncing roster...</p>
              </div>
            ) : (
              <Table>
                <TableHeader className="bg-white/[0.03]">
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px] py-6 px-8">Staff Identity</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Professional Email</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">System Role</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Session Status</TableHead>
                    <TableHead className="text-right text-muted-foreground font-bold uppercase tracking-widest text-[10px] px-8">Management</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStaff?.map((member) => (
                    <TableRow key={member.id} className="border-white/5 hover:bg-white/[0.01] transition-colors group">
                      <TableCell className="font-bold text-white px-8">
                         <div className="flex flex-col">
                           <span className="uppercase tracking-tight text-sm">{member.firstName} {member.lastName}</span>
                           <span className="text-[8px] text-primary font-bold uppercase opacity-60">Studio Member</span>
                         </div>
                      </TableCell>
                      <TableCell className="text-muted-foreground font-medium text-xs">{member.email}</TableCell>
                      <TableCell>
                        <Badge variant={member.role === 'Admin' ? 'default' : 'secondary'} className={cn(
                          "rounded-md font-bold text-[9px] uppercase tracking-tighter px-2.5",
                          member.role === 'Admin' ? 'bg-primary text-black' : 'bg-white/5 text-white border-white/10'
                        )}>
                          {member.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={cn("size-1.5 rounded-full", member.status === 'Active' ? 'bg-emerald-500 animate-pulse' : 'bg-destructive')} />
                          <span className="text-[9px] font-bold text-white uppercase tracking-widest">{member.status}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right px-8">
                        <div className="flex justify-end gap-1 opacity-40 group-hover:opacity-100 transition-opacity">
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="size-9 text-primary hover:bg-primary/10 rounded-full"
                            onClick={() => setEditingStaff(member)}
                          >
                            <Edit2 className="size-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className={cn(
                              "size-9 rounded-full",
                              member.email === 'admin@hadrico.ph' ? "text-muted-foreground cursor-not-allowed" : "text-destructive hover:bg-destructive/10"
                            )}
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

        <Dialog open={!!editingStaff} onOpenChange={(open) => !open && setEditingStaff(null)}>
          <DialogContent className="sm:max-w-[480px] bg-card border-white/10 p-8 rounded-3xl">
            <DialogHeader>
              <DialogTitle className="text-white font-headline uppercase">Edit Profile</DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs italic">
                Updating authority for {editingStaff?.firstName}.
              </DialogDescription>
            </DialogHeader>
            {editingStaff && (
              <div className="grid gap-6 py-6">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-first" className="text-white text-[10px] font-bold uppercase">First Name</Label>
                    <Input 
                      id="edit-first" 
                      className="bg-background border-white/10 text-white rounded-xl h-12"
                      value={editingStaff.firstName}
                      onChange={(e) => setEditingStaff({...editingStaff, firstName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-last" className="text-white text-[10px] font-bold uppercase">Last Name</Label>
                    <Input 
                      id="edit-last" 
                      className="bg-background border-white/10 text-white rounded-xl h-12"
                      value={editingStaff.lastName}
                      onChange={(e) => setEditingStaff({...editingStaff, lastName: e.target.value})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-role" className="text-white text-[10px] font-bold uppercase">Role Update</Label>
                  <Select 
                    value={editingStaff.role} 
                    onValueChange={(val: UserRole) => setEditingStaff({...editingStaff, role: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10 text-white h-12 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      <SelectItem value="Admin">Admin</SelectItem>
                      <SelectItem value="Manager">Manager</SelectItem>
                      <SelectItem value="Sales Associate">Sales Associate</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-status" className="text-white text-[10px] font-bold uppercase">Account Status</Label>
                  <Select 
                    value={editingStaff.status} 
                    onValueChange={(val: 'Active' | 'Inactive') => setEditingStaff({...editingStaff, status: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10 text-white h-12 rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button onClick={handleUpdateStaff} className="w-full bg-primary text-black font-bold h-12 uppercase tracking-widest text-[10px] rounded-full shadow-xl">Update Database</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!staffToDelete} onOpenChange={(open) => !open && setStaffToDelete(null)}>
          <AlertDialogContent className="bg-card border-white/10 rounded-3xl p-8">
            <AlertDialogHeader>
              <div className="size-12 rounded-full bg-destructive/10 flex items-center justify-center text-destructive mb-4">
                 <ShieldAlert className="size-6" />
              </div>
              <AlertDialogTitle className="text-white font-headline uppercase">Revoke Access?</AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground text-xs italic">
                You are about to permanently remove <b>{staffToDelete?.firstName} {staffToDelete?.lastName}</b> from the studio registry. This action is irreversible.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-6">
              <AlertDialogCancel className="bg-transparent text-white hover:bg-white/5 border-white/10 rounded-full font-bold text-[10px] uppercase">Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteStaff} className="bg-destructive text-white hover:bg-destructive/90 rounded-full font-bold text-[10px] uppercase">Confirm Removal</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Shell>
  );
}
