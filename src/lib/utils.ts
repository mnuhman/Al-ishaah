import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format } from "date-fns";
import type { Timestamp } from "firebase/firestore";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: Timestamp | Date | null | undefined, pattern = "d MMM yyyy"): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : value.toDate();
  if (Number.isNaN(date.getTime())) return "—";
  return format(date, pattern);
}

export function formatDateTime(value: Timestamp | Date | null | undefined): string {
  return formatDate(value, "d MMM yyyy, h:mm a");
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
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

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function stripHtml(html: string): string {
  if (!html) return "";
  const withBreaks = html
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr|section|article)>/gi, " ");
  const doc = new DOMParser().parseFromString(withBreaks, "text/html");
  return doc.body.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

export function countWords(text: string): number {
  const normalized = text.trim();
  if (!normalized) return 0;
  return normalized.split(/\s+/).filter(Boolean).length;
}

export function excerpt(text: string, length = 160): string {
  if (text.length <= length) return text;
  const sliced = text.slice(0, length).trimEnd();
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace > Math.floor(length * 0.6) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trimEnd()}…`;
}

export function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    const code = (error as { code?: unknown }).code;
    if (code === "permission-denied") {
      return "You do not have permission to access this record.";
    }
    if (code === "unavailable") {
      return "The service is temporarily unavailable. Check your connection and try again.";
    }
    return error.message;
  }
  if (typeof error === "string") return error;
  return "Something went wrong. Please try again.";
}

export function absoluteUrl(path: string): string {
  const base = import.meta.env.VITE_PUBLIC_APP_URL || window.location.origin;
  return new URL(path, base).toString();
}

export function makeSearchTokens(...values: (string | null | undefined)[]): string[] {
  const tokens = new Set<string>();
  for (const value of values) {
    if (!value) continue;
    const normalized = value
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
    for (const word of normalized.split(" ")) {
      if (!word) continue;
      for (let i = 1; i <= Math.min(word.length, 24); i += 1) {
        tokens.add(word.slice(0, i));
      }
    }
  }
  return [...tokens].slice(0, 400);
}

export function isTimestamp(value: unknown): value is Timestamp {
  return Boolean(value && typeof value === "object" && "toDate" in value && typeof (value as Timestamp).toDate === "function");
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
