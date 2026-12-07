import { Link } from "react-router-dom";
import { Clock, Feather, Sparkles } from "lucide-react";
import type { Writing } from "@/types";
import { LANGUAGE_META } from "@/lib/constants";
import { excerpt, formatDate, stripHtml } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/primitives";
import { RemoteImage } from "@/components/writing/content";

function readingMinutes(writing: Writing): number {
  if (writing.wordCount > 0) return Math.max(1, Math.ceil(writing.wordCount / 220));
  const text = writing.description || stripHtml(writing.content ?? "");
  return Math.max(1, Math.ceil(text.split(/\s+/).filter(Boolean).length / 220));
}

export function WritingCard({ writing }: { writing: Writing }) {
  const summary = writing.description || excerpt(stripHtml(writing.content ?? ""), 170);
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)] transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[var(--shadow-card)]">
      <Link to={`/library/${writing.id}`} className="flex h-full flex-col focus-visible:outline-none">
        <div className="relative aspect-[16/9] overflow-hidden border-b border-border bg-slate-100">
          <RemoteImage
            path={writing.publicCoverImagePath}
            alt=""
            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.02]"
            fallbackClassName="size-full"
          />
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <Badge variant="outline" className="border-white/60 bg-white/95 text-primary shadow-sm backdrop-blur">
              {writing.categoryName || "Writing"}
            </Badge>
            {writing.featured && (
              <Badge variant="amber" className="shadow-sm">
                <Sparkles className="size-3" />
                Featured
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <div className="mb-2 flex items-center gap-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            <span>{LANGUAGE_META[writing.language]?.label ?? writing.language}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {readingMinutes(writing)} min read
            </span>
          </div>
          <h2 className="font-serif text-xl leading-snug font-semibold text-primary transition-colors group-hover:text-blue-800">
            <span className="line-clamp-2">{writing.title}</span>
          </h2>
          <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-muted-foreground">
            {summary || "Open this writing to read the full piece."}
          </p>
          <div className="mt-5 flex items-center gap-2.5 border-t border-border pt-4">
            <Avatar className="size-8">
              <AvatarFallback name={writing.authorDisplayName} />
            </Avatar>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-foreground">{writing.authorDisplayName}</p>
              <p className="text-[11px] text-muted-foreground">{formatDate(writing.publishedAt)}</p>
            </div>
            <Feather className="size-4 text-blue-300 transition-colors group-hover:text-blue-600" aria-hidden="true" />
          </div>
        </div>
      </Link>
    </article>
  );
}

export function WritingGrid({ writings }: { writings: Writing[] }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {writings.map((writing) => (
        <WritingCard key={writing.id} writing={writing} />
      ))}
    </div>
  );
}
