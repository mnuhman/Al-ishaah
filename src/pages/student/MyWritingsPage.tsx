import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Eye,
  FileText,
  MoreHorizontal,
  NotebookPen,
  Pencil,
  Send,
  Undo2,
} from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import { listMyWritings, submitWriting, withdrawWriting } from "@/services/writings.service";
import type { Writing, WritingStatus } from "@/types";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, errorMessage } from "@/lib/utils";
import { toast } from "sonner";

const FILTER_STATUSES: { value: WritingStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "draft", label: "Draft" },
  { value: "pending", label: "Pending review" },
  { value: "under_review", label: "Under review" },
  { value: "revision_requested", label: "Revision requested" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "unpublished", label: "Unpublished" },
  { value: "archived", label: "Archived" },
];

export function MyWritingsPage() {
  useDocumentTitle("My Writings");
  const { firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [status, setStatus] = useState<WritingStatus | "all">("all");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [submitTarget, setSubmitTarget] = useState<Writing | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<Writing | null>(null);
  const [acting, setActing] = useState(false);

  const pagination = useCursorPagination(
    (cursor) =>
      listMyWritings(
        firebaseUser?.uid ?? "",
        { status, search: debouncedSearch.trim() || undefined },
        cursor,
        10,
      ),
    `${firebaseUser?.uid ?? ""}|${status}|${debouncedSearch.trim()}`,
  );

  const hasFilters = status !== "all" || Boolean(debouncedSearch.trim());

  const handleSubmit = async () => {
    if (!submitTarget) return;
    setActing(true);
    try {
      await submitWriting(submitTarget.id, crypto.randomUUID());
      toast.success("Writing submitted for review.");
      setSubmitTarget(null);
      pagination.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleWithdraw = async () => {
    if (!withdrawTarget) return;
    setActing(true);
    try {
      await withdrawWriting(withdrawTarget.id);
      toast.success("Submission withdrawn. The writing is now a draft.");
      setWithdrawTarget(null);
      pagination.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActing(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Student workspace"
        title="My writings"
        description="Every draft, submission and published piece in one place."
        actions={
          <Button asChild>
            <Link to="/student/writings/new">
              <NotebookPen />
              New writing
            </Link>
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)] sm:flex-row sm:items-center">
        <SearchInput value={search} onChange={setSearch} placeholder="Search your writings by title or keyword" className="flex-1" />
        <Select value={status} onValueChange={(value) => setStatus(value as WritingStatus | "all")}>
          <SelectTrigger className="w-full sm:w-52" aria-label="Filter by status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FILTER_STATUSES.map((item) => (
              <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {hasFilters && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch("");
              setStatus("all");
            }}
          >
            Clear
          </Button>
        )}
      </div>

      {pagination.error && pagination.items.length === 0 ? (
        <ErrorState message={pagination.error} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : pagination.items.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title={hasFilters ? "No writings match these filters" : "No writings yet"}
          description={
            hasFilters
              ? "Try a different status or search term, or clear the filters."
              : "Start your first draft or upload a document. Your work stays private until it is approved and published."
          }
          actionLabel={hasFilters ? "Clear filters" : "Submit your first writing"}
          onAction={() => {
            if (hasFilters) {
              setSearch("");
              setStatus("all");
            } else {
              navigate("/student/writings/new");
            }
          }}
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)] md:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Writing</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Updated</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.items.map((writing) => (
                  <TableRow key={writing.id}>
                    <TableCell>
                      <Link to={`/student/writings/${writing.id}`} className="block max-w-sm">
                        <p className="truncate font-medium text-foreground hover:text-blue-700">{writing.title}</p>
                        <p className="text-xs text-muted-foreground">Version {writing.version}{writing.submittedAt ? ` · Submitted ${formatDate(writing.submittedAt)}` : ""}</p>
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{writing.categoryName}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <FileText className="size-3.5" />
                        {writing.submissionType === "typed" ? "Typed" : "Document"}
                      </span>
                    </TableCell>
                    <TableCell><StatusBadge status={writing.status} /></TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(writing.updatedAt)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" asChild aria-label={`View ${writing.title}`}>
                          <Link to={`/student/writings/${writing.id}`}><Eye /></Link>
                        </Button>
                        {(writing.status === "draft" || writing.status === "revision_requested") && (
                          <Button variant="ghost" size="icon-sm" asChild aria-label={`Edit ${writing.title}`}>
                            <Link to={`/student/writings/${writing.id}/edit`}><Pencil /></Link>
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${writing.title}`}>
                              <MoreHorizontal />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem asChild>
                              <Link to={`/student/writings/${writing.id}`}><Eye /> View details</Link>
                            </DropdownMenuItem>
                            {(writing.status === "draft" || writing.status === "revision_requested") && (
                              <DropdownMenuItem asChild>
                                <Link to={`/student/writings/${writing.id}/edit`}><Pencil /> Edit draft</Link>
                              </DropdownMenuItem>
                            )}
                            {writing.status === "draft" && (
                              <DropdownMenuItem onSelect={() => setSubmitTarget(writing)}>
                                <Send /> Submit for review
                              </DropdownMenuItem>
                            )}
                            {writing.status === "pending" && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onSelect={() => setWithdrawTarget(writing)} className="text-orange-700 focus:bg-orange-50">
                                  <Undo2 /> Withdraw submission
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="space-y-3 md:hidden">
            {pagination.items.map((writing) => (
              <div key={writing.id} className="rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)]">
                <div className="flex items-start justify-between gap-3">
                  <Link to={`/student/writings/${writing.id}`} className="min-w-0">
                    <p className="truncate font-medium text-foreground">{writing.title}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{writing.categoryName} · Updated {formatDate(writing.updatedAt)}</p>
                  </Link>
                  <StatusBadge status={writing.status} />
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <Link to={`/student/writings/${writing.id}`}><Eye /> View</Link>
                  </Button>
                  {(writing.status === "draft" || writing.status === "revision_requested") && (
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/student/writings/${writing.id}/edit`}><Pencil /> Edit</Link>
                    </Button>
                  )}
                  {writing.status === "draft" && (
                    <Button size="sm" onClick={() => setSubmitTarget(writing)}><Send /> Submit</Button>
                  )}
                  {writing.status === "pending" && (
                    <Button size="sm" variant="outline" onClick={() => setWithdrawTarget(writing)}><Undo2 /> Withdraw</Button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <Pagination
            className="mt-6"
            page={pagination.page}
            hasMore={pagination.hasMore}
            loading={pagination.loading}
            onPrevious={pagination.previous}
            onNext={pagination.next}
            totalLabel={`Page ${pagination.page + 1} · ${pagination.items.length} writings`}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(submitTarget)}
        onOpenChange={(open) => !open && setSubmitTarget(null)}
        title="Submit this writing for review?"
        description="Your writing will be locked for editing and placed in the review queue. If it needs changes, an administrator will return it with feedback."
        confirmLabel="Submit for review"
        loading={acting}
        onConfirm={() => void handleSubmit()}
      />
      <ConfirmDialog
        open={Boolean(withdrawTarget)}
        onOpenChange={(open) => !open && setWithdrawTarget(null)}
        title="Withdraw this submission?"
        description="The writing will return to draft status and leave the review queue. You can edit and submit it again later. Withdrawal is only possible while the submission is still pending."
        confirmLabel="Withdraw submission"
        loading={acting}
        destructive
        onConfirm={() => void handleWithdraw()}
      />
    </div>
  );
}
