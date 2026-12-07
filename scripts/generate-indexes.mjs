import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

const indexes = [];
const seen = new Set();

function add(collectionGroup, fields) {
  const normalized = fields.map(([fieldPath, mode]) =>
    mode === "CONTAINS" ? { fieldPath, arrayConfig: "CONTAINS" } : { fieldPath, order: mode },
  );
  const key = `${collectionGroup}:${JSON.stringify(normalized)}`;
  if (seen.has(key)) return;
  seen.add(key);
  indexes.push({ collectionGroup, queryScope: "COLLECTION", fields: normalized });
}

function combinations(items, maxSize) {
  const result = [];
  function walk(start, current) {
    if (current.length) result.push([...current]);
    if (current.length === maxSize) return;
    for (let index = start; index < items.length; index += 1) {
      current.push(items[index]);
      walk(index + 1, current);
      current.pop();
    }
  }
  walk(0, []);
  return result;
}

// Public library projections.
add("publicWritings", [["featured", "ASCENDING"], ["publishedAt", "DESCENDING"]]);
add("publicWritings", [["authorId", "ASCENDING"], ["publishedAt", "DESCENDING"]]);
const publicFilters = ["categoryId", "language", "searchTokens"];
for (const combo of combinations(publicFilters, 3)) {
  for (const order of ["DESCENDING", "ASCENDING"]) {
    add("publicWritings", [
      ...combo.map((field) => [field, field === "searchTokens" ? "CONTAINS" : "ASCENDING"]),
      ["publishedAt", order],
    ]);
  }
  add("publicWritings", [
    ...combo.map((field) => [field, field === "searchTokens" ? "CONTAINS" : "ASCENDING"]),
    ["titleLower", "ASCENDING"],
  ]);
}

// Student writing list.
add("writings", [["authorId", "ASCENDING"], ["updatedAt", "DESCENDING"]]);
add("writings", [["authorId", "ASCENDING"], ["status", "ASCENDING"], ["updatedAt", "DESCENDING"]]);
add("writings", [["authorId", "ASCENDING"], ["searchTokens", "CONTAINS"], ["updatedAt", "DESCENDING"]]);
add("writings", [
  ["authorId", "ASCENDING"],
  ["status", "ASCENDING"],
  ["searchTokens", "CONTAINS"],
  ["updatedAt", "DESCENDING"],
]);

// Editorial review queue.
add("writings", [["status", "ASCENDING"], ["submittedAt", "ASCENDING"]]);

// Administrative writing list. Cover every combination of the four UI filters
// with each supported sort. Author-only lists use the student-list indexes.
const adminFilters = ["status", "categoryId", "submissionType", "searchTokens"];
for (const combo of combinations(adminFilters, 4)) {
  for (const [orderField, order] of [
    ["updatedAt", "DESCENDING"],
    ["updatedAt", "ASCENDING"],
    ["createdAt", "DESCENDING"],
    ["createdAt", "ASCENDING"],
    ["titleLower", "ASCENDING"],
  ]) {
    add("writings", [
      ...combo.map((field) => [field, field === "searchTokens" ? "CONTAINS" : "ASCENDING"]),
      [orderField, order],
    ]);
  }
}

// Feedback, reviews, notifications, audit, users, categories.
add("feedback", [["writingId", "ASCENDING"], ["authorId", "ASCENDING"], ["createdAt", "DESCENDING"]]);
add("feedback", [["authorId", "ASCENDING"], ["createdAt", "DESCENDING"]]);
add("reviews", [["writingId", "ASCENDING"], ["createdAt", "DESCENDING"]]);
add("notifications", [["userId", "ASCENDING"], ["createdAt", "DESCENDING"]]);
add("notifications", [["userId", "ASCENDING"], ["isRead", "ASCENDING"], ["createdAt", "DESCENDING"]]);
add("auditLogs", [["action", "ASCENDING"], ["timestamp", "DESCENDING"]]);
add("users", [["role", "ASCENDING"], ["createdAt", "DESCENDING"]]);
add("users", [["role", "ASCENDING"], ["searchTokens", "CONTAINS"], ["createdAt", "DESCENDING"]]);
add("categories", [["isActive", "ASCENDING"], ["sortOrder", "ASCENDING"]]);

const output = {
  indexes: indexes.sort((a, b) =>
    `${a.collectionGroup}:${JSON.stringify(a.fields)}`.localeCompare(
      `${b.collectionGroup}:${JSON.stringify(b.fields)}`,
    ),
  ),
  fieldOverrides: [],
};

const destination = resolve("firestore.indexes.json");
writeFileSync(destination, `${JSON.stringify(output, null, 2)}\n`, "utf8");
console.log(`Wrote ${output.indexes.length} composite indexes to ${destination}`);
