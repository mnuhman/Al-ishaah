import {
  BookMarked,
  BookOpen,
  Compass,
  Feather,
  FileText,
  GraduationCap,
  Languages,
  Library,
  MessageSquareQuote,
  Mic2,
  PenLine,
  ScrollText,
  Sparkles,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  poetry: Feather,
  "short-story": BookOpen,
  essay: PenLine,
  travelogue: Compass,
  "experience-memoir": MessageSquareQuote,
  speech: Mic2,
  "book-review": BookMarked,
  article: FileText,
  "islamic-literature": Sparkles,
  translation: Languages,
  "research-writing": GraduationCap,
  other: Library,
};

export function categoryIcon(slug: string): LucideIcon {
  return ICONS[slug] ?? ScrollText;
}
