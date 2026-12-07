import { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { FileText, ImageOff } from "lucide-react";
import { getFileDownloadUrl } from "@/services/storage.service";
import { cn } from "@/lib/utils";

export function RemoteImage({
  path,
  alt,
  className,
  fallbackClassName,
}: {
  path: string | null;
  alt: string;
  className?: string;
  fallbackClassName?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!path) return;
    setFailed(false);
    setUrl(null);
    let active = true;
    void getFileDownloadUrl(path)
      .then((value) => {
        if (active) setUrl(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [path]);

  if (!path || failed) {
    return (
      <div className={cn("flex items-center justify-center bg-gradient-to-br from-slate-100 to-blue-50 text-slate-400", fallbackClassName)}>
        <ImageOff className="size-6" aria-hidden="true" />
      </div>
    );
  }

  if (!url) {
    return <div className={cn("animate-pulse bg-slate-100", fallbackClassName)} aria-hidden="true" />;
  }

  return <img src={url} alt={alt} className={className} loading="lazy" />;
}

export function SafeHtml({ html, className, lang }: { html: string; className?: string; lang?: string }) {
  const sanitized = useMemo(
    () =>
      DOMPurify.sanitize(html, {
        USE_PROFILES: { html: true },
        FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "button", "textarea", "select"],
        FORBID_ATTR: ["style", "onerror", "onload", "onclick", "srcdoc"],
      }),
    [html],
  );
  return <div className={cn("prose-writing", className)} lang={lang} dangerouslySetInnerHTML={{ __html: sanitized }} />;
}

export function FileTypeIcon({ className }: { fileName: string | null; className?: string }) {
  return <FileText className={className} aria-hidden="true" />;
}
