import { useEffect, useState } from "react";
import { Download, FileWarning, Loader2 } from "lucide-react";
import type { Writing } from "@/types";
import { getFileDownloadUrl, withDownloadName } from "@/services/storage.service";
import { formatBytes } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SafeHtml } from "@/components/writing/content";
import { toast } from "sonner";

export function DocumentPreview({ writing }: { writing: Writing }) {
  const [url, setUrl] = useState<string | null>(null);
  const [html, setHtml] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setHtml(null);
    setUrl(null);
    if (!writing.originalFilePath) {
      setLoading(false);
      setError("No document is attached to this submission.");
      return;
    }
    void (async () => {
      try {
        const downloadUrl = await getFileDownloadUrl(writing.originalFilePath!);
        if (!active) return;
        setUrl(downloadUrl);
        const extension = (writing.originalFileName ?? writing.originalFilePath ?? "").split(".").pop()?.toLowerCase();
        if (extension === "docx") {
          const response = await fetch(downloadUrl);
          if (!response.ok) throw new Error("The document could not be downloaded for preview.");
          const arrayBuffer = await response.arrayBuffer();
          const { default: mammoth } = await import("mammoth");
          const result = await mammoth.convertToHtml({ arrayBuffer });
          if (active) setHtml(result.value || "<p>The document appears to be empty.</p>");
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : "Preview could not be loaded.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [writing.id, writing.originalFilePath, writing.originalFileName]);

  const extension = (writing.originalFileName ?? writing.originalFilePath ?? "").split(".").pop()?.toLowerCase() ?? "";
  const download = async () => {
    if (!url) return;
    try {
      const anchor = document.createElement("a");
      anchor.href = withDownloadName(url, writing.originalFileName ?? "document");
      anchor.download = writing.originalFileName ?? "document";
      anchor.rel = "noopener";
      anchor.target = "_blank";
      anchor.click();
    } catch {
      toast.error("The download could not be started.");
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 px-4 py-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{writing.originalFileName ?? "Document"}</p>
          <p className="text-xs text-muted-foreground">
            {formatBytes(writing.originalFileSize)} · {extension.toUpperCase() || "File"} · Private document
          </p>
        </div>
        {url && (
          <Button type="button" variant="outline" size="sm" onClick={() => void download()}>
            <Download />
            Download original
          </Button>
        )}
      </div>

      {loading && (
        <div className="flex h-56 items-center justify-center rounded-lg border border-dashed border-border bg-white">
          <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading document preview…
          </span>
        </div>
      )}

      {!loading && error && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-6 py-10 text-center">
          <FileWarning className="size-6 text-amber-700" />
          <p className="max-w-md text-sm text-amber-900">{error}</p>
          {url && (
            <Button type="button" variant="outline" size="sm" onClick={() => void download()}>
              <Download />
              Download to review
            </Button>
          )}
        </div>
      )}

      {!loading && !error && url && extension === "pdf" && (
        <div className="overflow-hidden rounded-lg border border-border bg-slate-100">
          <iframe src={url} title={`PDF preview of ${writing.title}`} className="h-[70vh] w-full bg-white" />
          <p className="border-t border-border bg-white px-4 py-2 text-xs text-muted-foreground">
            PDF preview uses your browser&apos;s built-in viewer. If it does not display, download the original file.
          </p>
        </div>
      )}

      {!loading && !error && html && (
        <div className="max-h-[70vh] overflow-y-auto rounded-lg border border-border bg-white px-6 py-5">
          <SafeHtml html={html} />
        </div>
      )}

      {!loading && !error && url && extension === "doc" && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border bg-white px-6 py-10 text-center">
          <FileWarning className="size-6 text-slate-500" />
          <p className="max-w-md text-sm text-muted-foreground">
            Legacy <code>.doc</code> files cannot be previewed reliably in a browser. Download the original to review it.
          </p>
          <Button type="button" variant="outline" size="sm" onClick={() => void download()}>
            <Download />
            Download original
          </Button>
        </div>
      )}
    </div>
  );
}

export function PublicDocumentViewer({ writing }: { writing: Writing }) {
  const [url, setUrl] = useState<string | null>(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const extension = (writing.publicFilePath ?? writing.originalFileName ?? "").split(".").pop()?.toLowerCase() ?? "";
  const hasPublicFile = Boolean(writing.publicFilePath);

  useEffect(() => {
    if (!writing.publicFilePath) return;
    let active = true;
    setLoadingUrl(true);
    void getFileDownloadUrl(writing.publicFilePath)
      .then((value) => {
        if (active) setUrl(value);
      })
      .catch(() => {
        if (active) setUrl(null);
      })
      .finally(() => {
        if (active) setLoadingUrl(false);
      });
    return () => {
      active = false;
    };
  }, [writing.publicFilePath]);

  const download = () => {
    if (!url) return;
    const fileName = writing.publicFilePath?.split("/").pop() ?? writing.originalFileName ?? "document";
    const anchor = document.createElement("a");
    anchor.href = withDownloadName(url, fileName);
    anchor.download = fileName;
    anchor.rel = "noopener";
    anchor.target = "_blank";
    anchor.click();
  };

  if (writing.submissionType === "typed") {
    if (!writing.content) {
      return <p className="rounded-lg border border-border bg-muted/40 p-6 text-sm text-muted-foreground">The text of this writing is unavailable.</p>;
    }
    return <SafeHtml html={writing.content} lang={writing.language === "ml" ? "ml" : undefined} />;
  }

  return (
    <div className="space-y-4">
      {writing.publicDocumentHtml && <SafeHtml html={writing.publicDocumentHtml} lang={writing.language === "ml" ? "ml" : undefined} />}

      {!writing.publicDocumentHtml && extension === "pdf" && (
        <>
          {loadingUrl && <div className="h-64 animate-pulse rounded-lg border border-border bg-slate-100" />}
          {url && (
            <div className="overflow-hidden rounded-lg border border-border bg-slate-100">
              <iframe src={url} title={`PDF of ${writing.title}`} className="h-[75vh] w-full bg-white" />
              <p className="border-t border-border bg-white px-4 py-2 text-xs text-muted-foreground">
                The published PDF is shown using your browser&apos;s built-in viewer. Use the download button if your browser cannot display it.
              </p>
            </div>
          )}
        </>
      )}

      {!writing.publicDocumentHtml && !hasPublicFile && (
        <p className="rounded-lg border border-border bg-muted/40 p-6 text-sm leading-relaxed text-muted-foreground">
          The original document was not made available for public reading. Please contact the library if you need access.
        </p>
      )}

      {!writing.publicDocumentHtml && hasPublicFile && extension !== "pdf" && (
        <div className="rounded-lg border border-border bg-muted/40 p-6 text-sm leading-relaxed text-muted-foreground">
          This published document is available as a download. {writing.allowOriginalDownload ? "Use the download button below to read it." : ""}
        </div>
      )}

      {writing.allowOriginalDownload && hasPublicFile && url && (
        <Button type="button" variant="outline" size="sm" onClick={download}>
          <Download />
          Download original document
        </Button>
      )}
    </div>
  );
}
