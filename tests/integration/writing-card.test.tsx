import { Timestamp } from "firebase/firestore";
import { MemoryRouter } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WritingCard } from "@/components/writing/WritingCard";
import { StatusBadge } from "@/components/common/status-badge";
import type { Writing } from "@/types";

const writing: Writing = {
  id: "writing-1",
  title: "The Monsoon Notebook",
  titleLower: "the monsoon notebook",
  slug: "the-monsoon-notebook",
  description: "A short reflection on rain, memory and the road home.",
  keywords: ["rain", "memory"],
  searchTokens: ["rain", "memory"],
  categoryId: "poetry",
  categoryName: "Poetry",
  authorId: "student-1",
  authorDisplayName: "Ayesha Rahman",
  authorStudentId: null,
  language: "en",
  submissionType: "typed",
  content: "<p>Rain falls softly on the old road.</p>",
  contentFormat: "html",
  originalFilePath: null,
  originalFileName: null,
  originalFileType: null,
  originalFileSize: null,
  publicFilePath: null,
  publicDocumentHtml: null,
  coverImagePath: null,
  publicCoverImagePath: null,
  allowOriginalDownload: false,
  status: "approved",
  visibility: "public",
  featured: true,
  wordCount: 440,
  version: 1,
  createdAt: Timestamp.fromDate(new Date(2026, 0, 2)),
  updatedAt: Timestamp.fromDate(new Date(2026, 0, 3)),
  submittedAt: Timestamp.fromDate(new Date(2026, 0, 2)),
  publishedAt: Timestamp.fromDate(new Date(2026, 0, 4)),
  reviewedAt: Timestamp.fromDate(new Date(2026, 0, 3)),
  reviewedBy: "admin-1",
  declarationAcceptedAt: Timestamp.fromDate(new Date(2026, 0, 2)),
};

describe("WritingCard", () => {
  it("renders the public writing summary and links to the library entry", () => {
    render(
      <MemoryRouter>
        <WritingCard writing={writing} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "The Monsoon Notebook" })).toBeInTheDocument();
    expect(screen.getByText("Ayesha Rahman")).toBeInTheDocument();
    expect(screen.getByText("Poetry")).toBeInTheDocument();
    expect(screen.getByText("Featured")).toBeInTheDocument();
    expect(screen.getByRole("link")).toHaveAttribute("href", "/library/writing-1");
    expect(screen.getByText("2 min read")).toBeInTheDocument();
  });
});

describe("StatusBadge", () => {
  it("shows the English and Malayalam labels together", () => {
    render(<StatusBadge status="revision_requested" withMl />);
    expect(screen.getByText(/Revision requested/)).toBeInTheDocument();
    expect(screen.getByText(/പുനരാലേഖനം ആവശ്യപ്പെട്ടു/)).toBeInTheDocument();
  });
});
