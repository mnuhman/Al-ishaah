import { Timestamp } from "firebase-admin/firestore";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { DEFAULT_CATEGORIES } from "./constants";
import {
  REGION,
  audit,
  booleanValue,
  db,
  numberValue,
  optionalString,
  requireAdmin,
  slugify,
  stringValue,
} from "./lib";

export const adminSaveCategory = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const id = request.data?.id ? stringValue(request.data.id, "Category ID", 1, 128) : null;
  const name = stringValue(request.data?.name, "Category name", 2, 80);
  const nameMl = optionalString(request.data?.nameMl, "Malayalam name", 80);
  const description = optionalString(request.data?.description, "Description", 500);
  const isActive = booleanValue(request.data?.isActive, "Category status");
  const sortOrder = numberValue(request.data?.sortOrder, "Sort order", 0, 999);
  const slug = slugify(name);

  if (!slug) {
    throw new HttpsError("invalid-argument", "The category name must contain at least one letter or number.");
  }

  const duplicate = await db.collection("categories").where("slug", "==", slug).limit(2).get();
  const conflicting = duplicate.docs.find((document) => document.id !== id);
  if (conflicting) {
    throw new HttpsError("already-exists", "A category with a similar name already exists.");
  }

  const categoryRef = id ? db.collection("categories").doc(id) : db.collection("categories").doc();
  if (id) {
    const existing = await categoryRef.get();
    if (!existing.exists) {
      throw new HttpsError("not-found", "This category could not be found.");
    }
  }

  const now = Timestamp.now();
  if (id) {
    await categoryRef.update({
      name,
      nameMl,
      slug,
      description,
      isActive,
      sortOrder,
      updatedAt: now,
    });
  } else {
    await categoryRef.set({
      name,
      nameMl,
      slug,
      description,
      isActive,
      sortOrder,
      createdAt: now,
      updatedAt: now,
    });
  }

  await audit(actor, "save_category", "category", categoryRef.id, {
    name,
    slug,
    isActive,
    created: !id,
  });

  return { id: categoryRef.id };
});

export const adminDeleteCategory = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const categoryId = stringValue(request.data?.categoryId, "Category ID", 1, 128);
  const categoryRef = db.collection("categories").doc(categoryId);
  const snapshot = await categoryRef.get();
  if (!snapshot.exists) {
    throw new HttpsError("not-found", "This category could not be found.");
  }

  const inUse = await db.collection("writings").where("categoryId", "==", categoryId).limit(1).get();
  if (!inUse.empty) {
    throw new HttpsError(
      "failed-precondition",
      "This category is still used by one or more writings. Deactivate it instead of deleting it.",
    );
  }

  const data = snapshot.data() ?? {};
  await categoryRef.delete();
  await audit(actor, "delete_category", "category", categoryId, {
    name: data.name ?? "",
    slug: data.slug ?? "",
  });

  return { ok: true };
});

export const adminSeedCategories = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const now = Timestamp.now();
  let created = 0;

  for (const category of DEFAULT_CATEGORIES) {
    const existing = await db.collection("categories").where("slug", "==", category.slug).limit(1).get();
    if (!existing.empty) continue;
    await db.collection("categories").add({
      ...category,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    created += 1;
  }

  await audit(actor, "seed_categories", "category", "default-set", { created });
  return { created };
});
