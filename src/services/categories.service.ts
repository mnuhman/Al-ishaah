import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  where,
  type DocumentData,
} from "firebase/firestore";
import { getDb } from "@/lib/firebase";
import type { Category } from "@/types";
import { callFunction } from "@/services/functions.service";

const CATEGORIES = "categories";

function toCategory(id: string, data: DocumentData): Category {
  return { ...(data as Omit<Category, "id">), id };
}

export async function listActiveCategories(): Promise<Category[]> {
  const snapshot = await getDocs(
    query(collection(getDb(), CATEGORIES), where("isActive", "==", true), orderBy("sortOrder", "asc")),
  );
  return snapshot.docs.map((item) => toCategory(item.id, item.data()));
}

export async function listAllCategories(): Promise<Category[]> {
  const snapshot = await getDocs(query(collection(getDb(), CATEGORIES), orderBy("sortOrder", "asc")));
  return snapshot.docs.map((item) => toCategory(item.id, item.data()));
}

export async function getCategory(categoryId: string): Promise<Category | null> {
  const snapshot = await getDoc(doc(getDb(), CATEGORIES, categoryId));
  if (!snapshot.exists()) return null;
  const category = toCategory(snapshot.id, snapshot.data());
  return category.isActive ? category : null;
}

export interface CategoryInput {
  id?: string;
  name: string;
  nameMl: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
}

export async function saveCategory(input: CategoryInput): Promise<{ id: string }> {
  return callFunction<CategoryInput & Record<string, unknown>, { id: string }>("adminSaveCategory", { ...input });
}

export async function deleteCategory(id: string): Promise<void> {
  await callFunction("adminDeleteCategory", { categoryId: id });
}

export async function seedDefaultCategories(): Promise<{ created: number }> {
  return callFunction<Record<string, never>, { created: number }>("adminSeedCategories", {});
}
