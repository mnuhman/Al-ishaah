import { HttpsError } from "firebase-functions/v2/https";

export type DocumentExtension = "pdf" | "doc" | "docx";
export type CoverExtension = "jpg" | "jpeg" | "png" | "webp";

export const DOCUMENT_MIME_TYPES: Record<DocumentExtension, string[]> = {
  pdf: ["application/pdf", "application/octet-stream"],
  doc: ["application/msword", "application/octet-stream"],
  docx: [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",
  ],
};

export const COVER_MIME_TYPES: Record<CoverExtension, string[]> = {
  jpg: ["image/jpeg"],
  jpeg: ["image/jpeg"],
  png: ["image/png"],
  webp: ["image/webp"],
};

export function fileExtension(value: string): string {
  const name = value.split(/[\\/]/).pop() ?? value;
  const index = name.lastIndexOf(".");
  return index >= 0 ? name.slice(index).toLowerCase() : "";
}

export function documentExtension(path: string): DocumentExtension {
  const extension = fileExtension(path).replace(/^\./, "");
  if (extension !== "pdf" && extension !== "doc" && extension !== "docx") {
    throw new HttpsError("invalid-argument", "Only PDF, DOC and DOCX documents are accepted.");
  }
  return extension;
}

export function coverExtension(path: string): CoverExtension {
  const extension = fileExtension(path).replace(/^\./, "");
  if (extension !== "jpg" && extension !== "jpeg" && extension !== "png" && extension !== "webp") {
    throw new HttpsError("invalid-argument", "Cover images must be JPG, PNG or WebP.");
  }
  return extension;
}

export function assertDeclaredDocumentType(fileName: string, contentType: string): DocumentExtension {
  const extension = documentExtension(fileName);
  if (contentType && !DOCUMENT_MIME_TYPES[extension].includes(contentType)) {
    throw new HttpsError(
      "invalid-argument",
      "The uploaded document type does not match its file extension.",
    );
  }
  return extension;
}

export function assertDeclaredCoverType(fileName: string, contentType: string): CoverExtension {
  const extension = coverExtension(fileName);
  if (contentType && !COVER_MIME_TYPES[extension].includes(contentType)) {
    throw new HttpsError(
      "invalid-argument",
      "The cover image type does not match its file extension.",
    );
  }
  return extension;
}
