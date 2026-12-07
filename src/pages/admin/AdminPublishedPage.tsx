import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpenCheck, ExternalLink, EyeOff, SearchX, Sparkles, Star } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { useCategories } from "@/features/categories/CategoriesProvider";
import { listAdminWritings, reviewWriting, toggleWritingFeatured } from "@/services/writings.service";
import type { Writing } from "@/types";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Pagination } from "@/components/common/pagination";
import { SearchInput } from "@/components/common/search-input";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage, formatDate } from "@/lib/utils";
import { toast } from "sonner";

export function AdminPublishedPage() {
  useDocumentTitle("Published Library");
  const { categories } = useCategories();
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("all");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [unpublishTarget, setUnpublishTarget] = useState<Writing | null>(null);
  const [unpublishing, setUnpublishing] = useState(false);
  const [featureBusyId, setFeatureBusyId] = useState<string | null>(null);

  const filters = useMemo(
    () => ({
      status: "approved" as const,
      search: debouncedSearch.trim() || undefined,
      categoryId: categoryId !== "all" ? categoryId : undefined,
    }),
    [debouncedSearch, categoryId],
  );

  const pagination = useCursorPagination<Writing>(
    (cursor) => listAdminWritings(filters, cursor, 20),
    JSON.stringify({ q: filters.search ?? "", categoryId }),
  );

  const handleUnpublish = async () => {
    if (!unpublishTarget) return;
    setUnpublishing(true);
    try {
      await reviewWriting({ writingId: unpublishTarget.id, action: "unpublish", comment: "" });
      toast.success("Writing unpublished and removed from the public library.");
      setUnpublishTarget(null);
      pagination.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUnpublishing(false);
    }
  };

  const handleFeature = async (writing: Writing) => {
    setFeatureBusyId(writing.id);
    try {
      await toggleWritingFeatured(writing.id, !writing.featured);
      toast.success(writing.featured ? "Removed from featured selection." : "Added to featured selection.");
      pagination.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setFeatureBusyId(null);
    }
  };

  const hasFilters = Boolean(debouncedSearch.trim() || categoryId !== "all");

  return (
    <div>
      <PageHeader
        eyebrow="Public library"
        title="Published writings"
        description="Approved writings currently visible to readers. Unpublish or feature a piece without losing its record."
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/anthology">
              <BookOpenCheck />
              Build anthology
            </Link>
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)] sm:flex-row">
        <SearchInput value={search} onChange={setSearch} placeholder="Search published writings" className="flex-1" />
        <Select value={categoryId} onValueChange={setCategoryId}>
          <SelectTrigger className="w-full sm:w-56" aria-label="Filter by category"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All categories</SelectItem>
            {categories.map((category) => (
              <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {pagination.error && pagination.items.length === 0 ? (
        <ErrorState message={pagination.error} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : pagination.items.length === 0 ? (
        <EmptyState
          icon={hasFilters ? SearchX : BookOpenCheck}
          title={hasFilters ? "No published writings match these filters" : "No published writings yet"}
          description={
            hasFilters
              ? "Try another search term or category."
              : "Approve a submission from the review queue to publish it here."
          }
          actionLabel={hasFilters ? "Clear filters" : "Open review queue"}
          onAction={
            hasFilters
              ? () => {
                  setSearch("");
                  setCategoryId("all");
                }
              : undefined
          }
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Writing</TableHead>
                  <TableHead>Author</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Published</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.items.map((writing) => (
                  <TableRow key={writing.id}>
                    <TableCell>
                      <Link to={`/admin/writings/${writing.id}`} className="block max-w-sm">
                        <p className="truncate font-medium text-foreground hover:text-blue-700">{writing.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {writing.wordCount.toLocaleString()} words · v{writing.version}
                          {writing.allowOriginalDownload && " · Download enabled"}
                        </p>
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm">{writing.authorDisplayName}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{writing.categoryName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(writing.publishedAt)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={writing.status} />
                        {writing.featured && <Badge variant="amber"><Sparkles className="size-3" /> Featured</Badge>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => void handleFeature(writing)}
                          disabled={featureBusyId === writing.id}
                          aria-label={writing.featured ? `Remove ${writing.title} from featured` : `Feature ${writing.title}`}
                          title={writing.featured ? "Remove from featured" : "Add to featured"}
                        >
                          <Star className={writing.featured ? "fill-amber-400 text-amber-500" : ""} />
                        </Button>
                        <Button variant="ghost" size="icon-sm" asChild aria-label={`View public page for ${writing.title}`}>
                          <Link to={`/library/${writing.id}`} target="_blank"><ExternalLink /></Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setUnpublishTarget(writing)}
                          aria-label={`Unpublish ${writing.title}`}
                          title="Unpublish"
                        >
                          <EyeOff />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            className="mt-6"
            page={pagination.page}
            hasMore={pagination.hasMore}
            loading={pagination.loading}
            onPrevious={pagination.previous}
            onNext={pagination.next}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(unpublishTarget)}
        onOpenChange={(open) => !open && setUnpublishTarget(null)}
        title="Unpublish this writing?"
        description={`“${unpublishTarget?.title ?? "This writing"}” will be removed from the public library immediately. The record, reviews and files are preserved, and you can restore it from All Writings.`}
        confirmLabel="Unpublish"
        destructive
        loading={unpublishing}
        onConfirm={() => void handleUnpublish()}
      />
    </div>
  );
}
