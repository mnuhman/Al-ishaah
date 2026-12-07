import { describe, expect, it } from "vitest";
import {
  announcementSchema,
  categoryFormSchema,
  contactSchema,
  reviewDecisionSchema,
  writingDraftSchema,
} from "@/schemas/writing";

describe("writing form schemas", () => {
  it("accepts a complete draft", () => {
    const result = writingDraftSchema.safeParse({
      title: "A Rainy Afternoon",
      categoryId: "poetry",
      language: "en",
      description: "A short poem about the monsoon.",
      submissionType: "typed",
      content: "<p>Rain falls softly.</p>",
      keywords: "rain, monsoon",
      allowOriginalDownload: false,
      declarationAccepted: true,
    });
    expect(result.success).toBe(true);
  });

  it("rejects a title that is too short", () => {
    const result = writingDraftSchema.safeParse({
      title: "A",
      categoryId: "poetry",
      language: "en",
      description: "",
      submissionType: "typed",
      content: null,
      keywords: "",
      allowOriginalDownload: false,
      declarationAccepted: false,
    });
    expect(result.success).toBe(false);
  });

  it("requires a category and a valid language", () => {
    const result = writingDraftSchema.safeParse({
      title: "Valid title",
      categoryId: "",
      language: "fr",
      description: "",
      submissionType: "file",
      content: null,
      keywords: "",
      allowOriginalDownload: true,
      declarationAccepted: false,
    });
    expect(result.success).toBe(false);
  });

  it("validates a review decision", () => {
    expect(
      reviewDecisionSchema.safeParse({
        comment: "Please add a closing stanza.",
        publishDocument: true,
        allowOriginalDownload: false,
        featured: false,
      }).success,
    ).toBe(true);
    expect(
      reviewDecisionSchema.safeParse({
        comment: "x".repeat(3001),
        publishDocument: true,
        allowOriginalDownload: false,
        featured: false,
      }).success,
    ).toBe(false);
  });

  it("validates a category form with a numeric sort order", () => {
    expect(
      categoryFormSchema.safeParse({
        name: "Poetry",
        nameMl: "കവിത",
        description: "Poems",
        isActive: true,
        sortOrder: 1,
      }).success,
    ).toBe(true);
    expect(
      categoryFormSchema.safeParse({
        name: "Poetry",
        nameMl: "കവിത",
        description: "Poems",
        isActive: true,
        sortOrder: 1000,
      }).success,
    ).toBe(false);
  });

  it("validates announcements and contact messages", () => {
    expect(announcementSchema.safeParse({ subject: "Library news", message: "A new reading room is open." }).success).toBe(true);
    expect(announcementSchema.safeParse({ subject: "Hi", message: "short" }).success).toBe(false);
    expect(
      contactSchema.safeParse({
        name: "Ayesha",
        email: "ayesha@example.org",
        subject: "Question",
        message: "How can I submit a translation?",
      }).success,
    ).toBe(true);
    expect(
      contactSchema.safeParse({
        name: "Ayesha",
        email: "not-an-email",
        subject: "Question",
        message: "How can I submit a translation?",
      }).success,
    ).toBe(false);
  });
});
