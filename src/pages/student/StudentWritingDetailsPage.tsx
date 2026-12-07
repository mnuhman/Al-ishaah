import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  Pencil,
  RotateCcw,
  Send,
  Undo2,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import { getMyWriting, submitWriting, withdrawWriting } from "@/services/writings.service";
import { listWritingFeedback } from "@/services/reviews.service";
import type { Writing, WritingFeedback } from "@/types";
import { REVIEW_ACTION_LABELS, STATUS_META } from "@/lib/constants";
import { errorMessage, formatDate, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState, LoadingScreen } from "@/components/common/loading";
import { SafeHtml } from "@/components/writing/content";
import { DocumentPreview } from "@/components/writing/DocumentPreview";
import { ShareButton } from "@/components/writing/ShareButton";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";

export function StudentWritingDetailsPage() {
  const { writingId } = useParams<{ writingId: string }>();
  const { firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [writing, setWriting] = useState<Writing | null>(null);
  const [feedback, setFeedback] = useState<WritingFeedback[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [acting, setActing] = useState(false);
  useDocumentTitle(writing?.title ?? "Writing details");

  const load = async () => {
    if (!firebaseUser || !writingId) return;
    setLoading(true);
    setError(null);
    try {
      const value = await getMyWriting(writingId, firebaseUser.uid);
      if (!value) {
        setError("This writing could not be found or does not belong to your account.");
        return;
      }
      setWriting(value);
      setFeedback(await listWritingFeedback(writingId, firebaseUser.uid, 50));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, writingId]);

  const handleWithdraw = async () => {
    if (!writing) return;
    setActing(true);
    try {
      await withdrawWriting(writing.id);
      toast.success("Submission withdrawn. You can now edit the draft.");
      setConfirmWithdraw(false);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActing(false);
    }
  };

  const handleSubmit = async () => {
    if (!writing) return;
    setActing(true);
    try {
      await submitWriting(writing.id, crypto.randomUUID());
      toast.success("Writing submitted for review.");
      setConfirmSubmit(false);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActing(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading your writing…" />;

  if (error) {
    return (
      <div>
        <PageHeader title="Writing unavailable" />
        <ErrorState message={error} onRetry={() => void load()} />
      </div>
    );
  }

  if (!writing) {
    return (
      <div>
        <PageHeader title="Writing not found" />
        <EmptyState
          icon={FileText}
          title="Writing not found"
          description="The writing may have been removed, or it does not belong to your account."
          actionLabel="Back to my writings"
          onAction={() => navigate("/student/writings")}
        />
      </div>
    );
  }

  const editable = writing.status === "draft" || writing.status === "revision_requested";
  const latestRevision = feedback.find((item) => item.action === "revision_requested");

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
        <Link to="/student/writings"><ArrowLeft /> My writings</Link>
      </Button>

      <PageHeader
        eyebrow="Writing details"
        title={writing.title}
        description={writing.description || undefined}
        actions={
          <div className="flex flex-wrap gap-2">
            {editable && (
              <Button asChild>
                <Link to={`/student/writings/${writing.id}/edit`}>
                  {writing.status === "revision_requested" ? <RotateCcw /> : <Pencil />}
                  {writing.status === "revision_requested" ? "Revise and resubmit" : "Edit draft"}
                </Link>
              </Button>
            )}
            {writing.status === "draft" && (
              <Button variant="outline" onClick={() => setConfirmSubmit(true)}>
                <Send />
                Submit for review
              </Button>
            )}
            {writing.status === "pending" && (
              <Button variant="outline" onClick={() => setConfirmWithdraw(true)}>
                <Undo2 />
                Withdraw
              </Button>
            )}
            {writing.status === "approved" && (
              <>
                <Button variant="outline" asChild>
                  <Link to={`/library/${writing.id}`} target="_blank">
                    <ExternalLink />
                    View public page
                  </Link>
                </Button>
                <ShareButton path={`/library/${writing.id}`} title={writing.title} />
              </>
            )}
          </div>
        }
      />

      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={writing.status} />
          <Badge variant="outline">Version {writing.version}</Badge>
          <Badge variant="outline">{writing.categoryName}</Badge>
          <Badge variant="outline">{writing.submissionType === "typed" ? "Typed writing" : "Uploaded document"}</Badge>
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">{STATUS_META[writing.status].description}</p>
      </div>

      {writing.status === "revision_requested" && latestRevision && (
        <div className="mb-6 rounded-xl border border-orange-200 bg-orange-50 p-5">
          <div className="flex items-start gap-3">
            <RotateCcw className="mt-0.5 size-5 shrink-0 text-orange-700" />
            <div>
              <h2 className="text-sm font-semibold text-orange-900">Revision requested</h2>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-orange-900/85">{latestRevision.comment}</p>
              <p className="mt-2 text-xs text-orange-800/70">Reviewed by {latestRevision.reviewerName} · {formatDateTime(latestRevision.createdAt)}</p>
              <Button size="sm" className="mt-3" asChild>
                <Link to={`/student/writings/${writing.id}/edit`}><Pencil /> Open the editor</Link>
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle>Writing content</CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              {writing.submissionType === "typed" ? (
                writing.content ? (
                  <SafeHtml html={writing.content} lang={writing.language === "ml" ? "ml" : undefined} />
                ) : (
                  <p className="text-sm text-muted-foreground">No content has been saved.</p>
                )
              ) : (
                <DocumentPreview writing={writing} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle>Editorial feedback and history</CardTitle>
            </CardHeader>
            <CardContent className="pt-5">
              {feedback.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center">
                  <Clock3 className="mx-auto mb-2 size-5 text-muted-foreground" />
                  <p className="text-sm font-medium text-slate-600">No editorial feedback yet</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Feedback from approval, revision and rejection decisions will appear here. Internal administrator notes are not shown.
                  </p>
                </div>
              ) : (
                <ol className="space-y-5">
                  {feedback.map((item, index) => (
                    <li key={item.id} className="relative flex gap-3">
                      <div className="flex flex-col items-center">
                        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${item.action === "approved" ? "bg-green-50 text-green-700" : item.action === "rejected" ? "bg-red-50 text-red-700" : item.action === "revision_requested" ? "bg-orange-50 text-orange-700" : "bg-blue-50 text-blue-700"}`}>
                          {item.action === "approved" ? <CheckCircle2 className="size-4" /> : item.action === "rejected" ? <RotateCcw className="size-4" /> : <FileText className="size-4" />}
                        </span>
                        {index < feedback.length - 1 && <span className="mt-1 w-px flex-1 bg-border" />}
                      </div>
                      <div className="min-w-0 flex-1 pb-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">{REVIEW_ACTION_LABELS[item.action] ?? item.action}</p>
                          <p className="text-[11px] text-muted-foreground">{formatDateTime(item.createdAt)}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">By {item.reviewerName} · version {item.version}</p>
                        {item.comment && <p className="mt-2 rounded-lg bg-muted/50 p-3 text-sm leading-relaxed whitespace-pre-line text-slate-700">{item.comment}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Submission details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Author</span>
                <span className="text-right font-medium">{writing.authorDisplayName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Student ID</span>
                <span className="font-medium">{writing.authorStudentId ?? "—"}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Category</span>
                <span className="text-right font-medium">{writing.categoryName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Language</span>
                <span className="font-medium">{writing.language === "ml" ? "Malayalam" : "English"}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Word count</span>
                <span className="font-medium">{writing.wordCount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Created</span>
                <span className="font-medium">{formatDate(writing.createdAt)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Submitted</span>
                <span className="font-medium">{formatDate(writing.submittedAt)}</span>
              </div>
              {writing.publishedAt && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Published</span>
                  <span className="font-medium">{formatDate(writing.publishedAt)}</span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base"><UserRound className="size-4" /> Privacy</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-muted-foreground">
              This writing is visible only to you and library administrators until it is approved and published. Uploaded
              documents remain private. Public readers never see your email address or internal review notes.
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base"><CalendarDays className="size-4" /> Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs text-muted-foreground">
              <p>Created {formatDateTime(writing.createdAt)}</p>
              {writing.submittedAt && <p>Submitted {formatDateTime(writing.submittedAt)}</p>}
              {writing.reviewedAt && <p>Last reviewed {formatDateTime(writing.reviewedAt)}</p>}
              {writing.publishedAt && <p>Published {formatDateTime(writing.publishedAt)}</p>}
            </CardContent>
          </Card>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmWithdraw}
        onOpenChange={setConfirmWithdraw}
        title="Withdraw this submission?"
        description="It will return to draft status and leave the review queue. You can edit and submit it again later."
        confirmLabel="Withdraw"
        destructive
        loading={acting}
        onConfirm={() => void handleWithdraw()}
      />
      <ConfirmDialog
        open={confirmSubmit}
        onOpenChange={setConfirmSubmit}
        title="Submit for review?"
        description="Your draft will be locked and placed in the review queue. Make sure the content and declaration are complete."
        confirmLabel="Submit for review"
        loading={acting}
        onConfirm={() => void handleSubmit()}
      />
    </div>
  );
}
