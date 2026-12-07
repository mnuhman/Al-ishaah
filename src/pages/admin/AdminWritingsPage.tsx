import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Eye, FileStack, FilterX, Pencil, SearchX } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { useCategories } from "@/features/categories/CategoriesProvider";
import { listAdminWritings } from "@/services/writings.service";
import type { Writing, WritingStatus } from "@/types";
import { STATUS_META, WRITING_STATUSES } from "@/lib/constants";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Pagination } from "@/components/common/pagination";
import { SearchInput } from "@/components/common/search-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/utils";

export function AdminWritingsPage() {
  useDocumentTitle("All Writings");
  const { categories } = useCategories();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [status, setStatus] = useState<WritingStatus | "all">((searchParams.get("status") as WritingStatus | null) ?? "all");
  const [categoryId, setCategoryId] = useState(searchParams.get("category") ?? "all");
  const [submissionType, setSubmissionType] = useState<"typed" | "file" | "all">(
    (searchParams.get("type") as "typed" | "file" | null) ?? "all",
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
    if (status !== "all") params.set("status", status);
    if (categoryId !== "all") params.set("category", categoryId);
    if (submissionType !== "all") params.set("type", submissionType);
    if (sort !== "newest") params.set("sort", sort);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    setSearchParams(params, { replace: true });
  }, [debouncedSearch, status, categoryId, submissionType, sort, from, to, setSearchParams]);

  const filters = useMemo(
    () => ({
      search: debouncedSearch.trim() || undefined,
      status,
      categoryId: categoryId !== "all" ? categoryId : undefined,
      submissionType,
      sort,
      from: from ? new Date(`${from}T00:00:00`) : null,
      to: to ? new Date(`${to}T00:00:00`) : null,
    }),
    [debouncedSearch, status, categoryId, submissionType, sort, from, to],
  );

  const pagination = useCursorPagination<Writing>(
    (cursor) => listAdminWritings(filters, cursor, 20),
    JSON.stringify({ q: filters.search ?? "", status, categoryId, submissionType, sort, from, to }),
  );

  const hasFilters = Boolean(filters.search || status !== "all" || categoryId !== "all" || submissionType !== "all" || from || to || sort !== "newest");

  const clearFilters = () => {
    setSearch("");
    setStatus("all");
    setCategoryId("all");
    setSubmissionType("all");
    setSort("newest");
    setFrom("");
    setTo("");
  };

  return (
    <div>
      <PageHeader
        eyebrow="Library records"
        title="All writings"
        description="Every draft, submission and published writing in the library, with status and editorial history."
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/review">
              <FileStack />
              Review queue
            </Link>
          </Button>
        }
      />

      <div className="mb-5 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)] sm:p-5">
        <div className="grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <SearchInput value={search} onChange={setSearch} placeholder="Search by title, author or keyword" label="Search writings" />
          <Select value={status} onValueChange={(value) => setStatus(value as WritingStatus | "all")}>
            <SelectTrigger aria-label="Filter by status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {WRITING_STATUSES.map((item) => (
                <SelectItem key={item} value={item}>{STATUS_META[item].label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger aria-label="Filter by category"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map((category) => (
                <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={submissionType} onValueChange={(value) => setSubmissionType(value as "typed" | "file" | "all")}>
            <SelectTrigger aria-label="Filter by submission type"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All methods</SelectItem>
              <SelectItem value="typed">Typed writing</SelectItem>
              <SelectItem value="file">Uploaded document</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-40">
            <Label htmlFor="admin-from" className="mb-1.5 block text-xs text-muted-foreground">Created from</Label>
            <Input id="admin-from" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="h-9" />
          </div>
          <div className="w-full sm:w-40">
            <Label htmlFor="admin-to" className="mb-1.5 block text-xs text-muted-foreground">Created to</Label>
            <Input id="admin-to" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="h-9" />
          </div>
          <div className="w-full sm:w-44">
            <Label htmlFor="admin-sort" className="mb-1.5 block text-xs text-muted-foreground">Sort</Label>
            <Select value={sort} onValueChange={(value) => setSort(value as "newest" | "oldest" | "title")}>
              <SelectTrigger id="admin-sort" className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Recently updated</SelectItem>
                <SelectItem value="oldest">Oldest first</SelectItem>
                <SelectItem value="title" disabled={Boolean(from || to)}>Title A-Z</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {hasFilters && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
              <FilterX /> Clear filters
            </Button>
          )}
        </div>
      </div>

      {pagination.error && pagination.items.length === 0 ? (
        <ErrorState message={pagination.error} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : pagination.items.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={hasFilters ? "No writings match these filters" : "No writings yet"}
          description={hasFilters ? "Try a different status, category or search term, or clear the filters." : "Student submissions will appear here as they are created."}
          actionLabel={hasFilters ? "Clear filters" : undefined}
          onAction={hasFilters ? clearFilters : undefined}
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
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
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
                          v{writing.version} · {writing.submissionType === "typed" ? "Typed" : "Document"} · {writing.language === "ml" ? "Malayalam" : "English"}
                        </p>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <p className="text-sm">{writing.authorDisplayName}</p>
                      <p className="text-[11px] text-muted-foreground">{writing.authorStudentId ?? "—"}</p>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{writing.categoryName}</TableCell>
                    <TableCell><StatusBadge status={writing.status} /></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(writing.updatedAt)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" asChild aria-label={`Open ${writing.title}`}>
                          <Link to={`/admin/writings/${writing.id}`}><Eye /></Link>
                        </Button>
                        {["approved", "unpublished", "archived"].includes(writing.status) && (
                          <Button variant="ghost" size="icon-sm" asChild aria-label={`Edit ${writing.title}`}>
                            <Link to={`/admin/writings/${writing.id}`}><Pencil /></Link>
                          </Button>
                        )}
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
    </div>
  );
}
