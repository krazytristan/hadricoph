import { User } from 'firebase/auth';
import { doc, Firestore, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { Customer, ShippingInfo, UserAccount } from '@/app/types';

export interface CustomerProfileSyncDetails {
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  address?: ShippingInfo | null;
}

export function isSuspendedOrDisabledStatus(status?: string | null): boolean {
  const normalized = (status || '').trim().toLowerCase();
  return normalized === 'suspended' || normalized === 'disabled';
}

export function mapFirebaseAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  const message =
    typeof err === 'object' && err !== null && 'message' in err
      ? String((err as { message?: unknown }).message || '')
      : '';

  if (code.includes('email-already-in-use')) {
    return 'An account with this email already exists. Please sign in or reset your password.';
  }
  if (code.includes('invalid-email')) {
    return 'Please enter a valid email address.';
  }
  if (code.includes('weak-password')) {
    return 'Password is too weak. Use at least 6 characters with letters and numbers.';
  }
  if (
    code.includes('wrong-password') ||
    code.includes('user-not-found') ||
    code.includes('invalid-credential')
  ) {
    return 'Invalid email address or password.';
  }
  if (code.includes('user-disabled')) {
    return 'This account has been disabled. Please contact store support.';
  }
  if (code.includes('too-many-requests')) {
    return 'Too many attempts detected. Please wait a few minutes before trying again.';
  }
  if (code.includes('network-request-failed')) {
    return 'Network connection interrupted. Check your internet and try again.';
  }
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
    return 'Google sign-in window was closed before finishing.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'This sign-in method is not enabled yet. Please use email and password.';
  }
  if (code.includes('account-exists-with-different-credential')) {
    return 'An account already exists with this email using a different sign-in method.';
  }
  if (code.includes('requires-recent-login')) {
    return 'Please sign out and sign back in to complete this security action.';
  }
  if (message.toLowerCase().includes('permission') || code.includes('permission-denied')) {
    return 'Permission verification failed. Please ensure your account status is active.';
  }

  return 'Unable to complete authentication right now. Please try again.';
}

/**
 * Safely creates or synchronizes both `customers/{email}` and `users/{uid}`
 * without ever transmitting sensitive auth passwords or modifying locked role/status/ledger fields.
 */
export async function syncCustomerProfileAfterAuth(
  db: Firestore,
  user: User,
  details?: CustomerProfileSyncDetails
): Promise<{ status: 'ok' | 'blocked'; reason?: string }> {
  const cleanEmail = (user.email || '').trim().toLowerCase();
  if (!cleanEmail) {
    throw new Error('Verified email address is required.');
  }

  const nowIso = new Date().toISOString();
  const displayParts = (user.displayName || '').trim().split(/\s+/).filter(Boolean);
  const resolvedFirst =
    details?.firstName?.trim() || displayParts[0] || cleanEmail.split('@')[0] || 'Valued';
  const resolvedLast =
    details?.lastName?.trim() ||
    (displayParts.length > 1 ? displayParts.slice(1).join(' ') : 'Client');
  const resolvedDisplayName = `${resolvedFirst} ${resolvedLast}`.trim();
  const resolvedPhone = details?.phoneNumber?.trim() || '';
  const optionalAddress = details?.address || null;

  const customerRef = doc(db, 'customers', cleanEmail);
  const userRef = doc(db, 'users', user.uid);

  const [customerSnap, userSnap] = await Promise.all([getDoc(customerRef), getDoc(userRef)]);

  const existingCustomer = customerSnap.exists() ? (customerSnap.data() as Customer) : null;
  const existingUser = userSnap.exists() ? (userSnap.data() as UserAccount) : null;

  if (
    isSuspendedOrDisabledStatus(existingCustomer?.status) ||
    isSuspendedOrDisabledStatus(existingUser?.accountStatus)
  ) {
    const blockedState =
      existingCustomer?.status || existingUser?.accountStatus || 'Suspended';
    return {
      status: 'blocked',
      reason: `Your customer account is currently ${blockedState.toLowerCase()}. Please contact store support.`,
    };
  }

  // 1. Create or update `customers/{cleanEmail}` safely within allowlisted fields
  if (!existingCustomer) {
    await setDoc(customerRef, {
      id: cleanEmail,
      uid: user.uid,
      firstName: resolvedFirst,
      lastName: resolvedLast,
      email: cleanEmail,
      phoneNumber: resolvedPhone,
      totalSpent: 0,
      orderCount: 0,
      addresses: optionalAddress ? [optionalAddress] : [],
      status: 'Active',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } else {
    const existingAddresses = existingCustomer.addresses || [];
    const nextAddresses =
      optionalAddress &&
      !existingAddresses.some(
        (a) =>
          a.addressLine1.trim().toLowerCase() ===
            optionalAddress.addressLine1.trim().toLowerCase() &&
          a.postalCode.trim() === optionalAddress.postalCode.trim()
      )
        ? [...existingAddresses, optionalAddress]
        : existingAddresses;

    const patch: Partial<Customer> = {
      firstName: details?.firstName?.trim() || existingCustomer.firstName || resolvedFirst,
      lastName: details?.lastName?.trim() || existingCustomer.lastName || resolvedLast,
      phoneNumber: resolvedPhone || existingCustomer.phoneNumber || '',
      addresses: nextAddresses,
      updatedAt: nowIso,
    };

    // Bind UID once only if a guest customer record previously existed without a UID
    if (!existingCustomer.uid) {
      patch.uid = user.uid;
    }

    await updateDoc(customerRef, patch);
  }

  // 2. Create or update `users/{uid}` without ever escalating role or mutating createdAt/email/status
  if (!existingUser) {
    await setDoc(userRef, {
      id: user.uid,
      uid: user.uid,
      firstName: resolvedFirst,
      lastName: resolvedLast,
      displayName: resolvedDisplayName,
      email: cleanEmail,
      phoneNumber: resolvedPhone,
      role: 'Customer',
      accountStatus: 'Active',
      photoURL: user.photoURL || '',
      address: optionalAddress,
      addresses: optionalAddress ? [optionalAddress] : [],
      customerId: cleanEmail,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  } else {
    const userPatch: Partial<UserAccount> = {
      firstName: details?.firstName?.trim() || existingUser.firstName || resolvedFirst,
      lastName: details?.lastName?.trim() || existingUser.lastName || resolvedLast,
      displayName: resolvedDisplayName || existingUser.displayName || cleanEmail.split('@')[0],
      phoneNumber: resolvedPhone || existingUser.phoneNumber || '',
      photoURL: user.photoURL || existingUser.photoURL || '',
      updatedAt: nowIso,
    };
    if (optionalAddress) {
      userPatch.address = optionalAddress;
    }
    await updateDoc(userRef, userPatch);
  }

  return { status: 'ok' };
}
