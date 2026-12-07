import { useState } from "react";
import { ScrollText, ShieldCheck } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { listAuditLogs } from "@/services/audit.service";
import type { AuditLog } from "@/types";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Pagination } from "@/components/common/pagination";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/utils";

const ACTION_OPTIONS = [
  "save_writing",
  "submit_writing",
  "withdraw_writing",
  "start_review",
  "approve_writing",
  "request_revision",
  "reject_writing",
  "unpublish_writing",
  "restore_writing",
  "archive_writing",
  "internal_note",
  "admin_update_writing",
  "set_featured",
  "save_category",
  "delete_category",
  "seed_categories",
  "set_user_active",
  "send_announcement",
  "update_settings",
  "contact_message",
];

const ACTION_LABELS: Record<string, string> = {
  save_writing: "Writing saved",
  submit_writing: "Writing submitted",
  withdraw_writing: "Submission withdrawn",
  start_review: "Review started",
  approve_writing: "Writing approved",
  request_revision: "Revision requested",
  reject_writing: "Writing rejected",
  unpublish_writing: "Writing unpublished",
  restore_writing: "Writing restored",
  archive_writing: "Writing archived",
  internal_note: "Internal note added",
  admin_update_writing: "Writing edited by admin",
  set_featured: "Featured status changed",
  save_category: "Category saved",
  delete_category: "Category deleted",
  seed_categories: "Default categories added",
  set_user_active: "Student account status changed",
  send_announcement: "Announcement sent",
  update_settings: "Site settings updated",
  contact_message: "Contact message received",
};

function metadataSummary(metadata: Record<string, unknown>): string {
  const entries = Object.entries(metadata ?? {});
  if (entries.length === 0) return "—";
  return entries
    .slice(0, 3)
    .map(([key, value]) => {
      const rendered = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
      return `${key}: ${rendered.length > 60 ? `${rendered.slice(0, 60)}…` : rendered}`;
    })
    .join(" · ");
}

export function AdminAuditPage() {
  useDocumentTitle("Audit Log");
  const [action, setAction] = useState("all");

  const pagination = useCursorPagination<AuditLog>(
    (cursor) => listAuditLogs(cursor, 30, action === "all" ? undefined : action),
    action,
  );

  return (
    <div>
      <PageHeader
        eyebrow="Accountability"
        title="Audit log"
        description="A chronological record of privileged actions: reviews, publication changes, account updates, settings and announcements."
        actions={
          <Button variant="outline" asChild>
            <a href="/admin/settings"><ShieldCheck /> Security settings</a>
          </Button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)] sm:flex-row sm:items-center">
        <div className="w-full sm:w-72">
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger aria-label="Filter audit log by action"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All actions</SelectItem>
              {ACTION_OPTIONS.map((item) => (
                <SelectItem key={item} value={item}>{ACTION_LABELS[item] ?? item}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <p className="text-xs text-muted-foreground">
          Audit entries are created by trusted server functions and cannot be edited or deleted from the application.
        </p>
      </div>

      {pagination.error && pagination.items.length === 0 ? (
        <ErrorState message={pagination.error} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2, 3, 4].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : pagination.items.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No audit entries"
          description={action === "all" ? "Privileged actions will be recorded here as they happen." : "No entries match this action filter."}
          actionLabel={action === "all" ? undefined : "Show all actions"}
          onAction={action === "all" ? undefined : () => setAction("all")}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Time</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Actor</TableHead>
                  <TableHead>Entity</TableHead>
                  <TableHead>Details</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.items.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(log.timestamp)}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className="whitespace-nowrap">{ACTION_LABELS[log.action] ?? log.action}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">{log.actorName}</TableCell>
                    <TableCell>
                      <p className="text-xs font-medium capitalize">{log.entityType}</p>
                      <p className="max-w-40 truncate text-[11px] text-muted-foreground">{log.entityId}</p>
                    </TableCell>
                    <TableCell className="max-w-md text-xs text-muted-foreground">
                      {Object.keys(log.metadata ?? {}).length > 0 ? (
                        <details>
                          <summary className="cursor-pointer text-slate-600 hover:text-primary">{metadataSummary(log.metadata)}</summary>
                          <pre className="mt-2 max-h-48 overflow-auto rounded-md bg-slate-950 p-3 text-[10px] leading-relaxed text-slate-200">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </details>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            className="mt-6"
            page={pagination.page}
            hasMore={pagination.hasMore}
            loading={pagination.loading}
            onPrevious={pagination.previous}
            onNext={pagination.next}
          />
        </>
      )}
    </div>
  );
}
