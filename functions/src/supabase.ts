import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { HttpsError } from "firebase-functions/v2/https";

const SUPABASE_URL = (process.env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
export const SUPABASE_BUCKET = (process.env.SUPABASE_BUCKET ?? "").trim();

let adminClient: SupabaseClient | null = null;
let bucketPrivacyVerified = false;

interface StorageFailure {
  status?: number;
  statusCode?: string;
  code?: string;
  message?: string;
}

function isMissingObject(error: StorageFailure): boolean {
  return error.status === 404 || error.statusCode === "404" || error.code === "NoSuchKey";
}

function isAlreadyPresent(error: StorageFailure): boolean {
  return (
    error.status === 409 ||
    error.code === "ResourceAlreadyExists" ||
    /already exists/i.test(error.message ?? "")
  );
}

function throwStorageError(action: string, error: unknown): never {
  console.error(`Supabase Storage could not ${action}`, error);
  const failure = error as StorageFailure;
  throw new HttpsError(
    "internal",
    `The file storage service could not ${action}. Please try again.`,
    { status: failure.status, code: failure.code },
  );
}

export function storageConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY && SUPABASE_BUCKET);
}

export function getStorageBucket() {
  if (!storageConfigured()) {
    throw new HttpsError(
      "failed-precondition",
      "File storage is not configured on the server. Add SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and SUPABASE_BUCKET to the Cloud Functions environment.",
    );
  }
  if (!adminClient) {
    adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return adminClient.storage.from(SUPABASE_BUCKET);
}

export async function storageObjectInfo(
  path: string,
): Promise<{ size: number; contentType: string } | null> {
  const { data, error } = await getStorageBucket().info(path);
  if (error) {
    if (isMissingObject(error)) return null;
    throwStorageError("read file information", error);
  }
  const info = data as unknown as {
    size?: number;
    contentType?: string;
    content_type?: string;
    metadata?: { mimetype?: string };
  };
  return {
    size: Number(info.size ?? 0),
    contentType: String(info.contentType ?? info.content_type ?? info.metadata?.mimetype ?? ""),
  };
}

export async function downloadStorageObject(path: string): Promise<Buffer> {
  const { data, error } = await getStorageBucket().download(path);
  if (error || !data) {
    throwStorageError("read the uploaded file", error ?? new Error("The file was empty."));
  }
  return Buffer.from(await data.arrayBuffer());
}

export async function copyStorageObject(fromPath: string, toPath: string): Promise<void> {
  const first = await getStorageBucket().copy(fromPath, toPath);
  if (!first.error) return;
  if (!isAlreadyPresent(first.error)) {
    throwStorageError("copy the publication file", first.error);
  }

  const removed = await getStorageBucket().remove([toPath]);
  if (removed.error && !isMissingObject(removed.error)) {
    throwStorageError("replace the previous publication file", removed.error);
  }
  const second = await getStorageBucket().copy(fromPath, toPath);
  if (second.error) {
    throwStorageError("copy the publication file", second.error);
  }
}

export async function removeStorageObject(path: string | null | undefined): Promise<void> {
  if (!path) return;
  const { error } = await getStorageBucket().remove([path]);
  if (error && !isMissingObject(error)) {
    throwStorageError("remove the stored file", error);
  }
}

async function assertPrivateBucket(): Promise<void> {
  if (bucketPrivacyVerified) return;
  getStorageBucket();
  const client = adminClient;
  if (!client) {
    throw new HttpsError("failed-precondition", "File storage is not configured on the server.");
  }
  const { data, error } = await client.storage.getBucket(SUPABASE_BUCKET);
  if (error || !data) {
    throwStorageError("verify the storage bucket", error ?? new Error("The bucket was not found."));
  }
  if (data.public) {
    throw new HttpsError(
      "failed-precondition",
      "The configured Supabase Storage bucket is public. Set it to private before uploading or downloading student files.",
    );
  }
  bucketPrivacyVerified = true;
}

export async function createSignedUpload(path: string): Promise<{
  signedUrl: string;
  token: string;
  path: string;
}> {
  const bucket = getStorageBucket();
  await assertPrivateBucket();
  const { data, error } = await bucket.createSignedUploadUrl(path, {
    upsert: false,
  });
  if (error) {
    throwStorageError("prepare the upload", error);
  }
  return data;
}

export async function createSignedDownload(path: string, expiresIn = 3600): Promise<string> {
  const bucket = getStorageBucket();
  await assertPrivateBucket();
  const { data, error } = await bucket.createSignedUrl(path, expiresIn);
  if (error) {
    throwStorageError("prepare the file link", error);
  }
  return data.signedUrl;
}

export function newStorageFileName(extension: string): string {
  return `${randomUUID()}${extension}`;
}
