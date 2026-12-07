import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CheckCircle2, Eye, ShieldCheck, Users } from "lucide-react";
import { useDocumentTitle, useUiLanguage } from "@/features/i18n";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { Button } from "@/components/ui/button";
import { LoadingScreen } from "@/components/common/loading";

export function AboutPage() {
  const { language } = useUiLanguage();
  useDocumentTitle("About the Library");
  const { settings, loading } = useSiteSettings();
  if (loading) return <LoadingScreen />;

  const about = language === "ml" && settings.aboutTextMl ? settings.aboutTextMl : settings.aboutText;

  return (
    <div>
      <section className="border-b border-border bg-white">
        <div className="page-container py-14 sm:py-20">
          <div className="max-w-3xl">
            <p className="text-[11px] font-semibold tracking-[0.16em] text-blue-700 uppercase">About the library</p>
            <h1 className="mt-3 font-serif text-3xl font-semibold tracking-tight text-primary sm:text-5xl">{settings.siteName}</h1>
            <p className="mt-3 font-serif text-lg text-slate-600 italic sm:text-xl">{language === "ml" && settings.taglineMl ? settings.taglineMl : settings.tagline}</p>
            <p className="mt-6 whitespace-pre-line text-base leading-8 text-slate-600">{about}</p>
          </div>
        </div>
      </section>

      <section className="page-container py-14">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              icon: BookOpen,
              title: "Write and submit",
              text: "Students create an account, write in the editor or upload a PDF, DOC or DOCX document, and submit their work for review.",
            },
            {
              icon: Eye,
              title: "Editorial review",
              text: "An administrator reads every submission. Work may be approved, sent back for revision with feedback, or declined with a reason.",
            },
            {
              icon: CheckCircle2,
              title: "Publish and preserve",
              text: "Approved work is published in the public library, with a stable link, author attribution and a preserved revision history.",
            },
          ].map((step) => (
            <div key={step.title} className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)]">
              <span className="flex size-10 items-center justify-center rounded-lg bg-blue-50 text-blue-700">
                <step.icon className="size-5" />
              </span>
              <h2 className="mt-4 font-serif text-lg font-semibold text-primary">{step.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-white py-14">
        <div className="page-container grid gap-10 lg:grid-cols-2">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-primary">What we value</h2>
            <div className="mt-5 space-y-5">
              <div className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-blue-700" />
                <div>
                  <h3 className="text-sm font-semibold">Student authorship</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Students remain the authors of their work. Publication happens only with their explicit declaration and after editorial review.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Eye className="mt-0.5 size-5 shrink-0 text-blue-700" />
                <div>
                  <h3 className="text-sm font-semibold">Privacy by design</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Drafts, uploaded files, email addresses and review notes stay private. Only approved, explicitly published work appears in the library.
                  </p>
                </div>
              </div>
              <div className="flex gap-3">
                <Users className="mt-0.5 size-5 shrink-0 text-blue-700" />
                <div>
                  <h3 className="text-sm font-semibold">A library for everyone</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                    Published writings are freely readable and shareable. The interface supports both English and Malayalam.
                  </p>
                </div>
              </div>
            </div>
          </div>
          <div className="rounded-xl border border-blue-100 bg-secondary p-7">
            <h2 className="font-serif text-2xl font-semibold text-primary">Start your own shelf</h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Whether you write poetry, reportage, reflection or research, there is a place for your voice. Create a student account and submit your first piece.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/register">
                  Create an account
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline" className="bg-white">
                <Link to="/library">Browse the library</Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
