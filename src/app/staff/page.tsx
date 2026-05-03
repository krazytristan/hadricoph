"use client";

import React, { useState } from 'react';
import { Shell } from '@/components/layout/Shell';
import { useCollection, useFirestore, useMemoFirebase } from '@/firebase';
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
import { Users, UserPlus, Shield, UserCog, Loader2, Search, Info, Edit2, Trash2, ExternalLink } from 'lucide-react';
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
    uid: '', 
  });

  const staffQuery = useMemoFirebase(() => collection(db, 'staffMembers'), [db]);
  const { data: staff, isLoading } = useCollection<StaffMember>(staffQuery);

  const filteredStaff = staff?.filter(s => 
    `${s.firstName} ${s.lastName}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddStaff = () => {
    if (!newStaff.firstName || !newStaff.lastName || !newStaff.email || !newStaff.uid) {
      toast({
        variant: "destructive",
        title: "Validation Error",
        description: "Please fill in all fields including the User UID from the Firebase Console.",
      });
      return;
    }

    const staffRef = doc(db, 'staffMembers', newStaff.uid);
    setDocumentNonBlocking(staffRef, {
      id: newStaff.uid,
      firstName: newStaff.firstName,
      lastName: newStaff.lastName,
      email: newStaff.email,
      role: newStaff.role,
      status: 'Active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }, { merge: true });

    toast({
      title: "Staff Profile Linked",
      description: `${newStaff.firstName} is now a ${newStaff.role}.`,
    });
    
    setNewStaff({ firstName: '', lastName: '', email: '', role: 'Sales Associate', uid: '' });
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
                <DialogTitle className="text-white">Link Staff Profile</DialogTitle>
                <DialogDescription className="text-muted-foreground text-xs space-y-2 pt-2">
                  <p>1. Open your <b>Firebase Console</b> &rarr; <b>Authentication</b> &rarr; <b>Users</b>.</p>
                  <p>2. Create the user if they don't exist.</p>
                  <p>3. Copy the string in the <b>User UID</b> column (e.g., <code className="text-primary bg-primary/10 px-1 rounded">Yn3dwX3...</code>).</p>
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
                  <Input 
                    id="email" 
                    type="email"
                    placeholder="juan@hadrico.ph"
                    className="bg-background border-white/10 text-white"
                    value={newStaff.email}
                    onChange={(e) => setNewStaff({...newStaff, email: e.target.value})}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="uid" className="text-white font-bold flex items-center justify-between">
                    User UID from Console
                    <Badge variant="outline" className="text-[9px] h-4 border-primary/30 text-primary">REQUIRED</Badge>
                  </Label>
                  <Input 
                    id="uid" 
                    placeholder="Paste the 28-character UID here"
                    className="bg-background border-primary/20 text-white focus:ring-primary/50"
                    value={newStaff.uid}
                    onChange={(e) => setNewStaff({...newStaff, uid: e.target.value})}
                  />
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
                <Button onClick={handleAddStaff} className="bg-primary text-black order-1 sm:order-2 shadow-[0_0_15px_rgba(212,175,55,0.2)]">Link Profile</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>

        <Alert className="bg-primary/5 border-primary/20 border-dashed">
          <Info className="size-4 text-primary" />
          <AlertTitle className="text-primary font-bold flex items-center gap-2">
            Linking User Accounts
            <ExternalLink className="size-3 opacity-50" />
          </AlertTitle>
          <AlertDescription className="text-muted-foreground text-xs leading-relaxed">
            The <b>User UID</b> is found in your <span className="text-white font-medium">Firebase Console &gt; Authentication</span> dashboard. 
            Each staff member needs an account there first. Use their <span className="text-white font-medium">UID</span> here to connect their login to their shop permissions.
          </AlertDescription>
        </Alert>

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
                  {filteredStaff?.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="h-32 text-center text-muted-foreground italic">
                        No team members found matching your search.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </Shell>
  );
}
