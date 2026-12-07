import type { Timestamp } from "firebase/firestore";

export type UserRole = "student" | "admin";
export type ProfileVisibility = "public" | "private";
export type WritingStatus =
  | "draft"
  | "pending"
  | "under_review"
  | "revision_requested"
  | "approved"
  | "rejected"
  | "unpublished"
  | "archived";
export type WritingVisibility = "private" | "public";
export type SubmissionType = "typed" | "file";
export type WritingLanguage = "en" | "ml";

export type ReviewAction =
  | "started_review"
  | "approved"
  | "revision_requested"
  | "rejected"
  | "unpublished"
  | "restored"
  | "archived"
  | "internal_note";

export type NotificationType =
  | "submission_received"
  | "review_started"
  | "revision_requested"
  | "writing_approved"
  | "writing_rejected"
  | "writing_unpublished"
  | "writing_restored"
  | "writing_archived"
  | "admin_announcement";

export interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  studentId: string | null;
  className: string | null;
  role: UserRole;
  profileVisibility: ProfileVisibility;
  bio: string;
  avatarUrl: string | null;
  searchTokens?: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
  isActive: boolean;
}

export interface PublicAuthor {
  uid: string;
  displayName: string;
  className: string | null;
  bio: string;
  avatarUrl: string | null;
  writingCount: number;
  joinedAt: Timestamp;
  updatedAt: Timestamp;
}

export interface Category {
  id: string;
  name: string;
  nameMl: string;
  slug: string;
  description: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface StoredFileMetadata {
  bucket: string;
  path: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploaderUid: string;
  uploadedAt: Timestamp;
  writingId: string;
}

export interface Writing {
  id: string;
  title: string;
  titleLower: string;
  slug: string;
  description: string;
  keywords: string[];
  searchTokens: string[];
  categoryId: string;
  categoryName: string;
  authorId: string;
  authorDisplayName: string;
  authorStudentId: string | null;
  language: WritingLanguage;
  submissionType: SubmissionType;
  content: string | null;
  contentFormat: "html" | null;
  originalFilePath: string | null;
  originalFileName: string | null;
  originalFileType: string | null;
  originalFileSize: number | null;
  originalFileStorage?: StoredFileMetadata | null;
  coverImageStorage?: StoredFileMetadata | null;
  publicFilePath: string | null;
  publicDocumentHtml: string | null;
  coverImagePath: string | null;
  publicCoverImagePath: string | null;
  allowOriginalDownload: boolean;
  status: WritingStatus;
  visibility: WritingVisibility;
  featured: boolean;
  wordCount: number;
  version: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  submittedAt: Timestamp | null;
  publishedAt: Timestamp | null;
  reviewedAt: Timestamp | null;
  reviewedBy: string | null;
  declarationAcceptedAt: Timestamp | null;
  lastRequestId?: string | null;
}

export interface WritingFeedback {
  id: string;
  writingId: string;
  authorId: string;
  reviewerName: string;
  action: ReviewAction;
  comment: string;
  version: number;
  createdAt: Timestamp;
}

export interface Announcement {
  id: string;
  subject: string;
  message: string;
  sentBy: string;
  sentByName: string;
  recipientCount: number;
  createdAt: Timestamp;
}

export interface Review {
  id: string;
  writingId: string;
  reviewerId: string;
  reviewerName: string;
  action: ReviewAction;
  comment: string;
  versionReviewed: number;
  createdAt: Timestamp;
}

export interface AppNotification {
  id: string;
  userId: string;
  writingId: string | null;
  type: NotificationType | string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: Timestamp;
}

export interface AuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  timestamp: Timestamp;
  metadata: Record<string, unknown>;
}

export interface SiteSettings {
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
  updatedAt: Timestamp | null;
  updatedBy: string | null;
}

export interface WritingInput {
  title: string;
  description: string;
  categoryId: string;
  language: WritingLanguage;
  submissionType: SubmissionType;
  content: string | null;
  originalFilePath: string | null;
  originalFileName: string | null;
  originalFileType: string | null;
  originalFileSize: number | null;
  coverImagePath: string | null;
  coverImageName: string | null;
  allowOriginalDownload: boolean;
  keywords: string[];
  declarationAccepted: boolean;
}

export interface WritingListFilters {
  status?: WritingStatus | "all";
  categoryId?: string;
  submissionType?: SubmissionType | "all";
  authorId?: string;
  search?: string;
  from?: Date | null;
  to?: Date | null;
  sort?: "newest" | "oldest" | "title";
}

export interface LibraryFilters {
  categoryId?: string;
  language?: WritingLanguage | "all";
  search?: string;
  sort?: "newest" | "oldest" | "title";
  from?: Date | null;
  to?: Date | null;
  pageSize?: number;
}

export interface PageResult<T> {
  items: T[];
  nextCursor: unknown;
  hasMore: boolean;
}
