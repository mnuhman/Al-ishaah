import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, CalendarDays, GraduationCap, SearchX } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { getPublicAuthor } from "@/services/users.service";
import { getAuthorPublishedWritings } from "@/services/writings.service";
import type { PublicAuthor } from "@/types";
import { formatDate } from "@/lib/utils";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { WritingGrid } from "@/components/writing/WritingCard";
import { Pagination } from "@/components/common/pagination";
import { CardSkeleton } from "@/components/common/loading";
import { EmptyState } from "@/components/common/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";

export function AuthorProfilePage() {
  const { authorId } = useParams<{ authorId: string }>();
  const [author, setAuthor] = useState<PublicAuthor | null>(null);
  const [loading, setLoading] = useState(true);
  useDocumentTitle(author?.displayName ?? "Author");

  useEffect(() => {
    let active = true;
    if (!authorId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void getPublicAuthor(authorId)
      .then((value) => {
        if (active) setAuthor(value);
      })
      .catch(() => {
        if (active) setAuthor(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authorId]);

  const pagination = useCursorPagination(
    (cursor) => getAuthorPublishedWritings(authorId ?? "", cursor, 9),
    authorId ?? "unknown",
  );

  if (loading) {
    return (
      <div className="page-container py-10">
        <div className="h-40 animate-pulse rounded-xl bg-white" />
        <div className="mt-8">
          <CardSkeleton count={3} />
        </div>
      </div>
    );
  }

  if (!author) {
    return (
      <div className="page-container py-16">
        <EmptyState
          icon={SearchX}
          title="Author profile unavailable"
          description="This author's profile is private or could not be found. Their published writings may still be available in the library."
          actionLabel="Browse the library"
          onAction={() => window.location.assign("/library")}
        />
      </div>
    );
  }

  return (
    <div className="page-container py-8 sm:py-10">
      <Button variant="ghost" size="sm" asChild className="mb-5 -ml-2 text-muted-foreground">
        <Link to="/library">
          <ArrowLeft />
          Back to library
        </Link>
      </Button>
      <section className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
        <div className="h-24 bg-primary sm:h-28" />
        <div className="px-6 pb-6 sm:px-8">
          <div className="-mt-9 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-end gap-4">
              <Avatar className="size-20 border-4 border-white shadow-sm">
                <AvatarFallback name={author.displayName} className="text-xl" />
              </Avatar>
              <div className="pb-1">
                <h1 className="font-serif text-2xl font-semibold tracking-tight text-primary sm:text-3xl">{author.displayName}</h1>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {author.className && (
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="size-3.5" />
                      {author.className}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <BookOpen className="size-3.5" />
                    {author.writingCount} published {author.writingCount === 1 ? "writing" : "writings"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" />
                    Joined {formatDate(author.joinedAt, "MMMM yyyy")}
                  </span>
                </p>
              </div>
            </div>
          </div>
          {author.bio && <p className="mt-5 max-w-3xl text-sm leading-relaxed text-slate-600">{author.bio}</p>}
        </div>
      </section>

      <section className="mt-10">
        <h2 className="mb-5 font-serif text-2xl font-semibold text-primary">Published writings</h2>
        {pagination.error && pagination.items.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Writings could not be loaded"
            description={pagination.error}
            actionLabel="Try again"
            onAction={pagination.refresh}
          />
        ) : pagination.loading && pagination.items.length === 0 ? (
          <CardSkeleton count={3} />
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
            title="No published writings yet"
            description="This author has not had a writing published in the library yet."
          />
        )}
      </section>
    </div>
  );
}
