import { HttpsError, onCall } from "firebase-functions/v2/https";
import type { DocumentData } from "firebase-admin/firestore";
import { assertDeclaredCoverType, assertDeclaredDocumentType } from "./file-validation";
import {
  REGION,
  db,
  getSettings,
  numberValue,
  optionalString,
  requireUser,
  stringValue,
} from "./lib";
import {
  SUPABASE_BUCKET,
  createSignedDownload,
  createSignedUpload,
  newStorageFileName,
  removeStorageObject,
} from "./supabase";

const WRITINGS = "writings";
const PUBLIC_WRITINGS = "publicWritings";
const EDITABLE_STATUSES = new Set(["draft", "revision_requested"]);
const SIGNED_URL_TTL_SECONDS = 3600;
const MAX_COVER_BYTES = 5 * 1024 * 1024;

const PRIVATE_PATH =
  /^(documents|covers)\/([A-Za-z0-9_-]{8,128})\/([A-Za-z0-9_-]{8,128})\/([A-Za-z0-9][A-Za-z0-9._-]{0,180})$/;
const PUBLIC_PATH =
  /^public\/(documents|covers)\/([A-Za-z0-9_-]{8,128})\/([A-Za-z0-9][A-Za-z0-9._-]{0,180})$/;

function writingIdValue(value: unknown): string {
  const id = stringValue(value, "Writing ID", 8, 128);
  if (!/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new HttpsError("invalid-argument", "The writing ID is not valid.");
  }
  return id;
}

function storagePathValue(value: unknown): string {
  if (typeof value !== "string") {
    throw new HttpsError("invalid-argument", "The stored file path is required.");
  }
  const path = value.trim();
  if (
    path.length < 8 ||
    path.length > 400 ||
    path.includes("\\") ||
    path.includes("//") ||
    path.includes("..") ||
    Array.from(path).some((character) => character.charCodeAt(0) < 0x20)
  ) {
    throw new HttpsError("invalid-argument", "The stored file path is not valid.");
  }
  return path;
}

async function assertEditableWriting(writingId: string, uid: string): Promise<void> {
  const snapshot = await db.collection(WRITINGS).doc(writingId).get();
  if (!snapshot.exists) return;
  const writing = snapshot.data() as DocumentData;
  if (writing.authorId !== uid) {
    throw new HttpsError("permission-denied", "This writing belongs to another account.");
  }
  if (!EDITABLE_STATUSES.has(String(writing.status))) {
    throw new HttpsError(
      "failed-precondition",
      "This writing can no longer be edited because it is already in review or has been published.",
    );
  }
}

async function signedUrlFor(path: string): Promise<{ url: string; expiresAt: number }> {
  const url = await createSignedDownload(path, SIGNED_URL_TTL_SECONDS);
  return { url, expiresAt: Date.now() + SIGNED_URL_TTL_SECONDS * 1000 };
}

export const requestStorageUpload = onCall({ region: REGION, cors: true }, async (request) => {
  const actor = await requireUser(request);
  const data = (request.data ?? {}) as Record<string, unknown>;
  const writingId = writingIdValue(data.writingId);
  const kind = data.kind;
  if (kind !== "document" && kind !== "cover") {
    throw new HttpsError("invalid-argument", "Choose a document or cover image upload.");
  }

  const fileName = stringValue(data.fileName, "File name", 1, 240);
  const contentType = optionalString(data.contentType, "File type", 160).toLowerCase();
  const size = numberValue(data.size, "File size", 1, 25 * 1024 * 1024);
  const settings = await getSettings();
  const maxBytes = kind === "cover" ? MAX_COVER_BYTES : settings.maxUploadSizeMb * 1024 * 1024;
  if (size > maxBytes) {
    throw new HttpsError(
      "invalid-argument",
      kind === "cover"
        ? "Cover images must be 5 MB or smaller."
        : `The uploaded document is too large. The maximum size is ${settings.maxUploadSizeMb} MB.`,
    );
  }

  const extension =
    kind === "cover"
      ? `.${assertDeclaredCoverType(fileName, contentType)}`
      : `.${assertDeclaredDocumentType(fileName, contentType)}`;

  await assertEditableWriting(writingId, actor.uid);

  const prefix = kind === "cover" ? "covers" : "documents";
  const path = `${prefix}/${actor.uid}/${writingId}/${newStorageFileName(extension)}`;
  const signed = await createSignedUpload(path);

  return {
    path,
    bucket: SUPABASE_BUCKET,
    signedUrl: signed.signedUrl,
    token: signed.token,
  };
});

export const getStorageUrl = onCall({ region: REGION, cors: true }, async (request) => {
  const path = storagePathValue(request.data?.path);

  const publicMatch = PUBLIC_PATH.exec(path);
  if (publicMatch) {
    const writingId = publicMatch[2];
    const snapshot = await db.collection(PUBLIC_WRITINGS).doc(writingId).get();
    if (!snapshot.exists) {
      throw new HttpsError("not-found", "This published file could not be found.");
    }
    const writing = snapshot.data() as DocumentData;
    if (path !== writing.publicFilePath && path !== writing.publicCoverImagePath) {
      throw new HttpsError("permission-denied", "This file is not part of the public library.");
    }
    return signedUrlFor(path);
  }

  const privateMatch = PRIVATE_PATH.exec(path);
  if (!privateMatch) {
    throw new HttpsError("invalid-argument", "The stored file path is not valid.");
  }

  const actor = await requireUser(request);
  const uid = privateMatch[2];
  const writingId = privateMatch[3];
  const isAdmin = request.auth?.token?.admin === true && actor.profile.role === "admin";
  if (uid !== actor.uid && !isAdmin) {
    throw new HttpsError("permission-denied", "You do not have permission to access this file.");
  }

  const snapshot = await db.collection(WRITINGS).doc(writingId).get();
  if (!snapshot.exists) {
    throw new HttpsError("not-found", "This file could not be found.");
  }
  const writing = snapshot.data() as DocumentData;
  if (writing.authorId !== uid) {
    throw new HttpsError("permission-denied", "This file does not belong to this writing.");
  }
  const currentFiles = [writing.originalFilePath, writing.coverImagePath].filter(
    (value): value is string => typeof value === "string",
  );
  if (!currentFiles.includes(path)) {
    throw new HttpsError("permission-denied", "This file is no longer attached to this writing.");
  }

  return signedUrlFor(path);
});

export const discardStorageUpload = onCall({ region: REGION, cors: true }, async (request) => {
  const path = storagePathValue(request.data?.path);
  const privateMatch = PRIVATE_PATH.exec(path);
  if (!privateMatch) {
    throw new HttpsError("invalid-argument", "Only private uploads can be discarded.");
  }

  const actor = await requireUser(request);
  const uid = privateMatch[2];
  const writingId = privateMatch[3];
  const isAdmin = request.auth?.token?.admin === true && actor.profile.role === "admin";
  if (uid !== actor.uid && !isAdmin) {
    throw new HttpsError("permission-denied", "You do not have permission to remove this file.");
  }

  const snapshot = await db.collection(WRITINGS).doc(writingId).get();
  if (snapshot.exists) {
    const writing = snapshot.data() as DocumentData;
    if (writing.authorId !== uid && !isAdmin) {
      throw new HttpsError("permission-denied", "This file does not belong to this writing.");
    }
    const referenced = [
      writing.originalFilePath,
      writing.coverImagePath,
      writing.publicFilePath,
      writing.publicCoverImagePath,
    ].includes(path);
    if (referenced) {
      throw new HttpsError(
        "failed-precondition",
        "This file is still attached to a writing and cannot be discarded.",
      );
    }
  }

  await removeStorageObject(path);
  return { ok: true };
});
