import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeCheck, KeyRound, Loader2, LogOut, MailWarning, ShieldAlert } from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import { changePassword, resendVerificationEmail } from "@/services/auth.service";
import { passwordChangeSchema, type PasswordChangeValues } from "@/schemas/auth";
import { errorMessage, formatDate } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export function StudentSettingsPage() {
  useDocumentTitle("Account Settings");
  const { profile, firebaseUser, isEmailVerified, refreshEmailVerification, logout } = useAuth();
  const navigate = useNavigate();
  const [changing, setChanging] = useState(false);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const form = useForm<PasswordChangeValues>({
    resolver: zodResolver(passwordChangeSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async (values: PasswordChangeValues) => {
    setChanging(true);
    try {
      await changePassword(values.currentPassword, values.newPassword);
      form.reset();
      toast.success("Password changed successfully.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setChanging(false);
    }
  };

  const handleResend = async () => {
    setSendingVerification(true);
    try {
      await resendVerificationEmail();
      toast.success("Verification email sent.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSendingVerification(false);
    }
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="Student workspace"
        title="Account settings"
        description="Manage your email verification, password and session."
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <section className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)]">
            <div className="flex items-center gap-2">
              <KeyRound className="size-5 text-blue-700" />
              <h2 className="font-serif text-lg font-semibold text-primary">Change password</h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">Use a strong password with at least 8 characters, a letter and a number.</p>
            <form onSubmit={form.handleSubmit(onSubmit)} className="mt-5 space-y-4" noValidate>
              <div className="space-y-1.5">
                <Label htmlFor="current-password">Current password</Label>
                <Input id="current-password" type="password" autoComplete="current-password" {...form.register("currentPassword")} />
                {form.formState.errors.currentPassword && <p className="text-xs text-red-600">{form.formState.errors.currentPassword.message}</p>}
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="new-password">New password</Label>
                  <Input id="new-password" type="password" autoComplete="new-password" {...form.register("newPassword")} />
                  {form.formState.errors.newPassword && <p className="text-xs text-red-600">{form.formState.errors.newPassword.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="confirm-new-password">Confirm new password</Label>
                  <Input id="confirm-new-password" type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
                  {form.formState.errors.confirmPassword && <p className="text-xs text-red-600">{form.formState.errors.confirmPassword.message}</p>}
                </div>
              </div>
              <Button type="submit" disabled={changing}>
                {changing && <Loader2 className="animate-spin" />}
                {changing ? "Updating…" : "Update password"}
              </Button>
            </form>
          </section>

          <section className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  {isEmailVerified ? <BadgeCheck className="size-5 text-green-700" /> : <MailWarning className="size-5 text-amber-700" />}
                  <h2 className="font-serif text-lg font-semibold text-primary">Email verification</h2>
                  {isEmailVerified ? <Badge variant="green">Verified</Badge> : <Badge variant="amber">Not verified</Badge>}
                </div>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted-foreground">
                  {isEmailVerified
                    ? `Your email address ${profile?.email ?? ""} is verified. You can submit writings for review.`
                    : "Email verification is required before submitting a writing for review. Check your inbox for the verification link."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {!isEmailVerified && (
                  <Button variant="outline" size="sm" onClick={() => void handleResend()} disabled={sendingVerification}>
                    {sendingVerification ? "Sending…" : "Resend verification"}
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    void refreshEmailVerification()
                      .then(() => toast.success("Verification status refreshed."))
                      .catch(() => toast.error("Could not refresh verification status."));
                  }}
                >
                  Refresh status
                </Button>
              </div>
            </div>
          </section>
        </div>

        <aside className="space-y-5">
          <section className="rounded-xl border border-border bg-white p-5 shadow-[var(--shadow-soft)]">
            <h2 className="font-serif text-base font-semibold text-primary">Account</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Name</dt>
                <dd className="font-medium">{profile?.displayName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="max-w-44 truncate font-medium">{profile?.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Student ID</dt>
                <dd className="font-medium">{profile?.studentId ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Member since</dt>
                <dd className="font-medium">{profile ? formatDate(profile.createdAt) : "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Session</dt>
                <dd className="font-medium">{firebaseUser ? "Signed in" : "Signed out"}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-xl border border-red-200 bg-red-50/60 p-5">
            <div className="flex items-center gap-2">
              <LogOut className="size-5 text-red-700" />
              <h2 className="font-serif text-base font-semibold text-red-900">Sign out</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-red-900/75">
              Sign out of this device. Any unsaved editor changes may be lost.
            </p>
            <Button variant="destructive" size="sm" className="mt-3" onClick={() => setConfirmLogout(true)}>
              Sign out
            </Button>
          </section>

          <section className="rounded-xl border border-border bg-white p-5">
            <div className="flex items-center gap-2">
              <ShieldAlert className="size-5 text-slate-500" />
              <h2 className="font-serif text-base font-semibold text-primary">Need help?</h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Contact the library administrator if you need to change your email address, recover an account or correct
              your student details.
            </p>
            <Button variant="outline" size="sm" className="mt-3" asChild>
              <a href="/contact">Contact the library</a>
            </Button>
          </section>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmLogout}
        onOpenChange={setConfirmLogout}
        title="Sign out?"
        description="You will need to sign in again to access your writings and drafts."
        confirmLabel="Sign out"
        destructive
        loading={loggingOut}
        onConfirm={() => void handleLogout()}
      />
    </div>
  );
}
