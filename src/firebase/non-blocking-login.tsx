'use client';
import {
  Auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  User,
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
 * This ensures the first user has Admin rights in Firestore.
 */
export async function initiateAdminSetup(auth: Auth, db: Firestore, email: string, password: string) {
  let user: User;
  const emailKey = email.toLowerCase().trim();
  
  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    user = userCredential.user;
  } catch (error: any) {
    if (error.code === 'auth/email-already-in-use') {
      const loginCred = await signInWithEmailAndPassword(auth, email, password);
      user = loginCred.user;
    } else {
      throw error;
    }
  }

  // Ensure the document exists in Firestore with Admin role using Email-based ID
  const staffRef = doc(db, 'staffMembers', emailKey);
  await setDoc(staffRef, {
    id: emailKey,
    firstName: 'System',
    lastName: 'Administrator',
    email: emailKey,
    role: 'Admin',
    status: 'Active',
    requiresPasswordReset: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }, { merge: true });

  return { success: true };
}
