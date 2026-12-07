import type { WritingLanguage, WritingStatus } from "@/types";

export const WRITING_STATUSES: WritingStatus[] = [
  "draft",
  "pending",
  "under_review",
  "revision_requested",
  "approved",
  "rejected",
  "unpublished",
  "archived",
];

export const STATUS_META: Record<
  WritingStatus,
  { label: string; labelMl: string; description: string; tone: "slate" | "amber" | "blue" | "orange" | "green" | "red" | "violet" }
> = {
  draft: {
    label: "Draft",
    labelMl: "കരട്",
    description: "Not submitted yet. Only you can see it.",
    tone: "slate",
  },
  pending: {
    label: "Pending review",
    labelMl: "അവലോകനത്തിനായി കാത്തിരിക്കുന്നു",
    description: "Submitted and waiting for an administrator to begin review.",
    tone: "amber",
  },
  under_review: {
    label: "Under review",
    labelMl: "അവലോകനത്തിൽ",
    description: "An administrator is currently reviewing this writing.",
    tone: "blue",
  },
  revision_requested: {
    label: "Revision requested",
    labelMl: "പുനരാലേഖനം ആവശ്യപ്പെട്ടു",
    description: "The reviewer has requested changes before publication.",
    tone: "orange",
  },
  approved: {
    label: "Approved",
    labelMl: "അംഗീകരിച്ചു",
    description: "Approved and published in the public library.",
    tone: "green",
  },
  rejected: {
    label: "Rejected",
    labelMl: "നിരസിച്ചു",
    description: "The submission was not accepted. Review the feedback.",
    tone: "red",
  },
  unpublished: {
    label: "Unpublished",
    labelMl: "പ്രസിദ്ധീകരണം നിർത്തിവെച്ചു",
    description: "Approved previously, but currently hidden from the public library.",
    tone: "violet",
  },
  archived: {
    label: "Archived",
    labelMl: "ആർക്കൈവ് ചെയ്തു",
    description: "Archived and hidden from the public library.",
    tone: "slate",
  },
};

export const LANGUAGE_META: Record<WritingLanguage, { label: string; labelMl: string }> = {
  en: { label: "English", labelMl: "ഇംഗ്ലീഷ്" },
  ml: { label: "Malayalam", labelMl: "മലയാളം" },
};

export const SUBMISSION_TYPE_META = {
  typed: { label: "Typed writing", labelMl: "ടൈപ്പ് ചെയ്ത രചന" },
  file: { label: "Uploaded document", labelMl: "അപ്‌ലോഡ് ചെയ്ത രേഖ" },
} as const;

export const MAX_UPLOAD_SIZE_MB = 10;
export const ACCEPTED_DOCUMENT_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
] as const;
export const ACCEPTED_DOCUMENT_EXTENSIONS = [".pdf", ".doc", ".docx"] as const;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export const PAGE_SIZE = 12;
export const ADMIN_PAGE_SIZE = 20;

export const STUDENT_NAV = [
  { label: "Dashboard", href: "/student", icon: "LayoutDashboard" },
  { label: "My Writings", href: "/student/writings", icon: "NotebookPen" },
  { label: "New Writing", href: "/student/writings/new", icon: "SquarePen" },
  { label: "Notifications", href: "/student/notifications", icon: "Bell" },
  { label: "Profile", href: "/student/profile", icon: "UserRound" },
  { label: "Account settings", href: "/student/settings", icon: "Settings" },
] as const;

export const ADMIN_NAV = [
  { label: "Dashboard", href: "/admin", icon: "LayoutDashboard" },
  { label: "Review Writings", href: "/admin/review", icon: "ClipboardCheck" },
  { label: "All Writings", href: "/admin/writings", icon: "Library" },
  { label: "Published Library", href: "/admin/published", icon: "BookOpenCheck" },
  { label: "Categories", href: "/admin/categories", icon: "Tags" },
  { label: "Students", href: "/admin/students", icon: "Users" },
  { label: "Notifications", href: "/admin/notifications", icon: "Bell" },
  { label: "Audit Log", href: "/admin/audit", icon: "ScrollText" },
  { label: "Anthology Builder", href: "/admin/anthology", icon: "BookMarked" },
  { label: "Settings", href: "/admin/settings", icon: "Settings" },
] as const;

export const REVIEW_ACTION_LABELS: Record<string, string> = {
  started_review: "Review started",
  approved: "Approved & published",
  revision_requested: "Revision requested",
  rejected: "Rejected",
  unpublished: "Unpublished",
  restored: "Restored to library",
  archived: "Archived",
  internal_note: "Internal note",
};
