import {
  collection,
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
import { getDb } from "@/lib/firebase";
import type { PageResult, Review, WritingFeedback } from "@/types";

const REVIEWS = "reviews";
const FEEDBACK = "feedback";

export async function listWritingReviews(writingId: string, max = 100): Promise<Review[]> {
  const snapshot = await getDocs(
    query(collection(getDb(), REVIEWS), where("writingId", "==", writingId), orderBy("createdAt", "desc"), limit(max)),
  );
  return snapshot.docs.map((item) => ({ ...(item.data() as Omit<Review, "id">), id: item.id }));
}

export async function listMyFeedback(uid: string, max = 6): Promise<WritingFeedback[]> {
  const snapshot = await getDocs(
    query(collection(getDb(), FEEDBACK), where("authorId", "==", uid), orderBy("createdAt", "desc"), limit(max)),
  );
  return snapshot.docs.map((item) => ({ ...(item.data() as Omit<WritingFeedback, "id">), id: item.id }));
}

export async function listWritingFeedback(
  writingId: string,
  authorId: string,
  max = 50,
): Promise<WritingFeedback[]> {
  const snapshot = await getDocs(
    query(
      collection(getDb(), FEEDBACK),
      where("writingId", "==", writingId),
      where("authorId", "==", authorId),
      orderBy("createdAt", "desc"),
      limit(max),
    ),
  );
  return snapshot.docs.map((item) => ({ ...(item.data() as Omit<WritingFeedback, "id">), id: item.id }));
}

export async function listRecentReviews(cursor: unknown, pageSize = 20): Promise<PageResult<Review>> {
  const constraints: QueryConstraint[] = [orderBy("createdAt", "desc"), limit(pageSize + 1)];
  if (cursor) constraints.push(startAfter(cursor as QueryDocumentSnapshot<DocumentData>));
  const snapshot = await getDocs(query(collection(getDb(), REVIEWS), ...constraints));
  const hasMore = snapshot.docs.length > pageSize;
  return {
    items: snapshot.docs.slice(0, pageSize).map((item) => ({ ...(item.data() as Omit<Review, "id">), id: item.id })),
    hasMore,
    nextCursor: hasMore ? snapshot.docs[pageSize - 1] : null,
  };
}
