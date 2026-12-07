import { STATUS_META } from "@/lib/constants";
import type { WritingStatus } from "@/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function StatusBadge({
  status,
  className,
  withMl = false,
}: {
  status: WritingStatus;
  className?: string;
  withMl?: boolean;
}) {
  const meta = STATUS_META[status];
  return (
    <Badge variant={meta.tone} className={cn("whitespace-nowrap", className)} title={meta.description}>
      {meta.label}
      {withMl && <span className="font-malayalam text-[10px] opacity-80">· {meta.labelMl}</span>}
    </Badge>
  );
}
