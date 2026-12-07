import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Clock3,
  Eye,
  FilePenLine,
  FileStack,
  MailWarning,
  NotebookPen,
  Pencil,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import { getStudentStats, listMyWritings, type StudentStats } from "@/services/writings.service";
import { listMyFeedback } from "@/services/reviews.service";
import { resendVerificationEmail } from "@/services/auth.service";
import type { Writing, WritingFeedback } from "@/types";
import { REVIEW_ACTION_LABELS } from "@/lib/constants";
import { errorMessage, formatDate, excerpt } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

function StatCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof FileStack;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)]">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <span className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-primary">{value}</p>
    </div>
  );
}

export function StudentDashboardPage() {
  useDocumentTitle("Student Dashboard");
  const { firebaseUser, profile, isEmailVerified, refreshEmailVerification } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [recent, setRecent] = useState<Writing[]>([]);
  const [feedback, setFeedback] = useState<WritingFeedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sendingVerification, setSendingVerification] = useState(false);

  const load = async () => {
    if (!firebaseUser) return;
    setLoading(true);
    setError(null);
    try {
      const [statsValue, recentValue, feedbackValue] = await Promise.all([
        getStudentStats(firebaseUser.uid),
        listMyWritings(firebaseUser.uid, { status: "all" }, null, 5),
        listMyFeedback(firebaseUser.uid, 3),
      ]);
      setStats(statsValue);
      setRecent(recentValue.items);
      setFeedback(feedbackValue);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid]);

  const handleResend = async () => {
    setSendingVerification(true);
    try {
      await resendVerificationEmail();
      toast.success("Verification email sent. Check your inbox and spam folder.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSendingVerification(false);
    }
  };

  const handleRefreshVerification = async () => {
    try {
      await refreshEmailVerification();
      toast.success("Email verification status refreshed.");
    } catch {
      toast.error("Could not refresh verification status.");
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Student dashboard"
        title={`Welcome, ${profile?.displayName.split(" ")[0] ?? "writer"}`}
        description="Track your submissions, follow editorial feedback, and keep writing."
        actions={
          <Button asChild>
            <Link to="/student/writings/new">
              <NotebookPen />
              Submit new writing
            </Link>
          </Button>
        }
      />

      {!isEmailVerified && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-3">
              <MailWarning className="mt-0.5 size-5 shrink-0 text-amber-700" />
              <div>
                <p className="text-sm font-semibold text-amber-900">Verify your email address</p>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-amber-900/80">
                  You can write and save drafts now, but email verification is required before a writing can be submitted for review.
                  Check your inbox for the verification link we sent when you registered.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Button size="sm" variant="outline" className="border-amber-300 bg-white" onClick={() => void handleResend()} disabled={sendingVerification}>
                {sendingVerification ? "Sending…" : "Resend email"}
              </Button>
              <Button size="sm" variant="outline" className="border-amber-300 bg-white" onClick={() => void handleRefreshVerification()}>
                I&apos;ve verified
              </Button>
            </div>
          </div>
        </div>
      )}

      {error && <ErrorState message={error} onRetry={() => void load()} className="mb-6" />}

      {loading && !stats ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
          {Array.from({ length: 7 }).map((_, index) => (
            <div key={index} className="h-28 animate-pulse rounded-xl border border-border bg-white" />
          ))}
        </div>
      ) : stats ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-7">
          <StatCard label="Total submissions" value={stats.total} icon={FileStack} tone="bg-slate-100 text-slate-700" />
          <StatCard label="Drafts" value={stats.draft} icon={FilePenLine} tone="bg-slate-100 text-slate-700" />
          <StatCard label="Pending review" value={stats.pending} icon={Clock3} tone="bg-amber-50 text-amber-700" />
          <StatCard label="Under review" value={stats.under_review} icon={Eye} tone="bg-blue-50 text-blue-700" />
          <StatCard label="Revision requested" value={stats.revision_requested} icon={RotateCcw} tone="bg-orange-50 text-orange-700" />
          <StatCard label="Approved" value={stats.approved} icon={CheckCircle2} tone="bg-green-50 text-green-700" />
          <StatCard label="Rejected" value={stats.rejected} icon={XCircle} tone="bg-red-50 text-red-700" />
        </div>
      ) : null}

      <div className="mt-8 grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <section className="rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-primary">Recent submissions</h2>
              <p className="text-xs text-muted-foreground">Your five most recently updated writings.</p>
            </div>
            <Button variant="ghost" size="sm" asChild>
              <Link to="/student/writings">View all</Link>
            </Button>
          </div>
          {loading ? (
            <div className="space-y-3 p-5">
              {[0, 1, 2].map((item) => <div key={item} className="h-14 animate-pulse rounded-lg bg-slate-100" />)}
            </div>
          ) : recent.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={NotebookPen}
                title="Your first page is waiting"
                description="You have not created any writings yet. Start a draft, or submit a document you have already prepared."
                actionLabel="Submit your first writing"
                onAction={() => navigate("/student/writings/new")}
                className="border-0 bg-transparent py-8"
              />
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Writing</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Updated</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recent.map((writing) => (
                      <TableRow key={writing.id}>
                        <TableCell>
                          <p className="max-w-xs truncate font-medium text-foreground">{writing.title}</p>
                          <p className="text-xs text-muted-foreground">{writing.categoryName} · {writing.submissionType === "typed" ? "Typed" : "Document"}</p>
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
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div className="divide-y divide-border md:hidden">
                {recent.map((writing) => (
                  <Link key={writing.id} to={`/student/writings/${writing.id}`} className="block px-5 py-4 hover:bg-muted/40">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium text-foreground">{writing.title}</p>
                      <StatusBadge status={writing.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{writing.categoryName} · Updated {formatDate(writing.updatedAt)}</p>
                    {writing.status === "revision_requested" && (
                      <p className="mt-2 text-xs font-medium text-orange-700">Revision requested — open to read feedback.</p>
                    )}
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>

        <aside className="space-y-5">
          <section className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-serif text-lg font-semibold text-primary">Editorial feedback</h2>
              <Badge variant="outline">{feedback.length}</Badge>
            </div>
            {loading ? (
              <div className="space-y-3">
                {[0, 1].map((item) => <div key={item} className="h-20 animate-pulse rounded-lg bg-slate-100" />)}
              </div>
            ) : feedback.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border p-4 text-center">
                <p className="text-sm font-medium text-slate-600">No feedback yet</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">When an editor reviews your work, their decision and comments will appear here.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {feedback.map((item) => (
                  <Link key={item.id} to={`/student/writings/${item.writingId}`} className="block rounded-lg border border-border p-3 transition-colors hover:bg-muted/40">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-primary">{REVIEW_ACTION_LABELS[item.action] ?? item.action}</span>
                      <span className="text-[10px] text-muted-foreground">{formatDate(item.createdAt)}</span>
                    </div>
                    <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-muted-foreground">{excerpt(item.comment, 180)}</p>
                  </Link>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-blue-100 bg-secondary p-5">
            <ShieldAlert className="mb-2 size-5 text-blue-700" />
            <h2 className="font-serif text-base font-semibold text-primary">Submission checklist</h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
              <li>Use a clear, original title.</li>
              <li>Choose the category and language that best fit your work.</li>
              <li>Proofread before submitting — pending work cannot be edited.</li>
              <li>Uploaded documents must be PDF, DOC or DOCX and no larger than 10 MB.</li>
            </ul>
            <Link to="/terms" className="mt-3 inline-block text-xs font-medium text-blue-700 hover:underline">
              Read the full guidelines
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
