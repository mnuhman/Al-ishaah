import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import type { AppUser, PageResult, PublicAuthor } from "@/types";
import { callFunction } from "@/services/functions.service";

const USERS = "users";
const PUBLIC_AUTHORS = "publicAuthors";

export function toAppUser(id: string, data: DocumentData): AppUser {
  return { ...(data as Omit<AppUser, "uid">), uid: id };
}

export function subscribeToUserProfile(
  uid: string,
  onData: (profile: AppUser | null) => void,
  onError: (error: Error) => void,
): Unsubscribe {
  return onSnapshot(
    doc(getDb(), USERS, uid),
    (snapshot) => {
      onData(snapshot.exists() ? toAppUser(snapshot.id, snapshot.data()) : null);
    },
    (error) => onError(error),
  );
}

export async function listStudents(
  cursor: unknown,
  pageSize = 20,
  search?: string,
): Promise<PageResult<AppUser>> {
  const db = getDb();
  const constraints: QueryConstraint[] = [where("role", "==", "student")];
  const normalized = search?.trim().toLowerCase();
  if (normalized) constraints.push(where("searchTokens", "array-contains", normalized.slice(0, 24)));
  constraints.push(orderBy("createdAt", "desc"), limit(pageSize + 1));
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(db, USERS), ...constraints));
  const docs = snapshot.docs;
  const hasMore = docs.length > pageSize;
  const items = docs.slice(0, pageSize).map((item) => toAppUser(item.id, item.data()));
  return { items, hasMore, nextCursor: hasMore ? docs[pageSize - 1] : null };
}

export async function getUserProfile(uid: string): Promise<AppUser | null> {
  const snapshot = await getDoc(doc(getDb(), USERS, uid));
  if (!snapshot.exists()) return null;
  return toAppUser(snapshot.id, snapshot.data());
}

export async function setStudentActive(uid: string, isActive: boolean): Promise<void> {
  await callFunction("adminSetUserActive", { uid, isActive });
}

export async function getPublicAuthor(uid: string): Promise<PublicAuthor | null> {
  const snapshot = await getDoc(doc(getDb(), PUBLIC_AUTHORS, uid));
  if (!snapshot.exists()) return null;
  return { ...(snapshot.data() as Omit<PublicAuthor, "uid">), uid: snapshot.id };
}

export async function listPublicAuthors(pageSize = 8, cursor?: unknown): Promise<PageResult<PublicAuthor>> {
  const constraints: QueryConstraint[] = [orderBy("joinedAt", "desc"), limit(pageSize + 1)];
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), PUBLIC_AUTHORS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => ({ ...(item.data() as Omit<PublicAuthor, "uid">), uid: item.id })),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}

export async function getAdminUserCounts(): Promise<{ students: number; active: number }> {
  const snapshot = await getDocs(query(collection(getDb(), USERS), where("role", "==", "student")));
  let active = 0;
  snapshot.forEach((item) => {
    if (item.data().isActive) active += 1;
  });
  return { students: snapshot.size, active };
}
