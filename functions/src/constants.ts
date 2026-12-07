export interface DefaultCategory {
  name: string;
  nameMl: string;
  slug: string;
  description: string;
  sortOrder: number;
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  {
    name: "Poetry",
    nameMl: "കവിത",
    slug: "poetry",
    description: "Poems in English or Malayalam, in any recognised form.",
    sortOrder: 1,
  },
  {
    name: "Short Story",
    nameMl: "ചെറുകഥ",
    slug: "short-story",
    description: "Original short fiction with a complete narrative.",
    sortOrder: 2,
  },
  {
    name: "Essay",
    nameMl: "ലേഖനം",
    slug: "essay",
    description: "Reflective or argumentative prose on a chosen subject.",
    sortOrder: 3,
  },
  {
    name: "Travelogue",
    nameMl: "യാത്രാവിവരണം",
    slug: "travelogue",
    description: "Personal accounts of journeys and places.",
    sortOrder: 4,
  },
  {
    name: "Experience / Memoir",
    nameMl: "അനുഭവക്കുറിപ്പ്",
    slug: "experience-memoir",
    description: "True personal experience, remembrance and memoir writing.",
    sortOrder: 5,
  },
  {
    name: "Speech",
    nameMl: "പ്രസംഗം",
    slug: "speech",
    description: "Written speeches intended for delivery.",
    sortOrder: 6,
  },
  {
    name: "Book Review",
    nameMl: "പുസ്തക നിരൂപണം",
    slug: "book-review",
    description: "Critical responses to books and literary works.",
    sortOrder: 7,
  },
  {
    name: "Article",
    nameMl: "വിഷയലേഖനം",
    slug: "article",
    description: "Informative or opinion writing on a topic of public interest.",
    sortOrder: 8,
  },
  {
    name: "Islamic Literature",
    nameMl: "ഇസ്ലാമിക സാഹിത്യം",
    slug: "islamic-literature",
    description: "Literary writing rooted in Islamic thought, history and experience.",
    sortOrder: 9,
  },
  {
    name: "Translation",
    nameMl: "വിവർത്തനം",
    slug: "translation",
    description: "Translations of literary or academic writing, with the source acknowledged.",
    sortOrder: 10,
  },
  {
    name: "Research Writing",
    nameMl: "ഗവേഷണ രചന",
    slug: "research-writing",
    description: "Structured research, studies and academic writing by students.",
    sortOrder: 11,
  },
  {
    name: "Other",
    nameMl: "മറ്റുള്ളവ",
    slug: "other",
    description: "Literary forms that do not fit the other categories.",
    sortOrder: 12,
  },
];

export const WRITING_STATUSES = [
  "draft",
  "pending",
  "under_review",
  "revision_requested",
  "approved",
  "rejected",
  "unpublished",
  "archived",
] as const;

export type WritingStatus = (typeof WRITING_STATUSES)[number];

export const MAX_CONTENT_LENGTH = 900_000;
export const MAX_KEYWORDS = 20;
export const MAX_KEYWORD_LENGTH = 40;
export const MAX_SEARCH_TOKENS = 400;
export const MAX_TITLE_LENGTH = 180;
export const MAX_DESCRIPTION_LENGTH = 700;
