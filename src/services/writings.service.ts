import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { endOfDay, startOfDay } from "date-fns";
import { Timestamp } from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import type {
  LibraryFilters,
  PageResult,
  Writing,
  WritingInput,
  WritingListFilters,
  WritingStatus,
} from "@/types";
import { callFunction } from "@/services/functions.service";
import { WRITING_STATUSES } from "@/lib/constants";

const WRITINGS = "writings";
const PUBLIC_WRITINGS = "publicWritings";

export function toWriting(id: string, data: DocumentData): Writing {
  return { ...(data as Omit<Writing, "id">), id };
}

export function searchTokenFor(search: string | undefined): string | null {
  if (!search) return null;
  const words = search
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);
  if (!words.length) return null;
  const word = words.reduce((longest, current) => (current.length > longest.length ? current : longest), "");
  return word.slice(0, 24);
}

function applyDateRange(
  constraints: QueryConstraint[],
  from: Date | null | undefined,
  to: Date | null | undefined,
  field: string,
) {
  if (from) constraints.push(where(field, ">=", Timestamp.fromDate(startOfDay(from))));
  if (to) constraints.push(where(field, "<=", Timestamp.fromDate(endOfDay(to))));
}

export async function getPublicWritings(
  filters: LibraryFilters,
  cursor: unknown,
  pageSize = 12,
): Promise<PageResult<Writing>> {
  const constraints: QueryConstraint[] = [];
  if (filters.categoryId) constraints.push(where("categoryId", "==", filters.categoryId));
  if (filters.language && filters.language !== "all") constraints.push(where("language", "==", filters.language));
  const token = searchTokenFor(filters.search);
  if (token) constraints.push(where("searchTokens", "array-contains", token));
  const hasDateRange = Boolean(filters.from || filters.to);
  applyDateRange(constraints, filters.from, filters.to, "publishedAt");

  // Firestore requires the first orderBy to match an inequality field, so a
  // date filter always orders by publication date. Title order is only
  // available without a date range.
  if (hasDateRange) constraints.push(orderBy("publishedAt", filters.sort === "oldest" ? "asc" : "desc"));
  else if (filters.sort === "title") constraints.push(orderBy("titleLower", "asc"));
  else constraints.push(orderBy("publishedAt", filters.sort === "oldest" ? "asc" : "desc"));

  constraints.push(limit(pageSize + 1));
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), PUBLIC_WRITINGS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => toWriting(item.id, item.data())),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}

export async function getLatestWritings(max = 6): Promise<Writing[]> {
  const snapshot = await getDocs(
    query(collection(getDb(), PUBLIC_WRITINGS), orderBy("publishedAt", "desc"), limit(max)),
  );
  return snapshot.docs.map((item) => toWriting(item.id, item.data()));
}

export async function getFeaturedWritings(max = 3): Promise<Writing[]> {
  const snapshot = await getDocs(
    query(
      collection(getDb(), PUBLIC_WRITINGS),
      where("featured", "==", true),
      orderBy("publishedAt", "desc"),
      limit(max),
    ),
  );
  return snapshot.docs.map((item) => toWriting(item.id, item.data()));
}

export async function getPublicWriting(writingId: string): Promise<Writing | null> {
  const snapshot = await getDoc(doc(getDb(), PUBLIC_WRITINGS, writingId));
  if (!snapshot.exists()) return null;
  return toWriting(snapshot.id, snapshot.data());
}

export async function getRelatedWritings(writing: Writing, max = 3): Promise<Writing[]> {
  const snapshot = await getDocs(
    query(
      collection(getDb(), PUBLIC_WRITINGS),
      where("categoryId", "==", writing.categoryId),
      orderBy("publishedAt", "desc"),
      limit(max + 1),
    ),
  );
  return snapshot.docs
    .map((item) => toWriting(item.id, item.data()))
    .filter((item) => item.id !== writing.id)
    .slice(0, max);
}

export async function getAuthorPublishedWritings(
  authorId: string,
  cursor: unknown,
  pageSize = 9,
): Promise<PageResult<Writing>> {
  const constraints: QueryConstraint[] = [
    where("authorId", "==", authorId),
    orderBy("publishedAt", "desc"),
    limit(pageSize + 1),
  ];
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), PUBLIC_WRITINGS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => toWriting(item.id, item.data())),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}

export async function listMyWritings(
  uid: string,
  filters: WritingListFilters,
  cursor: unknown,
  pageSize = 10,
): Promise<PageResult<Writing>> {
  const constraints: QueryConstraint[] = [where("authorId", "==", uid)];
  if (filters.status && filters.status !== "all") constraints.push(where("status", "==", filters.status));
  const token = searchTokenFor(filters.search);
  if (token) constraints.push(where("searchTokens", "array-contains", token));
  constraints.push(orderBy("updatedAt", "desc"), limit(pageSize + 1));
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), WRITINGS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => toWriting(item.id, item.data())),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}

export async function getMyWriting(writingId: string, uid: string): Promise<Writing | null> {
  const snapshot = await getDoc(doc(getDb(), WRITINGS, writingId));
  if (!snapshot.exists()) return null;
  const writing = toWriting(snapshot.id, snapshot.data());
  if (writing.authorId !== uid) return null;
  return writing;
}

export async function getWritingForAdmin(writingId: string): Promise<Writing | null> {
  const snapshot = await getDoc(doc(getDb(), WRITINGS, writingId));
  if (!snapshot.exists()) return null;
  return toWriting(snapshot.id, snapshot.data());
}

export interface PublicStats {
  writings: number;
  categories: number;
  authors: number;
}

export async function getPublicStats(): Promise<PublicStats> {
  const db = getDb();
  const [writings, categories, authors] = await Promise.all([
    getCountFromServer(query(collection(db, PUBLIC_WRITINGS))),
    getCountFromServer(query(collection(db, "categories"), where("isActive", "==", true))),
    getCountFromServer(query(collection(db, "publicAuthors"))),
  ]);
  return {
    writings: writings.data().count,
    categories: categories.data().count,
    authors: authors.data().count,
  };
}

export type StudentStats = Record<WritingStatus, number> & { total: number };

export async function getStudentStats(uid: string): Promise<StudentStats> {
  const db = getDb();
  const counts = await Promise.all(
    WRITING_STATUSES.map(async (status) => {
      const snapshot = await getCountFromServer(
        query(collection(db, WRITINGS), where("authorId", "==", uid), where("status", "==", status)),
      );
      return [status, snapshot.data().count] as const;
    }),
  );
  const result = Object.fromEntries(counts) as Record<WritingStatus, number>;
  return { ...result, total: counts.reduce((sum, [, count]) => sum + count, 0) };
}

export async function listAdminWritings(
  filters: WritingListFilters,
  cursor: unknown,
  pageSize = 20,
): Promise<PageResult<Writing>> {
  const constraints: QueryConstraint[] = [];
  if (filters.status && filters.status !== "all") constraints.push(where("status", "==", filters.status));
  if (filters.categoryId) constraints.push(where("categoryId", "==", filters.categoryId));
  if (filters.submissionType && filters.submissionType !== "all") {
    constraints.push(where("submissionType", "==", filters.submissionType));
  }
  if (filters.authorId) constraints.push(where("authorId", "==", filters.authorId));
  const token = searchTokenFor(filters.search);
  if (token) constraints.push(where("searchTokens", "array-contains", token));

  const hasDateRange = Boolean(filters.from || filters.to);
  if (hasDateRange) applyDateRange(constraints, filters.from, filters.to, "createdAt");

  if (filters.sort === "oldest") {
    constraints.push(orderBy(hasDateRange ? "createdAt" : "updatedAt", "asc"));
  } else if (filters.sort === "title" && !hasDateRange) {
    constraints.push(orderBy("titleLower", "asc"));
  } else if (hasDateRange) {
    constraints.push(orderBy("createdAt", "desc"));
  } else {
    constraints.push(orderBy("updatedAt", "desc"));
  }
  constraints.push(limit(pageSize + 1));
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), WRITINGS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => toWriting(item.id, item.data())),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}

export async function listReviewQueue(cursor: unknown, pageSize = 20): Promise<PageResult<Writing>> {
  const constraints: QueryConstraint[] = [
    where("status", "==", "pending"),
    orderBy("submittedAt", "asc"),
    limit(pageSize + 1),
  ];
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), WRITINGS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => toWriting(item.id, item.data())),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}

export type AdminStats = Record<WritingStatus, number> & { total: number };

export async function getAdminStats(): Promise<AdminStats> {
  const db = getDb();
  const [total, ...counts] = await Promise.all([
    getCountFromServer(query(collection(db, WRITINGS))),
    ...WRITING_STATUSES.map((status) =>
      getCountFromServer(query(collection(db, WRITINGS), where("status", "==", status))),
    ),
  ]);
  const byStatus = Object.fromEntries(
    WRITING_STATUSES.map((status, index) => [status, counts[index].data().count]),
  ) as Record<WritingStatus, number>;
  return { ...byStatus, total: total.data().count };
}

export async function fetchAllAdminWritings(
  filters: WritingListFilters,
  maxRecords = 2000,
): Promise<Writing[]> {
  const all: Writing[] = [];
  let cursor: unknown = null;
  do {
    const page = await listAdminWritings(filters, cursor, 200);
    all.push(...page.items);
    cursor = page.nextCursor;
    if (!page.hasMore || all.length >= maxRecords) break;
  } while (cursor);
  return all.slice(0, maxRecords);
}

export async function getApprovedWritingsByIds(ids: string[]): Promise<Writing[]> {
  const unique = [...new Set(ids)].slice(0, 60);
  const results = await Promise.all(
    unique.map(async (id) => {
      const snapshot = await getDoc(doc(getDb(), WRITINGS, id));
      if (!snapshot.exists()) return null;
      const writing = toWriting(snapshot.id, snapshot.data());
      return writing.status === "approved" ? writing : null;
    }),
  );
  return results.filter((item): item is Writing => item !== null);
}

export interface SaveWritingPayload extends WritingInput {
  writingId: string;
  requestId: string;
  submit: boolean;
}

export async function saveWriting(payload: SaveWritingPayload): Promise<{
  writingId: string;
  status: WritingStatus;
  version: number;
}> {
  return callFunction<SaveWritingPayload & Record<string, unknown>, { writingId: string; status: WritingStatus; version: number }>(
    "saveWriting",
    { ...payload },
  );
}

export async function submitWriting(writingId: string, requestId: string): Promise<{ status: WritingStatus; version: number }> {
  return callFunction<{ writingId: string; requestId: string }, { status: WritingStatus; version: number }>("submitWriting", {
    writingId,
    requestId,
  });
}

export async function withdrawWriting(writingId: string): Promise<void> {
  await callFunction("withdrawWriting", { writingId });
}

export interface ReviewDecisionInput {
  writingId: string;
  action: "approve" | "revision" | "reject" | "unpublish" | "restore" | "archive" | "internal_note";
  comment: string;
  publishDocument?: boolean;
  allowOriginalDownload?: boolean;
  featured?: boolean;
}

export async function startReview(writingId: string): Promise<void> {
  await callFunction("startReview", { writingId });
}

export async function reviewWriting(input: ReviewDecisionInput): Promise<void> {
  await callFunction<ReviewDecisionInput & Record<string, unknown>, { ok: true }>("reviewWriting", { ...input });
}

export async function toggleWritingFeatured(writingId: string, featured: boolean): Promise<void> {
  await callFunction("adminSetFeatured", { writingId, featured });
}

export interface AdminWritingEditInput {
  writingId: string;
  title: string;
  description: string;
  categoryId: string;
  language: Writing["language"];
  content: string | null;
  keywords: string[];
}

export async function adminUpdateWriting(input: AdminWritingEditInput): Promise<{ status: WritingStatus; version: number }> {
  return callFunction<AdminWritingEditInput & Record<string, unknown>, { status: WritingStatus; version: number }>(
    "adminUpdateWriting",
    { ...input },
  );
}
