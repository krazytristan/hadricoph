'use client';
import {
  Auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
} from 'firebase/auth';
import { doc, setDoc, Firestore } from 'firebase/firestore';

/** Initiate anonymous sign-in. */
export function initiateAnonymousSignIn(authInstance: Auth) {
  return signInAnonymously(authInstance);
}

/** Initiate email/password sign-up. */
export function initiateEmailSignUp(authInstance: Auth, email: string, password: string) {
  return createUserWithEmailAndPassword(authInstance, email, password);
}

/** Initiate email/password sign-in. */
export function initiateEmailSignIn(authInstance: Auth, email: string, password: string) {
  return signInWithEmailAndPassword(authInstance, email, password);
}

/** 
 * SPECIAL HELPER: Seeds the first admin account.
 * This is useful for prototypes to ensure the first user has Admin rights.
 */
export async function initiateAdminSetup(auth: Auth, db: Firestore, email: string, password: string) {
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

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
      return signInWithEmailAndPassword(auth, email, password);
    }
    throw error;
  }
}
