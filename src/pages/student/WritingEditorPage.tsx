import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { collection, doc } from "firebase/firestore";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  FileText,
  Info,
  Loader2,
  Lock,
  Save,
  Send,
  ShieldCheck,
  Type,
} from "lucide-react";
import { getDb } from "@/lib/firebase";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useCategories } from "@/features/categories/CategoriesProvider";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { getMyWriting, saveWriting } from "@/services/writings.service";
import { listWritingFeedback } from "@/services/reviews.service";
import { writingDraftSchema, type WritingDraftValues } from "@/schemas/writing";
import type { Writing, WritingFeedback } from "@/types";
import { STATUS_META } from "@/lib/constants";
import { countWords, errorMessage, stripHtml } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { RichTextEditor } from "@/components/forms/RichTextEditor";
import { DocumentUpload, CoverUpload, type DocumentFileValue } from "@/components/forms/DocumentUpload";
import { SafeHtml } from "@/components/writing/content";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { LoadingScreen } from "@/components/common/loading";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/primitives";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatDate, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

const EDITABLE_STATUSES = new Set(["draft", "revision_requested"]);

export function WritingEditorPage() {
  const { writingId: routeWritingId } = useParams<{ writingId: string }>();
  const navigate = useNavigate();
  const { firebaseUser, profile } = useAuth();
  const { categories, loading: categoriesLoading } = useCategories();
  const { settings } = useSiteSettings();

  const [writingId] = useState(() => routeWritingId ?? doc(collection(getDb(), "writings")).id);
  const [existing, setExisting] = useState<Writing | null>(null);
  const [feedback, setFeedback] = useState<WritingFeedback[]>([]);
  const [loadingExisting, setLoadingExisting] = useState(Boolean(routeWritingId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [documentFile, setDocumentFile] = useState<DocumentFileValue | null>(null);
  const [coverPath, setCoverPath] = useState<string | null>(null);
  const [coverName, setCoverName] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [autosaveState, setAutosaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [declarationError, setDeclarationError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [ready, setReady] = useState(!routeWritingId);
  const savingRef = useRef(false);
  const lastSavedSnapshot = useRef<string | null>(null);
  const saveRef = useRef<((submit: boolean, silent: boolean) => Promise<void>) | null>(null);

  const form = useForm<WritingDraftValues>({
    resolver: zodResolver(writingDraftSchema),
    defaultValues: {
      title: "",
      categoryId: "",
      language: "en",
      description: "",
      submissionType: "typed",
      content: "<p></p>",
      keywords: "",
      allowOriginalDownload: false,
      declarationAccepted: false,
    },
  });

  const submissionType = useWatch({ control: form.control, name: "submissionType" });
  const content = useWatch({ control: form.control, name: "content" });
  const language = useWatch({ control: form.control, name: "language" });
  const title = useWatch({ control: form.control, name: "title" });
  const categoryId = useWatch({ control: form.control, name: "categoryId" });
  const description = useWatch({ control: form.control, name: "description" });
  const keywords = useWatch({ control: form.control, name: "keywords" });
  const allowOriginalDownload = useWatch({ control: form.control, name: "allowOriginalDownload" });
  const declarationAccepted = useWatch({ control: form.control, name: "declarationAccepted" });
  const isDirty = form.formState.isDirty;

  const readOnly = Boolean(existing && !EDITABLE_STATUSES.has(existing.status));
  const plainText = stripHtml(content ?? "");
  const wordCount = countWords(plainText);

  useEffect(() => {
    if (!routeWritingId || !firebaseUser) return;
    let active = true;
    setLoadingExisting(true);
    setLoadError(null);
    void Promise.all([getMyWriting(routeWritingId, firebaseUser.uid), listWritingFeedback(routeWritingId, firebaseUser.uid, 20)])
      .then(([writing, feedbackItems]) => {
        if (!active) return;
        if (!writing) {
          setLoadError("This writing could not be found, or it does not belong to your account.");
          return;
        }
        setExisting(writing);
        setFeedback(feedbackItems);
        setDocumentFile(
          writing.originalFilePath
            ? {
                path: writing.originalFilePath,
                name: writing.originalFileName ?? "document",
                type: writing.originalFileType ?? "",
                size: writing.originalFileSize ?? 0,
              }
            : null,
        );
        setCoverPath(writing.coverImagePath);
        setCoverName(writing.coverImageStorage?.originalName ?? null);
        form.reset({
          title: writing.title,
          categoryId: writing.categoryId,
          language: writing.language,
          description: writing.description,
          submissionType: writing.submissionType,
          content: writing.content ?? "<p></p>",
          keywords: writing.keywords.join(", "),
          allowOriginalDownload: writing.allowOriginalDownload,
          declarationAccepted: Boolean(writing.declarationAcceptedAt),
        });
        lastSavedSnapshot.current = JSON.stringify({
          title: writing.title,
          categoryId: writing.categoryId,
          language: writing.language,
          description: writing.description,
          submissionType: writing.submissionType,
          content: writing.content ?? "<p></p>",
          keywords: writing.keywords.join(", "),
          allowOriginalDownload: writing.allowOriginalDownload,
          filePath: writing.originalFilePath ?? null,
          coverPath: writing.coverImagePath,
          coverName: writing.coverImageStorage?.originalName ?? null,
        });
        setReady(true);
      })
      .catch((err) => {
        if (active) setLoadError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoadingExisting(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeWritingId, firebaseUser?.uid]);

  const snapshot = JSON.stringify({
    title,
    categoryId,
    language,
    description,
    submissionType,
    content,
    keywords,
    allowOriginalDownload,
    filePath: documentFile?.path ?? null,
    coverPath,
    coverName,
  });

  const persist = async (submit: boolean, silent: boolean) => {
    if (!firebaseUser || !profile || savingRef.current || readOnly) return;
    setFormError(null);
    setFileError(null);
    setDeclarationError(null);

    if (submit) {
      const valid = await form.trigger();
      if (!valid) {
        setFormError("Please complete the highlighted fields before submitting.");
        return;
      }
      if (submissionType === "typed" && plainText.trim().length < 20) {
        form.setError("content", { message: "Write at least 20 characters before submitting." });
        setFormError("Your writing needs a little more content before it can be submitted.");
        return;
      }
      if (submissionType === "file" && !documentFile) {
        setFileError("Upload a PDF, DOC or DOCX document before submitting.");
        setFormError("A document is required for this submission method.");
        return;
      }
      if (!declarationAccepted) {
        setDeclarationError("Please confirm the declaration before submitting.");
        setFormError("The submission declaration must be accepted.");
        return;
      }
    } else {
      const basicValid = await form.trigger(["title", "categoryId", "language"]);
      if (!basicValid) {
        setFormError("Add a title, category and language before saving a draft.");
        return;
      }
    }

    const values = form.getValues();
    savingRef.current = true;
    setIsSaving(true);
    if (submit) setIsSubmitting(true);
    setAutosaveState("saving");
    try {
      const keywordList = values.keywords
        .split(",")
        .map((keyword) => keyword.trim())
        .filter(Boolean)
        .slice(0, 20);
      const result = await saveWriting({
        writingId,
        requestId: crypto.randomUUID(),
        submit,
        title: values.title.trim(),
        description: values.description.trim(),
        categoryId: values.categoryId,
        language: values.language,
        submissionType: values.submissionType,
        content: values.submissionType === "typed" ? values.content : null,
        originalFilePath: values.submissionType === "file" ? (documentFile?.path ?? null) : null,
        originalFileName: values.submissionType === "file" ? (documentFile?.name ?? null) : null,
        originalFileType: values.submissionType === "file" ? (documentFile?.type ?? null) : null,
        originalFileSize: values.submissionType === "file" ? (documentFile?.size ?? null) : null,
        coverImagePath: coverPath,
        coverImageName: coverName,
        allowOriginalDownload: values.submissionType === "file" ? values.allowOriginalDownload : false,
        keywords: keywordList,
        declarationAccepted: values.declarationAccepted,
      });
      setAutosaveState("saved");
      setLastSavedAt(new Date());
      lastSavedSnapshot.current = snapshot;
      form.reset(values);
      if (submit) {
        toast.success("Your writing has been submitted for review.");
        navigate(`/student/writings/${writingId}`, { replace: true });
      } else if (!silent) {
        toast.success("Draft saved.");
      }
      if (!submit) {
        setExisting((current) =>
          current
            ? {
                ...current,
                ...values,
                keywords: keywordList,
                status: current.status === "revision_requested" ? "revision_requested" : "draft",
              }
            : current,
        );
      }
      void result;
    } catch (err) {
      const message = errorMessage(err);
      setAutosaveState("error");
      setFormError(message);
      if (!silent) toast.error(message);
    } finally {
      savingRef.current = false;
      setIsSaving(false);
      setIsSubmitting(false);
    }
  };

  useEffect(() => {
    saveRef.current = persist;
  });

  useEffect(() => {
    if (!ready || readOnly || !isDirty) return;
    if (!title || title.trim().length < 3 || !categoryId) return;
    if (snapshot === lastSavedSnapshot.current) return;
    const timer = window.setTimeout(() => {
      if (!savingRef.current) void saveRef.current?.(false, true);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [snapshot, ready, readOnly, isDirty, title, categoryId]);

  const onManualSave = () => void persist(false, false);

  const requestSubmit = async () => {
    setFileError(null);
    setDeclarationError(null);
    setFormError(null);
    const valid = await form.trigger();
    if (!valid) {
      setFormError("Please complete the highlighted fields before submitting.");
      return;
    }
    if (submissionType === "typed" && plainText.trim().length < 20) {
      setFormError("Your writing needs at least 20 characters before it can be submitted.");
      return;
    }
    if (submissionType === "file" && !documentFile) {
      setFileError("Upload a document before submitting.");
      return;
    }
    if (!declarationAccepted) {
      setDeclarationError("Please accept the declaration before submitting.");
      return;
    }
    setConfirmSubmitOpen(true);
  };

  if (!firebaseUser || !profile) return <LoadingScreen />;
  if (loadingExisting) return <LoadingScreen label="Loading your writing…" />;

  if (loadError) {
    return (
      <div>
        <PageHeader title="Writing unavailable" />
        <EmptyState
          icon={BookOpen}
          title="We could not open this writing"
          description={loadError}
          actionLabel="Back to my writings"
          onAction={() => navigate("/student/writings")}
        />
      </div>
    );
  }

  if (readOnly && existing) {
    return (
      <div>
        <PageHeader
          title="This writing is not editable"
          description={`Current status: ${STATUS_META[existing.status].label}. ${STATUS_META[existing.status].description}`}
          actions={
            <Button variant="outline" asChild>
              <Link to={`/student/writings/${existing.id}`}>View writing</Link>
            </Button>
          }
        />
        <div className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)]">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 size-5 text-slate-500" />
            <div>
              <h2 className="font-serif text-lg font-semibold text-primary">Approved and submitted work is locked</h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
                Students can edit drafts and writings returned for revision. If you need to correct an approved or published
                writing, contact the library administrator. Substantive edits require a new review before publication.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const revisionFeedback = feedback.find((item) => item.action === "revision_requested");

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
        <Link to={existing ? `/student/writings/${existing.id}` : "/student/writings"}>
          <ArrowLeft />
          {existing ? "Back to writing" : "My writings"}
        </Link>
      </Button>

      <PageHeader
        eyebrow={existing ? "Edit writing" : "New writing"}
        title={existing ? (existing.status === "revision_requested" ? "Revise and resubmit" : "Edit draft") : "Submit a new writing"}
        description={
          existing?.status === "revision_requested"
            ? "Read the editor's feedback, make your revisions, then resubmit for review. Your previous review history is preserved."
            : "Write directly in the editor or upload a PDF, DOC or DOCX document. Save a draft at any time; submit when you are ready for review."
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" onClick={() => setPreviewOpen(true)}>
              <Eye />
              Preview
            </Button>
            <Button type="button" variant="outline" onClick={onManualSave} disabled={isSaving || isSubmitting}>
              {isSaving && !isSubmitting ? <Loader2 className="animate-spin" /> : <Save />}
              Save draft
            </Button>
            <Button type="button" onClick={() => void requestSubmit()} disabled={isSaving || isSubmitting}>
              {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
              {existing?.status === "revision_requested" ? "Resubmit for review" : "Submit for review"}
            </Button>
          </div>
        }
      />

      {revisionFeedback && (
        <div className="mb-6 rounded-xl border border-orange-200 bg-orange-50 p-5">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-5 shrink-0 text-orange-700" />
            <div>
              <p className="text-sm font-semibold text-orange-900">Revision requested by {revisionFeedback.reviewerName}</p>
              <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-orange-900/85">{revisionFeedback.comment}</p>
              <p className="mt-2 text-[11px] text-orange-800/70">Version {revisionFeedback.version} · {formatDateTime(revisionFeedback.createdAt)}</p>
            </div>
          </div>
        </div>
      )}

      {formError && (
        <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {formError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <div className="space-y-1.5">
              <Label htmlFor="writing-title">Title <span className="text-red-600">*</span></Label>
              <Input
                id="writing-title"
                placeholder="Give your writing a title"
                className="h-11 font-serif text-lg"
                {...form.register("title")}
                aria-invalid={Boolean(form.formState.errors.title)}
              />
              {form.formState.errors.title && <p className="text-xs text-red-600">{form.formState.errors.title.message}</p>}
            </div>
            <div className="mt-4 space-y-1.5">
              <Label htmlFor="writing-description">Short description <span className="font-normal text-muted-foreground">(optional)</span></Label>
              <Textarea
                id="writing-description"
                rows={3}
                placeholder="A sentence or two introducing your writing. This may appear on the public writing card."
                {...form.register("description")}
              />
              <div className="flex justify-between text-[11px] text-muted-foreground">
                <span>Maximum 700 characters.</span>
                <span>{description?.length ?? 0}/700</span>
              </div>
              {form.formState.errors.description && <p className="text-xs text-red-600">{form.formState.errors.description.message}</p>}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <div className="mb-4">
              <h2 className="font-serif text-lg font-semibold text-primary">Submission method <span className="text-red-600">*</span></h2>
              <p className="mt-1 text-sm text-muted-foreground">Type your writing here, or upload a document prepared elsewhere.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => form.setValue("submissionType", "typed", { shouldDirty: true })}
                aria-pressed={submissionType === "typed"}
                className={`rounded-lg border p-4 text-left transition-colors ${submissionType === "typed" ? "border-primary bg-secondary ring-1 ring-primary" : "border-border bg-white hover:bg-muted/50"}`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-primary"><Type className="size-4" /> Type writing</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Use the rich text editor with Malayalam and English support.</span>
              </button>
              <button
                type="button"
                onClick={() => form.setValue("submissionType", "file", { shouldDirty: true })}
                aria-pressed={submissionType === "file"}
                className={`rounded-lg border p-4 text-left transition-colors ${submissionType === "file" ? "border-primary bg-secondary ring-1 ring-primary" : "border-border bg-white hover:bg-muted/50"}`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold text-primary"><FileText className="size-4" /> Upload document</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Upload a PDF, DOC or DOCX file up to {settings.maxUploadSizeMb} MB.</span>
              </button>
            </div>

            <div className="mt-5">
              {submissionType === "typed" ? (
                <div>
                  <Label className="mb-2 block">Writing content <span className="text-red-600">*</span></Label>
                  <RichTextEditor
                    key={language}
                    content={form.getValues("content") ?? "<p></p>"}
                    language={language}
                    onChange={(html) => form.setValue("content", html, { shouldDirty: true })}
                    placeholder={language === "ml" ? "നിങ്ങളുടെ രചന ഇവിടെ എഴുതുക…" : "Begin writing here…"}
                  />
                  {form.formState.errors.content && <p className="mt-1 text-xs text-red-600">{form.formState.errors.content.message}</p>}
                  <div className="mt-2 flex flex-wrap justify-between gap-2 text-[11px] text-muted-foreground">
                    <span>{wordCount.toLocaleString()} words · {plainText.length.toLocaleString()} characters</span>
                    <span>{language === "ml" ? "മലയാളം യൂണികോഡ് പിന്തുണയോടെ" : "Unicode-safe rich text editor"}</span>
                  </div>
                </div>
              ) : (
                <div>
                  <Label className="mb-2 block">Document file <span className="text-red-600">*</span></Label>
                  <DocumentUpload
                    writingId={writingId}
                    value={documentFile}
                    onChange={(file) => {
                      setDocumentFile(file);
                      setFileError(null);
                      form.setValue("submissionType", "file", { shouldDirty: true });
                    }}
                    maxSizeMb={settings.maxUploadSizeMb}
                    disabled={isSaving || isSubmitting}
                  />
                  {fileError && <p className="mt-1 text-xs text-red-600">{fileError}</p>}
                </div>
              )}
            </div>
          </section>

          <section className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)] sm:p-6">
            <h2 className="font-serif text-lg font-semibold text-primary">Cover image</h2>
            <p className="mt-1 mb-4 text-sm text-muted-foreground">An optional cover image for the public writing card and detail page.</p>
            <CoverUpload
              writingId={writingId}
              value={coverPath}
              onChange={setCoverPath}
              onFileNameChange={setCoverName}
              disabled={isSaving || isSubmitting}
            />
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)] lg:sticky lg:top-24">
            <h2 className="font-serif text-lg font-semibold text-primary">Publishing details</h2>
            <div className="mt-4 space-y-4">
              <div className="space-y-1.5">
                <Label>Category <span className="text-red-600">*</span></Label>
                <Select
                  value={categoryId || undefined}
                  onValueChange={(value) => form.setValue("categoryId", value, { shouldDirty: true, shouldValidate: true })}
                  disabled={categoriesLoading}
                >
                  <SelectTrigger aria-label="Writing category">
                    <SelectValue placeholder={categoriesLoading ? "Loading categories…" : "Choose a category"} />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}{category.nameMl ? ` · ${category.nameMl}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.categoryId && <p className="text-xs text-red-600">{form.formState.errors.categoryId.message}</p>}
                {!categoriesLoading && categories.length === 0 && <p className="text-xs text-amber-700">No active categories are available. Contact the administrator.</p>}
              </div>

              <div className="space-y-1.5">
                <Label>Language <span className="text-red-600">*</span></Label>
                <Select
                  value={language}
                  onValueChange={(value) => form.setValue("language", value as "en" | "ml", { shouldDirty: true, shouldValidate: true })}
                >
                  <SelectTrigger aria-label="Writing language">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="ml">മലയാളം (Malayalam)</SelectItem>
                  </SelectContent>
                </Select>
                {form.formState.errors.language && <p className="text-xs text-red-600">{form.formState.errors.language.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="writing-keywords">Keywords <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="writing-keywords" placeholder="memory, monsoon, childhood" {...form.register("keywords")} />
                <p className="text-[11px] text-muted-foreground">Separate keywords with commas. They help readers find your writing.</p>
              </div>

              {submissionType === "file" && (
                <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
                  <div>
                    <Label htmlFor="allow-download" className="text-sm">Allow original download</Label>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">Let readers download the published original document, if the administrator authorizes it.</p>
                  </div>
                  <Switch
                    id="allow-download"
                    checked={allowOriginalDownload}
                    onCheckedChange={(checked) => form.setValue("allowOriginalDownload", checked, { shouldDirty: true })}
                  />
                </div>
              )}
            </div>

            <div className="my-5 h-px bg-border" />

            <div className="rounded-lg border border-border bg-muted/30 p-3">
              <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-600">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 rounded border-input accent-primary" {...form.register("declarationAccepted")} />
                <span>
                  I declare that this is my own original work, that I have the right to submit it, and that the library may
                  publish an approved version. I have read the{" "}
                  <Link to="/terms" target="_blank" className="font-medium text-blue-700 hover:underline">submission guidelines</Link>.
                </span>
              </label>
              {declarationError && <p className="mt-2 text-xs text-red-600">{declarationError}</p>}
            </div>

            <div className="mt-4 space-y-2">
              <Button type="button" className="w-full" onClick={() => void requestSubmit()} disabled={isSaving || isSubmitting}>
                {isSubmitting ? <Loader2 className="animate-spin" /> : <Send />}
                {existing?.status === "revision_requested" ? "Resubmit for review" : "Submit for review"}
              </Button>
              <Button type="button" variant="outline" className="w-full" onClick={onManualSave} disabled={isSaving || isSubmitting}>
                {isSaving && !isSubmitting ? <Loader2 className="animate-spin" /> : <Save />}
                Save as draft
              </Button>
            </div>

            <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground" aria-live="polite">
              {autosaveState === "saving" ? (
                <><Loader2 className="size-3 animate-spin" /> Autosaving draft…</>
              ) : autosaveState === "error" ? (
                <><Info className="size-3 text-red-600" /> Autosave failed — save manually.</>
              ) : lastSavedAt ? (
                <><CheckCircle2 className="size-3 text-green-600" /> Last saved {formatDateTime(lastSavedAt)}</>
              ) : (
                <><ShieldCheck className="size-3" /> Drafts autosave after you pause typing.</>
              )}
            </div>
            {existing && (
              <div className="mt-4 flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-[11px] text-muted-foreground">
                <span>Status</span>
                <StatusBadge status={existing.status} />
              </div>
            )}
            {existing && (
              <p className="mt-2 text-[11px] text-muted-foreground">
                Version {existing.version} · Last updated {formatDate(existing.updatedAt)}
              </p>
            )}
          </section>

          <div className="rounded-xl border border-blue-100 bg-secondary p-5">
            <h2 className="flex items-center gap-2 font-serif text-base font-semibold text-primary">
              <Lock className="size-4" />
              Privacy and review
            </h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600">
              <li>Your draft and uploaded file are visible only to you and library administrators.</li>
              <li>Submission locks the current version for review. You can withdraw a pending submission if it has not been opened by a reviewer.</li>
              <li>If revisions are requested, your review history is preserved and the new version is reviewed again.</li>
              <li>Approved writings are published only after an administrator explicitly publishes them.</li>
            </ul>
          </div>
        </aside>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle className="font-serif text-2xl">{form.getValues("title") || "Untitled writing"}</DialogTitle>
            <DialogDescription>
              Preview of your current draft. This is not yet public.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[65vh] overflow-y-auto rounded-lg border border-border bg-white px-6 py-5">
            {submissionType === "typed" ? (
              plainText.trim() ? <SafeHtml html={form.getValues("content") ?? ""} lang={language === "ml" ? "ml" : undefined} /> : <p className="text-sm text-muted-foreground">Nothing written yet.</p>
            ) : documentFile ? (
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 size-5 text-blue-700" />
                <div>
                  <p className="text-sm font-medium">{documentFile.name}</p>
                  <p className="text-xs text-muted-foreground">The document will be reviewed privately before any public access is authorized.</p>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No document uploaded yet.</p>
            )}
          </div>
          <div className="flex justify-end">
            <Badge variant="slate">{STATUS_META[existing?.status ?? "draft"].label}</Badge>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmSubmitOpen}
        onOpenChange={setConfirmSubmitOpen}
        title={existing?.status === "revision_requested" ? "Resubmit for review?" : "Submit for review?"}
        description={
          existing?.status === "revision_requested"
            ? "Your revised writing will replace the current submitted version for review. The previous version and review history are preserved. You will not be able to edit it while it is pending."
            : "Your writing will be locked for editing and placed in the review queue. An administrator will read it before any publication decision is made."
        }
        confirmLabel={existing?.status === "revision_requested" ? "Resubmit" : "Submit for review"}
        loading={isSubmitting}
        onConfirm={() => {
          setConfirmSubmitOpen(false);
          void persist(true, false);
        }}
      />
    </div>
  );
}
