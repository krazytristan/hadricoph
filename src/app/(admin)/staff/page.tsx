'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Edit2, Search, ShieldAlert, Trash2, UserPlus } from 'lucide-react';
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
} from '@/components/ui/alert-dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PaginationControls } from '@/components/ui/pagination-controls';
import { useFirestore } from '@/firebase';
import { StaffMember, StaffRole } from '@/app/types';
import { useStaffAccess } from '@/hooks/use-staff-access';
import { useAdminData } from '@/context/AdminDataContext';
import { useDebounce } from '@/hooks/use-debounce';
import { logActivity } from '@/lib/commerce-service';
import { useToast } from '@/hooks/use-toast';

const STAFF_ROLES: StaffRole[] = [
  'Admin',
  'Manager',
  'Cashier',
  'Inventory Staff',
  'Sales Associate',
];

const PAGE_SIZE = 20;

export default function StaffRegistryPage() {
  const db = useFirestore();
  const { userEmail, role, permissions } = useStaffAccess();
  const { staffMembers } = useAdminData();
  const { toast } = useToast();

  const [searchTerm, setSearchTerm] = useState('');
  const debouncedSearch = useDebounce(searchTerm, 180);
  const [page, setPage] = useState(1);

  const [isAdding, setIsAdding] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<StaffMember | null>(null);

  const [newStaff, setNewStaff] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'Cashier' as StaffRole,
  });

  const filteredStaff = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return staffMembers.filter((s) => {
      if (!q) return true;
      return (
        `${s.firstName} ${s.lastName}`.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.role.toLowerCase().includes(q)
      );
    });
  }, [staffMembers, debouncedSearch]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const paginatedStaff = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filteredStaff.slice(start, start + PAGE_SIZE);
  }, [filteredStaff, page]);

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailKey = newStaff.email.trim().toLowerCase();
    if (!emailKey || !newStaff.firstName.trim() || !newStaff.lastName.trim()) {
      toast({ variant: 'destructive', title: 'Missing Fields' });
      return;
    }

    const nowIso = new Date().toISOString();
    await setDoc(
      doc(db, 'staffMembers', emailKey),
      {
        id: emailKey,
        firstName: newStaff.firstName.trim(),
        lastName: newStaff.lastName.trim(),
        email: emailKey,
        role: newStaff.role,
        status: 'Active',
        requiresPasswordReset: true,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      { merge: true }
    );

    await logActivity(db, {
      actorEmail: userEmail,
      actorRole: role,
      action: `Authorized Staff (${newStaff.role})`,
      module: 'Staff',
      targetId: emailKey,
      targetLabel: `${newStaff.firstName} ${newStaff.lastName}`,
    });

    toast({
      title: 'Staff Member Authorized',
      description: `First-time temporary password: password123 (forced reset on first login).`,
    });
    setNewStaff({ firstName: '', lastName: '', email: '', role: 'Cashier' });
    setIsAdding(false);
  };

  const handleUpdateStaff = async () => {
    if (!editingStaff) return;
    await setDoc(
      doc(db, 'staffMembers', editingStaff.id),
      { ...editingStaff, updatedAt: new Date().toISOString() },
      { merge: true }
    );
    await logActivity(db, {
      actorEmail: userEmail,
      actorRole: role,
      action: `Updated Staff Role/Status (${editingStaff.role} / ${editingStaff.status})`,
      module: 'Staff',
      targetId: editingStaff.id,
      targetLabel: editingStaff.email,
    });
    toast({ title: 'Staff Profile Updated' });
    setEditingStaff(null);
  };

  const handleDeleteStaff = async () => {
    if (!staffToDelete) return;
    if (staffToDelete.email === 'admin@hadrico.ph') {
      toast({ variant: 'destructive', title: 'Action Denied', description: 'Root Admin cannot be deleted.' });
      setStaffToDelete(null);
      return;
    }
    await deleteDoc(doc(db, 'staffMembers', staffToDelete.id));
    await logActivity(db, {
      actorEmail: userEmail,
      actorRole: role,
      action: 'Revoked Staff Access',
      module: 'Staff',
      targetId: staffToDelete.id,
      targetLabel: staffToDelete.email,
    });
    toast({ title: 'Staff Removed' });
    setStaffToDelete(null);
  };

  if (!permissions.canManageStaff) {
    return (
      <div className="py-24 text-center text-sm text-[#292929]/65">
        Admin privileges are required to manage staff roles.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">Staff &amp; Role Management</h1>
          <p className="text-xs text-[#292929]/65 mt-1">
            Assign Admin, Manager, Cashier, or Inventory Staff access enforced by Firestore rules
          </p>
        </div>
        <Button
          onClick={() => setIsAdding(true)}
          className="rounded-full bg-[#111111] text-white h-10 px-6 text-xs font-semibold"
        >
          <UserPlus className="size-4 mr-2" /> Authorize Staff
        </Button>
      </div>

      <Card className="p-4 bg-white border-[#111111]/10">
        <div className="relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#292929]/45" />
          <Input
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search staff by name, email, or role..."
            className="pl-9 bg-[#F5F5F3] border-none"
          />
        </div>
      </Card>

      <Card className="bg-white border-[#111111]/10 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-[#F5F5F3]">
              <TableRow>
                <TableHead>Staff Member</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {paginatedStaff.map((member) => (
                <TableRow key={member.id}>
                  <TableCell className="font-semibold text-sm">
                    {member.firstName} {member.lastName}
                  </TableCell>
                  <TableCell className="text-xs font-mono">{member.email}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className="text-xs">
                      {member.role}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={
                        member.status === 'Active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-red-100 text-red-700'
                      }
                    >
                      {member.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setEditingStaff(member)}
                      >
                        <Edit2 className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        disabled={member.email === 'admin@hadrico.ph'}
                        onClick={() => setStaffToDelete(member)}
                        className="text-red-600 disabled:opacity-20"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <PaginationControls
          page={page}
          pageSize={PAGE_SIZE}
          totalItems={filteredStaff.length}
          onPageChange={setPage}
        />
      </Card>

      {/* Add Staff Modal */}
      <Dialog open={isAdding} onOpenChange={setIsAdding}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Authorize New Staff</DialogTitle>
            <DialogDescription className="text-xs">
              New accounts sign in initially with password123 and must set a private password immediately.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleAddStaff} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs">First Name</Label>
                <Input
                  required
                  value={newStaff.firstName}
                  onChange={(e) => setNewStaff({ ...newStaff, firstName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Last Name</Label>
                <Input
                  required
                  value={newStaff.lastName}
                  onChange={(e) => setNewStaff({ ...newStaff, lastName: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email Address</Label>
              <Input
                type="email"
                required
                value={newStaff.email}
                onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                placeholder="staff@hadrico.ph"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Assigned Role</Label>
              <Select
                value={newStaff.role}
                onValueChange={(v) => setNewStaff({ ...newStaff, role: v as StaffRole })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STAFF_ROLES.map((r) => (
                    <SelectItem key={r} value={r}>{r}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" className="w-full bg-[#111111] text-white">
                Authorize Staff Member
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Staff Modal */}
      <Dialog open={Boolean(editingStaff)} onOpenChange={(o) => !o && setEditingStaff(null)}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Edit Staff Access</DialogTitle>
          </DialogHeader>
          {editingStaff && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Input
                  value={editingStaff.firstName}
                  onChange={(e) => setEditingStaff({ ...editingStaff, firstName: e.target.value })}
                />
                <Input
                  value={editingStaff.lastName}
                  onChange={(e) => setEditingStaff({ ...editingStaff, lastName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Select
                  value={editingStaff.role}
                  onValueChange={(v) => setEditingStaff({ ...editingStaff, role: v as StaffRole })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STAFF_ROLES.map((r) => (
                      <SelectItem key={r} value={r}>{r}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select
                  value={editingStaff.status}
                  onValueChange={(v) =>
                    setEditingStaff({ ...editingStaff, status: v as 'Active' | 'Inactive' })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Active">Active</SelectItem>
                    <SelectItem value="Inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button onClick={handleUpdateStaff} className="w-full bg-[#111111] text-white">
                Save Changes
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={Boolean(staffToDelete)} onOpenChange={(o) => !o && setStaffToDelete(null)}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-red-600" /> Revoke Staff Access?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Remove {staffToDelete?.firstName} {staffToDelete?.lastName} ({staffToDelete?.email}) from the staff registry.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteStaff} className="bg-red-600 text-white">
              Confirm Removal
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
