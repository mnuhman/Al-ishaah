import * as React from "react";
import { cn } from "@/lib/utils";

const Skeleton = ({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={cn("animate-pulse rounded-md bg-slate-200/80", className)} {...props} />
);

const Separator = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement> & { orientation?: "horizontal" | "vertical" }
>(({ className, orientation = "horizontal", ...props }, ref) => (
  <div
    ref={ref}
    role="separator"
    aria-orientation={orientation}
    className={cn(
      "shrink-0 bg-border",
      orientation === "horizontal" ? "h-px w-full" : "h-full w-px",
      className,
    )}
    {...props}
  />
));
Separator.displayName = "Separator";

const Progress = ({ value = 0, className, label }: { value?: number; className?: string; label?: string }) => (
  <div
    role="progressbar"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(value)}
    aria-label={label ?? "Upload progress"}
    className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-200", className)}
  >
    <div className="h-full rounded-full bg-blue-600 transition-[width] duration-300" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
  </div>
);

export { Skeleton, Separator, Progress };
