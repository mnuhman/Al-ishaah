import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Inbox, MailOpen } from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  subscribeToUnreadCount,
} from "@/services/notifications.service";
import type { AppNotification } from "@/types";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Pagination } from "@/components/common/pagination";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { formatDateTime, errorMessage } from "@/lib/utils";
import { toast } from "sonner";

export function StudentNotificationsPage() {
  useDocumentTitle("Notifications");
  const { firebaseUser } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [unread, setUnread] = useState(0);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    return subscribeToUnreadCount(firebaseUser.uid, setUnread);
  }, [firebaseUser]);

  const pagination = useCursorPagination(
    (cursor) => listMyNotifications(firebaseUser?.uid ?? "", cursor, 12, tab === "unread"),
    `${firebaseUser?.uid ?? ""}|${tab}`,
  );

  const openNotification = async (notification: AppNotification) => {
    if (!notification.isRead) {
      try {
        await markNotificationRead(notification.id);
      } catch {
        toast.error("Could not mark the notification as read.");
      }
    }
    if (notification.writingId) navigate(`/student/writings/${notification.writingId}`);
  };

  const markAll = async () => {
    if (!firebaseUser) return;
    setMarking(true);
    try {
      await markAllNotificationsRead(firebaseUser.uid);
      toast.success("All notifications marked as read.");
      pagination.refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setMarking(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Student workspace"
        title="Notifications"
        description="Updates about your submissions, reviews and published work."
        actions={
          <Button variant="outline" onClick={() => void markAll()} disabled={marking || unread === 0}>
            <CheckCheck />
            Mark all as read
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Tabs value={tab} onValueChange={(value) => setTab(value as "all" | "unread")}>
          <TabsList>
            <TabsTrigger value="all">All notifications</TabsTrigger>
            <TabsTrigger value="unread" className="gap-1.5">
              Unread
              {unread > 0 && <Badge variant="default" className="px-1.5 py-0 text-[10px]">{unread}</Badge>}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="text-xs text-muted-foreground">{unread ? `${unread} unread notification${unread === 1 ? "" : "s"}` : "You are all caught up"}</p>
      </div>

      {pagination.error && pagination.items.length === 0 ? (
        <ErrorState message={pagination.error} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2].map((item) => <div key={item} className="h-24 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : pagination.items.length === 0 ? (
        <EmptyState
          icon={tab === "unread" ? CheckCheck : Inbox}
          title={tab === "unread" ? "No unread notifications" : "No notifications yet"}
          description={
            tab === "unread"
              ? "You have read every notification. New updates will appear here."
              : "When your submission is reviewed, approved, returned for revision or published, you will see an update here."
          }
        />
      ) : (
        <>
          <ul className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
            {pagination.items.map((notification) => (
              <li key={notification.id} className="border-b border-border last:border-0">
                <button
                  type="button"
                  onClick={() => void openNotification(notification)}
                  className={`flex w-full items-start gap-4 px-5 py-4 text-left transition-colors hover:bg-muted/40 ${notification.isRead ? "" : "bg-blue-50/40"}`}
                >
                  <span className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full ${notification.isRead ? "bg-slate-100 text-slate-500" : "bg-blue-100 text-blue-700"}`}>
                    {notification.isRead ? <MailOpen className="size-4" /> : <Bell className="size-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">{notification.title}</span>
                      <span className="text-[11px] text-muted-foreground">{formatDateTime(notification.createdAt)}</span>
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">{notification.message}</span>
                    {notification.writingId && (
                      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                        Open writing
                      </span>
                    )}
                  </span>
                  {!notification.isRead && <span className="mt-2 size-2 shrink-0 rounded-full bg-blue-600" aria-label="Unread" />}
                </button>
              </li>
            ))}
          </ul>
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
      <p className="mt-4 text-xs text-muted-foreground">
        Need to review an older update? <Link to="/student/writings" className="font-medium text-blue-700 hover:underline">Open your writings</Link>.
      </p>
    </div>
  );
}
