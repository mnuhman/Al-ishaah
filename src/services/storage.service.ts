import { callFunction } from "@/services/functions.service";
import { requireSupabaseStorageConfig } from "@/lib/supabase";
import { ACCEPTED_DOCUMENT_EXTENSIONS, ACCEPTED_DOCUMENT_TYPES } from "@/lib/constants";
import { formatBytes } from "@/lib/utils";

export interface UploadedFile {
  path: string;
  name: string;
  type: string;
  size: number;
}

interface UploadTicket {
  path: string;
  bucket: string;
  signedUrl: string;
  token: string;
}

interface StorageUrlResult {
  url: string;
  expiresAt: number;
}

const MIME_BY_EXTENSION: Record<string, string[]> = {
  ".pdf": ["application/pdf"],
  ".doc": ["application/msword"],
  ".docx": ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
};

const EXTENSION_BY_MIME: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

const downloadUrlCache = new Map<string, StorageUrlResult>();

function extensionOf(name: string): string {
  const index = name.lastIndexOf(".");
  return index >= 0 ? name.slice(index).toLowerCase() : "";
}

function safeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "document";
  return base.replace(/\p{Cc}/gu, "").slice(0, 180) || "document";
}

async function readMagicBytes(file: File, length = 12): Promise<number[]> {
  const buffer = await file.slice(0, length).arrayBuffer();
  return Array.from(new Uint8Array(buffer));
}

function startsWith(bytes: number[], signature: number[]): boolean {
  return signature.every((value, index) => bytes[index] === value);
}

function validateMagic(extension: string, bytes: number[]): boolean {
  switch (extension) {
    case ".pdf":
      return startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    case ".doc":
      return startsWith(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]); // OLE compound file
    case ".docx":
      return startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWith(bytes, [0x50, 0x4b, 0x05, 0x06]); // ZIP
    default:
      return false;
  }
}

export async function validateDocumentFile(
  file: File,
  maxSizeMb = 10,
): Promise<{ valid: true } | { valid: false; reason: string }> {
  const extension = extensionOf(file.name);
  if (!ACCEPTED_DOCUMENT_EXTENSIONS.includes(extension as (typeof ACCEPTED_DOCUMENT_EXTENSIONS)[number])) {
    return { valid: false, reason: "Only PDF, DOC and DOCX documents are accepted." };
  }
  if (file.size === 0) return { valid: false, reason: "The selected file is empty." };
  if (file.size > maxSizeMb * 1024 * 1024) {
    return {
      valid: false,
      reason: `The file is too large. Maximum size is ${maxSizeMb} MB (selected: ${formatBytes(file.size)}).`,
    };
  }
  const allowedMimes = MIME_BY_EXTENSION[extension] ?? [];
  if (
    file.type &&
    file.type !== "application/octet-stream" &&
    !ACCEPTED_DOCUMENT_TYPES.includes(file.type as (typeof ACCEPTED_DOCUMENT_TYPES)[number])
  ) {
    return { valid: false, reason: "The file type reported by your browser is not allowed." };
  }
  if (file.type && file.type !== "application/octet-stream" && !allowedMimes.includes(file.type)) {
    return {
      valid: false,
      reason: "The file extension does not match the file type. Choose a genuine PDF, DOC or DOCX file.",
    };
  }
  try {
    const bytes = await readMagicBytes(file);
    if (!validateMagic(extension, bytes)) {
      return {
        valid: false,
        reason: "The file contents do not match its extension. The file may be corrupted or renamed.",
      };
    }
  } catch {
    return { valid: false, reason: "The file could not be read. Try selecting it again." };
  }
  return { valid: true };
}

function uploadErrorMessage(xhr: XMLHttpRequest): string {
  let detail = "";
  try {
    const body = JSON.parse(xhr.responseText) as { message?: string; error?: string };
    detail = body.message || body.error || "";
  } catch {
    detail = "";
  }
  if (xhr.status === 413) return "The file is too large for the storage bucket.";
  if (xhr.status === 401 || xhr.status === 403) {
    return "The upload authorisation expired. Close the page and try again.";
  }
  if (detail) return `Upload failed: ${detail}`;
  return `Upload failed (HTTP ${xhr.status || "unknown"}).`;
}

function uploadToSignedUrl(
  ticket: UploadTicket,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void,
): Promise<void> {
  const config = requireSupabaseStorageConfig();
  if (ticket.bucket !== config.bucket) {
    return Promise.reject(
      new Error("The server is configured for a different storage bucket than this build."),
    );
  }

  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("cacheControl", "3600");
    // Supabase Storage expects the file as the unnamed multipart part. Re-wrap
    // the bytes when the browser did not report a suitable content type.
    const body = file.type === contentType ? file : new Blob([file], { type: contentType });
    form.append("", body, safeFileName(file.name));

    const xhr = new XMLHttpRequest();
    xhr.open("PUT", ticket.signedUrl, true);
    xhr.setRequestHeader("apikey", config.anonKey);
    if (!config.anonKey.startsWith("sb_publishable_")) {
      xhr.setRequestHeader("Authorization", `Bearer ${config.anonKey}`);
    }
    xhr.setRequestHeader("x-upsert", "false");
    xhr.timeout = 5 * 60 * 1000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }
      reject(new Error(uploadErrorMessage(xhr)));
    };
    xhr.onerror = () => {
      reject(new Error("The upload was interrupted. Check your connection and try again."));
    };
    xhr.ontimeout = () => {
      reject(new Error("The upload timed out. Check your connection and try again."));
    };
    xhr.onabort = () => {
      reject(new Error("The upload was cancelled."));
    };

    xhr.send(form);
  });
}

export async function uploadDocument(
  file: File,
  writingId: string,
  onProgress?: (percent: number) => void,
  maxSizeMb = 10,
): Promise<UploadedFile> {
  const validation = await validateDocumentFile(file, maxSizeMb);
  if (!validation.valid) throw new Error(validation.reason);

  const extension = extensionOf(file.name);
  const type = file.type || EXTENSION_BY_MIME[extension] || "application/octet-stream";
  const ticket = await callFunction<Record<string, unknown>, UploadTicket>("requestStorageUpload", {
    writingId,
    kind: "document",
    fileName: file.name,
    contentType: type,
    size: file.size,
  });

  await uploadToSignedUrl(ticket, file, type, onProgress);

  return {
    path: ticket.path,
    name: safeFileName(file.name),
    type,
    size: file.size,
  };
}

const COVER_TYPES: Record<string, { mimes: string[]; magic: (bytes: number[]) => boolean }> = {
  ".jpg": { mimes: ["image/jpeg"], magic: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]) },
  ".jpeg": { mimes: ["image/jpeg"], magic: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]) },
  ".png": { mimes: ["image/png"], magic: (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]) },
  ".webp": {
    mimes: ["image/webp"],
    magic: (bytes) =>
      startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
      bytes.slice(8, 12).join(",") === [0x57, 0x45, 0x42, 0x50].join(","),
  },
};

export async function uploadCoverImage(
  file: File,
  writingId: string,
  onProgress?: (percent: number) => void,
): Promise<UploadedFile> {
  const extension = extensionOf(file.name);
  const rule = COVER_TYPES[extension];
  if (!rule) throw new Error("Cover images must be JPG, PNG or WebP.");
  if (file.size === 0) throw new Error("The selected cover image is empty.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Cover images must be 5 MB or smaller.");
  if (file.type && !rule.mimes.includes(file.type)) {
    throw new Error("The cover image type does not match its extension.");
  }
  const bytes = await readMagicBytes(file);
  if (!rule.magic(bytes)) throw new Error("The cover image appears to be corrupted or renamed.");

  const type = file.type || rule.mimes[0];
  const ticket = await callFunction<Record<string, unknown>, UploadTicket>("requestStorageUpload", {
    writingId,
    kind: "cover",
    fileName: file.name,
    contentType: type,
    size: file.size,
  });

  await uploadToSignedUrl(ticket, file, type, onProgress);

  return {
    path: ticket.path,
    name: safeFileName(file.name),
    type,
    size: file.size,
  };
}

export async function getFileDownloadUrl(path: string): Promise<string> {
  const cached = downloadUrlCache.get(path);
  if (cached && cached.expiresAt > Date.now() + 30_000) {
    return cached.url;
  }
  if (cached) downloadUrlCache.delete(path);

  const result = await callFunction<{ path: string }, StorageUrlResult>("getStorageUrl", { path });
  downloadUrlCache.set(path, result);
  return result.url;
}

export function withDownloadName(url: string, fileName: string): string {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("download", safeFileName(fileName));
    return parsed.toString();
  } catch {
    return url;
  }
}

export async function deleteStorageFile(path: string): Promise<void> {
  if (!path.startsWith("documents/") && !path.startsWith("covers/")) return;
  try {
    await callFunction<{ path: string }, { ok: true }>("discardStorageUpload", { path });
  } catch {
    // The file may still be attached to a saved writing. The server removes
    // replaced files after the next successful save instead.
  }
  downloadUrlCache.delete(path);
}
