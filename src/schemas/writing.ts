import { z } from "zod";

export const writingDraftSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(180, "Title must be 180 characters or fewer."),
  categoryId: z.string().min(1, "Choose a category."),
  language: z.enum(["en", "ml"], { message: "Choose a language." }),
  description: z.string().trim().max(700, "Description must be 700 characters or fewer."),
  submissionType: z.enum(["typed", "file"], { message: "Choose a submission method." }),
  content: z.string().nullable(),
  keywords: z.string().max(300, "Keywords must be 300 characters or fewer."),
  allowOriginalDownload: z.boolean(),
  declarationAccepted: z.boolean(),
});

export type WritingDraftValues = z.infer<typeof writingDraftSchema>;

export const adminWritingEditSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(180, "Title must be 180 characters or fewer."),
  description: z.string().trim().max(700, "Description must be 700 characters or fewer."),
  categoryId: z.string().min(1, "Choose a category."),
  language: z.enum(["en", "ml"], { message: "Choose a language." }),
  content: z.string().nullable(),
  keywords: z.string().max(300, "Keywords must be 300 characters or fewer."),
});

export type AdminWritingEditValues = z.infer<typeof adminWritingEditSchema>;

export const reviewDecisionSchema = z.object({
  comment: z.string().trim().max(3000, "Comment must be 3000 characters or fewer."),
  publishDocument: z.boolean(),
  allowOriginalDownload: z.boolean(),
  featured: z.boolean(),
});

export type ReviewDecisionValues = z.infer<typeof reviewDecisionSchema>;

export const categoryFormSchema = z.object({
  name: z.string().trim().min(2, "English name is required.").max(80),
  nameMl: z.string().trim().max(80),
  description: z.string().trim().max(500),
  isActive: z.boolean(),
  sortOrder: z.number({ message: "Enter a sort order." }).int().min(0).max(999),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

export const announcementSchema = z.object({
  subject: z.string().trim().min(3, "Enter a subject.").max(140, "Subject must be 140 characters or fewer."),
  message: z.string().trim().min(10, "Write at least 10 characters.").max(2000, "Message must be 2000 characters or fewer."),
});

export type AnnouncementValues = z.infer<typeof announcementSchema>;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  email: z.string().trim().email("Enter a valid email address."),
  subject: z.string().trim().min(3, "Enter a subject.").max(160),
  message: z.string().trim().min(10, "Write at least 10 characters.").max(4000, "Message must be 4000 characters or fewer."),
});

export type ContactValues = z.infer<typeof contactSchema>;

export const settingsFormSchema = z.object({
  siteName: z.string().trim().min(2).max(120),
  siteNameMl: z.string().trim().max(160),
  tagline: z.string().trim().max(200),
  taglineMl: z.string().trim().max(240),
  aboutText: z.string().trim().max(8000),
  aboutTextMl: z.string().trim().max(12000),
  submissionGuidelines: z.string().trim().max(12000),
  privacyPolicy: z.string().trim().max(12000),
  contactEmail: z.string().trim().email("Enter a valid contact email."),
  contactPhone: z.string().trim().max(40),
  address: z.string().trim().max(300),
  maxUploadSizeMb: z.number({ message: "Enter a number of megabytes." }).min(1).max(25),
  allowPublicDownloads: z.boolean(),
});

export type SettingsFormValues = z.infer<typeof settingsFormSchema>;
