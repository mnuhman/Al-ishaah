import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  hasMore,
  loading,
  onPrevious,
  onNext,
  className,
  totalLabel,
}: {
  page: number;
  hasMore: boolean;
  loading?: boolean;
  onPrevious: () => void;
  onNext: () => void;
  className?: string;
  totalLabel?: string;
}) {
  return (
    <nav aria-label="Pagination" className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4", className)}>
      <p className="text-sm text-muted-foreground">{totalLabel ?? `Page ${page + 1}`}</p>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={onPrevious} disabled={page === 0 || loading}>
          <ChevronLeft />
          Previous
        </Button>
        <span className="min-w-8 text-center text-sm font-medium tabular-nums">{page + 1}</span>
        <Button variant="outline" size="sm" onClick={onNext} disabled={!hasMore || loading}>
          Next
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
