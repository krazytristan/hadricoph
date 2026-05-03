'use client';
import {
  Auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
} from 'firebase/auth';
import { doc, setDoc, Firestore } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/** Initiate anonymous sign-in (non-blocking). */
export function initiateAnonymousSignIn(authInstance: Auth): void {
  signInAnonymously(authInstance);
}

/** Initiate email/password sign-up (non-blocking). */
export function initiateEmailSignUp(authInstance: Auth, email: string, password: string): void {
  createUserWithEmailAndPassword(authInstance, email, password);
}

/** Initiate email/password sign-in (non-blocking). */
export function initiateEmailSignIn(authInstance: Auth, email: string, password: string): void {
  signInWithEmailAndPassword(authInstance, email, password);
}

/** 
 * SPECIAL HELPER: Seeds the first admin account.
 * This is useful for prototypes to ensure the first user has Admin rights.
 */
export async function initiateAdminSetup(auth: Auth, db: Firestore, email: string, password: string) {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Create the staff profile with Admin role
    const staffRef = doc(db, 'staffMembers', user.uid);
    await setDoc(staffRef, {
      id: user.uid,
      firstName: 'System',
      lastName: 'Administrator',
      email: email,
      role: 'Admin',
      status: 'Active',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

    return { success: true };
  } catch (error: any) {
    if (error.code === 'auth/email-already-in-use') {
      // If user exists, just try to sign in
      return signInWithEmailAndPassword(auth, email, password);
    }
    throw error;
  }
}
