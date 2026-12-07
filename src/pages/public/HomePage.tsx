import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, BookOpen, Search, Sparkles, Users } from "lucide-react";
import { useUiLanguage, useDocumentTitle } from "@/features/i18n";
import { useCategories } from "@/features/categories/CategoriesProvider";
import { categoryIcon } from "@/features/categories/category-icons";
import { getFeaturedWritings, getLatestWritings, getPublicStats, type PublicStats } from "@/services/writings.service";
import { listPublicAuthors } from "@/services/users.service";
import type { PublicAuthor, Writing } from "@/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/primitives";
import { WritingGrid } from "@/components/writing/WritingCard";
import { CardSkeleton, ErrorState } from "@/components/common/loading";
import { EmptyState } from "@/components/common/empty-state";
import { errorMessage, formatDate, excerpt } from "@/lib/utils";

export function HomePage() {
  const { t, language } = useUiLanguage();
  useDocumentTitle("");
  const navigate = useNavigate();
  const { categories, loading: categoriesLoading } = useCategories();
  const [search, setSearch] = useState("");
  const [latest, setLatest] = useState<Writing[]>([]);
  const [featured, setFeatured] = useState<Writing[]>([]);
  const [authors, setAuthors] = useState<PublicAuthor[]>([]);
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      getLatestWritings(6),
      getFeaturedWritings(3),
      listPublicAuthors(6),
      getPublicStats(),
    ])
      .then(([latestWritings, featuredWritings, authorList, publicStats]) => {
        if (!active) return;
        setLatest(latestWritings);
        setFeatured(featuredWritings);
        setAuthors(authorList.items);
        setStats(publicStats);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    const query = search.trim();
    if (!query) {
      navigate("/library");
      return;
    }
    navigate(`/library?q=${encodeURIComponent(query)}`);
  };

  const displayCategories = categories.slice(0, 8);
  const latestPreview = latest.slice(0, 3);

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-white">
        <div className="page-container grid gap-12 py-14 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:py-20">
          <div className="animate-fade-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-[11px] font-semibold tracking-[0.14em] text-blue-800 uppercase">
              <Sparkles className="size-3.5" />
              {t("home.eyebrow")}
            </p>
            <h1 className="mt-5 max-w-2xl font-serif text-4xl leading-[1.15] font-semibold tracking-tight text-primary sm:text-5xl lg:text-[3.4rem]">
              {t("home.heroTitle")}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t("home.heroSubtitle")}
            </p>
            <form onSubmit={handleSearch} className="mt-7 flex max-w-xl flex-col gap-2 sm:flex-row" role="search">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("common.searchPlaceholder")}
                  aria-label={t("common.searchPlaceholder")}
                  className="h-12 bg-white pl-10 text-base"
                />
              </div>
              <Button type="submit" size="lg" className="h-12 px-6">
                {t("common.search")}
              </Button>
            </form>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <Button asChild variant="outline" className="bg-white">
                <Link to="/library">
                  {t("home.viewLibrary")}
                  <ArrowRight />
                </Link>
              </Button>
              <Link to="/register" className="text-sm font-medium text-blue-700 hover:underline">
                {t("home.ctaButton")}
              </Link>
            </div>
            {stats && (
              <dl className="mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-border pt-6">
                <div>
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{language === "ml" ? "രചനകൾ" : "Published writings"}</dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-primary">{stats.writings}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{language === "ml" ? "വിഭാഗങ്ങൾ" : "Categories"}</dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-primary">{stats.categories}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{language === "ml" ? "എഴുത്തുകാർ" : "Student authors"}</dt>
                  <dd className="mt-1 font-serif text-2xl font-semibold text-primary">{stats.authors}</dd>
                </div>
              </dl>
            )}
          </div>

          <div className="relative animate-fade-in lg:pl-4">
            <div className="rounded-2xl border border-primary/10 bg-primary p-7 text-white shadow-[var(--shadow-card)] sm:p-8">
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <p className="text-[11px] font-semibold tracking-[0.16em] text-blue-200 uppercase">
                  {language === "ml" ? "ഇപ്പോൾ പ്രസിദ്ധീകരിച്ചത്" : "From the library"}
                </p>
                <BookOpen className="size-4 text-blue-200" aria-hidden="true" />
              </div>
              {loading ? (
                <div className="space-y-5 py-6">
                  {[0, 1, 2].map((item) => (
                    <div key={item} className="space-y-2">
                      <div className="h-4 w-4/5 animate-pulse rounded bg-white/15" />
                      <div className="h-3 w-2/5 animate-pulse rounded bg-white/10" />
                    </div>
                  ))}
                </div>
              ) : latestPreview.length > 0 ? (
                <ul className="divide-y divide-white/10">
                  {latestPreview.map((writing) => (
                    <li key={writing.id}>
                      <Link to={`/library/${writing.id}`} className="group block py-4 first:pt-5">
                        <p className="font-serif text-lg leading-snug font-medium text-white transition-colors group-hover:text-blue-200">
                          {writing.title}
                        </p>
                        <p className="mt-1 text-xs text-blue-200/80">
                          {writing.authorDisplayName} · {formatDate(writing.publishedAt)}
                        </p>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="py-8 text-sm leading-relaxed text-blue-100/80">
                  {language === "ml"
                    ? "ആദ്യ രചനകൾ അവലോകനത്തിലാണ്. വൈകാതെ ഗ്രന്ഥശാല തുറക്കും."
                    : "The first writings are being reviewed. The library shelves will fill soon."}
                </div>
              )}
              <Link to="/library" className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-200 hover:text-white">
                {t("home.viewLibrary")}
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
            <div className="absolute -right-4 -bottom-5 hidden rounded-xl border border-border bg-white px-4 py-3 shadow-[var(--shadow-card)] sm:block">
              <p className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <Users className="size-4 text-blue-700" />
                {language === "ml" ? "എല്ലാ രചനകളും അവലോകനം ചെയ്യപ്പെടുന്നു" : "Every writing is reviewed"}
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="page-container py-14 sm:py-16">
        <div className="mb-7 flex items-end justify-between gap-4">
          <div>
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{t("home.browseCategories")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{language === "ml" ? "ഓരോ രചനയും അതിന്റെ സ്വഭാവത്തിനനുസരിച്ച് കണ്ടെത്തുക." : "Find the form of writing that speaks to you."}</p>
          </div>
          <Link to="/categories" className="hidden text-sm font-medium text-blue-700 hover:underline sm:inline-flex">
            {t("common.viewAll")}
          </Link>
        </div>
        {categoriesLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="h-32 animate-pulse rounded-xl border border-border bg-white" />
            ))}
          </div>
        ) : displayCategories.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {displayCategories.map((category) => {
              const Icon = categoryIcon(category.slug);
              return (
                <Link
                  key={category.id}
                  to={`/categories/${category.id}`}
                  className="group rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[var(--shadow-card)]"
                >
                  <span className="flex size-9 items-center justify-center rounded-lg bg-blue-50 text-blue-700 transition-colors group-hover:bg-primary group-hover:text-white">
                    <Icon className="size-4.5" aria-hidden="true" />
                  </span>
                  <p className="mt-4 font-serif text-base font-semibold text-primary">{language === "ml" && category.nameMl ? category.nameMl : category.name}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">{language === "ml" ? category.name : category.nameMl}</p>
                </Link>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon={BookOpen}
            title={language === "ml" ? "വിഭാഗങ്ങൾ തയ്യാറാക്കുന്നു" : "Categories are being prepared"}
            description={
              language === "ml"
                ? "അഡ്മിനിസ്ട്രേറ്റർ വിഭാഗങ്ങൾ ക്രമീകരിച്ചതിന് ശേഷം അവ ഇവിടെ ദൃശ്യമാകും."
                : "The library administrator has not published any categories yet."
            }
          />
        )}
      </section>

      <section className="border-y border-border bg-white py-14 sm:py-16">
        <div className="page-container">
          <div className="mb-7 flex items-end justify-between gap-4">
            <div>
              <h2 className="font-serif text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{t("home.latest")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("home.latestSubtitle")}</p>
            </div>
            <Link to="/library" className="hidden text-sm font-medium text-blue-700 hover:underline sm:inline-flex">
              {t("common.viewAll")}
            </Link>
          </div>
          {error ? (
            <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} />
          ) : loading ? (
            <CardSkeleton count={3} />
          ) : latest.length > 0 ? (
            <WritingGrid writings={latest} />
          ) : (
            <EmptyState
              icon={BookOpen}
              title={language === "ml" ? "ഇപ്പോൾ പ്രസിദ്ധീകരിച്ച രചനകളില്ല" : "No published writings yet"}
              description={
                language === "ml"
                  ? "അംഗീകരിക്കപ്പെട്ട ആദ്യ രചനകൾ ഉടൻ ഇവിടെ പ്രത്യക്ഷപ്പെടും."
                  : "Approved writings will appear here as soon as the editorial team publishes them."
              }
              actionLabel={t("home.ctaButton")}
              onAction={() => navigate("/register")}
            />
          )}
        </div>
      </section>

      {!loading && featured.length > 0 && (
        <section className="page-container py-14 sm:py-16">
          <div className="mb-7">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-amber-700 uppercase">
              <Sparkles className="mr-1.5 inline size-3.5" />
              {language === "ml" ? "എഡിറ്റർമാരുടെ തിരഞ്ഞെടുപ്പ്" : "Editors' selection"}
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{t("home.featured")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("home.featuredSubtitle")}</p>
          </div>
          <WritingGrid writings={featured} />
        </section>
      )}

      {!loading && authors.length > 0 && (
        <section className="border-t border-border bg-white py-14 sm:py-16">
          <div className="page-container">
            <div className="mb-7">
              <h2 className="font-serif text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{t("home.authors")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("home.authorsSubtitle")}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {authors.map((author) => (
                <Link
                  key={author.uid}
                  to={`/authors/${author.uid}`}
                  className="flex items-start gap-3 rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[var(--shadow-card)]"
                >
                  <Avatar className="size-11">
                    <AvatarFallback name={author.displayName} className="text-sm" />
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate font-serif text-base font-semibold text-primary">{author.displayName}</p>
                    <p className="text-xs text-muted-foreground">
                      {[author.className, `${author.writingCount} ${author.writingCount === 1 ? "writing" : "writings"}`].filter(Boolean).join(" · ")}
                    </p>
                    {author.bio && <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{excerpt(author.bio, 120)}</p>}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="page-container py-14 sm:py-16">
        <div className="relative overflow-hidden rounded-2xl border border-blue-100 bg-secondary px-6 py-10 sm:px-10 sm:py-12">
          <div className="relative z-10 max-w-2xl">
            <h2 className="font-serif text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{t("home.ctaTitle")}</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">{t("home.ctaText")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to="/register">
                  {t("home.ctaButton")}
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-white">
                <Link to="/terms">{t("footer.guidelines")}</Link>
              </Button>
            </div>
          </div>
          <BookOpen className="absolute -right-6 -bottom-10 size-48 text-blue-200/60" aria-hidden="true" />
        </div>
      </section>
    </div>
  );
}
