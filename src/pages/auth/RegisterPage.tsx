import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BookOpen, CheckCircle2, Loader2, ShieldCheck, Sparkles } from "lucide-react";
import { registerStudent } from "@/services/auth.service";
import { registerSchema, type RegisterValues } from "@/schemas/auth";
import { useDocumentTitle } from "@/features/i18n";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";

export function RegisterPage() {
  useDocumentTitle("Create an account");
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      displayName: "",
      email: "",
      className: "",
      password: "",
      confirmPassword: "",
      acceptTerms: false,
    },
  });

  const onSubmit = async (values: RegisterValues) => {
    setSubmitting(true);
    setError(null);
    try {
      await registerStudent({
        displayName: values.displayName,
        email: values.email,
        password: values.password,
        className: values.className,
      });
      toast.success("Account created. Check your inbox to verify your email address.");
      navigate("/student", { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container py-12 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-2xl border border-border bg-white shadow-[var(--shadow-card)] lg:grid-cols-[0.9fr_1.1fr]">
        <div className="hidden flex-col justify-between bg-primary p-10 text-white lg:flex">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-blue-200 uppercase">Join the library</p>
            <h2 className="mt-5 font-serif text-3xl leading-tight font-semibold">Give your words a place to live.</h2>
            <p className="mt-4 text-sm leading-relaxed text-blue-100/80">
              Create a student account to write, upload, revise and publish your literary work. You keep authorship; the library preserves and shares it.
            </p>
          </div>
          <ul className="space-y-3 text-sm text-blue-100/85">
            <li className="flex gap-2.5">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-blue-200" />
              A personal dashboard with every draft and submission.
            </li>
            <li className="flex gap-2.5">
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-blue-200" />
              Private drafts, secure document storage and reviewed publication.
            </li>
            <li className="flex gap-2.5">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-blue-200" />
              Feedback from editors and a public author profile when approved.
            </li>
          </ul>
        </div>

        <div className="p-6 sm:p-10">
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-primary">Create your account</h1>
          <p className="mt-2 text-sm text-muted-foreground">Join the library and share your writing with the world.</p>

          {error && (
            <div role="alert" className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </div>
          )}

          <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="displayName">Full name</Label>
              <Input id="displayName" autoComplete="name" placeholder="Your full name" {...form.register("displayName")} />
              {form.formState.errors.displayName && <p className="text-xs text-red-600">{form.formState.errors.displayName.message}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="register-email">Email address</Label>
                <Input id="register-email" type="email" autoComplete="email" placeholder="you@example.com" {...form.register("email")} />
                {form.formState.errors.email && <p className="text-xs text-red-600">{form.formState.errors.email.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="className">
                  Class or batch <span className="font-normal text-muted-foreground">(optional)</span>
                </Label>
                <Input id="className" placeholder="e.g. Grade 11, Batch 2026" {...form.register("className")} />
                {form.formState.errors.className && <p className="text-xs text-red-600">{form.formState.errors.className.message}</p>}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="register-password">Password</Label>
                <Input id="register-password" type="password" autoComplete="new-password" {...form.register("password")} />
                {form.formState.errors.password && <p className="text-xs text-red-600">{form.formState.errors.password.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirmPassword">Confirm password</Label>
                <Input id="confirmPassword" type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
                {form.formState.errors.confirmPassword && <p className="text-xs text-red-600">{form.formState.errors.confirmPassword.message}</p>}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Use at least 8 characters, including a letter and a number.</p>

            <div className="rounded-lg border border-border bg-muted/40 p-4">
              <label className="flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-slate-600">
                <input type="checkbox" className="mt-1 size-4 rounded border-input accent-primary" {...form.register("acceptTerms")} />
                <span>
                  I have read and agree to the{" "}
                  <Link to="/terms" className="font-medium text-blue-700 hover:underline">submission guidelines</Link>{" "}
                  and{" "}
                  <Link to="/privacy" className="font-medium text-blue-700 hover:underline">privacy policy</Link>. I confirm that work I submit is my own.
                </span>
              </label>
              {form.formState.errors.acceptTerms && <p className="mt-2 text-xs text-red-600">{form.formState.errors.acceptTerms.message}</p>}
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              {submitting && <Loader2 className="animate-spin" />}
              {submitting ? "Creating account…" : "Create account"}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link to="/login" className="font-medium text-blue-700 hover:underline">Sign in</Link>
          </p>
          <p className="mt-4 flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
            <BookOpen className="mt-0.5 size-3.5 shrink-0" />
            Student accounts cannot be promoted to administrator from this form. Administrator access is assigned only by a trusted server-side process.
          </p>
        </div>
      </div>
    </div>
  );
}
