import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpenCheck,
  Check,
  Download,
  FileText,
  Loader2,
  Plus,
  SearchX,
  Trash2,
} from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import { fetchAllAdminWritings } from "@/services/writings.service";
import { downloadElementAsPdf, safePdfFilename } from "@/services/pdf.service";
import type { Writing } from "@/types";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState, LoadingScreen } from "@/components/common/loading";
import { SearchInput } from "@/components/common/search-input";
import { SafeHtml } from "@/components/writing/content";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { errorMessage, formatDate } from "@/lib/utils";
import { toast } from "sonner";

const STORAGE_KEY = "swp-anthology-draft-v1";

interface AnthologyDraft {
  title: string;
  subtitle: string;
  editor: string;
  selectedIds: string[];
}

function readDraft(): AnthologyDraft | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AnthologyDraft>;
    if (!Array.isArray(parsed.selectedIds)) return null;
    return {
      title: typeof parsed.title === "string" ? parsed.title : "Voices from the Classroom",
      subtitle: typeof parsed.subtitle === "string" ? parsed.subtitle : "An anthology of student writing",
      editor: typeof parsed.editor === "string" ? parsed.editor : "",
      selectedIds: parsed.selectedIds.filter((id): id is string => typeof id === "string"),
    };
  } catch {
    return null;
  }
}

export function AdminAnthologyPage() {
  useDocumentTitle("Anthology Builder");
  const { profile } = useAuth();
  const [writings, setWritings] = useState<Writing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [exporting, setExporting] = useState(false);
  const [draft, setDraft] = useState<AnthologyDraft>(() => {
    const saved = readDraft();
    return saved ?? {
      title: "Voices from the Classroom",
      subtitle: "An anthology of student writing",
      editor: profile?.displayName ?? "",
      selectedIds: [],
    };
  });
  const articleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    void fetchAllAdminWritings({ status: "approved" }, 1000)
      .then((items) => {
        if (active) setWritings(items);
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
  }, []);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
  }, [draft]);

  const readable = (writing: Writing) => writing.submissionType === "typed" || Boolean(writing.publicDocumentHtml);

  const selected = useMemo(
    () =>
      draft.selectedIds
        .map((id) => writings.find((writing) => writing.id === id))
        .filter((writing): writing is Writing => Boolean(writing)),
    [draft.selectedIds, writings],
  );

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return writings;
    return writings.filter((writing) =>
      [writing.title, writing.authorDisplayName, writing.categoryName].some((value) => value.toLowerCase().includes(query)),
    );
  }, [writings, search]);

  const toggle = (writing: Writing) => {
    if (!readable(writing)) {
      toast.error("This document has no public reading text. Approve it with a public document copy before adding it to an anthology.");
      return;
    }
    setDraft((current) => ({
      ...current,
      selectedIds: current.selectedIds.includes(writing.id)
        ? current.selectedIds.filter((id) => id !== writing.id)
        : [...current.selectedIds, writing.id],
    }));
  };

  const move = (index: number, direction: -1 | 1) => {
    setDraft((current) => {
      const next = [...current.selectedIds];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...current, selectedIds: next };
    });
  };

  const remove = (id: string) => {
    setDraft((current) => ({ ...current, selectedIds: current.selectedIds.filter((item) => item !== id) }));
  };

  const handleExport = async () => {
    if (!articleRef.current) return;
    if (selected.length === 0) {
      toast.error("Add at least one writing to the anthology first.");
      return;
    }
    if (!draft.title.trim()) {
      toast.error("Give the anthology a title before exporting.");
      return;
    }
    setExporting(true);
    try {
      await downloadElementAsPdf(articleRef.current, safePdfFilename(draft.title));
      toast.success("Anthology PDF generated.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading published writings…" />;

  return (
    <div>
      <PageHeader
        eyebrow="Publication tools"
        title="Anthology builder"
        description="Collect published writings into a printable anthology. The selection is saved in this browser; the PDF is generated locally."
        actions={
          <Button onClick={() => void handleExport()} disabled={exporting || selected.length === 0}>
            {exporting ? <Loader2 className="animate-spin" /> : <Download />}
            {exporting ? "Generating…" : "Download PDF"}
          </Button>
        }
      />

      {error ? (
        <ErrorState message={error} onRetry={() => window.location.reload()} />
      ) : writings.length === 0 ? (
        <EmptyState
          icon={BookOpenCheck}
          title="No published writings available"
          description="Approve a submission first. Only approved writings can be included in an anthology."
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Anthology details</CardTitle>
                <p className="text-xs text-muted-foreground">These details appear on the cover and in the document metadata.</p>
              </CardHeader>
              <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="anthology-title">Anthology title</Label>
                  <Input
                    id="anthology-title"
                    value={draft.title}
                    onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="anthology-subtitle">Subtitle</Label>
                  <Input
                    id="anthology-subtitle"
                    value={draft.subtitle}
                    onChange={(event) => setDraft((current) => ({ ...current, subtitle: event.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="anthology-editor">Compiled by</Label>
                  <Input
                    id="anthology-editor"
                    value={draft.editor}
                    onChange={(event) => setDraft((current) => ({ ...current, editor: event.target.value }))}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Choose writings</CardTitle>
                <p className="text-xs text-muted-foreground">Only writings with readable public text can be included.</p>
              </CardHeader>
              <CardContent className="pt-4">
                <SearchInput value={search} onChange={setSearch} placeholder="Search published writings" />
                {filtered.length === 0 ? (
                  <div className="mt-6">
                    <EmptyState icon={SearchX} title="No writings match this search" description="Try a different title, author or category." className="border-0 bg-transparent py-6" />
                  </div>
                ) : (
                  <ul className="mt-4 max-h-[30rem] space-y-2 overflow-y-auto pr-1">
                    {filtered.map((writing) => {
                      const isSelected = draft.selectedIds.includes(writing.id);
                      const canInclude = readable(writing);
                      return (
                        <li key={writing.id}>
                          <button
                            type="button"
                            onClick={() => toggle(writing)}
                            className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors ${
                              isSelected ? "border-primary bg-secondary" : "border-border bg-white hover:bg-muted/40"
                            } ${canInclude ? "" : "opacity-60"}`}
                          >
                            <span className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded border ${isSelected ? "border-primary bg-primary text-white" : "border-slate-300 bg-white"}`}>
                              {isSelected ? <Check className="size-3.5" /> : <Plus className="size-3" />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-foreground">{writing.title}</span>
                              <span className="block text-xs text-muted-foreground">
                                {writing.authorDisplayName} · {writing.categoryName} · {formatDate(writing.publishedAt)}
                              </span>
                              {!canInclude && (
                                <span className="mt-1 block text-[11px] text-amber-700">
                                  No readable public text. Only available as a file download.
                                </span>
                              )}
                            </span>
                            <Badge variant={writing.submissionType === "typed" ? "blue" : "outline"}>
                              {writing.submissionType === "typed" ? "Typed" : "Document"}
                            </Badge>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Preview</CardTitle>
                <p className="text-xs text-muted-foreground">This is the document that will be converted to PDF. Page breaks are applied between writings.</p>
              </CardHeader>
              <CardContent className="bg-slate-100 pt-5">
                <div ref={articleRef} className="mx-auto max-w-3xl bg-white px-8 py-10 shadow-sm sm:px-12 sm:py-14">
                  <div className="pdf-avoid-break border-b-2 border-primary pb-8 text-center">
                    <p className="text-[11px] font-semibold tracking-[0.24em] text-blue-700 uppercase">Student Writing Portal</p>
                    <h1 className="mt-6 font-serif text-4xl leading-tight font-semibold text-primary">{draft.title || "Untitled anthology"}</h1>
                    {draft.subtitle && <p className="mt-3 font-serif text-lg text-slate-600 italic">{draft.subtitle}</p>}
                    <p className="mt-8 text-sm text-slate-600">
                      {selected.length} writing{selected.length === 1 ? "" : "s"}
                      {draft.editor ? ` · Compiled by ${draft.editor}` : ""}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{formatDate(new Date(), "d MMMM yyyy")}</p>
                  </div>

                  {selected.length === 0 ? (
                    <div className="flex flex-col items-center py-20 text-center">
                      <BookOpenCheck className="mb-3 size-8 text-slate-300" />
                      <p className="text-sm text-slate-500">Select writings to build the anthology.</p>
                    </div>
                  ) : (
                    <>
                      <div className="pdf-avoid-break py-10">
                        <h2 className="mb-4 font-serif text-xl font-semibold text-primary">Contents</h2>
                        <ol className="space-y-2 text-sm text-slate-700">
                          {selected.map((writing, index) => (
                            <li key={writing.id} className="flex justify-between gap-4">
                              <span>{index + 1}. {writing.title}</span>
                              <span className="text-slate-500">{writing.authorDisplayName}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                      {selected.map((writing, index) => (
                        <section key={writing.id} className="pdf-avoid-break border-t border-slate-200 py-10" style={{ pageBreakBefore: "always" }}>
                          <p className="text-[10px] font-semibold tracking-[0.18em] text-blue-700 uppercase">
                            {writing.categoryName} · {writing.language === "ml" ? "Malayalam" : "English"}
                          </p>
                          <h2 className="mt-2 font-serif text-2xl font-semibold text-primary">{writing.title}</h2>
                          <p className="mt-1 text-sm text-slate-500">
                            {writing.authorDisplayName}
                            {writing.description ? ` — ${writing.description}` : ""}
                          </p>
                          <div className="mt-5">
                            {writing.submissionType === "typed" ? (
                              <SafeHtml html={writing.content ?? ""} lang={writing.language === "ml" ? "ml" : undefined} />
                            ) : writing.publicDocumentHtml ? (
                              <SafeHtml html={writing.publicDocumentHtml} lang={writing.language === "ml" ? "ml" : undefined} />
                            ) : (
                              <p className="text-sm text-slate-500">This document was published as a file without readable text.</p>
                            )}
                          </div>
                          <p className="mt-8 text-[10px] text-slate-400">Anthology item {index + 1} of {selected.length}</p>
                        </section>
                      ))}
                    </>
                  )}

                  <div className="border-t border-slate-200 pt-6 text-center text-[10px] text-slate-500">
                    <p>{draft.title || "Student writing anthology"} · {formatDate(new Date(), "yyyy")}</p>
                    <p className="mt-1">Published by the Student Writing Portal. All writings remain the copyright of their authors.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <aside className="space-y-5">
            <Card className="xl:sticky xl:top-24">
              <CardHeader className="border-b border-border">
                <CardTitle className="flex items-center justify-between gap-2">
                  <span>Selected writings</span>
                  <Badge variant="secondary">{selected.length}</Badge>
                </CardTitle>
                <p className="text-xs text-muted-foreground">Use the arrows to set the running order.</p>
              </CardHeader>
              <CardContent className="pt-4">
                {selected.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                    No writings selected yet. Choose from the published list.
                  </p>
                ) : (
                  <ol className="space-y-2">
                    {selected.map((writing, index) => (
                      <li key={writing.id} className="rounded-lg border border-border p-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-foreground">{index + 1}. {writing.title}</p>
                            <p className="truncate text-[11px] text-muted-foreground">{writing.authorDisplayName}</p>
                          </div>
                          <div className="flex shrink-0 gap-0.5">
                            <Button variant="ghost" size="icon-sm" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up">
                              <ArrowUp />
                            </Button>
                            <Button variant="ghost" size="icon-sm" onClick={() => move(index, 1)} disabled={index === selected.length - 1} aria-label="Move down">
                              <ArrowDown />
                            </Button>
                            <Button variant="ghost" size="icon-sm" onClick={() => remove(writing.id)} aria-label="Remove from anthology" className="text-red-600 hover:bg-red-50">
                              <Trash2 />
                            </Button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                <div className="mt-4 space-y-2">
                  <Button className="w-full" onClick={() => void handleExport()} disabled={exporting || selected.length === 0}>
                    {exporting ? <Loader2 className="animate-spin" /> : <Download />}
                    {exporting ? "Generating…" : "Download anthology PDF"}
                  </Button>
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setDraft((current) => ({ ...current, selectedIds: [] }))}
                    disabled={selected.length === 0}
                  >
                    Clear selection
                  </Button>
                </div>
                <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted-foreground">
                  <FileText className="mt-0.5 size-3.5 shrink-0" />
                  PDF generation happens in your browser. Malayalam text is rendered using the page fonts; check the downloaded file before distribution.
                </p>
              </CardContent>
            </Card>

            <Card className="border-blue-100 bg-secondary">
              <CardHeader className="pb-2"><CardTitle className="text-base">Anthology notes</CardTitle></CardHeader>
              <CardContent className="text-xs leading-relaxed text-slate-600">
                <ul className="space-y-2">
                  <li>Only approved writings with public reading text can be included.</li>
                  <li>The selection is stored in this browser, not in Firestore.</li>
                  <li>Download and proofread the PDF before sharing or printing it.</li>
                  <li>Authors retain copyright; include attribution for every piece.</li>
                </ul>
              </CardContent>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}
