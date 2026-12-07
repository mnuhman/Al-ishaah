import { FieldValue, Timestamp, type DocumentData } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import {
  REGION,
  audit,
  auth,
  booleanValue,
  buildSearchTokens,
  db,
  requireAdmin,
  requireAuth,
  requireUser,
  stringValue,
  optionalString,
  syncAuthorName,
  syncPublicAuthor,
} from "./lib";

function makeStudentId(uid: string): string {
  return `SWP-${uid.replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase()}`;
}

export const ensureUserProfile = onCall({ region: REGION, cors: true }, async (request) => {
  const { uid } = requireAuth(request);
  const email = request.auth?.token?.email;
  if (typeof email !== "string" || !email) {
    throw new HttpsError("failed-precondition", "Your account does not have an email address.");
  }

  const userRef = db.collection("users").doc(uid);
  const existing = await userRef.get();
  if (existing.exists) {
    const data = existing.data() as DocumentData;
    if (data.isActive === false) {
      throw new HttpsError("permission-denied", "This account has been deactivated. Please contact the library administrator.");
    }
    return { studentId: typeof data.studentId === "string" ? data.studentId : null };
  }

  const displayName = stringValue(request.data?.displayName ?? request.auth?.token?.name ?? "Student", "Display name", 2, 100);
  const className = optionalString(request.data?.className, "Class or batch", 80);
  const studentId = makeStudentId(uid);
  const searchTokens = buildSearchTokens(displayName, className, studentId);

  try {
    await userRef.create({
      displayName,
      email: email.toLowerCase(),
      studentId,
      className: className || null,
      role: "student",
      profileVisibility: "private",
      bio: "",
      avatarUrl: null,
      searchTokens,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      isActive: true,
    });
  } catch (error) {
    const code = (error as { code?: number | string }).code;
    if (code !== 6 && code !== "already-exists") throw error;
    const raced = await userRef.get();
    if (!raced.exists) throw error;
    const data = raced.data() as DocumentData;
    return { studentId: typeof data.studentId === "string" ? data.studentId : null };
  }

  return { studentId };
});

export const updateOwnProfile = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireUser(request);
  const displayName = stringValue(request.data?.displayName, "Display name", 2, 100);
  const className = optionalString(request.data?.className, "Class or batch", 80);
  const bio = optionalString(request.data?.bio, "Bio", 2000);
  const profileVisibility = request.data?.profileVisibility;
  if (profileVisibility !== "public" && profileVisibility !== "private") {
    throw new HttpsError("invalid-argument", "Choose whether your author profile is public or private.");
  }

  const searchTokens = buildSearchTokens(displayName, className, actor.profile.studentId);
  await db.collection("users").doc(actor.uid).update({
    displayName,
    className: className || null,
    bio,
    profileVisibility,
    searchTokens,
    updatedAt: FieldValue.serverTimestamp(),
  });

  if (displayName !== actor.profile.displayName) {
    await syncAuthorName(actor.uid, displayName);
  } else {
    await syncPublicAuthor(actor.uid);
  }

  return { ok: true };
});

export const adminSetUserActive = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const uid = stringValue(request.data?.uid, "Student ID", 1, 128);
  const isActive = booleanValue(request.data?.isActive, "Account status");

  if (uid === actor.uid) {
    throw new HttpsError("failed-precondition", "You cannot deactivate your own administrator account.");
  }

  const userRef = db.collection("users").doc(uid);
  const snapshot = await userRef.get();
  if (!snapshot.exists) {
    throw new HttpsError("not-found", "This student account could not be found.");
  }
  const profile = snapshot.data() as DocumentData;
  if (profile.role !== "student") {
    throw new HttpsError("failed-precondition", "Only student accounts can be deactivated from this screen.");
  }

  await userRef.update({
    isActive,
    updatedAt: FieldValue.serverTimestamp(),
  });

  if (isActive) {
    await syncPublicAuthor(uid);
  } else {
    await db.collection("publicAuthors").doc(uid).delete();
    try {
      await auth.revokeRefreshTokens(uid);
    } catch (error) {
      console.error(`Could not revoke refresh tokens for ${uid}`, error);
    }
  }

  await audit(actor, "set_user_active", "user", uid, {
    isActive,
    displayName: profile.displayName ?? "",
  });

  return { ok: true };
});
