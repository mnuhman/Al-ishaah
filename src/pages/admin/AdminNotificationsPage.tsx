import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bell, Megaphone, Send, Users } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { listAnnouncements, sendAnnouncement } from "@/services/notifications.service";
import { getAdminUserCounts } from "@/services/users.service";
import { announcementSchema, type AnnouncementValues } from "@/schemas/writing";
import type { Announcement } from "@/types";
import { PageHeader } from "@/components/common/page-header";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

export function AdminNotificationsPage() {
  useDocumentTitle("Announcements");
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [counts, setCounts] = useState<{ students: number; active: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [pendingValues, setPendingValues] = useState<AnnouncementValues | null>(null);

  const form = useForm<AnnouncementValues>({
    resolver: zodResolver(announcementSchema),
    defaultValues: { subject: "", message: "" },
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [items, userCounts] = await Promise.all([listAnnouncements(), getAdminUserCounts()]);
      setAnnouncements(items);
      setCounts(userCounts);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const onSubmit = (values: AnnouncementValues) => {
    setPendingValues(values);
    setConfirmOpen(true);
  };

  const handleSend = async () => {
    if (!pendingValues) return;
    setSending(true);
    try {
      const result = await sendAnnouncement(pendingValues.subject.trim(), pendingValues.message.trim());
      toast.success(`Announcement sent to ${result.recipientCount} active student${result.recipientCount === 1 ? "" : "s"}.`);
      form.reset();
      setConfirmOpen(false);
      setPendingValues(null);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const messageLength = form.watch("message")?.length ?? 0;

  return (
    <div>
      <PageHeader
        eyebrow="Communication"
        title="Announcements"
        description="Send an in-app notification to every active student. Announcements are recorded in the library history."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader className="border-b border-border">
            <CardTitle className="flex items-center gap-2"><Megaphone className="size-4" /> New announcement</CardTitle>
            <p className="text-xs text-muted-foreground">
              Every active student receives one notification. Deactivated accounts are excluded.
            </p>
          </CardHeader>
          <CardContent className="pt-5">
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="announcement-subject">Subject</Label>
                <Input id="announcement-subject" placeholder="e.g. Anthology submissions open" {...form.register("subject")} />
                {form.formState.errors.subject && <p className="text-xs text-red-600">{form.formState.errors.subject.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="announcement-message">Message</Label>
                <Textarea
                  id="announcement-message"
                  rows={7}
                  placeholder="Write the announcement students will see in their notification centre."
                  {...form.register("message")}
                />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Maximum 2,000 characters.</span>
                  <span>{messageLength}/2000</span>
                </div>
                {form.formState.errors.message && <p className="text-xs text-red-600">{form.formState.errors.message.message}</p>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-muted/30 p-3">
                <p className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Users className="size-4" /> Recipients: {counts ? `${counts.active} active student${counts.active === 1 ? "" : "s"}` : "loading…"}
                </p>
                <Button type="submit" disabled={sending || !counts || counts.active === 0}>
                  <Send /> Review and send
                </Button>
              </div>
              {counts && counts.active === 0 && (
                <p className="text-xs text-amber-700">There are no active student accounts to receive an announcement.</p>
              )}
            </form>
          </CardContent>
        </Card>

        <Card className="border-blue-100 bg-secondary">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base"><Bell className="size-4" /> Before you send</CardTitle>
          </CardHeader>
          <CardContent className="text-xs leading-relaxed text-slate-600">
            <ul className="space-y-2">
              <li>Announcements are for library-wide information, not individual review decisions.</li>
              <li>Students cannot reply to an announcement from the notification centre.</li>
              <li>Use the contact form for individual student enquiries.</li>
              <li>Every announcement is stored with the sender name and recipient count.</li>
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="mt-6">
        <h2 className="mb-3 font-serif text-xl font-semibold text-primary">Announcement history</h2>
        {error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : loading ? (
          <div className="space-y-3">
            {[0, 1, 2].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl border border-border bg-white" />)}
          </div>
        ) : announcements.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Announcements you send to students will be listed here with their delivery date and recipient count."
          />
        ) : (
          <div className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Subject</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Sent by</TableHead>
                  <TableHead>Recipients</TableHead>
                  <TableHead>Sent</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {announcements.map((announcement) => (
                  <TableRow key={announcement.id}>
                    <TableCell className="max-w-48 font-medium">{announcement.subject}</TableCell>
                    <TableCell className="max-w-md">
                      <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{announcement.message}</p>
                    </TableCell>
                    <TableCell className="text-sm">{announcement.sentByName}</TableCell>
                    <TableCell className="text-sm tabular-nums">{announcement.recipientCount}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDateTime(announcement.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open);
          if (!open) setPendingValues(null);
        }}
        title="Send this announcement?"
        description={`This will send “${pendingValues?.subject ?? ""}” as an in-app notification to ${counts?.active ?? 0} active student${counts?.active === 1 ? "" : "s"}. This cannot be undone.`}
        confirmLabel="Send announcement"
        loading={sending}
        onConfirm={() => void handleSend()}
      />
    </div>
  );
}
