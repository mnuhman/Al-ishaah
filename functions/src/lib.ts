import { createHash } from "node:crypto";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import {
  FieldValue,
  Timestamp,
  getFirestore,
  type DocumentData,
} from "firebase-admin/firestore";
import { HttpsError, type CallableRequest } from "firebase-functions/v2/https";
import mammoth from "mammoth";
import sanitizeHtml from "sanitize-html";
import { MAX_SEARCH_TOKENS } from "./constants";
import {
  copyStorageObject,
  downloadStorageObject,
  removeStorageObject,
  storageObjectInfo,
} from "./supabase";

if (!getApps().length) {
  initializeApp();
}

export const db = getFirestore();
export const auth = getAuth();
export const REGION = process.env.FUNCTIONS_REGION || "us-central1";

export interface Actor {
  uid: string;
  name: string;
  profile: DocumentData;
}

export interface SiteSettingsData {
  siteName: string;
  siteNameMl: string;
  tagline: string;
  taglineMl: string;
  aboutText: string;
  aboutTextMl: string;
  submissionGuidelines: string;
  privacyPolicy: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  maxUploadSizeMb: number;
  allowPublicDownloads: boolean;
}

export const DEFAULT_SETTINGS: SiteSettingsData = {
  siteName: "Student Writing Portal",
  siteNameMl: "വിദ്യാർത്ഥി രചനാ പോർട്ടൽ",
  tagline: "A home for student voices.",
  taglineMl: "വിദ്യാർത്ഥി ശബ്ദങ്ങൾക്ക് ഒരു വീട്.",
  aboutText:
    "The Student Writing Portal is a curated digital library dedicated to preserving and sharing literary work created by students. Poetry, short stories, essays, travelogues, memoirs, speeches, reviews and research writing all find a home here. Every submission is reviewed by our editorial team before it is published, and students retain authorship of their work.",
  aboutTextMl:
    "വിദ്യാർത്ഥികൾ എഴുതുന്ന സാഹിത്യരചനകൾ സംരക്ഷിക്കാനും പങ്കിടാനും സമർപ്പിച്ചിരിക്കുന്ന ഒരു ഡിജിറ്റൽ ഗ്രന്ഥശാലയാണ് വിദ്യാർത്ഥി രചനാ പോർട്ടൽ. കവിത, ചെറുകഥ, ലേഖനം, യാത്രാവിവരണം, അനുഭവക്കുറിപ്പ്, പ്രസംഗം, പുസ്തക നിരൂപണം, ഗവേഷണ രചന തുടങ്ങിയവയ്ക്ക് ഇവിടെ ഇടമുണ്ട്. പ്രസിദ്ധീകരണത്തിന് മുൻപ് ഓരോ രചനയും എഡിറ്റോറിയൽ സംഘം അവലോകനം ചെയ്യുന്നു.",
  submissionGuidelines:
    "1. Submit only your own original work.\n2. You may submit poetry, short stories, essays, travelogues, memoirs, speeches, book reviews, articles, Islamic literature, translations, research writing and other literary forms.\n3. Typed entries should be carefully proofread. Uploaded documents must be PDF, DOC or DOCX and no larger than 10 MB.\n4. Do not include another person's private information without consent.\n5. The editorial team may request revisions, and every revision must be resubmitted for review.\n6. Previously published work may be submitted only if you hold the rights to republish it.\n7. Plagiarism or AI-generated work presented as original may lead to rejection.\n8. By submitting, you confirm that the library may publish and preserve an approved version of your writing. You remain the author and retain copyright.",
  privacyPolicy:
    "We collect the account information needed to operate the library: your name, email address, student ID and class or batch. Your email address, account details, private drafts and review notes are never shown on the public website. Administrators can access submission records only for review, moderation and support purposes. Uploaded files are stored privately and are made publicly readable only after approval and explicit publication authorization. We do not sell personal data. To request correction or deletion of your account information, contact the library administrator.",
  contactEmail: "library@example.org",
  contactPhone: "",
  address: "",
  maxUploadSizeMb: 10,
  allowPublicDownloads: true,
};

export function serverTimestamp(): FieldValue {
  return FieldValue.serverTimestamp();
}

export function nowTimestamp(): Timestamp {
  return Timestamp.now();
}

export async function getSettings(): Promise<SiteSettingsData> {
  const snapshot = await db.doc("settings/general").get();
  if (!snapshot.exists) return { ...DEFAULT_SETTINGS };
  const data = snapshot.data() ?? {};
  return {
    ...DEFAULT_SETTINGS,
    ...data,
    maxUploadSizeMb:
      typeof data.maxUploadSizeMb === "number" && data.maxUploadSizeMb >= 1 && data.maxUploadSizeMb <= 25
        ? data.maxUploadSizeMb
        : DEFAULT_SETTINGS.maxUploadSizeMb,
    allowPublicDownloads:
      typeof data.allowPublicDownloads === "boolean"
        ? data.allowPublicDownloads
        : DEFAULT_SETTINGS.allowPublicDownloads,
  } as SiteSettingsData;
}

export function requireAuth(request: CallableRequest): { uid: string; token: CallableRequest["auth"] } {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Please sign in to continue.");
  }
  return { uid: request.auth.uid, token: request.auth };
}

export async function requireUser(request: CallableRequest, requireActive = true): Promise<Actor> {
  const { uid } = requireAuth(request);
  const snapshot = await db.collection("users").doc(uid).get();
  if (!snapshot.exists) {
    throw new HttpsError("failed-precondition", "Your user profile is not ready. Please sign in again.");
  }
  const profile = snapshot.data() as DocumentData;
  if (requireActive && profile.isActive !== true) {
    throw new HttpsError("permission-denied", "This account has been deactivated. Please contact the library administrator.");
  }
  return {
    uid,
    name: typeof profile.displayName === "string" && profile.displayName.trim() ? profile.displayName.trim() : "Student",
    profile,
  };
}

export async function requireAdmin(request: CallableRequest): Promise<Actor> {
  const actor = await requireUser(request);
  const claimIsAdmin = request.auth?.token?.admin === true;
  if (actor.profile.role !== "admin" || !claimIsAdmin) {
    throw new HttpsError("permission-denied", "Administrator access is required for this action.");
  }
  return actor;
}

export function requireEmailVerified(request: CallableRequest): void {
  if (request.auth?.token?.email_verified !== true) {
    throw new HttpsError(
      "failed-precondition",
      "Please verify your email address before submitting a writing. Check your inbox for the verification link.",
    );
  }
}

export function stringValue(value: unknown, field: string, min = 0, max = 5000): string {
  if (typeof value !== "string") {
    throw new HttpsError("invalid-argument", `${field} is required.`);
  }
  const trimmed = value.trim();
  if (trimmed.length < min) {
    throw new HttpsError("invalid-argument", `${field} must be at least ${min} characters.`);
  }
  if (trimmed.length > max) {
    throw new HttpsError("invalid-argument", `${field} must be ${max} characters or fewer.`);
  }
  return trimmed;
}

export function optionalString(value: unknown, field: string, max = 5000): string {
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") {
    throw new HttpsError("invalid-argument", `${field} must be text.`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new HttpsError("invalid-argument", `${field} must be ${max} characters or fewer.`);
  }
  return trimmed;
}

export function booleanValue(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") {
    throw new HttpsError("invalid-argument", `${field} must be true or false.`);
  }
  return value;
}

export function numberValue(value: unknown, field: string, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new HttpsError("invalid-argument", `${field} must be a number.`);
  }
  if (value < min || value > max) {
    throw new HttpsError("invalid-argument", `${field} must be between ${min} and ${max}.`);
  }
  return value;
}

export function emailValue(value: unknown): string {
  const email = stringValue(value, "Email address", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new HttpsError("invalid-argument", "Enter a valid email address.");
  }
  return email;
}

export function cleanHtml(input: string): string {
  return sanitizeHtml(input, {
    allowedTags: [
      "p",
      "br",
      "strong",
      "b",
      "em",
      "i",
      "u",
      "s",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "blockquote",
      "ul",
      "ol",
      "li",
      "a",
      "hr",
      "code",
      "pre",
      "sub",
      "sup",
    ],
    allowedAttributes: {
      a: ["href", "title", "rel"],
    },
    allowedSchemes: ["http", "https", "mailto"],
    allowProtocolRelative: false,
    disallowedTagsMode: "discard",
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" }),
    },
  });
}

export function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function countWords(text: string): number {
  if (!text.trim()) return 0;
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function titleLower(title: string): string {
  return title.trim().toLowerCase();
}

export function slugify(input: string): string {
  const base = input
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\p{Script=Malayalam}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return base || "writing";
}

export function buildSearchTokens(...parts: Array<string | string[] | null | undefined>): string[] {
  const seen = new Set<string>();
  const words: string[] = [];
  for (const part of parts) {
    const values = Array.isArray(part) ? part : [part];
    for (const value of values) {
      if (!value) continue;
      words.push(
        ...value
          .normalize("NFKC")
          .toLowerCase()
          .replace(/[^\p{L}\p{N}\s]/gu, " ")
          .split(/\s+/)
          .filter(Boolean),
      );
    }
  }

  // Full words come first so an exact search always works, then prefixes make
  // partial-word search possible using Firestore array-contains.
  for (const word of words) {
    const token = word.slice(0, 24);
    if (token.length < 2) continue;
    if (seen.size >= MAX_SEARCH_TOKENS) return [...seen];
    seen.add(token);
  }
  for (const word of words) {
    const limit = Math.min(word.length, 24);
    for (let length = 2; length < limit; length += 1) {
      if (seen.size >= MAX_SEARCH_TOKENS) return [...seen];
      seen.add(word.slice(0, length));
    }
  }
  return [...seen];
}

export function cleanKeywords(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const keyword = item.trim().slice(0, 40);
    if (!keyword) continue;
    seen.add(keyword);
    if (seen.size >= 20) break;
  }
  return [...seen];
}

export function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
}

export function emailHash(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

export function assertOwnedStoragePath(
  value: unknown,
  prefix: "documents" | "covers",
  uid: string,
  writingId: string,
): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") {
    throw new HttpsError("invalid-argument", "The uploaded file path is invalid.");
  }
  const path = value.replace(/\\/g, "/").trim();
  const expected = `${prefix}/${uid}/${writingId}/`;
  if (
    !path.startsWith(expected) ||
    path.includes("..") ||
    path.includes("//") ||
    Array.from(path).some((character) => character.charCodeAt(0) < 0x20) ||
    path.length > 400
  ) {
    throw new HttpsError("permission-denied", "The uploaded file does not belong to this writing.");
  }
  return path;
}

export function safeFileName(path: string): string {
  const base = path.split("/").pop() || "document";
  return base.replace(/[^\p{L}\p{N}._-]+/gu, "_").slice(0, 140) || "document";
}

export async function fileMetadata(path: string): Promise<{ size: number; contentType: string } | null> {
  return storageObjectInfo(path);
}

function startsWithBytes(buffer: Buffer, signature: number[]): boolean {
  return signature.every((value, index) => buffer[index] === value);
}

export async function assertDocumentSignature(path: string, extension: "pdf" | "doc" | "docx"): Promise<void> {
  let bytes: Buffer;
  try {
    const buffer = await downloadStorageObject(path);
    bytes = buffer.subarray(0, 12);
  } catch (error) {
    console.error(`Could not read the document at ${path}`, error);
    throw new HttpsError("failed-precondition", "The uploaded document could not be read. Upload it again.");
  }

  const valid =
    (extension === "pdf" && startsWithBytes(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) ||
    (extension === "doc" && startsWithBytes(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) ||
    (extension === "docx" && (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWithBytes(bytes, [0x50, 0x4b, 0x05, 0x06])));

  if (!valid) {
    throw new HttpsError(
      "invalid-argument",
      "The uploaded file contents do not match its extension. The file may be corrupted or renamed.",
    );
  }
}

export async function assertCoverSignature(path: string, extension: "jpg" | "jpeg" | "png" | "webp"): Promise<void> {
  let bytes: Buffer;
  try {
    const buffer = await downloadStorageObject(path);
    bytes = buffer.subarray(0, 16);
  } catch (error) {
    console.error(`Could not read the cover image at ${path}`, error);
    throw new HttpsError("failed-precondition", "The uploaded cover image could not be read. Upload it again.");
  }

  const valid =
    ((extension === "jpg" || extension === "jpeg") && startsWithBytes(bytes, [0xff, 0xd8, 0xff])) ||
    (extension === "png" && startsWithBytes(bytes, [0x89, 0x50, 0x4e, 0x47])) ||
    (extension === "webp" &&
      startsWithBytes(bytes, [0x52, 0x49, 0x46, 0x46]) &&
      bytes.subarray(8, 12).toString("ascii") === "WEBP");

  if (!valid) {
    throw new HttpsError(
      "invalid-argument",
      "The uploaded cover image contents do not match its extension. The file may be corrupted or renamed.",
    );
  }
}

export async function deleteStorageFile(path: string | null | undefined): Promise<void> {
  if (!path) return;
  try {
    await removeStorageObject(path);
  } catch (error) {
    console.error(`Could not delete storage file ${path}`, error);
  }
}

export async function audit(
  actor: { uid: string; name: string },
  action: string,
  entityType: string,
  entityId: string,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await db.collection("auditLogs").add({
    actorId: actor.uid,
    actorName: actor.name,
    action,
    entityType,
    entityId,
    timestamp: FieldValue.serverTimestamp(),
    metadata,
  });
}

export async function notify(
  userId: string,
  type: string,
  title: string,
  message: string,
  writingId: string | null = null,
): Promise<void> {
  await db.collection("notifications").add({
    userId,
    writingId,
    type,
    title,
    message,
    isRead: false,
    createdAt: FieldValue.serverTimestamp(),
  });
}

export async function assertCategory(categoryId: string, requireActive = true): Promise<DocumentData> {
  const snapshot = await db.collection("categories").doc(categoryId).get();
  if (!snapshot.exists) {
    throw new HttpsError("invalid-argument", "The selected category could not be found.");
  }
  const data = snapshot.data() as DocumentData;
  if (requireActive && data.isActive !== true) {
    throw new HttpsError("failed-precondition", "The selected category is no longer available for submissions.");
  }
  return data;
}

export interface PublicationAssets {
  publicFilePath: string | null;
  publicDocumentHtml: string | null;
  publicCoverImagePath: string | null;
}

export async function preparePublicationAssets(
  writingId: string,
  data: DocumentData,
): Promise<PublicationAssets> {
  let publicFilePath: string | null = null;
  let publicDocumentHtml: string | null = null;
  let publicCoverImagePath: string | null = null;

  try {
    if (data.submissionType === "file") {
      const originalPath = typeof data.originalFilePath === "string" ? data.originalFilePath : null;
      if (!originalPath) {
        throw new HttpsError("failed-precondition", "The submitted document could not be found.");
      }
      const metadata = await fileMetadata(originalPath);
      if (!metadata) {
        throw new HttpsError("failed-precondition", "The submitted document is missing from storage. Ask the student to upload it again.");
      }
      const extension = originalPath.split(".").pop()?.toLowerCase() ?? "";
      if (extension === "doc" && data.allowOriginalDownload !== true) {
        throw new HttpsError(
          "failed-precondition",
          "Legacy .doc files cannot be displayed in a browser. Enable original download or ask the student to resubmit as DOCX or PDF.",
        );
      }
      const destination = `public/documents/${writingId}/${safeFileName(originalPath)}`;
      // PDFs must be copied so the public browser viewer can render them. DOCX
      // files are converted to HTML and only copied when the author permits an
      // original-document download. Legacy DOC files are download-only and are
      // rejected above unless download permission is enabled.
      const shouldCopyOriginal = extension !== "docx" || data.allowOriginalDownload === true;
      if (shouldCopyOriginal) {
        await copyStorageObject(originalPath, destination);
        publicFilePath = destination;
      }

      if (extension === "docx") {
        try {
          const buffer = await downloadStorageObject(originalPath);
          const converted = await mammoth.convertToHtml({ buffer });
          const cleaned = cleanHtml(converted.value);
          if (cleaned.length > 900_000) {
            throw new HttpsError(
              "failed-precondition",
              "The converted document is too large to publish as readable text. Ask the student to submit a shorter document or a PDF.",
            );
          }
          publicDocumentHtml = cleaned;
        } catch (error) {
          if (error instanceof HttpsError) throw error;
          throw new HttpsError(
            "failed-precondition",
            "The DOCX file could not be converted for public reading. Ask the student to upload a valid DOCX or PDF.",
          );
        }
      }
    }

    const coverPath = typeof data.coverImagePath === "string" ? data.coverImagePath : null;
    if (coverPath) {
      const coverMetadata = await fileMetadata(coverPath);
      if (coverMetadata) {
        const coverDestination = `public/covers/${writingId}/${safeFileName(coverPath)}`;
        await copyStorageObject(coverPath, coverDestination);
        publicCoverImagePath = coverDestination;
      }
    }

    return { publicFilePath, publicDocumentHtml, publicCoverImagePath };
  } catch (error) {
    await Promise.all([
      deleteStorageFile(publicFilePath),
      deleteStorageFile(publicCoverImagePath),
    ]);
    throw error;
  }
}

export async function removePublicationAssets(data: DocumentData): Promise<void> {
  await Promise.all([
    deleteStorageFile(typeof data.publicFilePath === "string" ? data.publicFilePath : null),
    deleteStorageFile(typeof data.publicCoverImagePath === "string" ? data.publicCoverImagePath : null),
  ]);
}

export function publicProjectionData(writingId: string, data: DocumentData): DocumentData {
  void writingId;
  const publishedAt = data.publishedAt instanceof Timestamp ? data.publishedAt : Timestamp.now();
  return {
    title: data.title ?? "",
    titleLower: data.titleLower ?? titleLower(String(data.title ?? "")),
    slug: data.slug ?? slugify(String(data.title ?? "")),
    description: data.description ?? "",
    keywords: Array.isArray(data.keywords) ? data.keywords : [],
    searchTokens: Array.isArray(data.searchTokens) ? data.searchTokens : [],
    categoryId: data.categoryId ?? "",
    categoryName: data.categoryName ?? "",
    authorId: data.authorId ?? "",
    authorDisplayName: data.authorDisplayName ?? "",
    language: data.language === "ml" ? "ml" : "en",
    submissionType: data.submissionType === "file" ? "file" : "typed",
    content: data.content ?? null,
    contentFormat: data.contentFormat ?? null,
    coverImagePath: null,
    publicFilePath: data.publicFilePath ?? null,
    publicDocumentHtml: data.publicDocumentHtml ?? null,
    publicCoverImagePath: data.publicCoverImagePath ?? null,
    allowOriginalDownload: data.allowOriginalDownload === true,
    status: "approved",
    visibility: "public",
    featured: data.featured === true,
    wordCount: typeof data.wordCount === "number" ? data.wordCount : 0,
    version: typeof data.version === "number" ? data.version : 1,
    publishedAt,
    createdAt: publishedAt,
    updatedAt: Timestamp.now(),
    submittedAt: null,
    reviewedAt: null,
    reviewedBy: null,
    authorStudentId: null,
    originalFilePath: null,
    originalFileName: null,
    originalFileType: null,
    originalFileSize: null,
    originalFileStorage: null,
    coverImageStorage: null,
    declarationAcceptedAt: null,
  };
}

export async function writePublicProjection(writingId: string, data: DocumentData): Promise<void> {
  await db.collection("publicWritings").doc(writingId).set(publicProjectionData(writingId, data));
}

export async function deletePublicProjection(writingId: string): Promise<void> {
  await db.collection("publicWritings").doc(writingId).delete();
}

export async function syncPublicAuthor(uid: string): Promise<void> {
  const userSnapshot = await db.collection("users").doc(uid).get();
  if (!userSnapshot.exists) {
    await db.collection("publicAuthors").doc(uid).delete();
    return;
  }
  const user = userSnapshot.data() as DocumentData;
  if (user.role !== "student" || user.isActive !== true || user.profileVisibility !== "public") {
    await db.collection("publicAuthors").doc(uid).delete();
    return;
  }
  const countSnapshot = await db
    .collection("writings")
    .where("authorId", "==", uid)
    .where("status", "==", "approved")
    .count()
    .get();
  const writingCount = Number(countSnapshot.data().count);
  if (writingCount === 0) {
    await db.collection("publicAuthors").doc(uid).delete();
    return;
  }
  await db.collection("publicAuthors").doc(uid).set({
    displayName: user.displayName ?? "Student",
    className: user.className ?? null,
    bio: user.bio ?? "",
    avatarUrl: user.avatarUrl ?? null,
    writingCount,
    joinedAt: user.createdAt ?? Timestamp.now(),
    updatedAt: Timestamp.now(),
  });
}

export async function syncAuthorName(uid: string, displayName: string): Promise<void> {
  await syncPublicAuthor(uid);
  const snapshot = await db
    .collection("writings")
    .where("authorId", "==", uid)
    .where("status", "==", "approved")
    .limit(400)
    .get();
  if (snapshot.empty) return;
  for (const group of chunk(snapshot.docs, 150)) {
    const batch = db.batch();
    for (const document of group) {
      batch.update(document.ref, { authorDisplayName: displayName });
      batch.set(
        db.collection("publicWritings").doc(document.id),
        { authorDisplayName: displayName },
        { merge: true },
      );
    }
    await batch.commit();
  }
}
