import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { BookOpen, FilterX, SearchX } from "lucide-react";
import { useUiLanguage, useDocumentTitle } from "@/features/i18n";
import { useCategories } from "@/features/categories/CategoriesProvider";
import { getPublicWritings } from "@/services/writings.service";
import type { WritingLanguage } from "@/types";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { WritingGrid } from "@/components/writing/WritingCard";
import { CardSkeleton, ErrorState } from "@/components/common/loading";
import { EmptyState } from "@/components/common/empty-state";
import { Pagination } from "@/components/common/pagination";
import { SearchInput } from "@/components/common/search-input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const PAGE_SIZE = 12;

export function LibraryPage() {
  const { t, language } = useUiLanguage();
  useDocumentTitle(t("library.title"));
  const { categories } = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const isSearchPage = location.pathname === "/search";

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [categoryId, setCategoryId] = useState(searchParams.get("category") ?? "all");
  const [languageFilter, setLanguageFilter] = useState<WritingLanguage | "all">(
    (searchParams.get("language") as WritingLanguage | null) ?? "all",
  );
  const [sort, setSort] = useState<"newest" | "oldest" | "title">(
    (searchParams.get("sort") as "newest" | "oldest" | "title" | null) ?? "newest",
  );
  const [from, setFrom] = useState(searchParams.get("from") ?? "");
  const [to, setTo] = useState(searchParams.get("to") ?? "");
  const debouncedSearch = useDebouncedValue(search, 350);

  useEffect(() => {
    if ((from || to) && sort === "title") setSort("newest");
  }, [from, to, sort]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (debouncedSearch.trim()) params.set("q", debouncedSearch.trim());
    if (categoryId !== "all") params.set("category", categoryId);
    if (languageFilter !== "all") params.set("language", languageFilter);
    if (sort !== "newest") params.set("sort", sort);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, categoryId, languageFilter, sort, from, to, setSearchParams]);

  const filters = useMemo(
    () => ({
      search: debouncedSearch.trim() || undefined,
      categoryId: categoryId !== "all" ? categoryId : undefined,
      language: languageFilter,
      sort,
      from: from ? new Date(`${from}T00:00:00`) : null,
      to: to ? new Date(`${to}T00:00:00`) : null,
    }),
    [debouncedSearch, categoryId, languageFilter, sort, from, to],
  );

  const resetKey = JSON.stringify({
    q: filters.search ?? "",
    categoryId: filters.categoryId ?? "",
    language: filters.language,
    sort: filters.sort,
    from,
    to,
  });

  const pagination = useCursorPagination(
    (cursor) => getPublicWritings(filters, cursor, PAGE_SIZE),
    resetKey,
  );

  const hasFilters = Boolean(filters.search || filters.categoryId || languageFilter !== "all" || from || to || sort !== "newest");

  const clearFilters = () => {
    setSearch("");
    setCategoryId("all");
    setLanguageFilter("all");
    setSort("newest");
    setFrom("");
    setTo("");
  };

  return (
    <div className="page-container py-10 sm:py-12">
      <div className="mb-8 max-w-3xl">
        <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-blue-700 uppercase">
          {isSearchPage ? (language === "ml" ? "തിരയൽ ഫലങ്ങൾ" : "Search results") : t("nav.library")}
        </p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
          {isSearchPage ? (language === "ml" ? "തിരയൽ ഫലങ്ങൾ" : "Search results") : t("library.title")}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
          {isSearchPage && filters.search
            ? `${language === "ml" ? "തിരഞ്ഞെടുത്തത്" : "Results for"} “${filters.search}”`
            : t("library.subtitle")}
        </p>
      </div>

      <div className="mb-6 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)] sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder={t("common.searchPlaceholder")}
            label={t("common.search")}
          />
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger aria-label={t("common.category")}>
              <SelectValue placeholder={t("common.allCategories")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.allCategories")}</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>
                  {language === "ml" && category.nameMl ? category.nameMl : category.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={languageFilter} onValueChange={(value) => setLanguageFilter(value as WritingLanguage | "all")}>
            <SelectTrigger aria-label={t("common.language")}>
              <SelectValue placeholder={t("common.allLanguages")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("common.allLanguages")}</SelectItem>
              <SelectItem value="en">English</SelectItem>
              <SelectItem value="ml">മലയാളം</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sort} onValueChange={(value) => setSort(value as "newest" | "oldest" | "title")}>
            <SelectTrigger aria-label={t("common.sortBy")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">{t("common.newest")}</SelectItem>
              <SelectItem value="oldest">{t("common.oldest")}</SelectItem>
              <SelectItem value="title" disabled={Boolean(from || to)}>{t("common.titleSort")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-44">
            <Label htmlFor="published-from" className="mb-1.5 block text-xs text-muted-foreground">
              {language === "ml" ? "പ്രസിദ്ധീകരിച്ച തീയതി മുതൽ" : "Published from"}
            </Label>
            <Input id="published-from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="h-9" />
          </div>
          <div className="w-full sm:w-44">
            <Label htmlFor="published-to" className="mb-1.5 block text-xs text-muted-foreground">
              {language === "ml" ? "പ്രസിദ്ധീകരിച്ച തീയതി വരെ" : "Published to"}
            </Label>
            <Input id="published-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="h-9" />
          </div>
          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
              <FilterX />
              {t("common.clearFilters")}
            </Button>
          )}
          <p className="ml-auto hidden text-[11px] text-muted-foreground lg:block">
            {language === "ml" ? "തലക്കെട്ട്, രചയിതാവ്, കീവേഡ് എന്നിവയുടെ ആദ്യാക്ഷര തിരയൽ" : "Prefix search across title, author and keywords"}
          </p>
        </div>
      </div>

      <div aria-live="polite">
        {pagination.error && pagination.items.length === 0 ? (
          <ErrorState message={pagination.error} onRetry={pagination.refresh} />
        ) : pagination.loading && pagination.items.length === 0 ? (
          <CardSkeleton count={6} />
        ) : pagination.items.length > 0 ? (
          <>
            <p className="mb-4 text-xs font-medium text-muted-foreground">
              {pagination.items.length} {t("library.results")} · {t("common.page")} {pagination.page + 1}
            </p>
            <WritingGrid writings={pagination.items} />
            <Pagination
              className={cn("mt-8")}
              page={pagination.page}
              hasMore={pagination.hasMore}
              loading={pagination.loading}
              onPrevious={pagination.previous}
              onNext={pagination.next}
            />
          </>
        ) : (
          <EmptyState
            icon={isSearchPage ? SearchX : BookOpen}
            title={isSearchPage ? (language === "ml" ? "തിരയലുമായി പൊരുത്തപ്പെടുന്ന രചനകളില്ല" : "No writings match your search") : t("library.empty")}
            description={t("library.emptyText")}
            actionLabel={hasFilters ? t("common.clearFilters") : undefined}
            onAction={hasFilters ? clearFilters : undefined}
          />
        )}
      </div>

      {!pagination.loading && pagination.items.length === 0 && !hasFilters && (
        <div className="mt-8 rounded-xl border border-dashed border-border bg-white p-6 text-center text-sm text-muted-foreground">
          {language === "ml" ? (
            <>നിങ്ങൾ ഒരു വിദ്യാർത്ഥി എഴുത്തുകാരനാണോ? <Link to="/register" className="font-medium text-blue-700 hover:underline">അംഗമാകുക</Link> കൂടാതെ ആദ്യ രചന സമർപ്പിക്കുക.</>
          ) : (
            <>Are you a student writer? <Link to="/register" className="font-medium text-blue-700 hover:underline">Join the library</Link> and submit the first writing.</>
          )}
        </div>
      )}
    </div>
  );
}
