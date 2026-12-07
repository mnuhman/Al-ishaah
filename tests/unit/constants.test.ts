import { describe, expect, it } from "vitest";
import {
  LANGUAGE_META,
  REVIEW_ACTION_LABELS,
  STATUS_META,
  WRITING_STATUSES,
} from "@/lib/constants";

describe("domain constants", () => {
  it("has metadata for every writing status", () => {
    expect(WRITING_STATUSES).toHaveLength(8);
    for (const status of WRITING_STATUSES) {
      const meta = STATUS_META[status];
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.labelMl.length).toBeGreaterThan(0);
      expect(meta.description.length).toBeGreaterThan(0);
    }
  });

  it("has labels for every review action", () => {
    for (const action of [
      "started_review",
      "approved",
      "revision_requested",
      "rejected",
      "unpublished",
      "restored",
      "archived",
      "internal_note",
    ]) {
      expect(REVIEW_ACTION_LABELS[action]).toBeTruthy();
    }
  });

  it("has English and Malayalam language metadata", () => {
    expect(LANGUAGE_META.en.label).toBeTruthy();
    expect(LANGUAGE_META.ml.label).toBeTruthy();
    expect(LANGUAGE_META.ml.labelMl).toContain("മലയാളം");
  });
});
