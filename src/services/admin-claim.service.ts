import { getFirebaseAuth } from "@/lib/firebase";
import type { AppUser } from "@/types";

/** Admin status requires BOTH the trusted custom claim and the Firestore role. */
export async function resolveAdminStatus(profile: AppUser | null): Promise<boolean> {
  const user = getFirebaseAuth().currentUser;
  if (!user || !profile || profile.role !== "admin" || !profile.isActive) return false;
  const token = await user.getIdTokenResult(true);
  return token.claims.admin === true;
}
