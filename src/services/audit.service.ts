import {
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import type { AuditLog, PageResult } from "@/types";

export async function listAuditLogs(cursor: unknown, pageSize = 25, action?: string): Promise<PageResult<AuditLog>> {
  const constraints = [];
  if (action) constraints.push(where("action", "==", action));
  constraints.push(orderBy("timestamp", "desc"), limit(pageSize + 1));
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), "auditLogs"), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => ({ ...(item.data() as Omit<AuditLog, "id">), id: item.id })),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}
