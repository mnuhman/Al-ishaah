import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { differenceInCalendarDays } from "date-fns";
import { CheckCircle2, ClipboardCheck, Eye, Inbox, Loader2 } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { listAdminWritings, listReviewQueue, startReview } from "@/services/writings.service";
import type { Writing } from "@/types";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Pagination } from "@/components/common/pagination";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage, formatDate } from "@/lib/utils";
import { toast } from "sonner";

type QueueTab = "pending" | "under_review";

export function ReviewQueuePage() {
  useDocumentTitle("Review Queue");
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") === "under_review" ? "under_review" : "pending";
  const [tab, setTab] = useState<QueueTab>(initialTab);
  const [startingId, setStartingId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (tab !== "pending") params.set("tab", tab);
    setSearchParams(params, { replace: true });
  }, [tab, setSearchParams]);

  const pagination = useCursorPagination<Writing>(
    (cursor) =>
      tab === "pending"
        ? listReviewQueue(cursor, 15)
        : listAdminWritings({ status: "under_review" }, cursor, 15),
    tab,
  );

  const handleStart = async (writing: Writing) => {
    setStartingId(writing.id);
    try {
      await startReview(writing.id);
      toast.success("Review started. The submission is now assigned to you.");
      navigate(`/admin/review/${writing.id}`);
    } catch (err) {
      toast.error(errorMessage(err));
      setStartingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Editorial workflow"
        title="Review queue"
        description="Claim a submission to begin reading, then approve it, request revisions or decline it with clear feedback."
        actions={
          <Button variant="outline" asChild>
            <Link to="/admin/writings">
              <ClipboardCheck />
              All writings
            </Link>
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(value) => setTab(value as QueueTab)}>
          <TabsList>
            <TabsTrigger value="pending" className="gap-1.5">
              <Inbox className="size-3.5" /> Awaiting review
            </TabsTrigger>
            <TabsTrigger value="under_review" className="gap-1.5">
              <Eye className="size-3.5" /> Under review
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="text-xs text-muted-foreground">
          {tab === "pending"
            ? "Oldest submissions are shown first."
            : "Writings currently being reviewed by an administrator."}
        </p>
      </div>

      {pagination.error && pagination.items.length === 0 ? (
        <ErrorState message={pagination.error} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : pagination.items.length === 0 ? (
        <EmptyState
          icon={tab === "pending" ? CheckCircle2 : Inbox}
          title={tab === "pending" ? "The review queue is clear" : "No writings are currently under review"}
          description={
            tab === "pending"
              ? "Every submitted writing has been opened. New submissions will appear here."
              : "Start reviewing a pending submission to see it listed here."
          }
          actionLabel={tab === "pending" ? undefined : "View awaiting review"}
          onAction={tab === "pending" ? undefined : () => setTab("pending")}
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
                  <TableHead>Submitted</TableHead>
                  <TableHead>Waiting</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.items.map((writing) => {
                  const days = writing.submittedAt ? differenceInCalendarDays(new Date(), writing.submittedAt.toDate()) : null;
                  return (
                    <TableRow key={writing.id}>
                      <TableCell>
                        <Link to={`/admin/review/${writing.id}`} className="block max-w-xs">
                          <p className="truncate font-medium text-foreground hover:text-blue-700">{writing.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {writing.language === "ml" ? "Malayalam" : "English"} · {writing.submissionType === "typed" ? "Typed" : "Document"}
                          </p>
                        </Link>
                      </TableCell>
                      <TableCell>
                        <p className="text-sm">{writing.authorDisplayName}</p>
                        <p className="text-[11px] text-muted-foreground">{writing.authorStudentId ?? "No student ID"}</p>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">{writing.categoryName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(writing.submittedAt)}</TableCell>
                      <TableCell>
                        {days === null ? (
                          <span className="text-xs text-muted-foreground">—</span>
                        ) : (
                          <Badge variant={days > 7 ? "red" : days > 3 ? "amber" : "outline"}>
                            {days === 0 ? "Today" : `${days} day${days === 1 ? "" : "s"}`}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell><StatusBadge status={writing.status} /></TableCell>
                      <TableCell className="text-right">
                        {writing.status === "pending" ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void handleStart(writing)}
                            disabled={startingId === writing.id}
                          >
                            {startingId === writing.id ? <Loader2 className="animate-spin" /> : <Eye />}
                            {startingId === writing.id ? "Starting…" : "Start review"}
                          </Button>
                        ) : (
                          <Button size="sm" variant="outline" asChild>
                            <Link to={`/admin/review/${writing.id}`}>Continue</Link>
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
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
