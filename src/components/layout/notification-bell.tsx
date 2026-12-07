import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Inbox } from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { listMyNotifications, markAllNotificationsRead, markNotificationRead, subscribeToUnreadCount } from "@/services/notifications.service";
import type { AppNotification } from "@/types";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

export function NotificationBell() {
  const { firebaseUser, profile } = useAuth();
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    return subscribeToUnreadCount(firebaseUser.uid, setUnread);
  }, [firebaseUser]);

  useEffect(() => {
    if (!open || !firebaseUser) return;
    let active = true;
    setLoading(true);
    void listMyNotifications(firebaseUser.uid, null, 6)
      .then((result) => {
        if (active) setItems(result.items);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, firebaseUser]);

  if (!firebaseUser) return null;

  const handleOpen = async (notification: AppNotification) => {
    setOpen(false);
    if (!notification.isRead) {
      try {
        await markNotificationRead(notification.id);
        setUnread((count) => Math.max(0, count - 1));
      } catch {
        toast.error("Could not mark the notification as read.");
      }
    }
    if (notification.writingId) {
      const base = profile?.role === "admin" ? "/admin/writings" : "/student/writings";
      navigate(`${base}/${notification.writingId}`);
    }
  };

  const handleMarkAll = async () => {
    if (!firebaseUser) return;
    try {
      await markAllNotificationsRead(firebaseUser.uid);
      setItems((current) => current.map((item) => ({ ...item, isRead: true })));
      setUnread(0);
      toast.success("All notifications marked as read.");
    } catch {
      toast.error("Could not update notifications.");
    }
  };

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative text-muted-foreground hover:text-foreground" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
          <Bell />
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 flex min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-4 font-semibold text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(92vw,22rem)] p-0">
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-xs text-muted-foreground">{unread ? `${unread} unread` : "You are all caught up"}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={handleMarkAll} disabled={!unread} className="text-xs">
            <CheckCheck />
            Mark all
          </Button>
        </div>
        <div className="max-h-80 overflow-y-auto">
          {loading && <p className="px-4 py-6 text-center text-sm text-muted-foreground">Loading notifications…</p>}
          {!loading && items.length === 0 && (
            <div className="flex flex-col items-center px-4 py-8 text-center">
              <Inbox className="mb-2 size-5 text-muted-foreground" />
              <p className="text-sm text-muted-foreground">No notifications yet.</p>
            </div>
          )}
          {!loading &&
            items.map((notification) => (
              <button
                key={notification.id}
                type="button"
                onClick={() => void handleOpen(notification)}
                className="flex w-full gap-3 border-b border-border/70 px-4 py-3 text-left transition-colors last:border-0 hover:bg-muted/60"
              >
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${notification.isRead ? "bg-slate-200" : "bg-blue-600"}`} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-foreground">{notification.title}</span>
                  <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-muted-foreground">{notification.message}</span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">{formatDateTime(notification.createdAt)}</span>
                </span>
              </button>
            ))}
        </div>
        <DropdownMenuSeparator className="m-0" />
        <button
          type="button"
          className="w-full px-4 py-2.5 text-center text-xs font-medium text-blue-700 hover:bg-muted"
          onClick={() => {
            setOpen(false);
            navigate(profile?.role === "admin" ? "/admin/notifications" : "/student/notifications");
          }}
        >
          View all notifications
        </button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
