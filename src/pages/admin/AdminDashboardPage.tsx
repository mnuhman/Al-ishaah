import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  Eye,
  FileStack,
  Inbox,
  RotateCcw,
  Users,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import { getAdminStats, listAdminWritings, listReviewQueue, type AdminStats } from "@/services/writings.service";
import { listRecentReviews } from "@/services/reviews.service";
import { getAdminUserCounts } from "@/services/users.service";
import type { Review, Writing } from "@/types";
import { REVIEW_ACTION_LABELS } from "@/lib/constants";
import { errorMessage, formatDate, formatDateTime, excerpt } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ErrorState } from "@/components/common/loading";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
  href,
}: {
  label: string;
  value: number;
  icon: typeof FileStack;
  tone: string;
  href: string;
}) {
  return (
    <Link
      to={href}
      className="group rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)] transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[var(--shadow-card)]"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-primary">{value}</p>
      <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 opacity-0 transition-opacity group-hover:opacity-100">
        Open <ArrowRight className="size-3" />
      </span>
    </Link>
  );
}

export function AdminDashboardPage() {
  useDocumentTitle("Administration");
  const { profile } = useAuth();
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [queue, setQueue] = useState<Writing[]>([]);
  const [recent, setRecent] = useState<Writing[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [userCounts, setUserCounts] = useState<{ students: number; active: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void Promise.all([
      getAdminStats(),
      listReviewQueue(null, 5),
      listAdminWritings({ status: "all" }, null, 6),
      listRecentReviews(null, 6),
      getAdminUserCounts(),
    ])
      .then(([statsValue, queueValue, recentValue, reviewValue, counts]) => {
        if (!active) return;
        setStats(statsValue);
        setQueue(queueValue.items);
        setRecent(recentValue.items);
        setReviews(reviewValue.items);
        setUserCounts(counts);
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

  return (
    <div>
      <PageHeader
        eyebrow="Administrator console"
        title={`Welcome, ${profile?.displayName.split(" ")[0] ?? "administrator"}`}
        description="Review submissions, publish approved work and keep the library healthy."
        actions={
          <Button asChild>
            <Link to="/admin/review">
              <Inbox />
              Open review queue
            </Link>
          </Button>
        }
      />

      {error && <ErrorState message={error} onRetry={() => setReloadKey((key) => key + 1)} className="mb-6" />}

      {loading && !stats ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse rounded-xl border border-border bg-white" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <StatCard label="Awaiting review" value={stats.pending} icon={Clock3} tone="bg-amber-50 text-amber-700" href="/admin/writings?status=pending" />
          <StatCard label="Under review" value={stats.under_review} icon={Eye} tone="bg-blue-50 text-blue-700" href="/admin/writings?status=under_review" />
          <StatCard label="Revision requested" value={stats.revision_requested} icon={RotateCcw} tone="bg-orange-50 text-orange-700" href="/admin/writings?status=revision_requested" />
          <StatCard label="Published" value={stats.approved} icon={BookOpenCheck} tone="bg-green-50 text-green-700" href="/admin/published" />
          <StatCard label="Rejected" value={stats.rejected} icon={XCircle} tone="bg-red-50 text-red-700" href="/admin/writings?status=rejected" />
          <StatCard label="All writings" value={stats.total} icon={FileStack} tone="bg-slate-100 text-slate-700" href="/admin/writings" />
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex-row items-center justify-between border-b border-border">
              <div>
                <CardTitle className="text-lg">Review queue</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">Oldest submissions appear first. Begin a review to claim a writing.</p>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/admin/review">View all</Link>
              </Button>
            </CardHeader>
            {loading ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-slate-100" />)}
              </div>
            ) : queue.length === 0 ? (
              <CardContent className="flex flex-col items-center py-10 text-center">
                <CheckCircle2 className="mb-3 size-7 text-green-600" />
                <p className="font-serif text-lg font-semibold text-primary">The queue is clear</p>
                <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                  There are no submissions waiting for review. New submissions will appear here automatically.
                </p>
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Writing</TableHead>
                    <TableHead>Author</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queue.map((writing) => (
                    <TableRow key={writing.id}>
                      <TableCell>
                        <Link to={`/admin/review/${writing.id}`} className="block max-w-xs">
                          <p className="truncate font-medium text-foreground hover:text-blue-700">{writing.title}</p>
                          <p className="text-xs text-muted-foreground">{writing.categoryName} · {writing.submissionType === "typed" ? "Typed" : "Document"}</p>
                        </Link>
                      </TableCell>
                      <TableCell className="text-sm">{writing.authorDisplayName}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(writing.submittedAt)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" asChild>
                          <Link to={`/admin/review/${writing.id}`}>Review</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between border-b border-border">
              <div>
                <CardTitle className="text-lg">Recent activity</CardTitle>
                <p className="mt-1 text-xs text-muted-foreground">The latest editorial decisions across the library.</p>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/admin/audit">Audit log</Link>
              </Button>
            </CardHeader>
            {loading ? (
              <div className="space-y-3 p-5">
                {[0, 1, 2].map((item) => <div key={item} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}
              </div>
            ) : reviews.length === 0 ? (
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                No editorial decisions have been recorded yet.
              </CardContent>
            ) : (
              <ul className="divide-y divide-border">
                {reviews.map((review) => (
                  <li key={review.id} className="flex items-start gap-3 px-5 py-3.5">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                      <AlertCircle className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-foreground">
                        {REVIEW_ACTION_LABELS[review.action] ?? review.action}
                        <span className="font-normal text-muted-foreground"> · {review.reviewerName}</span>
                      </p>
                      {review.comment && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{excerpt(review.comment, 130)}</p>}
                    </div>
                    <span className="shrink-0 text-[11px] text-muted-foreground">{formatDateTime(review.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base"><Users className="size-4" /> Student community</CardTitle>
            </CardHeader>
            <CardContent>
              {loading || !userCounts ? (
                <div className="h-16 animate-pulse rounded-lg bg-slate-100" />
              ) : (
                <dl className="space-y-3 text-sm">
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">Registered students</dt>
                    <dd className="font-serif text-xl font-semibold text-primary">{userCounts.students}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">Active accounts</dt>
                    <dd className="font-serif text-xl font-semibold text-green-700">{userCounts.active}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-muted-foreground">Deactivated</dt>
                    <dd className="font-serif text-xl font-semibold text-slate-500">{userCounts.students - userCounts.active}</dd>
                  </div>
                </dl>
              )}
              <Button variant="outline" size="sm" asChild className="mt-4 w-full">
                <Link to="/admin/students">Manage students</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Recently updated</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
              ) : recent.length === 0 ? (
                <p className="text-xs text-muted-foreground">No writings have been created yet.</p>
              ) : (
                recent.map((writing) => (
                  <Link key={writing.id} to={`/admin/writings/${writing.id}`} className="block rounded-lg border border-border p-3 transition-colors hover:bg-muted/40">
                    <div className="flex items-start justify-between gap-2">
                      <p className="line-clamp-2 text-sm font-medium text-foreground">{writing.title}</p>
                      <StatusBadge status={writing.status} />
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">{writing.authorDisplayName} · {formatDate(writing.updatedAt)}</p>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-blue-100 bg-secondary">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Editorial checklist</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600">
              <ul className="space-y-2">
                <li>Read the complete submission before deciding.</li>
                <li>Request revisions with specific, respectful guidance.</li>
                <li>Approve only work you are willing to publish under the library&apos;s name.</li>
                <li>Internal notes are never shown to students; use feedback for anything they should read.</li>
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
