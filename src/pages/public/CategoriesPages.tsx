import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, SearchX } from "lucide-react";
import { useUiLanguage, useDocumentTitle } from "@/features/i18n";
import { useCategories } from "@/features/categories/CategoriesProvider";
import { categoryIcon } from "@/features/categories/category-icons";
import { getPublicWritings } from "@/services/writings.service";
import { WritingGrid } from "@/components/writing/WritingCard";
import { CardSkeleton, ErrorState, LoadingScreen } from "@/components/common/loading";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { errorMessage } from "@/lib/utils";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { Pagination } from "@/components/common/pagination";

export function CategoriesPage() {
  const { t, language } = useUiLanguage();
  useDocumentTitle(t("category.title"));
  const { categories, loading, error, refresh } = useCategories();

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="mb-8 max-w-2xl">
        <p className="mb-2 text-xs font-semibold tracking-[0.16em] text-blue-700 uppercase">{t("nav.categories")}</p>
        <h1 className="font-serif text-3xl font-semibold tracking-tight text-primary sm:text-4xl">{t("category.title")}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">{t("category.subtitle")}</p>
      </div>
      {loading ? (
        <CardSkeleton count={6} />
      ) : error ? (
        <ErrorState message={error} onRetry={() => void refresh()} />
      ) : categories.length === 0 ? (
        <EmptyState icon={BookOpen} title="No categories yet" description="The library administrator has not published any categories." />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => {
            const Icon = categoryIcon(category.slug);
            return (
              <Link
                key={category.id}
                to={`/categories/${category.id}`}
                className="group flex flex-col rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[var(--shadow-card)]"
              >
                <span className="flex size-11 items-center justify-center rounded-lg bg-blue-50 text-blue-700 transition-colors group-hover:bg-primary group-hover:text-white">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-serif text-xl font-semibold text-primary">
                  {language === "ml" && category.nameMl ? category.nameMl : category.name}
                </h2>
                <p className="font-malayalam text-sm text-muted-foreground">{language === "ml" ? category.name : category.nameMl}</p>
                {category.description && <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{category.description}</p>}
                <span className="mt-4 text-xs font-semibold text-blue-700 group-hover:underline">{t("common.viewAll")}</span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function CategoryPage() {
  const { categoryId } = useParams<{ categoryId: string }>();
  const { language } = useUiLanguage();
  const { categories, loading: categoriesLoading, error: categoriesError, refresh } = useCategories();
  const category = categories.find((item) => item.id === categoryId);
  const [notFound, setNotFound] = useState(false);
  const [writingsError, setWritingsError] = useState<string | null>(null);

  useEffect(() => {
    if (!categoriesLoading && !category) setNotFound(true);
  }, [categoriesLoading, category]);

  useDocumentTitle(category ? (language === "ml" && category.nameMl ? category.nameMl : category.name) : "Category");

  const pagination = useCursorPagination(
    async (cursor) => {
      try {
        const result = await getPublicWritings({ categoryId }, cursor, 12);
        setWritingsError(null);
        return result;
      } catch (err) {
        setWritingsError(errorMessage(err));
        throw err;
      }
    },
    categoryId ?? "unknown",
  );

  if (categoriesLoading) return <LoadingScreen />;
  if (categoriesError) {
    return (
      <div className="page-container py-16">
        <ErrorState message={categoriesError} onRetry={() => void refresh()} />
      </div>
    );
  }
  if (notFound || !category) {
    return (
      <div className="page-container py-16">
        <EmptyState
          icon={SearchX}
          title="Category not found"
          description="This category may have been deactivated. Browse all categories to find another section."
          actionLabel="Browse categories"
          onAction={() => window.location.assign("/categories")}
        />
      </div>
    );
  }

  const Icon = categoryIcon(category.slug);
  const displayName = language === "ml" && category.nameMl ? category.nameMl : category.name;
  const secondaryName = language === "ml" ? category.name : category.nameMl;

  return (
    <div className="page-container py-10 sm:py-12">
      <Button variant="ghost" size="sm" asChild className="mb-5 -ml-2 text-muted-foreground">
        <Link to="/categories">
          <ArrowLeft />
          {language === "ml" ? "എല്ലാ വിഭാഗങ്ങളും" : "All categories"}
        </Link>
      </Button>
      <div className="mb-8 flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary text-white">
          {/* eslint-disable-next-line react-hooks/static-components -- categoryIcon returns a stable Lucide component */}
          <Icon className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-primary sm:text-4xl">{displayName}</h1>
          <p className="font-malayalam text-sm text-muted-foreground">{secondaryName}</p>
          {category.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{category.description}</p>}
        </div>
      </div>

      {writingsError && pagination.items.length === 0 ? (
        <ErrorState message={writingsError} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <CardSkeleton count={6} />
      ) : pagination.items.length > 0 ? (
        <>
          <WritingGrid writings={pagination.items} />
          <Pagination
            className="mt-8"
            page={pagination.page}
            hasMore={pagination.hasMore}
            loading={pagination.loading}
            onPrevious={pagination.previous}
            onNext={pagination.next}
          />
        </>
      ) : (
        <EmptyState
          icon={BookOpen}
          title={language === "ml" ? "ഈ വിഭാഗത്തിൽ രചനകളില്ല" : "No writings in this category yet"}
          description={language === "ml" ? "ഈ വിഭാഗത്തിൽ ആദ്യ രചന പ്രസിദ്ധീകരിക്കപ്പെടുന്നത് വരെ കാത്തിരിക്കുക." : "Published work in this category will appear here."}
        />
      )}
    </div>
  );
}
