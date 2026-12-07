import { describe, expect, it } from "vitest";
import {
  countWords,
  errorMessage,
  excerpt,
  formatBytes,
  formatDate,
  initials,
  makeSearchTokens,
  slugify,
  stripHtml,
} from "@/lib/utils";

describe("text utilities", () => {
  it("strips HTML and collapses whitespace", () => {
    expect(stripHtml("<p>Hello <strong>world</strong></p><p>Second line</p>")).toBe("Hello world Second line");
    expect(stripHtml("")).toBe("");
  });

  it("counts words across Malayalam and English", () => {
    expect(countWords("ഒരു ചെറിയ കവിത")).toBe(3);
    expect(countWords("  one   two\nthree ")).toBe(3);
    expect(countWords("   ")).toBe(0);
  });

  it("creates an excerpt without splitting words unnecessarily", () => {
    expect(excerpt("short", 20)).toBe("short");
    expect(excerpt("one two three four", 9)).toBe("one two…");
  });

  it("formats bytes for common file sizes", () => {
    expect(formatBytes(0)).toBe("0 B");
    expect(formatBytes(1024)).toBe("1.0 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });

  it("formats dates and handles missing values", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate(new Date(2026, 0, 2))).toBe("2 Jan 2026");
  });

  it("creates URL-safe slugs while preserving Malayalam letters", () => {
    expect(slugify("A Story of Two Cities!")).toBe("a-story-of-two-cities");
    expect(slugify("മലയാളം കവിത")).toContain("മലയാളം");
    expect(slugify("!!!")).toBe("writing");
  });

  it("builds initials from a display name", () => {
    expect(initials("Ayesha Rahman")).toBe("AR");
    expect(initials("Madonna")).toBe("M");
    expect(initials("")).toBe("");
  });

  it("builds bounded prefix search tokens", () => {
    const tokens = makeSearchTokens("Malayalam Story", "കവിത");
    expect(tokens).toContain("mal");
    expect(tokens).toContain("story");
    expect(tokens.length).toBeLessThanOrEqual(400);
  });

  it("maps database permission errors to a friendly message", () => {
    const denied = Object.assign(new Error("evaluation error at L46:27 for 'get' @ L46"), {
      code: "permission-denied",
    });
    expect(errorMessage(denied)).toBe("You do not have permission to access this record.");
    const offline = Object.assign(new Error("Failed to get document"), { code: "unavailable" });
    expect(errorMessage(offline)).toBe(
      "The service is temporarily unavailable. Check your connection and try again.",
    );
    expect(errorMessage(new Error("Plain failure"))).toBe("Plain failure");
  });
});
