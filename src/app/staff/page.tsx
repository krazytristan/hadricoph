"use client";

import React, { useState } from 'react';
import { Shell } from '@/components/layout/Shell';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
import { collection, doc } from 'firebase/firestore';
import { setDocumentNonBlocking, deleteDocumentNonBlocking, addDocumentNonBlocking } from '@/firebase/non-blocking-updates';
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
import { Users, UserPlus, Shield, UserCog, Loader2, Search, Info, Edit2, Trash2, Mail, Key } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { StaffMember, UserRole } from '../types';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function StaffManagementPage() {
  const db = useFirestore();
  const { toast } = useToast();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<StaffMember | null>(null);

  // Form State for creating a profile
  const [newStaff, setNewStaff] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'Sales Associate' as UserRole,
  });

  const staffQuery = useMemoFirebase(() => collection(db, 'staffMembers'), [db]);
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
        description: "Please fill in all fields.",
      });
      return;
    }

    const colRef = collection(db, 'staffMembers');
    addDocumentNonBlocking(colRef, {
      firstName: newStaff.firstName,
      lastName: newStaff.lastName,
      email: newStaff.email.toLowerCase(),
      role: newStaff.role,
      status: 'Active',
      requiresPasswordReset: true, // Force new staff to change password on first login
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    toast({
      title: "Staff Profile Created",
      description: `${newStaff.firstName} is now a ${newStaff.role}. They will be asked to change their password on first login.`,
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
      description: `Changes for ${editingStaff.firstName} have been saved.`,
    });
    
    setEditingStaff(null);
  };

  const handleDeleteStaff = () => {
    if (!staffToDelete) return;

    const staffRef = doc(db, 'staffMembers', staffToDelete.id);
    deleteDocumentNonBlocking(staffRef);

    toast({
      title: "Profile Deleted",
      description: `Staff profile for ${staffToDelete.firstName} has been removed.`,
    });

    setStaffToDelete(null);
  };

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-headline font-bold text-white">Team Management</h1>
            <p className="text-sm text-muted-foreground">Manage system access and roles for your staff.</p>
          </div>
          
          <Dialog open={isAdding} onOpenChange={setIsAdding}>
            <DialogTrigger asChild>
              <Button className="gap-2 bg-primary text-black hover:bg-primary/90">
                <UserPlus className="size-4" />
                Add Staff Profile
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[450px] bg-card border-white/10">
              <DialogHeader>
                <DialogTitle className="text-white">Create Staff Profile</DialogTitle>
                <DialogDescription className="text-muted-foreground text-xs">
                  Add a new staff member. They will use their email to log in with a default password (e.g., HadriCo123!) and then be forced to change it.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="firstName" className="text-white">First Name</Label>
                    <Input 
                      id="firstName" 
                      placeholder="Juan"
                      className="bg-background border-white/10 text-white"
                      value={newStaff.firstName}
                      onChange={(e) => setNewStaff({...newStaff, firstName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="lastName" className="text-white">Last Name</Label>
                    <Input 
                      id="lastName" 
                      placeholder="Dela Cruz"
                      className="bg-background border-white/10 text-white"
                      value={newStaff.lastName}
                      onChange={(e) => setNewStaff({...newStaff, lastName: e.target.value})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-white">Email Address</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                    <Input 
                      id="email" 
                      type="email"
                      placeholder="juan@hadrico.ph"
                      className="bg-background border-white/10 text-white pl-10"
                      value={newStaff.email}
                      onChange={(e) => setNewStaff({...newStaff, email: e.target.value})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="role" className="text-white">System Role</Label>
                  <Select 
                    value={newStaff.role} 
                    onValueChange={(val: UserRole) => setNewStaff({...newStaff, role: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10 text-white">
                      <SelectValue placeholder="Select a role" />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      <SelectItem value="Admin">Admin (Full Control)</SelectItem>
                      <SelectItem value="Manager">Manager (Inventory + History)</SelectItem>
                      <SelectItem value="Sales Associate">Sales Associate (POS Only)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <DialogFooter className="flex-col sm:flex-row gap-2">
                <Button variant="ghost" className="text-white hover:bg-white/5 order-2 sm:order-1" onClick={() => setIsAdding(false)}>Cancel</Button>
                <Button onClick={handleAddStaff} className="bg-primary text-black order-1 sm:order-2 shadow-[0_0_15px_rgba(212,175,55,0.2)]">Create Profile</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Alert className="bg-primary/5 border-primary/20 border-dashed">
            <Info className="size-4 text-primary" />
            <AlertTitle className="text-primary font-bold">Email Matching</AlertTitle>
            <AlertDescription className="text-muted-foreground text-xs leading-relaxed">
              Staff roles are linked automatically by <b>Email Address</b>. Ensure this matches their login email.
            </AlertDescription>
          </Alert>

          <Alert className="bg-accent/5 border-accent/20 border-dashed">
            <Key className="size-4 text-accent-foreground" />
            <AlertTitle className="text-accent-foreground font-bold">First-Login Policy</AlertTitle>
            <AlertDescription className="text-muted-foreground text-xs leading-relaxed">
              All new staff are forced to change their password upon their very first login for security.
            </AlertDescription>
          </Alert>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="border-white/5 bg-card/50 shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-primary">
                <Users className="size-4" />
                Team Size
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">{staff?.length || 0}</div>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-widest font-semibold">Active Staff</p>
            </CardContent>
          </Card>
          
          <Card className="border-white/5 bg-card/50 shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-primary">
                <Shield className="size-4" />
                Administrators
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">
                {staff?.filter(s => s.role === 'Admin').length || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-widest font-semibold">Full Access</p>
            </CardContent>
          </Card>

          <Card className="border-white/5 bg-card/50 shadow-none">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2 text-primary">
                <UserCog className="size-4" />
                Associates
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-white">
                {staff?.filter(s => s.role === 'Sales Associate').length || 0}
              </div>
              <p className="text-xs text-muted-foreground mt-1 uppercase tracking-widest font-semibold">POS Only</p>
            </CardContent>
          </Card>
        </div>

        <Card className="border-white/5 bg-card shadow-xl overflow-hidden">
          <CardHeader className="pb-3 border-b border-white/5 bg-white/[0.02]">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg text-white font-headline">Staff Roster</CardTitle>
                <CardDescription>Managed access control for the HadriCo portal.</CardDescription>
              </div>
              <div className="relative w-full max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input 
                  placeholder="Filter by name or email..." 
                  className="pl-10 bg-background border-white/10 text-white h-10"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center p-12 gap-4">
                <Loader2 className="size-8 animate-spin text-primary" />
                <p className="text-sm text-muted-foreground font-medium">Syncing roster...</p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="border-white/5 hover:bg-transparent">
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Staff Member</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Email Address</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Role</TableHead>
                    <TableHead className="text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Status</TableHead>
                    <TableHead className="text-right text-muted-foreground font-bold uppercase tracking-widest text-[10px]">Manage</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStaff?.map((member) => (
                    <TableRow key={member.id} className="border-white/5 hover:bg-white/[0.02] transition-colors">
                      <TableCell className="font-bold text-white">
                        {member.firstName} {member.lastName}
                      </TableCell>
                      <TableCell className="text-muted-foreground font-medium">{member.email}</TableCell>
                      <TableCell>
                        <Badge variant={member.role === 'Admin' ? 'default' : 'secondary'} className={cn(
                          "rounded-md font-bold text-[10px] uppercase",
                          member.role === 'Admin' ? 'bg-primary text-black' : 'bg-white/10 text-white border-none'
                        )}>
                          {member.role}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <div className={cn("size-1.5 rounded-full", member.status === 'Active' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-destructive')} />
                          <span className="text-[10px] font-bold text-white uppercase tracking-tighter">{member.status}</span>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-primary hover:bg-primary/10 font-bold text-xs uppercase tracking-widest gap-2"
                            onClick={() => setEditingStaff(member)}
                          >
                            <Edit2 className="size-3" />
                            Edit
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            className="text-destructive hover:bg-destructive/10 font-bold text-xs uppercase tracking-widest gap-2"
                            onClick={() => setStaffToDelete(member)}
                          >
                            <Trash2 className="size-3" />
                            Delete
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

        {/* Edit Dialog */}
        <Dialog open={!!editingStaff} onOpenChange={(open) => !open && setEditingStaff(null)}>
          <DialogContent className="sm:max-w-[450px] bg-card border-white/10">
            <DialogHeader>
              <DialogTitle className="text-white">Edit Staff Profile</DialogTitle>
              <DialogDescription className="text-muted-foreground text-xs">
                Update the details for {editingStaff?.firstName}.
              </DialogDescription>
            </DialogHeader>
            {editingStaff && (
              <div className="grid gap-4 py-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="edit-first" className="text-white">First Name</Label>
                    <Input 
                      id="edit-first" 
                      className="bg-background border-white/10 text-white"
                      value={editingStaff.firstName}
                      onChange={(e) => setEditingStaff({...editingStaff, firstName: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-last" className="text-white">Last Name</Label>
                    <Input 
                      id="edit-last" 
                      className="bg-background border-white/10 text-white"
                      value={editingStaff.lastName}
                      onChange={(e) => setEditingStaff({...editingStaff, lastName: e.target.value})}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-role" className="text-white">Role</Label>
                  <Select 
                    value={editingStaff.role} 
                    onValueChange={(val: UserRole) => setEditingStaff({...editingStaff, role: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10 text-white">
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
                  <Label htmlFor="edit-status" className="text-white">Status</Label>
                  <Select 
                    value={editingStaff.status} 
                    onValueChange={(val: 'Active' | 'Inactive') => setEditingStaff({...editingStaff, status: val})}
                  >
                    <SelectTrigger className="bg-background border-white/10 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-card border-white/10">
                      <SelectItem value="Active">Active</SelectItem>
                      <SelectItem value="Inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <input 
                    type="checkbox" 
                    id="force-reset" 
                    checked={editingStaff.requiresPasswordReset} 
                    onChange={(e) => setEditingStaff({...editingStaff, requiresPasswordReset: e.target.checked})}
                    className="accent-primary"
                  />
                  <Label htmlFor="force-reset" className="text-xs text-muted-foreground">Force password change on next login</Label>
                </div>
              </div>
            )}
            <DialogFooter>
              <Button onClick={handleUpdateStaff} className="bg-primary text-black">Save Changes</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={!!staffToDelete} onOpenChange={(open) => !open && setStaffToDelete(null)}>
          <AlertDialogContent className="bg-card border-white/10">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-white">Are you absolutely sure?</AlertDialogTitle>
              <AlertDialogDescription className="text-muted-foreground">
                This will permanently delete the staff profile for <b>{staffToDelete?.firstName} {staffToDelete?.lastName}</b>. This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent text-white hover:bg-white/5 border-white/10">Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteStaff} className="bg-destructive text-white hover:bg-destructive/90">Delete Profile</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </Shell>
  );
}
