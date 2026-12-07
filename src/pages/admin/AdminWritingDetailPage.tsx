import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Eye,
  FileText,
  History,
  Loader2,
  Lock,
  Pencil,
  PlayCircle,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Undo2,
  UserRound,
  XCircle,
} from "lucide-react";
import { useCategories } from "@/features/categories/CategoriesProvider";
import { useDocumentTitle } from "@/features/i18n";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import {
  adminUpdateWriting,
  getWritingForAdmin,
  reviewWriting,
  startReview,
  toggleWritingFeatured,
} from "@/services/writings.service";
import { listWritingReviews } from "@/services/reviews.service";
import { reviewDecisionSchema, adminWritingEditSchema, type ReviewDecisionValues, type AdminWritingEditValues } from "@/schemas/writing";
import type { Review, Writing } from "@/types";
import { LANGUAGE_META, REVIEW_ACTION_LABELS, STATUS_META } from "@/lib/constants";
import { errorMessage, formatDate, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { ErrorState, LoadingScreen } from "@/components/common/loading";
import { SafeHtml } from "@/components/writing/content";
import { DocumentPreview } from "@/components/writing/DocumentPreview";
import { RichTextEditor } from "@/components/forms/RichTextEditor";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/primitives";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";

type DecisionAction = "approve" | "revision" | "reject" | "internal_note";
type ManageAction = "unpublish" | "restore" | "archive";

const DECISION_COPY: Record<DecisionAction, { label: string; description: string; button: string; tone: "default" | "success" | "outline" | "destructive" }> = {
  approve: {
    label: "Approve",
    description: "Publish this writing in the public library. The author will be notified.",
    button: "Approve & publish",
    tone: "success",
  },
  revision: {
    label: "Request revision",
    description: "Return the writing to the student with specific guidance. They can revise and resubmit.",
    button: "Request revision",
    tone: "default",
  },
  reject: {
    label: "Reject",
    description: "Decline the submission. The author will receive your feedback and the writing will not be published.",
    button: "Reject submission",
    tone: "destructive",
  },
  internal_note: {
    label: "Internal note",
    description: "Record a private note for the editorial team. The student will not see this note and the status will not change.",
    button: "Save internal note",
    tone: "outline",
  },
};

export function AdminWritingDetailPage() {
  const { writingId } = useParams<{ writingId: string }>();
  const location = useLocation();
  const { categories } = useCategories();
  const { settings: siteSettings, loading: settingsLoading } = useSiteSettings();
  const isReviewRoute = location.pathname.startsWith("/admin/review/");
  const downloadsAllowed = !settingsLoading && siteSettings.allowPublicDownloads;

  const [writing, setWriting] = useState<Writing | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<DecisionAction>("approve");
  const [submitting, setSubmitting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [confirmAction, setConfirmAction] = useState<ManageAction | null>(null);
  const [managing, setManaging] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [featureBusy, setFeatureBusy] = useState(false);

  useDocumentTitle(writing?.title ?? "Writing review");

  const decisionForm = useForm<ReviewDecisionValues>({
    resolver: zodResolver(reviewDecisionSchema),
    defaultValues: { comment: "", publishDocument: true, allowOriginalDownload: false, featured: false },
  });

  const editForm = useForm<AdminWritingEditValues>({
    resolver: zodResolver(adminWritingEditSchema),
    defaultValues: { title: "", description: "", categoryId: "", language: "en", content: null, keywords: "" },
  });

  const load = async () => {
    if (!writingId) return;
    setLoading(true);
    setError(null);
    try {
      const value = await getWritingForAdmin(writingId);
      if (!value) {
        setError("This writing could not be found. It may have been removed.");
        return;
      }
      setWriting(value);
      setReviews(await listWritingReviews(writingId, 100));
      decisionForm.reset({
        comment: "",
        publishDocument: value.submissionType === "file",
        allowOriginalDownload: value.allowOriginalDownload,
        featured: value.featured,
      });
      editForm.reset({
        title: value.title,
        description: value.description,
        categoryId: value.categoryId,
        language: value.language,
        content: value.content,
        keywords: value.keywords.join(", "),
      });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writingId]);

  const handleStart = async () => {
    if (!writing) return;
    setStarting(true);
    try {
      await startReview(writing.id);
      toast.success("Review started. You can now record a decision.");
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setStarting(false);
    }
  };

  const handleDecision = async () => {
    if (!writing) return;
    const values = decisionForm.getValues();
    const comment = values.comment.trim();
    if ((action === "revision" || action === "reject") && comment.length < 10) {
      decisionForm.setError("comment", { message: "Write at least 10 characters so the student understands what to change or why." });
      return;
    }
    if (action === "internal_note" && comment.length < 3) {
      decisionForm.setError("comment", { message: "Write a short internal note." });
      return;
    }
    if (action === "approve" && writing.submissionType === "file" && !values.publishDocument) {
      decisionForm.setError("publishDocument", { message: "Choose a public reading format before approving a document submission." });
      return;
    }
    setSubmitting(true);
    try {
      await reviewWriting({
        writingId: writing.id,
        action,
        comment,
        publishDocument: values.publishDocument,
        allowOriginalDownload:
          !settingsLoading && !siteSettings.allowPublicDownloads ? false : values.allowOriginalDownload,
        featured: values.featured,
      });
      const messages: Record<DecisionAction, string> = {
        approve: "Writing approved and published.",
        revision: "Revision requested. The student has been notified.",
        reject: "Submission rejected. The student has been notified.",
        internal_note: "Internal note saved.",
      };
      toast.success(messages[action]);
      decisionForm.setValue("comment", "");
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleManage = async () => {
    if (!writing || !confirmAction) return;
    setManaging(true);
    try {
      await reviewWriting({
        writingId: writing.id,
        action: confirmAction,
        comment: decisionForm.getValues("comment").trim(),
      });
      const messages: Record<ManageAction, string> = {
        unpublish: "Writing removed from the public library.",
        restore: "Writing restored to the public library.",
        archive: "Writing archived and hidden from the public library.",
      };
      toast.success(messages[confirmAction]);
      setConfirmAction(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setManaging(false);
    }
  };

  const handleFeatureToggle = async (featured: boolean) => {
    if (!writing) return;
    setFeatureBusy(true);
    try {
      await toggleWritingFeatured(writing.id, featured);
      setWriting({ ...writing, featured });
      toast.success(featured ? "Writing added to the featured selection." : "Writing removed from the featured selection.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setFeatureBusy(false);
    }
  };

  const handleEdit = async (values: AdminWritingEditValues) => {
    if (!writing) return;
    setSavingEdit(true);
    setEditError(null);
    try {
      const keywords = values.keywords.split(",").map((item) => item.trim()).filter(Boolean).slice(0, 20);
      await adminUpdateWriting({
        writingId: writing.id,
        title: values.title.trim(),
        description: values.description.trim(),
        categoryId: values.categoryId,
        language: values.language,
        content: writing.submissionType === "typed" ? values.content : null,
        keywords,
      });
      toast.success("Writing updated. The change has been recorded in the audit log.");
      setEditOpen(false);
      await load();
    } catch (err) {
      setEditError(errorMessage(err));
    } finally {
      setSavingEdit(false);
    }
  };

  if (loading && !writing) return <LoadingScreen label="Loading submission…" />;

  if (error || !writing) {
    return (
      <div>
        <PageHeader title="Submission unavailable" />
        <ErrorState message={error ?? "This writing could not be loaded."} onRetry={() => void load()} />
        <div className="mt-4">
          <Button variant="outline" asChild>
            <Link to={isReviewRoute ? "/admin/review" : "/admin/writings"}>
              <ArrowLeft /> Back to {isReviewRoute ? "review queue" : "writings"}
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  const canDecide = writing.status === "under_review";
  const canStart = writing.status === "pending";
  const canManage = ["approved", "unpublished", "archived"].includes(writing.status);
  const canEdit = ["approved", "unpublished", "archived"].includes(writing.status);
  const publicHref = `/library/${writing.id}`;
  const decision = DECISION_COPY[action];
  const currentCategory = categories.find((category) => category.id === writing.categoryId);

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
        <Link to={isReviewRoute ? "/admin/review" : "/admin/writings"}>
          <ArrowLeft /> {isReviewRoute ? "Review queue" : "All writings"}
        </Link>
      </Button>

      <PageHeader
        eyebrow={isReviewRoute ? "Editorial review" : "Writing record"}
        title={writing.title}
        description={writing.description || undefined}
        actions={
          <div className="flex flex-wrap gap-2">
            {writing.status === "approved" && (
              <Button variant="outline" asChild>
                <Link to={publicHref} target="_blank">
                  <ExternalLink /> Public page
                </Link>
              </Button>
            )}
            {canEdit && (
              <Button variant="outline" onClick={() => setEditOpen(true)}>
                <Pencil /> Edit writing
              </Button>
            )}
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)]">
        <StatusBadge status={writing.status} withMl />
        <Badge variant="outline">Version {writing.version}</Badge>
        <Badge variant="outline">{writing.categoryName}</Badge>
        <Badge variant="outline">{LANGUAGE_META[writing.language].label}</Badge>
        <Badge variant="outline">{writing.submissionType === "typed" ? "Typed writing" : "Uploaded document"}</Badge>
        {writing.featured && <Badge variant="amber"><Sparkles className="size-3" /> Featured</Badge>}
        <span className="ml-auto text-xs text-muted-foreground">{STATUS_META[writing.status].description}</span>
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-border">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Submitted content</CardTitle>
                <span className="text-xs text-muted-foreground">
                  {writing.wordCount.toLocaleString()} words · {writing.language === "ml" ? "Malayalam" : "English"}
                </span>
              </div>
            </CardHeader>
            <CardContent className="pt-5">
              {writing.submissionType === "typed" ? (
                writing.content ? (
                  <SafeHtml html={writing.content} lang={writing.language === "ml" ? "ml" : undefined} />
                ) : (
                  <p className="text-sm text-muted-foreground">No text content has been saved.</p>
                )
              ) : (
                <DocumentPreview writing={writing} />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2"><History className="size-4" /> Review history</CardTitle>
              <p className="text-xs text-muted-foreground">Internal record of every editorial action. Internal notes are not shown to students.</p>
            </CardHeader>
            <CardContent className="pt-5">
              {reviews.length === 0 ? (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  No review actions have been recorded for this writing.
                </div>
              ) : (
                <ol className="space-y-5">
                  {reviews.map((review, index) => (
                    <li key={review.id} className="relative flex gap-3">
                      <div className="flex flex-col items-center">
                        <span className={`flex size-8 shrink-0 items-center justify-center rounded-full ${
                          review.action === "approved"
                            ? "bg-green-50 text-green-700"
                            : review.action === "rejected"
                              ? "bg-red-50 text-red-700"
                              : review.action === "revision_requested"
                                ? "bg-orange-50 text-orange-700"
                                : review.action === "internal_note"
                                  ? "bg-slate-100 text-slate-600"
                                  : "bg-blue-50 text-blue-700"
                        }`}>
                          {review.action === "approved" ? <CheckCircle2 className="size-4" /> : review.action === "rejected" ? <XCircle className="size-4" /> : review.action === "revision_requested" ? <RotateCcw className="size-4" /> : review.action === "internal_note" ? <Lock className="size-4" /> : <FileText className="size-4" />}
                        </span>
                        {index < reviews.length - 1 && <span className="mt-1 w-px flex-1 bg-border" />}
                      </div>
                      <div className="min-w-0 flex-1 pb-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-semibold text-foreground">
                            {REVIEW_ACTION_LABELS[review.action] ?? review.action}
                            {review.action === "internal_note" && <Badge variant="slate" className="ml-2">Internal only</Badge>}
                          </p>
                          <p className="text-[11px] text-muted-foreground">{formatDateTime(review.createdAt)}</p>
                        </div>
                        <p className="text-xs text-muted-foreground">{review.reviewerName} · version {review.versionReviewed}</p>
                        {review.comment && <p className="mt-2 rounded-lg bg-muted/50 p-3 text-sm leading-relaxed whitespace-pre-line text-slate-700">{review.comment}</p>}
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
              <CardTitle className="flex items-center gap-2 text-base"><UserRound className="size-4" /> Author</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{writing.authorDisplayName}</p>
              <p className="text-xs text-muted-foreground">Student ID: {writing.authorStudentId ?? "—"}</p>
              <dl className="mt-3 space-y-2 border-t border-border pt-3 text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Created</dt>
                  <dd className="font-medium">{formatDate(writing.createdAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Submitted</dt>
                  <dd className="font-medium">{formatDate(writing.submittedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Last reviewed</dt>
                  <dd className="font-medium">{formatDate(writing.reviewedAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Published</dt>
                  <dd className="font-medium">{formatDate(writing.publishedAt)}</dd>
                </div>
              </dl>
              <Button variant="outline" size="sm" asChild className="mt-2 w-full">
                <Link to={`/admin/students?q=${encodeURIComponent(writing.authorDisplayName)}`}>View student record</Link>
              </Button>
            </CardContent>
          </Card>

          {canStart && (
            <Card className="border-amber-200 bg-amber-50/60">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base"><Clock3 className="size-4 text-amber-700" /> Awaiting review</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs leading-relaxed text-amber-900/80">
                  Start the review to claim this submission. The student will be notified that an editor has begun reading.
                </p>
                <Button className="mt-3 w-full" onClick={() => void handleStart()} disabled={starting}>
                  {starting ? <Loader2 className="animate-spin" /> : <PlayCircle />}
                  {starting ? "Starting…" : "Start review"}
                </Button>
              </CardContent>
            </Card>
          )}

          {canDecide && (
            <Card>
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="flex items-center gap-2 text-base"><BookOpenCheck className="size-4" /> Review decision</CardTitle>
                <p className="text-xs text-muted-foreground">Record one decision at a time. Every action is logged and the author is notified where appropriate.</p>
              </CardHeader>
              <CardContent className="pt-4">
                <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Review decision type">
                  {(Object.keys(DECISION_COPY) as DecisionAction[]).map((key) => {
                    const item = DECISION_COPY[key];
                    const Icon = key === "approve" ? CheckCircle2 : key === "revision" ? RotateCcw : key === "reject" ? XCircle : Lock;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="tab"
                        aria-selected={action === key}
                        onClick={() => {
                          setAction(key);
                          decisionForm.clearErrors();
                        }}
                        className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          action === key ? "border-primary bg-secondary text-primary" : "border-border bg-white text-slate-600 hover:bg-muted/50"
                        }`}
                      >
                        <Icon className="size-3.5" />
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <p className="mt-3 rounded-lg bg-muted/50 p-3 text-xs leading-relaxed text-muted-foreground">{decision.description}</p>

                <div className="mt-4 space-y-1.5">
                  <Label htmlFor="decision-comment">
                    {action === "internal_note" ? "Internal note" : "Feedback to the author"}
                    {(action === "revision" || action === "reject") && <span className="text-red-600"> *</span>}
                  </Label>
                  <Textarea
                    id="decision-comment"
                    rows={4}
                    placeholder={
                      action === "approve"
                        ? "Optional: a note for the student about the publication."
                        : action === "internal_note"
                          ? "Private editorial note — never shown to the student."
                          : "Be specific and constructive. The student will see this feedback."
                    }
                    {...decisionForm.register("comment")}
                  />
                  {decisionForm.formState.errors.comment && <p className="text-xs text-red-600">{decisionForm.formState.errors.comment.message}</p>}
                </div>

                {action === "approve" && (
                  <div className="mt-4 space-y-3 rounded-lg border border-border bg-muted/30 p-3">
                    {writing.submissionType === "file" && (
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Label htmlFor="publish-document" className="text-xs">Publish document for public reading</Label>
                          <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                            Creates a public copy of the document. DOCX files are converted to a safe reading format.
                          </p>
                          {decisionForm.formState.errors.publishDocument && <p className="mt-1 text-xs text-red-600">{decisionForm.formState.errors.publishDocument.message}</p>}
                        </div>
                        <Switch id="publish-document" checked={decisionForm.watch("publishDocument")} onCheckedChange={(checked) => decisionForm.setValue("publishDocument", checked)} />
                      </div>
                    )}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Label htmlFor="allow-download" className="text-xs">Allow original download</Label>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                          {settingsLoading
                            ? "Checking the site-wide download setting."
                            : downloadsAllowed
                              ? "Readers may download the published original document, where a public copy exists."
                              : "Public downloads are disabled site-wide in Settings. This writing will publish without a download option."}
                        </p>
                      </div>
                      <Switch
                        id="allow-download"
                        disabled={!downloadsAllowed}
                        checked={downloadsAllowed && decisionForm.watch("allowOriginalDownload")}
                        onCheckedChange={(checked) => decisionForm.setValue("allowOriginalDownload", checked)}
                      />
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Label htmlFor="feature-writing" className="text-xs">Feature on the home page</Label>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">Show this writing in the editors&apos; selection.</p>
                      </div>
                      <Switch id="feature-writing" checked={decisionForm.watch("featured")} onCheckedChange={(checked) => decisionForm.setValue("featured", checked)} />
                    </div>
                  </div>
                )}

                <Button
                  className="mt-4 w-full"
                  variant={decision.tone === "success" ? "success" : decision.tone === "destructive" ? "destructive" : decision.tone === "outline" ? "outline" : "default"}
                  onClick={() => void handleDecision()}
                  disabled={submitting}
                >
                  {submitting ? <Loader2 className="animate-spin" /> : action === "approve" ? <CheckCircle2 /> : action === "revision" ? <Send /> : action === "reject" ? <XCircle /> : <Lock />}
                  {submitting ? "Saving decision…" : decision.button}
                </Button>
              </CardContent>
            </Card>
          )}

          {canManage && (
            <Card>
              <CardHeader className="border-b border-border pb-4">
                <CardTitle className="text-base">Publication controls</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4">
                {writing.status === "approved" && (
                  <div className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
                    <div>
                      <p className="text-xs font-semibold text-foreground">Featured writing</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">Highlight this piece on the home page.</p>
                    </div>
                    <Switch checked={writing.featured} disabled={featureBusy} onCheckedChange={(checked) => void handleFeatureToggle(checked)} />
                  </div>
                )}
                {writing.status === "approved" && (
                  <Button variant="outline" className="w-full justify-start" onClick={() => setConfirmAction("unpublish")}>
                    <Eye /> Unpublish from library
                  </Button>
                )}
                {writing.status === "unpublished" && (
                  <Button variant="outline" className="w-full justify-start" onClick={() => setConfirmAction("restore")}>
                    <Undo2 /> Restore to library
                  </Button>
                )}
                {writing.status === "archived" && (
                  <Button variant="outline" className="w-full justify-start" onClick={() => setConfirmAction("restore")}>
                    <Undo2 /> Restore from archive
                  </Button>
                )}
                {writing.status !== "archived" && (
                  <Button variant="outline" className="w-full justify-start text-red-700 hover:bg-red-50" onClick={() => setConfirmAction("archive")}>
                    <Trash2 /> Archive writing
                  </Button>
                )}
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  Unpublished and archived writings are removed from the public library but retained for the record. Restoration is recorded in the audit log.
                </p>
              </CardContent>
            </Card>
          )}

          {!canDecide && !canManage && !canStart && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Review status</CardTitle>
              </CardHeader>
              <CardContent className="text-xs leading-relaxed text-muted-foreground">
                {writing.status === "revision_requested" && "The student has been asked to revise this writing. It will return to the review queue when resubmitted."}
                {writing.status === "rejected" && "This submission was declined. The student can read the feedback but cannot resubmit this version."}
                {writing.status === "draft" && "This is a private draft. It has not been submitted for review and cannot be published."}
                {writing.status === "pending" && "This submission has not been opened yet."}
              </CardContent>
            </Card>
          )}

          <Card className="border-blue-100 bg-secondary">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base"><ShieldAlert className="size-4" /> Editorial care</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600">
              <ul className="space-y-2">
                <li>Feedback is visible to the student. Internal notes are not.</li>
                <li>Requesting a revision preserves the previous version in the review history.</li>
                <li>Approval publishes the writing immediately and notifies the author.</li>
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Edit writing</DialogTitle>
            <DialogDescription>
              Corrections are saved as a new version and recorded in the audit log. Students cannot edit approved writings themselves.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={editForm.handleSubmit(handleEdit)} className="space-y-4" noValidate>
            {editError && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{editError}</div>}
            <div className="space-y-1.5">
              <Label htmlFor="admin-title">Title</Label>
              <Input id="admin-title" {...editForm.register("title")} />
              {editForm.formState.errors.title && <p className="text-xs text-red-600">{editForm.formState.errors.title.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-description">Description</Label>
              <Textarea id="admin-description" rows={2} {...editForm.register("description")} />
              {editForm.formState.errors.description && <p className="text-xs text-red-600">{editForm.formState.errors.description.message}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Category</Label>
                <Select value={editForm.watch("categoryId")} onValueChange={(value) => editForm.setValue("categoryId", value, { shouldValidate: true })}>
                  <SelectTrigger><SelectValue placeholder="Choose a category" /></SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {editForm.formState.errors.categoryId && <p className="text-xs text-red-600">{editForm.formState.errors.categoryId.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Language</Label>
                <Select value={editForm.watch("language")} onValueChange={(value) => editForm.setValue("language", value as "en" | "ml", { shouldValidate: true })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="ml">Malayalam</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="admin-keywords">Keywords</Label>
              <Input id="admin-keywords" placeholder="Comma-separated keywords" {...editForm.register("keywords")} />
              {editForm.formState.errors.keywords && <p className="text-xs text-red-600">{editForm.formState.errors.keywords.message}</p>}
            </div>
            {writing.submissionType === "typed" && (
              <div className="space-y-1.5">
                <Label>Content</Label>
                <RichTextEditor
                  content={editForm.getValues("content") ?? "<p></p>"}
                  language={editForm.watch("language")}
                  onChange={(html) => editForm.setValue("content", html, { shouldDirty: true })}
                />
              </div>
            )}
            {writing.submissionType === "file" && (
              <p className="rounded-lg border border-border bg-muted/40 p-3 text-xs leading-relaxed text-muted-foreground">
                This is a document submission. To replace the document, ask the student to upload a revised version or handle the replacement through the library administrator process.
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)} disabled={savingEdit}>Cancel</Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit && <Loader2 className="animate-spin" />}
                {savingEdit ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => !open && setConfirmAction(null)}
        title={confirmAction === "unpublish" ? "Unpublish this writing?" : confirmAction === "restore" ? "Restore this writing?" : "Archive this writing?"}
        description={
          confirmAction === "unpublish"
            ? "The writing will disappear from the public library immediately. The record and review history are preserved, and you can restore it later."
            : confirmAction === "restore"
              ? "The writing will be published in the public library again. Readers will be able to find it immediately."
              : "The writing will be hidden from the public library and moved to the archive. You can restore it later from the all writings view."
        }
        confirmLabel={confirmAction === "unpublish" ? "Unpublish" : confirmAction === "restore" ? "Restore" : "Archive"}
        destructive={confirmAction === "archive"}
        loading={managing}
        onConfirm={() => void handleManage()}
      />

      {currentCategory && (
        <p className="mt-6 text-center text-[11px] text-muted-foreground">
          Category record: {currentCategory.name}{currentCategory.nameMl ? ` · ${currentCategory.nameMl}` : ""} · Writing ID {writing.id}
        </p>
      )}
    </div>
  );
}
