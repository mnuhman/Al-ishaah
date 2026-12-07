import { Link } from "react-router-dom";
import { ArrowLeft, FileText, ShieldCheck } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { LoadingScreen } from "@/components/common/loading";

function PolicyLayout({
  title,
  intro,
  text,
  updatedAt,
  icon: Icon,
  action,
}: {
  title: string;
  intro: string;
  text: string;
  updatedAt: Date | null;
  icon: typeof ShieldCheck;
  action: React.ReactNode;
}) {
  return (
    <div className="page-container py-10 sm:py-14">
      <div className="mx-auto max-w-4xl">
        <div className="mb-8 flex items-start gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
            <Icon className="size-5" />
          </span>
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-primary sm:text-4xl">{title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{intro}</p>
            {updatedAt && <p className="mt-2 text-xs text-muted-foreground">Last updated {formatDate(updatedAt, "d MMMM yyyy")}</p>}
          </div>
        </div>
        <article className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)] sm:p-10">
          <div className="whitespace-pre-line text-[15px] leading-8 text-slate-700">{text}</div>
        </article>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" asChild className="-ml-2 text-muted-foreground">
            <Link to="/">
              <ArrowLeft />
              Back to home
            </Link>
          </Button>
          {action}
        </div>
      </div>
    </div>
  );
}

export function PrivacyPage() {
  useDocumentTitle("Privacy Policy");
  const { settings, loading } = useSiteSettings();
  if (loading) return <LoadingScreen />;
  return (
    <PolicyLayout
      title="Privacy Policy"
      intro="How the Student Writing Portal collects, uses and protects your information."
      text={settings.privacyPolicy}
      updatedAt={settings.updatedAt?.toDate() ?? null}
      icon={ShieldCheck}
      action={
        <Button variant="outline" asChild>
          <Link to="/contact">Contact the library</Link>
        </Button>
      }
    />
  );
}

export function TermsPage() {
  useDocumentTitle("Submission Guidelines");
  const { settings, loading } = useSiteSettings();
  if (loading) return <LoadingScreen />;
  return (
    <PolicyLayout
      title="Submission Guidelines"
      intro="Please read these guidelines before submitting work to the library."
      text={settings.submissionGuidelines}
      updatedAt={settings.updatedAt?.toDate() ?? null}
      icon={FileText}
      action={
        <Button asChild>
          <Link to="/register">Create an account</Link>
        </Button>
      }
    />
  );
}
