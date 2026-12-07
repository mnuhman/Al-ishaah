import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Mail, MapPin, Phone } from "lucide-react";
import { useDocumentTitle, useUiLanguage } from "@/features/i18n";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { submitContactMessage } from "@/services/contact.service";
import { contactSchema, type ContactValues } from "@/schemas/writing";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { errorMessage } from "@/lib/utils";
import { toast } from "sonner";

export function ContactPage() {
  useDocumentTitle("Contact");
  const { language } = useUiLanguage();
  const { settings, loading } = useSiteSettings();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: { name: "", email: "", subject: "", message: "" },
  });

  const onSubmit = async (values: ContactValues) => {
    setSubmitting(true);
    try {
      await submitContactMessage(values);
      setSubmitted(true);
      form.reset();
      toast.success("Your message has been sent to the library team.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="page-container py-10 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold tracking-[0.16em] text-blue-700 uppercase">{language === "ml" ? "ബന്ധപ്പെടുക" : "Contact"}</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold tracking-tight text-primary sm:text-4xl">
            {language === "ml" ? "ഞങ്ങളോട് സംസാരിക്കുക" : "Talk to the library team"}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
            Questions about submissions, your account, or the review process? Send us a message and an administrator will respond.
          </p>
        </div>

        <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)] sm:p-8">
            {submitted ? (
              <div className="flex flex-col items-center py-10 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-green-50 text-green-700">
                  <CheckCircle2 className="size-6" />
                </span>
                <h2 className="mt-4 font-serif text-xl font-semibold text-primary">Message received</h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
                  Thank you for contacting the library. An administrator will review your message and reply by email.
                </p>
                <Button className="mt-5" variant="outline" onClick={() => setSubmitted(false)}>
                  Send another message
                </Button>
              </div>
            ) : (
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-name">Your name</Label>
                    <Input id="contact-name" autoComplete="name" {...form.register("name")} />
                    {form.formState.errors.name && <p className="text-xs text-red-600">{form.formState.errors.name.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="contact-email">Email address</Label>
                    <Input id="contact-email" type="email" autoComplete="email" {...form.register("email")} />
                    {form.formState.errors.email && <p className="text-xs text-red-600">{form.formState.errors.email.message}</p>}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-subject">Subject</Label>
                  <Input id="contact-subject" {...form.register("subject")} />
                  {form.formState.errors.subject && <p className="text-xs text-red-600">{form.formState.errors.subject.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-message">Message</Label>
                  <Textarea id="contact-message" rows={7} className="min-h-40" {...form.register("message")} />
                  {form.formState.errors.message && <p className="text-xs text-red-600">{form.formState.errors.message.message}</p>}
                </div>
                <Button type="submit" disabled={submitting}>
                  {submitting && <Loader2 className="animate-spin" />}
                  {submitting ? "Sending…" : "Send message"}
                </Button>
              </form>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)]">
              <h2 className="font-serif text-lg font-semibold text-primary">Library office</h2>
              {loading ? (
                <div className="mt-4 h-24 animate-pulse rounded bg-slate-100" />
              ) : (
                <ul className="mt-4 space-y-3 text-sm text-muted-foreground">
                  {settings.contactEmail && (
                    <li className="flex gap-3">
                      <Mail className="mt-0.5 size-4 shrink-0 text-blue-700" />
                      <a href={`mailto:${settings.contactEmail}`} className="break-all hover:text-primary hover:underline">{settings.contactEmail}</a>
                    </li>
                  )}
                  {settings.contactPhone && (
                    <li className="flex gap-3">
                      <Phone className="mt-0.5 size-4 shrink-0 text-blue-700" />
                      <span>{settings.contactPhone}</span>
                    </li>
                  )}
                  {settings.address && (
                    <li className="flex gap-3">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-blue-700" />
                      <span className="whitespace-pre-line">{settings.address}</span>
                    </li>
                  )}
                  {!settings.contactEmail && !settings.contactPhone && !settings.address && (
                    <li>Contact details have not been configured yet. Use the form to reach an administrator.</li>
                  )}
                </ul>
              )}
            </div>
            <div className="rounded-xl border border-blue-100 bg-secondary p-6">
              <h2 className="font-serif text-lg font-semibold text-primary">Before you write</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                For questions about the review process, revision feedback, or publication status, please include your student ID or the title of your writing.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
