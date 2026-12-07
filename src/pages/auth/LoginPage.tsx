import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { login, sendPasswordReset, getProfile } from "@/services/auth.service";
import { loginSchema, passwordResetSchema, type LoginValues } from "@/schemas/auth";
import { useDocumentTitle } from "@/features/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";

type ResetValues = { email: string };

export function LoginPage() {
  useDocumentTitle("Sign in");
  const navigate = useNavigate();
  const location = useLocation();
  const { firebaseUser, profile, loading: authLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetSending, setResetSending] = useState(false);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const resetForm = useForm<ResetValues>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { email: "" },
  });

  useEffect(() => {
    if (!authLoading && firebaseUser && profile) {
      navigate(profile.role === "admin" ? "/admin" : "/student", { replace: true });
    }
  }, [authLoading, firebaseUser, profile, navigate]);

  const onSubmit = async (values: LoginValues) => {
    setSubmitting(true);
    setError(null);
    try {
      const user = await login(values.email, values.password);
      const userProfile = await getProfile(user.uid);
      const from = (location.state as { from?: string } | null)?.from;
      const fallback = userProfile?.role === "admin" ? "/admin" : "/student";
      const destination = from && (userProfile?.role === "admin" ? from.startsWith("/admin") : from.startsWith("/student")) ? from : fallback;
      toast.success("Welcome back.");
      navigate(destination, { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const onReset = async (values: ResetValues) => {
    setResetSending(true);
    try {
      await sendPasswordReset(values.email);
      toast.success("If an account exists for that email, a password reset link has been sent.");
      setResetOpen(false);
      resetForm.reset();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setResetSending(false);
    }
  };

  return (
    <div className="page-container py-12 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-border bg-white shadow-[var(--shadow-card)] lg:grid-cols-[0.9fr_1.1fr]">
        <div className="hidden flex-col justify-between bg-primary p-10 text-white lg:flex">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-blue-200 uppercase">Student Writing Portal</p>
            <h2 className="mt-5 font-serif text-3xl leading-tight font-semibold">Your writing journey continues here.</h2>
            <p className="mt-4 text-sm leading-relaxed text-blue-100/80">
              Sign in to save drafts, submit work for review, follow editorial feedback and see your approved writings in the public library.
            </p>
          </div>
          <div className="space-y-4">
            <div className="rounded-lg border border-white/15 bg-white/5 p-4">
              <BookOpen className="mb-2 size-5 text-blue-200" />
              <p className="text-sm font-medium">Write in English or Malayalam</p>
              <p className="mt-1 text-xs leading-relaxed text-blue-100/70">
                The editor supports Unicode Malayalam and other languages, with word and character counts as you write.
              </p>
            </div>
            <p className="text-xs text-blue-200/70">Every submission is reviewed before publication.</p>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-primary">Welcome back</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in to continue your writing journey.</p>

          {error && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-5" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email address</Label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" className="pl-9" {...form.register("email")} aria-invalid={Boolean(form.formState.errors.email)} />
              </div>
              {form.formState.errors.email && <p className="text-xs text-red-600">{form.formState.errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="password">Password</Label>
                <button
                  type="button"
                  className="text-xs font-medium text-blue-700 hover:underline"
                  onClick={() => {
                    resetForm.setValue("email", form.getValues("email"));
                    setResetOpen(true);
                  }}
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Your password"
                  className="pr-10 pl-9"
                  {...form.register("password")}
                  aria-invalid={Boolean(form.formState.errors.password)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {form.formState.errors.password && <p className="text-xs text-red-600">{form.formState.errors.password.message}</p>}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              {submitting ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            New to the library?{" "}
            <Link to="/register" className="font-medium text-blue-700 hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>

      <Dialog open={resetOpen} onOpenChange={setResetOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset your password</DialogTitle>
            <DialogDescription>
              Enter the email address associated with your account. We will send a secure reset link if the account exists.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={resetForm.handleSubmit(onReset)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="reset-email">Email address</Label>
              <Input id="reset-email" type="email" autoComplete="email" {...resetForm.register("email")} />
              {resetForm.formState.errors.email && <p className="text-xs text-red-600">{resetForm.formState.errors.email.message}</p>}
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setResetOpen(false)} disabled={resetSending}>
                Cancel
              </Button>
              <Button type="submit" disabled={resetSending}>
                {resetSending && <Loader2 className="animate-spin" />}
                {resetSending ? "Sending…" : "Send reset link"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
