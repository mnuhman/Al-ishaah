import { Timestamp, type DocumentData } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import { coverExtension, documentExtension } from "./file-validation";
import { SUPABASE_BUCKET } from "./supabase";
import {
  REGION,
  assertCategory,
  assertCoverSignature,
  assertDocumentSignature,
  assertOwnedStoragePath,
  booleanValue,
  buildSearchTokens,
  cleanHtml,
  cleanKeywords,
  countWords,
  db,
  deleteStorageFile,
  fileMetadata,
  getSettings,
  optionalString,
  plainText,
  preparePublicationAssets,
  publicProjectionData,
  removePublicationAssets,
  requireAdmin,
  requireEmailVerified,
  requireUser,
  safeFileName,
  slugify,
  stringValue,
  syncPublicAuthor,
  titleLower,
  type Actor,
  type PublicationAssets,
} from "./lib";

const WRITINGS = "writings";
const PUBLIC_WRITINGS = "publicWritings";
const REVIEWS = "reviews";
const FEEDBACK = "feedback";
const NOTIFICATIONS = "notifications";
const AUDIT_LOGS = "auditLogs";

const EDITABLE_STATUSES = new Set(["draft", "revision_requested"]);
const REVIEW_ACTIONS = [
  "approve",
  "revision",
  "reject",
  "unpublish",
  "restore",
  "archive",
  "internal_note",
] as const;

type ReviewDecisionAction = (typeof REVIEW_ACTIONS)[number];

const REVIEW_ACTION_MAP: Record<Exclude<ReviewDecisionAction, "internal_note">, string> = {
  approve: "approved",
  revision: "revision_requested",
  reject: "rejected",
  unpublish: "unpublished",
  restore: "restored",
  archive: "archived",
};

interface WritingSaveResult {
  writingId: string;
  status: string;
  version: number;
  previousOriginalPath: string | null;
  previousCoverPath: string | null;
  changed: boolean;
}

function writingIdValue(value: unknown): string {
  const id = stringValue(value, "Writing ID", 8, 128);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new HttpsError("invalid-argument", "The writing ID is not valid.");
  }
  return id;
}

function requestIdValue(value: unknown): string {
  const id = stringValue(value, "Request ID", 8, 160);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new HttpsError("invalid-argument", "The request ID is not valid.");
  }
  return id;
}

function languageValue(value: unknown): "en" | "ml" {
  if (value !== "en" && value !== "ml") {
    throw new HttpsError("invalid-argument", "Choose English or Malayalam as the writing language.");
  }
  return value;
}

function submissionTypeValue(value: unknown): "typed" | "file" {
  if (value !== "typed" && value !== "file") {
    throw new HttpsError("invalid-argument", "Choose whether the writing is typed or uploaded as a document.");
  }
  return value;
}

function decisionActionValue(value: unknown): ReviewDecisionAction {
  if (typeof value !== "string" || !(REVIEW_ACTIONS as readonly string[]).includes(value)) {
    throw new HttpsError("invalid-argument", "Choose a valid review decision.");
  }
  return value as ReviewDecisionAction;
}

function cleanFileName(value: unknown, fallbackPath: string): string {
  const provided = optionalString(value, "File name", 200);
  const candidate = (provided || fallbackPath).split(/[\\/]/).pop() ?? "document";
  return candidate.replace(/\p{Cc}/gu, "").slice(0, 180) || safeFileName(fallbackPath);
}

function existingUploadedAt(
  existing: DocumentData | null,
  field: "originalFileStorage" | "coverImageStorage",
  path: string | null,
): Timestamp | null {
  if (!existing || !path) return null;
  const metadata = existing[field];
  if (!metadata || typeof metadata !== "object") return null;
  const record = metadata as DocumentData;
  if (record.path !== path || !(record.uploadedAt instanceof Timestamp)) return null;
  return record.uploadedAt as Timestamp;
}

interface FileInput {
  originalFilePath: string | null;
  originalFileName: string | null;
  originalFileType: string | null;
  originalFileSize: number | null;
}

interface CoverInput {
  coverImagePath: string | null;
  coverImageName: string | null;
  coverImageType: string | null;
  coverImageSize: number | null;
}

async function resolveDocument(
  requestData: Record<string, unknown>,
  actor: Actor,
  writingId: string,
  submissionType: "typed" | "file",
  requireUploaded: boolean,
): Promise<FileInput> {
  if (submissionType === "typed") {
    return {
      originalFilePath: null,
      originalFileName: null,
      originalFileType: null,
      originalFileSize: null,
    };
  }

  const path = assertOwnedStoragePath(requestData.originalFilePath, "documents", actor.uid, writingId);
  if (!path) {
    if (requireUploaded) {
      throw new HttpsError("invalid-argument", "Upload a PDF, DOC or DOCX document before submitting this writing.");
    }
    return {
      originalFilePath: null,
      originalFileName: null,
      originalFileType: null,
      originalFileSize: null,
    };
  }

  const extension = documentExtension(path);
  const settings = await getSettings();
  const metadata = await fileMetadata(path);
  if (!metadata) {
    throw new HttpsError("failed-precondition", "The uploaded document could not be found in storage. Upload it again.");
  }
  if (metadata.size <= 0) {
    throw new HttpsError("invalid-argument", "The uploaded document is empty.");
  }
  if (metadata.size > settings.maxUploadSizeMb * 1024 * 1024) {
    throw new HttpsError(
      "invalid-argument",
      `The uploaded document is too large. The maximum size is ${settings.maxUploadSizeMb} MB.`,
    );
  }

  const expectedTypes: Record<string, string[]> = {
    pdf: ["application/pdf", "application/octet-stream"],
    doc: ["application/msword", "application/octet-stream"],
    docx: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/octet-stream",
    ],
  };
  if (metadata.contentType && !expectedTypes[extension].includes(metadata.contentType)) {
    throw new HttpsError("invalid-argument", "The uploaded document type does not match its file extension.");
  }

  await assertDocumentSignature(path, extension);

  return {
    originalFilePath: path,
    originalFileName: cleanFileName(requestData.originalFileName, path),
    originalFileType: metadata.contentType || (extension === "pdf" ? "application/pdf" : `application/${extension}`),
    originalFileSize: metadata.size,
  };
}

async function resolveCover(
  requestData: Record<string, unknown>,
  actor: Actor,
  writingId: string,
  existingPath: string | null,
): Promise<CoverInput> {
  const path = assertOwnedStoragePath(requestData.coverImagePath, "covers", actor.uid, writingId);
  if (!path) {
    return { coverImagePath: null, coverImageName: null, coverImageType: null, coverImageSize: null };
  }

  const extension = coverExtension(path);
  const metadata = await fileMetadata(path);
  if (!metadata) {
    throw new HttpsError("failed-precondition", "The uploaded cover image could not be found in storage.");
  }
  if (metadata.size <= 0 || metadata.size > 5 * 1024 * 1024) {
    throw new HttpsError("invalid-argument", "Cover images must be 5 MB or smaller.");
  }
  if (metadata.contentType && !metadata.contentType.startsWith("image/")) {
    throw new HttpsError("invalid-argument", "The uploaded cover file is not an image.");
  }
  if (path !== existingPath) {
    await assertCoverSignature(path, extension);
  }

  return {
    coverImagePath: path,
    coverImageName: cleanFileName(requestData.coverImageName, path),
    coverImageType: metadata.contentType || null,
    coverImageSize: metadata.size,
  };
}

async function cleanupReplacedFiles(
  previousOriginalPath: string | null,
  nextOriginalPath: string | null,
  previousCoverPath: string | null,
  nextCoverPath: string | null,
): Promise<void> {
  const deletions: Promise<void>[] = [];
  if (previousOriginalPath && previousOriginalPath !== nextOriginalPath) {
    deletions.push(deleteStorageFile(previousOriginalPath));
  }
  if (previousCoverPath && previousCoverPath !== nextCoverPath) {
    deletions.push(deleteStorageFile(previousCoverPath));
  }
  await Promise.all(deletions);
}

async function safeSyncPublicAuthor(uid: string): Promise<void> {
  try {
    await syncPublicAuthor(uid);
  } catch (error) {
    console.error(`Could not refresh the public author profile for ${uid}`, error);
  }
}

function reviewNotification(
  action: Exclude<ReviewDecisionAction, "internal_note">,
  title: string,
  comment: string,
): { type: string; title: string; message: string } {
  const suffix = comment ? `\n\n${comment}` : "";
  switch (action) {
    case "approve":
      return {
        type: "writing_approved",
        title: "Writing approved",
        message: `"${title}" is now published in the public library.${suffix}`,
      };
    case "revision":
      return {
        type: "revision_requested",
        title: "Revision requested",
        message: `The editorial team has requested a revision of "${title}".${suffix}`,
      };
    case "reject":
      return {
        type: "writing_rejected",
        title: "Submission rejected",
        message: `"${title}" was not accepted for publication.${suffix}`,
      };
    case "unpublish":
      return {
        type: "writing_unpublished",
        title: "Writing unpublished",
        message: `"${title}" has been removed from the public library.${suffix}`,
      };
    case "restore":
      return {
        type: "writing_restored",
        title: "Writing restored",
        message: `"${title}" is available in the public library again.${suffix}`,
      };
    case "archive":
      return {
        type: "writing_archived",
        title: "Writing archived",
        message: `"${title}" has been moved to the archive.${suffix}`,
      };
  }
}

function submissionNotification(title: string): { type: string; title: string; message: string } {
  return {
    type: "submission_received",
    title: "Submission received",
    message: `"${title}" has been submitted for editorial review. You will receive a notification when a decision is made.`,
  };
}

function addNotification(
  transaction: FirebaseFirestore.Transaction,
  userId: string,
  writingId: string | null,
  notification: { type: string; title: string; message: string },
  now: Timestamp,
): void {
  const reference = db.collection(NOTIFICATIONS).doc();
  transaction.set(reference, {
    userId,
    writingId,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    isRead: false,
    createdAt: now,
  });
}

function addAudit(
  transaction: FirebaseFirestore.Transaction,
  actor: Actor,
  action: string,
  writingId: string,
  metadata: Record<string, unknown>,
  now: Timestamp,
): void {
  const reference = db.collection(AUDIT_LOGS).doc();
  transaction.set(reference, {
    actorId: actor.uid,
    actorName: actor.name,
    action,
    entityType: "writing",
    entityId: writingId,
    timestamp: now,
    metadata,
  });
}

function addFeedback(
  transaction: FirebaseFirestore.Transaction,
  writing: DocumentData,
  action: string,
  comment: string,
  actor: Actor,
  now: Timestamp,
): void {
  const reference = db.collection(FEEDBACK).doc();
  transaction.set(reference, {
    writingId: writing.id ?? "",
    authorId: writing.authorId ?? "",
    reviewerName: actor.name,
    action,
    comment,
    version: typeof writing.version === "number" ? writing.version : 1,
    createdAt: now,
  });
}

function addReview(
  transaction: FirebaseFirestore.Transaction,
  writingId: string,
  writing: DocumentData,
  action: string,
  comment: string,
  actor: Actor,
  now: Timestamp,
): void {
  const reference = db.collection(REVIEWS).doc();
  transaction.set(reference, {
    writingId,
    reviewerId: actor.uid,
    reviewerName: actor.name,
    action,
    comment,
    versionReviewed: typeof writing.version === "number" ? writing.version : 1,
    createdAt: now,
  });
}

export const saveWriting = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireUser(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const writingId = writingIdValue(data.writingId);
  const requestId = requestIdValue(data.requestId);
  const submit = booleanValue(data.submit, "Submission status");
  if (submit) requireEmailVerified(request);

  const title = stringValue(data.title, "Title", 3, 180);
  const description = optionalString(data.description, "Description", 700);
  const categoryId = stringValue(data.categoryId, "Category", 1, 128);
  const language = languageValue(data.language);
  const submissionType = submissionTypeValue(data.submissionType);
  const keywords = cleanKeywords(data.keywords);
  const declarationAccepted = data.declarationAccepted === true;
  const category = await assertCategory(categoryId, true);
  const categoryName = typeof category.name === "string" ? category.name : "";

  let content: string | null = null;
  let wordCount = 0;
  if (submissionType === "typed") {
    if (typeof data.content !== "string") {
      if (submit) {
        throw new HttpsError("invalid-argument", "Write the text of your submission before submitting it.");
      }
    } else {
      content = cleanHtml(data.content);
      if (content.length > 900_000) {
        throw new HttpsError("invalid-argument", "This writing is too long to save. Shorten it and try again.");
      }
      wordCount = countWords(plainText(content));
    }
    if (submit && wordCount === 0) {
      throw new HttpsError("invalid-argument", "Write the text of your submission before submitting it.");
    }
  }

  if (submit && !declarationAccepted) {
    throw new HttpsError("failed-precondition", "Accept the submission declaration before submitting your writing.");
  }

  const writingRef = db.collection(WRITINGS).doc(writingId);
  const existingSnapshot = await writingRef.get();
  const existing = existingSnapshot.exists ? (existingSnapshot.data() as DocumentData) : null;
  if (existing && existing.authorId !== actor.uid) {
    throw new HttpsError("permission-denied", "This writing belongs to another account.");
  }
  if (existing && !EDITABLE_STATUSES.has(String(existing.status))) {
    throw new HttpsError(
      "failed-precondition",
      "This writing can no longer be edited because it is already in review or has been published.",
    );
  }

  const existingOriginalPath = typeof existing?.originalFilePath === "string" ? existing.originalFilePath : null;
  const existingCoverPath = typeof existing?.coverImagePath === "string" ? existing.coverImagePath : null;
  let fileInput: FileInput;
  let coverInput: CoverInput;
  try {
    fileInput = await resolveDocument(data, actor, writingId, submissionType, submit);
    coverInput = await resolveCover(data, actor, writingId, existingCoverPath);
  } catch (error) {
    // A newly uploaded file that fails server-side validation must not be left
    // behind. Only paths that match this user's own writing prefix are removed.
    const requestedOriginal = (() => {
      try {
        return assertOwnedStoragePath(data.originalFilePath, "documents", actor.uid, writingId);
      } catch {
        return null;
      }
    })();
    if (requestedOriginal && requestedOriginal !== existingOriginalPath) {
      await deleteStorageFile(requestedOriginal);
    }
    const requestedCover = (() => {
      try {
        return assertOwnedStoragePath(data.coverImagePath, "covers", actor.uid, writingId);
      } catch {
        return null;
      }
    })();
    if (requestedCover && requestedCover !== existingCoverPath) {
      await deleteStorageFile(requestedCover);
    }
    throw error;
  }

  if (submissionType === "file" && !fileInput.originalFilePath && submit) {
    throw new HttpsError("invalid-argument", "Upload a PDF, DOC or DOCX document before submitting this writing.");
  }

  const searchTokens = buildSearchTokens(title, description, keywords, categoryName, actor.name);
  const now = Timestamp.now();
  let result: WritingSaveResult | null = null;

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(writingRef);
    const current = snapshot.exists ? (snapshot.data() as DocumentData) : null;
    if (current && current.authorId !== actor.uid) {
      throw new HttpsError("permission-denied", "This writing belongs to another account.");
    }
    if (current && !EDITABLE_STATUSES.has(String(current.status))) {
      throw new HttpsError(
        "failed-precondition",
        "This writing can no longer be edited because it is already in review or has been published.",
      );
    }
    if (current && current.lastRequestId === requestId) {
      result = {
        writingId,
        status: String(current.status ?? "draft"),
        version: typeof current.version === "number" ? current.version : 1,
        previousOriginalPath: null,
        previousCoverPath: null,
        changed: false,
      };
      return;
    }

    const previousVersion = typeof current?.version === "number" ? current.version : 1;
    const hasBeenSubmitted = current?.submittedAt instanceof Timestamp;
    const version = current ? previousVersion + (submit && hasBeenSubmitted ? 1 : 0) : 1;
    const status = submit ? "pending" : "draft";
    const submittedAt = submit ? now : (current?.submittedAt as Timestamp | undefined) ?? null;
    const declarationAcceptedAt = declarationAccepted
      ? now
      : (current?.declarationAcceptedAt as Timestamp | undefined) ?? null;
    const payload: DocumentData = {
      title,
      titleLower: titleLower(title),
      slug: slugify(title),
      description,
      keywords,
      searchTokens,
      categoryId,
      categoryName,
      authorId: actor.uid,
      authorDisplayName: actor.name,
      authorStudentId: typeof actor.profile.studentId === "string" ? actor.profile.studentId : null,
      language,
      submissionType,
      content,
      contentFormat: submissionType === "typed" ? "html" : null,
      originalFilePath: fileInput.originalFilePath,
      originalFileName: fileInput.originalFileName,
      originalFileType: fileInput.originalFileType,
      originalFileSize: fileInput.originalFileSize,
      originalFileStorage: fileInput.originalFilePath
        ? {
            bucket: SUPABASE_BUCKET,
            path: fileInput.originalFilePath,
            originalName: fileInput.originalFileName ?? safeFileName(fileInput.originalFilePath),
            mimeType: fileInput.originalFileType ?? "",
            size: fileInput.originalFileSize ?? 0,
            uploaderUid: actor.uid,
            uploadedAt:
              existingUploadedAt(existing, "originalFileStorage", fileInput.originalFilePath) ?? now,
            writingId,
          }
        : null,
      coverImagePath: coverInput.coverImagePath,
      coverImageStorage: coverInput.coverImagePath
        ? {
            bucket: SUPABASE_BUCKET,
            path: coverInput.coverImagePath,
            originalName: coverInput.coverImageName ?? safeFileName(coverInput.coverImagePath),
            mimeType: coverInput.coverImageType ?? "",
            size: coverInput.coverImageSize ?? 0,
            uploaderUid: actor.uid,
            uploadedAt:
              existingUploadedAt(existing, "coverImageStorage", coverInput.coverImagePath) ?? now,
            writingId,
          }
        : null,
      publicFilePath: null,
      publicDocumentHtml: null,
      publicCoverImagePath: null,
      allowOriginalDownload: submissionType === "file" ? data.allowOriginalDownload === true : false,
      status,
      visibility: "private",
      featured: false,
      wordCount,
      version,
      createdAt: current?.createdAt ?? now,
      updatedAt: now,
      submittedAt,
      publishedAt: null,
      reviewedAt: null,
      reviewedBy: null,
      declarationAcceptedAt,
      lastRequestId: requestId,
    };

    transaction.set(writingRef, payload);
    transaction.delete(db.collection(PUBLIC_WRITINGS).doc(writingId));

    if (submit) {
      addNotification(transaction, actor.uid, writingId, submissionNotification(title), now);
      addAudit(transaction, actor, "submit_writing", writingId, { title, version }, now);
    }

    result = {
      writingId,
      status,
      version,
      previousOriginalPath: existingOriginalPath,
      previousCoverPath: existingCoverPath,
      changed: true,
    };
  }).catch(async (error) => {
    await Promise.all([
      fileInput.originalFilePath && fileInput.originalFilePath !== existingOriginalPath
        ? deleteStorageFile(fileInput.originalFilePath)
        : Promise.resolve(),
      coverInput.coverImagePath && coverInput.coverImagePath !== existingCoverPath
        ? deleteStorageFile(coverInput.coverImagePath)
        : Promise.resolve(),
    ]);
    throw error;
  });

  const saved = result as WritingSaveResult | null;
  if (!saved) {
    throw new HttpsError("internal", "The writing could not be saved. Please try again.");
  }
  if (saved.changed) {
    await cleanupReplacedFiles(
      saved.previousOriginalPath,
      fileInput.originalFilePath,
      saved.previousCoverPath,
      coverInput.coverImagePath,
    );
  }
  return { writingId: saved.writingId, status: saved.status, version: saved.version };
});

export const submitWriting = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireUser(request);
  requireEmailVerified(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const writingId = writingIdValue(data.writingId);
  const requestId = requestIdValue(data.requestId);
  const writingRef = db.collection(WRITINGS).doc(writingId);
  const snapshot = await writingRef.get();
  if (!snapshot.exists) {
    throw new HttpsError("not-found", "This writing could not be found.");
  }
  const writing = snapshot.data() as DocumentData;
  if (writing.authorId !== actor.uid) {
    throw new HttpsError("permission-denied", "This writing belongs to another account.");
  }
  if (!EDITABLE_STATUSES.has(String(writing.status))) {
    throw new HttpsError("failed-precondition", "Only drafts and revision requests can be submitted.");
  }
  if (writing.lastRequestId === requestId) {
    return { status: String(writing.status), version: Number(writing.version ?? 1) };
  }
  if (!(writing.declarationAcceptedAt instanceof Timestamp)) {
    throw new HttpsError("failed-precondition", "Accept the submission declaration before submitting your writing.");
  }
  await assertCategory(String(writing.categoryId ?? ""), true);

  if (writing.submissionType === "file") {
    const path = typeof writing.originalFilePath === "string" ? writing.originalFilePath : "";
    if (!path) {
      throw new HttpsError("failed-precondition", "Upload a PDF, DOC or DOCX document before submitting this writing.");
    }
    const metadata = await fileMetadata(path);
    if (!metadata) {
      throw new HttpsError("failed-precondition", "The uploaded document is missing. Upload it again.");
    }
    await assertDocumentSignature(path, documentExtension(path));
  } else {
    const text = plainText(typeof writing.content === "string" ? writing.content : "");
    if (!text) {
      throw new HttpsError("invalid-argument", "Write the text of your submission before submitting it.");
    }
  }

  const now = Timestamp.now();
  let result: { status: string; version: number } | null = null;
  await db.runTransaction(async (transaction) => {
    const currentSnapshot = await transaction.get(writingRef);
    if (!currentSnapshot.exists) {
      throw new HttpsError("not-found", "This writing could not be found.");
    }
    const current = currentSnapshot.data() as DocumentData;
    if (current.authorId !== actor.uid) {
      throw new HttpsError("permission-denied", "This writing belongs to another account.");
    }
    if (!EDITABLE_STATUSES.has(String(current.status))) {
      throw new HttpsError("failed-precondition", "Only drafts and revision requests can be submitted.");
    }
    if (current.lastRequestId === requestId) {
      result = {
        status: String(current.status),
        version: Number(current.version ?? 1),
      };
      return;
    }
    const hasBeenSubmitted = current.submittedAt instanceof Timestamp;
    const version = (typeof current.version === "number" ? current.version : 1) + (hasBeenSubmitted ? 1 : 0);
    const updates = {
      status: "pending",
      visibility: "private",
      submittedAt: now,
      updatedAt: now,
      reviewedAt: null,
      reviewedBy: null,
      featured: false,
      version,
      lastRequestId: requestId,
    };
    transaction.update(writingRef, updates);
    transaction.delete(db.collection(PUBLIC_WRITINGS).doc(writingId));
    addNotification(
      transaction,
      actor.uid,
      writingId,
      submissionNotification(String(current.title ?? "Your writing")),
      now,
    );
    addAudit(transaction, actor, "submit_writing", writingId, {
      title: current.title ?? "",
      version,
    }, now);
    result = { status: "pending", version };
  });

  const submitted = result as { status: string; version: number } | null;
  if (!submitted) {
    throw new HttpsError("internal", "The writing could not be submitted. Please try again.");
  }
  return submitted;
});

export const withdrawWriting = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireUser(request);
  const writingId = writingIdValue(request.data?.writingId);
  const writingRef = db.collection(WRITINGS).doc(writingId);
  const now = Timestamp.now();

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(writingRef);
    if (!snapshot.exists) {
      throw new HttpsError("not-found", "This writing could not be found.");
    }
    const writing = snapshot.data() as DocumentData;
    if (writing.authorId !== actor.uid) {
      throw new HttpsError("permission-denied", "This writing belongs to another account.");
    }
    if (writing.status === "draft") return;
    if (writing.status !== "pending") {
      throw new HttpsError(
        "failed-precondition",
        "A submission can only be withdrawn while it is waiting to be reviewed. Contact the library if review has already started.",
      );
    }
    transaction.update(writingRef, {
      status: "draft",
      visibility: "private",
      updatedAt: now,
      reviewedAt: null,
      reviewedBy: null,
      lastRequestId: null,
    });
    addAudit(transaction, actor, "withdraw_writing", writingId, {
      title: writing.title ?? "",
      version: writing.version ?? 1,
    }, now);
  });

  return { ok: true };
});

export const startReview = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const writingId = writingIdValue(request.data?.writingId);
  const writingRef = db.collection(WRITINGS).doc(writingId);
  const now = Timestamp.now();

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(writingRef);
    if (!snapshot.exists) {
      throw new HttpsError("not-found", "This writing could not be found.");
    }
    const writing = snapshot.data() as DocumentData;
    if (writing.status !== "pending") {
      throw new HttpsError("failed-precondition", "Only pending submissions can be opened for review.");
    }
    transaction.update(writingRef, {
      status: "under_review",
      reviewedAt: now,
      reviewedBy: actor.uid,
      updatedAt: now,
    });
    addReview(transaction, writingId, writing, "started_review", "", actor, now);
    addFeedback(
      transaction,
      { ...writing, id: writingId },
      "started_review",
      "Your writing is now being reviewed by the editorial team.",
      actor,
      now,
    );
    addNotification(
      transaction,
      String(writing.authorId),
      writingId,
      {
        type: "review_started",
        title: "Review started",
        message: `The editorial team has started reviewing "${writing.title ?? "your writing"}".`,
      },
      now,
    );
    addAudit(transaction, actor, "start_review", writingId, {
      title: writing.title ?? "",
      version: writing.version ?? 1,
    }, now);
  });

  return { ok: true };
});

export const reviewWriting = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const writingId = writingIdValue(data.writingId);
  const action = decisionActionValue(data.action);
  const comment = optionalString(data.comment, "Comment", 3000);
  const publishDocument = data.publishDocument === undefined ? true : booleanValue(data.publishDocument, "Publish document");
  const allowOriginalDownload =
    data.allowOriginalDownload === undefined
      ? undefined
      : booleanValue(data.allowOriginalDownload, "Original download permission");
  const featured =
    data.featured === undefined ? undefined : booleanValue(data.featured, "Featured status");

  if ((action === "revision" || action === "reject" || action === "internal_note") && comment.length < 3) {
    throw new HttpsError("invalid-argument", "Write a short comment for this review decision.");
  }

  const writingRef = db.collection(WRITINGS).doc(writingId);
  const snapshot = await writingRef.get();
  if (!snapshot.exists) {
    throw new HttpsError("not-found", "This writing could not be found.");
  }
  const writing = snapshot.data() as DocumentData;

  const requiredStatus: Record<Exclude<ReviewDecisionAction, "internal_note">, string[]> = {
    approve: ["under_review"],
    revision: ["under_review"],
    reject: ["under_review"],
    unpublish: ["approved"],
    restore: ["unpublished", "archived"],
    archive: ["approved", "unpublished"],
  };
  if (action !== "internal_note" && !requiredStatus[action].includes(String(writing.status))) {
    throw new HttpsError("failed-precondition", "This decision is not available for the current status of the writing.");
  }
  if (action === "approve" && writing.submissionType === "file" && !publishDocument) {
    throw new HttpsError(
      "invalid-argument",
      "Choose a public reading format before approving a document submission.",
    );
  }

  let resolvedAllowOriginalDownload = writing.allowOriginalDownload === true;
  if (action === "approve" || action === "restore") {
    if (writing.submissionType === "file") {
      if (allowOriginalDownload !== undefined) resolvedAllowOriginalDownload = allowOriginalDownload;
    } else {
      resolvedAllowOriginalDownload = false;
    }
    // The site-wide switch is a hard limit: even an author or editor who
    // permits downloads cannot override it.
    const settings = await getSettings();
    if (!settings.allowPublicDownloads) resolvedAllowOriginalDownload = false;
  }

  const publicationAction = action === "approve" || action === "restore";
  let assets: PublicationAssets | null = null;
  if (publicationAction) {
    const publicationSource: DocumentData = {
      ...writing,
      allowOriginalDownload: resolvedAllowOriginalDownload,
    };
    assets = await preparePublicationAssets(writingId, publicationSource);
    if (writing.submissionType === "file") {
      if (!assets.publicDocumentHtml && !assets.publicFilePath) {
        throw new HttpsError("failed-precondition", "The public reading copy could not be prepared.");
      }
      if (resolvedAllowOriginalDownload && !assets.publicFilePath) {
        throw new HttpsError("failed-precondition", "The public document copy is not available for download.");
      }
    }
  }

  const now = Timestamp.now();
  const publicWritingRef = db.collection(PUBLIC_WRITINGS).doc(writingId);
  const reviewAction = action === "internal_note" ? "internal_note" : REVIEW_ACTION_MAP[action];

  try {
    await db.runTransaction(async (transaction) => {
      const currentSnapshot = await transaction.get(writingRef);
      if (!currentSnapshot.exists) {
        throw new HttpsError("not-found", "This writing could not be found.");
      }
      const current = currentSnapshot.data() as DocumentData;
      if (action !== "internal_note" && !requiredStatus[action].includes(String(current.status))) {
        throw new HttpsError(
          "failed-precondition",
          "This decision is not available for the current status of the writing.",
        );
      }

      const currentVersion = typeof current.version === "number" ? current.version : 1;
      const baseAudit = {
        title: current.title ?? "",
        action,
        version: currentVersion,
        comment,
      };

      if (action === "internal_note") {
        addReview(transaction, writingId, current, "internal_note", comment, actor, now);
        addAudit(transaction, actor, "review_internal_note", writingId, baseAudit, now);
        return;
      }

      if (action === "approve" || action === "restore") {
        const publishedAt =
          current.publishedAt instanceof Timestamp ? current.publishedAt : now;
        const updates: DocumentData = {
          status: "approved",
          visibility: "public",
          publishedAt,
          reviewedAt: now,
          reviewedBy: actor.uid,
          updatedAt: now,
          publicFilePath: assets?.publicFilePath ?? null,
          publicDocumentHtml: assets?.publicDocumentHtml ?? null,
          publicCoverImagePath: assets?.publicCoverImagePath ?? null,
          allowOriginalDownload: resolvedAllowOriginalDownload,
          featured: featured ?? current.featured === true,
        };
        transaction.update(writingRef, updates);
        const merged = { ...current, ...updates };
        transaction.set(publicWritingRef, publicProjectionData(writingId, merged));
      } else if (action === "revision") {
        transaction.update(writingRef, {
          status: "revision_requested",
          visibility: "private",
          reviewedAt: now,
          reviewedBy: actor.uid,
          updatedAt: now,
          featured: false,
        });
        transaction.delete(publicWritingRef);
      } else if (action === "reject") {
        transaction.update(writingRef, {
          status: "rejected",
          visibility: "private",
          reviewedAt: now,
          reviewedBy: actor.uid,
          updatedAt: now,
          featured: false,
        });
        transaction.delete(publicWritingRef);
      } else if (action === "unpublish") {
        transaction.update(writingRef, {
          status: "unpublished",
          visibility: "private",
          reviewedAt: now,
          reviewedBy: actor.uid,
          updatedAt: now,
          featured: false,
        });
        transaction.delete(publicWritingRef);
      } else if (action === "archive") {
        transaction.update(writingRef, {
          status: "archived",
          visibility: "private",
          reviewedAt: now,
          reviewedBy: actor.uid,
          updatedAt: now,
          featured: false,
        });
        transaction.delete(publicWritingRef);
      }

      addReview(transaction, writingId, current, reviewAction, comment, actor, now);
      addFeedback(transaction, { ...current, id: writingId }, reviewAction, comment, actor, now);
      const notification = reviewNotification(
        action,
        String(current.title ?? "Your writing"),
        comment,
      );
      addNotification(transaction, String(current.authorId), writingId, notification, now);
      addAudit(transaction, actor, `review_${reviewAction}`, writingId, baseAudit, now);
    });
  } catch (error) {
    if (assets) {
      await Promise.all([
        deleteStorageFile(assets.publicFilePath),
        deleteStorageFile(assets.publicCoverImagePath),
      ]);
    }
    throw error;
  }

  if (action === "unpublish" || action === "archive" || action === "revision" || action === "reject") {
    try {
      await removePublicationAssets(writing);
    } catch (error) {
      console.error(`Could not remove public publication assets for ${writingId}`, error);
    }
  }

  if (action !== "internal_note") {
    await safeSyncPublicAuthor(String(writing.authorId));
  }

  return { ok: true };
});

export const adminUpdateWriting = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const writingId = writingIdValue(data.writingId);
  const title = stringValue(data.title, "Title", 3, 180);
  const description = optionalString(data.description, "Description", 700);
  const categoryId = stringValue(data.categoryId, "Category", 1, 128);
  const language = languageValue(data.language);
  const keywords = cleanKeywords(data.keywords);
  const category = await assertCategory(categoryId, false);
  const categoryName = typeof category.name === "string" ? category.name : "";

  const writingRef = db.collection(WRITINGS).doc(writingId);
  const snapshot = await writingRef.get();
  if (!snapshot.exists) {
    throw new HttpsError("not-found", "This writing could not be found.");
  }
  const writing = snapshot.data() as DocumentData;
  if (!["approved", "unpublished", "archived"].includes(String(writing.status))) {
    throw new HttpsError(
      "failed-precondition",
      "Writing content can only be edited after a decision has been recorded.",
    );
  }

  let content: string | null = null;
  let wordCount = 0;
  if (writing.submissionType === "typed") {
    if (typeof data.content !== "string") {
      throw new HttpsError("invalid-argument", "The text of this writing is required.");
    }
    content = cleanHtml(data.content);
    if (content.length > 900_000) {
      throw new HttpsError("invalid-argument", "This writing is too long to save.");
    }
    wordCount = countWords(plainText(content));
    if (wordCount === 0) {
      throw new HttpsError("invalid-argument", "The text of this writing cannot be empty.");
    }
  }

  const searchTokens = buildSearchTokens(title, description, keywords, categoryName, String(writing.authorDisplayName ?? ""));
  const now = Timestamp.now();
  let result: { status: string; version: number } | null = null;

  await db.runTransaction(async (transaction) => {
    const currentSnapshot = await transaction.get(writingRef);
    if (!currentSnapshot.exists) {
      throw new HttpsError("not-found", "This writing could not be found.");
    }
    const current = currentSnapshot.data() as DocumentData;
    if (!["approved", "unpublished", "archived"].includes(String(current.status))) {
      throw new HttpsError(
        "failed-precondition",
        "Writing content can only be edited after a decision has been recorded.",
      );
    }
    const version = (typeof current.version === "number" ? current.version : 1) + 1;
    const updates: DocumentData = {
      title,
      titleLower: titleLower(title),
      slug: slugify(title),
      description,
      keywords,
      searchTokens,
      categoryId,
      categoryName,
      language,
      content,
      contentFormat: writing.submissionType === "typed" ? "html" : null,
      wordCount,
      version,
      updatedAt: now,
    };
    transaction.update(writingRef, updates);
    if (current.status === "approved") {
      transaction.set(publicWritingRef(writingId), publicProjectionData(writingId, { ...current, ...updates }));
    }
    addAudit(transaction, actor, "admin_update_writing", writingId, {
      title,
      categoryId,
      version,
    }, now);
    result = { status: String(current.status), version };
  });

  const updated = result as { status: string; version: number } | null;
  if (!updated) {
    throw new HttpsError("internal", "The writing could not be updated. Please try again.");
  }
  if (updated.status === "approved") {
    await safeSyncPublicAuthor(String(writing.authorId));
  }
  return updated;
});

function publicWritingRef(writingId: string) {
  return db.collection(PUBLIC_WRITINGS).doc(writingId);
}

export const adminSetFeatured = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireAdmin(request);
  const writingId = writingIdValue(request.data?.writingId);
  const featured = booleanValue(request.data?.featured, "Featured status");
  const writingRef = db.collection(WRITINGS).doc(writingId);
  const now = Timestamp.now();

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(writingRef);
    if (!snapshot.exists) {
      throw new HttpsError("not-found", "This writing could not be found.");
    }
    const writing = snapshot.data() as DocumentData;
    if (writing.status !== "approved") {
      throw new HttpsError("failed-precondition", "Only published writings can be featured.");
    }
    transaction.update(writingRef, { featured, updatedAt: now });
    transaction.set(
      publicWritingRef(writingId),
      publicProjectionData(writingId, { ...writing, featured }),
    );
    addAudit(transaction, actor, "set_featured", writingId, {
      title: writing.title ?? "",
      featured,
    }, now);
  });

  return { ok: true };
});
