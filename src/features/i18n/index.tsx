import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type UiLanguage = "en" | "ml";

const en = {
  "nav.home": "Home",
  "nav.library": "Writing Library",
  "nav.categories": "Categories",
  "nav.about": "About",
  "nav.contact": "Contact",
  "nav.login": "Sign in",
  "nav.register": "Join the library",
  "nav.dashboard": "Dashboard",
  "nav.admin": "Admin",
  "nav.signout": "Sign out",
  "common.search": "Search",
  "common.searchPlaceholder": "Search by title, author or keyword",
  "common.read": "Read writing",
  "common.readMore": "Read more",
  "common.viewAll": "View all",
  "common.loading": "Loading…",
  "common.tryAgain": "Try again",
  "common.noResults": "No writings found",
  "common.noResultsText": "Try a different search or clear the filters.",
  "common.clearFilters": "Clear filters",
  "common.previous": "Previous",
  "common.next": "Next",
  "common.page": "Page",
  "common.allCategories": "All categories",
  "common.allLanguages": "All languages",
  "common.newest": "Newest first",
  "common.oldest": "Oldest first",
  "common.titleSort": "Title A–Z",
  "common.sortBy": "Sort by",
  "common.share": "Share",
  "common.download": "Download",
  "common.words": "words",
  "common.category": "Category",
  "common.language": "Language",
  "common.published": "Published",
  "common.author": "Author",
  "common.by": "By",
  "common.backToLibrary": "Back to library",
  "common.readingTime": "min read",
  "home.eyebrow": "The student literary archive",
  "home.heroTitle": "Words that begin in classrooms, and belong to the world.",
  "home.heroSubtitle":
    "A curated digital library of poetry, stories, essays and reflections written by students — reviewed, preserved and published for everyone to read.",
  "home.browseCategories": "Browse by category",
  "home.latest": "Latest published writings",
  "home.latestSubtitle": "Freshly approved work from our student writers.",
  "home.featured": "Featured writing",
  "home.featuredSubtitle": "Selected pieces our editors believe deserve a wider audience.",
  "home.authors": "Recently added authors",
  "home.authorsSubtitle": "New voices joining the library.",
  "home.ctaTitle": "Have a story to tell?",
  "home.ctaText":
    "Submit your poetry, stories, essays or reflections. Our editorial team reviews every submission and helps you prepare it for publication.",
  "home.ctaButton": "Start writing",
  "home.viewLibrary": "Explore the library",
  "library.title": "Writing Library",
  "library.subtitle": "Discover published poetry, stories, essays and more from student writers.",
  "library.empty": "No writings match your search",
  "library.emptyText": "Try another keyword, choose a different category, or clear your filters.",
  "library.results": "writings",
  "category.title": "Browse by category",
  "category.subtitle": "Find writing that speaks to you.",
  "about.title": "About the Library",
  "contact.title": "Contact",
  "auth.welcomeBack": "Welcome back",
  "auth.loginSubtitle": "Sign in to continue your writing journey.",
  "auth.createAccount": "Create your account",
  "auth.registerSubtitle": "Join the library and share your writing with the world.",
  "footer.explore": "Explore",
  "footer.about": "About",
  "footer.contact": "Contact",
  "footer.privacy": "Privacy Policy",
  "footer.guidelines": "Submission Guidelines",
  "footer.rights": "All rights reserved.",
  "footer.tagline": "A home for student voices.",
} as const;

type TranslationKey = keyof typeof en;

const ml: Record<TranslationKey, string> = {
  "nav.home": "ഹോം",
  "nav.library": "രചനാ ഗ്രന്ഥശാല",
  "nav.categories": "വിഭാഗങ്ങൾ",
  "nav.about": "ഞങ്ങളെക്കുറിച്ച്",
  "nav.contact": "ബന്ധപ്പെടുക",
  "nav.login": "പ്രവേശിക്കുക",
  "nav.register": "അംഗമാകുക",
  "nav.dashboard": "ഡാഷ്ബോർഡ്",
  "nav.admin": "അഡ്മിൻ",
  "nav.signout": "പുറത്തുകടക്കുക",
  "common.search": "തിരയുക",
  "common.searchPlaceholder": "തലക്കെട്ട്, രചയിതാവ് അല്ലെങ്കിൽ കീവേഡ് ഉപയോഗിച്ച് തിരയുക",
  "common.read": "രചന വായിക്കുക",
  "common.readMore": "കൂടുതൽ വായിക്കുക",
  "common.viewAll": "എല്ലാം കാണുക",
  "common.loading": "ലോഡ് ചെയ്യുന്നു…",
  "common.tryAgain": "വീണ്ടും ശ്രമിക്കുക",
  "common.noResults": "രചനകളൊന്നും കണ്ടെത്തിയില്ല",
  "common.noResultsText": "മറ്റൊരു തിരയൽ പരീക്ഷിക്കുകയോ ഫിൽട്ടറുകൾ നീക്കം ചെയ്യുകയോ ചെയ്യുക.",
  "common.clearFilters": "ഫിൽട്ടറുകൾ ഒഴിവാക്കുക",
  "common.previous": "മുൻപത്തെ",
  "common.next": "അടുത്തത്",
  "common.page": "പേജ്",
  "common.allCategories": "എല്ലാ വിഭാഗങ്ങളും",
  "common.allLanguages": "എല്ലാ ഭാഷകളും",
  "common.newest": "പുതിയത് ആദ്യം",
  "common.oldest": "പഴയത് ആദ്യം",
  "common.titleSort": "തലക്കെട്ട് അനുസരിച്ച്",
  "common.sortBy": "ക്രമീകരിക്കുക",
  "common.share": "പങ്കിടുക",
  "common.download": "ഡൗൺലോഡ്",
  "common.words": "വാക്കുകൾ",
  "common.category": "വിഭാഗം",
  "common.language": "ഭാഷ",
  "common.published": "പ്രസിദ്ധീകരിച്ചത്",
  "common.author": "രചയിതാവ്",
  "common.by": "രചയിതാവ്",
  "common.backToLibrary": "ഗ്രന്ഥശാലയിലേക്ക് മടങ്ങുക",
  "common.readingTime": "മിനിറ്റ് വായന",
  "home.eyebrow": "വിദ്യാർത്ഥി സാഹിത്യ ശേഖരം",
  "home.heroTitle": "ക്ലാസ്മുറികളിൽ തുടങ്ങി ലോകത്തിന് സ്വന്തമാകുന്ന വാക്കുകൾ.",
  "home.heroSubtitle":
    "വിദ്യാർത്ഥികൾ എഴുതിയ കവിതകൾ, കഥകൾ, ലേഖനങ്ങൾ, അനുഭവങ്ങൾ — അവലോകനം ചെയ്ത് സംരക്ഷിച്ച് എല്ലാവർക്കും വായിക്കാൻ പ്രസിദ്ധീകരിക്കുന്ന ഡിജിറ്റൽ ഗ്രന്ഥശാല.",
  "home.browseCategories": "വിഭാഗങ്ങൾ അനുസരിച്ച് കാണുക",
  "home.latest": "പുതിയ രചനകൾ",
  "home.latestSubtitle": "ഞങ്ങളുടെ വിദ്യാർത്ഥി എഴുത്തുകാരുടെ പുതിയ രചനകൾ.",
  "home.featured": "തിരഞ്ഞെടുത്ത രചനകൾ",
  "home.featuredSubtitle": "കൂടുതൽ വായനക്കാർ അറിയേണ്ടതായി ഞങ്ങൾ കരുതുന്ന രചനകൾ.",
  "home.authors": "പുതിയ എഴുത്തുകാർ",
  "home.authorsSubtitle": "ഗ്രന്ഥശാലയിൽ ചേരുന്ന പുതിയ ശബ്ദങ്ങൾ.",
  "home.ctaTitle": "പറയാൻ ഒരു കഥയുണ്ടോ?",
  "home.ctaText":
    "നിങ്ങളുടെ കവിതകൾ, കഥകൾ, ലേഖനങ്ങൾ, അനുഭവങ്ങൾ സമർപ്പിക്കുക. ഞങ്ങളുടെ എഡിറ്റോറിയൽ സംഘം ഓരോ രചനയും അവലോകനം ചെയ്യും.",
  "home.ctaButton": "എഴുത്ത് തുടങ്ങുക",
  "home.viewLibrary": "ഗ്രന്ഥശാല കാണുക",
  "library.title": "രചനാ ഗ്രന്ഥശാല",
  "library.subtitle": "വിദ്യാർത്ഥി എഴുത്തുകാരുടെ പ്രസിദ്ധീകരിച്ച കവിതകൾ, കഥകൾ, ലേഖനങ്ങൾ കണ്ടെത്തുക.",
  "library.empty": "നിങ്ങളുടെ തിരയലുമായി പൊരുത്തപ്പെടുന്ന രചനകളില്ല",
  "library.emptyText": "മറ്റൊരു കീവേഡ് പരീക്ഷിക്കുകയോ ഫിൽട്ടറുകൾ ഒഴിവാക്കുകയോ ചെയ്യുക.",
  "library.results": "രചനകൾ",
  "category.title": "വിഭാഗങ്ങൾ",
  "category.subtitle": "നിങ്ങളെ ആകർഷിക്കുന്ന രചനകൾ കണ്ടെത്തുക.",
  "about.title": "ഗ്രന്ഥശാലയെക്കുറിച്ച്",
  "contact.title": "ബന്ധപ്പെടുക",
  "auth.welcomeBack": "വീണ്ടും സ്വാഗതം",
  "auth.loginSubtitle": "നിങ്ങളുടെ എഴുത്ത് യാത്ര തുടരാൻ പ്രവേശിക്കുക.",
  "auth.createAccount": "അക്കൗണ്ട് സൃഷ്ടിക്കുക",
  "auth.registerSubtitle": "ഗ്രന്ഥശാലയിൽ ചേരുക, നിങ്ങളുടെ രചനകൾ ലോകത്തിന് പങ്കിടുക.",
  "footer.explore": "കണ്ടെത്തുക",
  "footer.about": "ഞങ്ങളെക്കുറിച്ച്",
  "footer.contact": "ബന്ധപ്പെടുക",
  "footer.privacy": "സ്വകാര്യതാ നയം",
  "footer.guidelines": "സമർപ്പണ മാർഗ്ഗനിർദ്ദേശങ്ങൾ",
  "footer.rights": "എല്ലാ അവകാശങ്ങളും നിക്ഷിപ്തം.",
  "footer.tagline": "വിദ്യാർത്ഥി ശബ്ദങ്ങൾക്ക് ഒരു വീട്.",
};

const dictionaries: Record<UiLanguage, Record<TranslationKey, string>> = { en, ml };

interface I18nContextValue {
  language: UiLanguage;
  setLanguage: (language: UiLanguage) => void;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<UiLanguage>(() => {
    const stored = window.localStorage.getItem("swp.uiLanguage");
    return stored === "ml" ? "ml" : "en";
  });

  const setLanguage = useCallback((next: UiLanguage) => {
    setLanguageState(next);
    window.localStorage.setItem("swp.uiLanguage", next);
    document.documentElement.lang = next;
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<I18nContextValue>(
    () => ({
      language,
      setLanguage,
      t: (key) => dictionaries[language][key] ?? en[key],
    }),
    [language, setLanguage],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useUiLanguage(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error("useUiLanguage must be used inside I18nProvider");
  return context;
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · Student Writing Portal` : "Student Writing Portal";
  }, [title]);
}
