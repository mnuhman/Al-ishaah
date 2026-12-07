import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  updateProfile as updateAuthProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import { getDb, getFirebaseAuth } from "@/lib/firebase";
import { callFunction, mapFirebaseError } from "@/services/functions.service";
import type { AppUser } from "@/types";

export interface RegisterInput {
  displayName: string;
  email: string;
  password: string;
  className: string;
}

export async function getProfile(uid: string): Promise<AppUser | null> {
  const snapshot = await getDoc(doc(getDb(), "users", uid));
  if (!snapshot.exists()) return null;
  return { ...(snapshot.data() as Omit<AppUser, "uid">), uid: snapshot.id };
}

export async function registerStudent(input: RegisterInput): Promise<User> {
  const auth = getFirebaseAuth();
  let credential;
  try {
    credential = await createUserWithEmailAndPassword(auth, input.email.trim(), input.password);
    await updateAuthProfile(credential.user, { displayName: input.displayName.trim() });
    await callFunction<{ displayName: string; className: string }, { studentId: string }>("ensureUserProfile", {
      displayName: input.displayName.trim(),
      className: input.className.trim(),
    });
    await sendEmailVerification(credential.user);
    return credential.user;
  } catch (error) {
    if (credential?.user) {
      try {
        await signOut(auth);
      } catch {
        // The original error is more useful to the user.
      }
    }
    throw new Error(mapFirebaseError(error));
  }
}

export async function login(email: string, password: string): Promise<User> {
  const auth = getFirebaseAuth();
  try {
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    let profile = await getProfile(credential.user.uid);
    if (!profile) {
      await callFunction<{ displayName: string; className: string }, { studentId: string }>("ensureUserProfile", {
        displayName: credential.user.displayName ?? "Student",
        className: "",
      });
      profile = await getProfile(credential.user.uid);
    }
    if (profile && !profile.isActive) {
      await signOut(auth);
      throw new Error("This account has been deactivated. Please contact the library administrator.");
    }
    return credential.user;
  } catch (error) {
    throw new Error(mapFirebaseError(error));
  }
}

export async function logout(): Promise<void> {
  await signOut(getFirebaseAuth());
}

export async function sendPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(getFirebaseAuth(), email.trim());
  } catch (error) {
    throw new Error(mapFirebaseError(error));
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new Error("Please sign in first.");
  if (user.emailVerified) return;
  await sendEmailVerification(user);
}

export async function reloadCurrentUser(): Promise<User | null> {
  const user = getFirebaseAuth().currentUser;
  if (!user) return null;
  await user.reload();
  return getFirebaseAuth().currentUser;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const user = getFirebaseAuth().currentUser;
  if (!user || !user.email) throw new Error("Please sign in again.");
  try {
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
    await updatePassword(user, newPassword);
  } catch (error) {
    throw new Error(mapFirebaseError(error));
  }
}

export async function updateOwnProfile(input: {
  displayName: string;
  className: string;
  bio: string;
  profileVisibility: "public" | "private";
}): Promise<void> {
  await callFunction("updateOwnProfile", input);
}

export async function ensureProfile(displayName?: string, className?: string): Promise<void> {
  await callFunction<{ displayName: string; className: string }, { studentId: string }>("ensureUserProfile", {
    displayName: displayName ?? "Student",
    className: className ?? "",
  });
}
