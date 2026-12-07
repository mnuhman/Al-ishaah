import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Unsubscribe,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import type { Announcement, AppNotification, PageResult } from "@/types";
import { callFunction } from "@/services/functions.service";

const NOTIFICATIONS = "notifications";
const ANNOUNCEMENTS = "announcements";

export function toNotification(id: string, data: DocumentData): AppNotification {
  return { ...(data as Omit<AppNotification, "id">), id };
}

export async function listMyNotifications(
  uid: string,
  cursor: unknown,
  pageSize = 15,
  unreadOnly = false,
): Promise<PageResult<AppNotification>> {
  const constraints: QueryConstraint[] = [where("userId", "==", uid), orderBy("createdAt", "desc"), limit(pageSize + 1)];
  if (unreadOnly) constraints.push(where("isRead", "==", false));
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), NOTIFICATIONS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => toNotification(item.id, item.data())),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}

export function subscribeToUnreadCount(uid: string, onChange: (count: number) => void): Unsubscribe {
  const unreadQuery = query(
    collection(getDb(), NOTIFICATIONS),
    where("userId", "==", uid),
    where("isRead", "==", false),
    limit(100),
  );
  return onSnapshot(
    unreadQuery,
    (snapshot) => onChange(snapshot.size),
    () => onChange(0),
  );
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  await updateDoc(doc(getDb(), NOTIFICATIONS, notificationId), { isRead: true });
}

export async function markAllNotificationsRead(uid: string): Promise<void> {
  const snapshot = await getDocs(
    query(collection(getDb(), NOTIFICATIONS), where("userId", "==", uid), where("isRead", "==", false), limit(400)),
  );
  if (snapshot.empty) return;
  const batch = writeBatch(getDb());
  snapshot.docs.forEach((item) => batch.update(item.ref, { isRead: true }));
  await batch.commit();
}

export async function sendAnnouncement(subject: string, message: string): Promise<{ recipientCount: number }> {
  return callFunction<{ subject: string; message: string }, { recipientCount: number }>("adminSendAnnouncement", {
    subject,
    message,
  });
}

export async function listAnnouncements(): Promise<Announcement[]> {
  const snapshot = await getDocs(query(collection(getDb(), ANNOUNCEMENTS), orderBy("createdAt", "desc"), limit(50)));
  return snapshot.docs.map((item) => ({ ...(item.data() as Omit<Announcement, "id">), id: item.id }));
}
