import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  Download,
  FileText,
  Loader2,
  SearchX,
  UserRound,
} from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { getPublicAuthor } from "@/services/users.service";
import { getPublicWriting, getRelatedWritings } from "@/services/writings.service";
import { downloadElementAsPdf, safePdfFilename } from "@/services/pdf.service";
import type { PublicAuthor, Writing } from "@/types";
import { LANGUAGE_META } from "@/lib/constants";
import { formatDate, errorMessage } from "@/lib/utils";
import { PublicDocumentViewer } from "@/components/writing/DocumentPreview";
import { RemoteImage } from "@/components/writing/content";
import { ShareButton } from "@/components/writing/ShareButton";
import { PrintButton } from "@/components/writing/PrintButton";
import { WritingGrid } from "@/components/writing/WritingCard";
import { Avatar, AvatarFallback } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/common/loading";
import { EmptyState } from "@/components/common/empty-state";
import { toast } from "sonner";

export function WritingDetailsPage() {
  const { writingId } = useParams<{ writingId: string }>();
  const [writing, setWriting] = useState<Writing | null>(null);
  const [author, setAuthor] = useState<PublicAuthor | null>(null);
  const [related, setRelated] = useState<Writing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfLoading, setPdfLoading] = useState(false);
  const { settings, loading: settingsLoading, error: settingsError } = useSiteSettings();
  const articleRef = useRef<HTMLElement>(null);
  useDocumentTitle(writing?.title ?? "Writing");

  useEffect(() => {
    let active = true;
    if (!writingId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    void getPublicWriting(writingId)
      .then(async (value) => {
        if (!active) return;
        setWriting(value);
        if (value) {
          const [authorValue, relatedValue] = await Promise.all([
            getPublicAuthor(value.authorId),
            getRelatedWritings(value, 3),
          ]);
          if (!active) return;
          setAuthor(authorValue);
          setRelated(relatedValue);
        }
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
  }, [writingId]);

  const handleDownloadPdf = async () => {
    if (!articleRef.current || !writing) return;
    setPdfLoading(true);
    try {
      await downloadElementAsPdf(articleRef.current, safePdfFilename(writing.title));
      toast.success("PDF generated.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setPdfLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="page-container py-10">
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
          <div className="h-10 w-4/5 animate-pulse rounded bg-slate-200" />
          <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100" />
          <div className="mt-8 h-96 animate-pulse rounded-xl border border-border bg-white" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container py-16">
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  if (!writing) {
    return (
      <div className="page-container py-16">
        <EmptyState
          icon={SearchX}
          title="Writing not found"
          description="This writing is not published, or the link is incorrect. Only approved and published writings are publicly available."
          actionLabel="Back to the library"
          onAction={() => window.location.assign("/library")}
        />
      </div>
    );
  }

  const languageLabel = LANGUAGE_META[writing.language]?.label ?? writing.language;
  const canGeneratePdf = writing.submissionType === "typed" || Boolean(writing.publicDocumentHtml);
  // If the public settings cannot be loaded, do not offer document downloads.
  const canDownloadOriginal = !settingsLoading
    && !settingsError
    && settings.allowPublicDownloads
    && Boolean(writing.publicFilePath && writing.allowOriginalDownload);

  return (
    <div className="page-container py-8 sm:py-10">
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" asChild className="-ml-2 text-muted-foreground">
          <Link to="/library">
            <ArrowLeft />
            Back to library
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <ShareButton path={`/library/${writing.id}`} title={writing.title} />
          {canGeneratePdf && (
            <Button variant="outline" size="sm" onClick={() => void handleDownloadPdf()} disabled={pdfLoading}>
              {pdfLoading ? <Loader2 className="animate-spin" /> : <Download />}
              {pdfLoading ? "Generating…" : "Download PDF"}
            </Button>
          )}
          <PrintButton />
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <article ref={articleRef} className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
            <div className="print-only border-b border-slate-300 px-8 pt-6 pb-4 text-center">
              <p className="text-xs tracking-[0.2em] text-slate-500 uppercase">Student Writing Portal</p>
            </div>
            {writing.publicCoverImagePath && (
              <div className="aspect-[21/9] overflow-hidden border-b border-border bg-slate-100">
                <RemoteImage
                  path={writing.publicCoverImagePath}
                  alt={`Cover image for ${writing.title}`}
                  className="size-full object-cover"
                  fallbackClassName="size-full"
                />
              </div>
            )}
            <header className="border-b border-border px-6 py-7 sm:px-10 sm:py-9">
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <Badge variant="secondary">{writing.categoryName || "Writing"}</Badge>
                <Badge variant="outline">{languageLabel}</Badge>
                {writing.featured && <Badge variant="amber">Featured</Badge>}
              </div>
              <h1 className="font-serif text-3xl leading-tight font-semibold tracking-tight text-primary sm:text-4xl">{writing.title}</h1>
              {writing.description && <p className="mt-3 text-base leading-relaxed text-slate-600 italic">{writing.description}</p>}
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <UserRound className="size-4 text-blue-600" />
                  {author ? (
                    <Link to={`/authors/${author.uid}`} className="font-medium text-foreground hover:text-blue-700 hover:underline">
                      {writing.authorDisplayName}
                    </Link>
                  ) : (
                    <span className="font-medium text-foreground">{writing.authorDisplayName}</span>
                  )}
                </span>
                <span className="inline-flex items-center gap-2">
                  <CalendarDays className="size-4 text-blue-600" />
                  {formatDate(writing.publishedAt, "d MMMM yyyy")}
                </span>
                <span className="inline-flex items-center gap-2">
                  <FileText className="size-4 text-blue-600" />
                  {writing.wordCount > 0 ? `${writing.wordCount.toLocaleString()} words` : writing.submissionType === "file" ? "Document" : "Writing"}
                </span>
              </div>
            </header>
            <div className="px-6 py-8 sm:px-10 sm:py-10">
              <PublicDocumentViewer writing={writing} />
            </div>
            <footer className="border-t border-border bg-muted/30 px-6 py-4 text-xs text-muted-foreground sm:px-10">
              Published with the author&apos;s permission. © {new Date().getFullYear()} {writing.authorDisplayName}. All rights reserved.
            </footer>
          </article>
        </div>

        <aside className="no-print space-y-5">
          <div className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)]">
            <h2 className="mb-4 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">About the author</h2>
            <div className="flex items-center gap-3">
              <Avatar className="size-12">
                <AvatarFallback name={writing.authorDisplayName} className="text-sm" />
              </Avatar>
              <div className="min-w-0">
                <p className="truncate font-serif text-base font-semibold text-primary">{writing.authorDisplayName}</p>
                {author?.className && <p className="text-xs text-muted-foreground">{author.className}</p>}
              </div>
            </div>
            {author?.bio && <p className="mt-4 text-sm leading-relaxed text-muted-foreground">{author.bio}</p>}
            {author && (
              <Button variant="outline" size="sm" asChild className="mt-4 w-full">
                <Link to={`/authors/${author.uid}`}>
                  View author profile
                </Link>
              </Button>
            )}
          </div>

          <div className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)]">
            <h2 className="mb-3 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">Writing details</h2>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Category</dt>
                <dd className="text-right font-medium">{writing.categoryName || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Language</dt>
                <dd className="font-medium">{languageLabel}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Published</dt>
                <dd className="font-medium">{formatDate(writing.publishedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Version</dt>
                <dd className="font-medium">v{writing.version}</dd>
              </div>
            </dl>
            {canDownloadOriginal && (
              <p className="mt-4 rounded-md bg-blue-50 p-3 text-xs leading-relaxed text-blue-900">
                The author and library have authorized the original document for download. Use the button in the writing above.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-blue-100 bg-secondary p-5">
            <BookOpen className="mb-2 size-5 text-blue-700" />
            <p className="font-serif text-base font-semibold text-primary">Enjoyed this writing?</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              Share it with a friend, or explore more work from our student writers.
            </p>
            <Button size="sm" asChild className="mt-3 w-full">
              <Link to="/library">Explore the library</Link>
            </Button>
          </div>
        </aside>
      </div>

      {related.length > 0 && (
        <section className="no-print mt-14">
          <div className="mb-5 flex items-end justify-between">
            <div>
              <h2 className="font-serif text-2xl font-semibold text-primary">Related writings</h2>
              <p className="mt-1 text-sm text-muted-foreground">More from the {writing.categoryName} shelf.</p>
            </div>
            <Link to={`/categories/${writing.categoryId}`} className="text-sm font-medium text-blue-700 hover:underline">
              View category
            </Link>
          </div>
          <WritingGrid writings={related} />
        </section>
      )}
    </div>
  );
}
