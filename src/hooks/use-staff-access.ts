'use client';

import { useMemo } from 'react';
import { doc } from 'firebase/firestore';
import { useDoc, useFirestore, useMemoFirebase, useUser } from '@/firebase';
import { StaffMember, UserRole } from '@/app/types';
import { getPermissionsForRole, RolePermissions } from '@/lib/constants';

export interface StaffAccessState {
  userEmail: string;
  staffProfile: StaffMember | null;
  role: UserRole;
  isMasterAdmin: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  isManagerOrAdmin: boolean;
  permissions: RolePermissions;
  isLoading: boolean;
}

export function useStaffAccess(): StaffAccessState {
  const db = useFirestore();
  const { user, isUserLoading } = useUser();

  const userEmail = (user?.email || '').toLowerCase().trim();
  const staffDocRef = useMemoFirebase(
    () => (userEmail ? doc(db, 'staffMembers', userEmail) : null),
    [db, userEmail]
  );
  const { data: staffProfile, isLoading: isProfileLoading } =
    useDoc<StaffMember>(staffDocRef);

  return useMemo(() => {
    const isMasterAdmin = userEmail === 'admin@hadrico.ph';
    const activeProfile =
      staffProfile && staffProfile.status !== 'Inactive' ? staffProfile : null;
    const isStaff = isMasterAdmin || Boolean(activeProfile);

    const role: UserRole = isMasterAdmin
      ? 'Admin'
      : activeProfile?.role || 'Customer';

    const permissions = getPermissionsForRole(
      isStaff ? role : null,
      isMasterAdmin
    );

    const isAdmin = isMasterAdmin || role === 'Admin';
    const isManagerOrAdmin = isAdmin || role === 'Manager';

    return {
      userEmail,
      staffProfile: staffProfile || null,
      role,
      isMasterAdmin,
      isStaff,
      isAdmin,
      isManagerOrAdmin,
      permissions,
      isLoading: isUserLoading || (Boolean(user) && isProfileLoading),
    };
  }, [userEmail, staffProfile, isUserLoading, user, isProfileLoading]);
}
