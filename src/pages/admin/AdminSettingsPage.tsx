import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, Lock, Save, ShieldCheck } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { getSiteSettings, updateSiteSettings } from "@/services/settings.service";
import { settingsFormSchema, type SettingsFormValues } from "@/schemas/writing";
import type { SiteSettings } from "@/types";
import { PageHeader } from "@/components/common/page-header";
import { ErrorState, LoadingScreen } from "@/components/common/loading";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/primitives";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { errorMessage, formatDateTime } from "@/lib/utils";
import { toast } from "sonner";

export function AdminSettingsPage() {
  useDocumentTitle("Settings");
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const form = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsFormSchema),
    defaultValues: {
      siteName: "",
      siteNameMl: "",
      tagline: "",
      taglineMl: "",
      aboutText: "",
      aboutTextMl: "",
      submissionGuidelines: "",
      privacyPolicy: "",
      contactEmail: "",
      contactPhone: "",
      address: "",
      maxUploadSizeMb: 10,
      allowPublicDownloads: true,
    },
  });

  const load = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const value = await getSiteSettings();
      setSettings(value);
      form.reset({
        siteName: value.siteName,
        siteNameMl: value.siteNameMl,
        tagline: value.tagline,
        taglineMl: value.taglineMl,
        aboutText: value.aboutText,
        aboutTextMl: value.aboutTextMl,
        submissionGuidelines: value.submissionGuidelines,
        privacyPolicy: value.privacyPolicy,
        contactEmail: value.contactEmail,
        contactPhone: value.contactPhone,
        address: value.address,
        maxUploadSizeMb: value.maxUploadSizeMb,
        allowPublicDownloads: value.allowPublicDownloads,
      });
    } catch (err) {
      setLoadError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSubmit = async (values: SettingsFormValues) => {
    setSaving(true);
    try {
      await updateSiteSettings({
        ...values,
        siteName: values.siteName.trim(),
        siteNameMl: values.siteNameMl.trim(),
        tagline: values.tagline.trim(),
        taglineMl: values.taglineMl.trim(),
        contactEmail: values.contactEmail.trim(),
        contactPhone: values.contactPhone.trim(),
        address: values.address.trim(),
      });
      toast.success("Settings saved. Public pages will reflect the changes on their next load.");
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading settings…" />;
  if (loadError) {
    return (
      <div>
        <PageHeader title="Settings unavailable" />
        <ErrorState message={loadError} onRetry={() => void load()} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Administration"
        title="Site settings"
        description="Control the public identity, content and policies of the library. Every change is recorded in the audit log."
        actions={
          <Button type="button" onClick={form.handleSubmit(onSubmit)} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {saving ? "Saving…" : "Save settings"}
          </Button>
        }
      />

      <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
        <Tabs defaultValue="identity">
          <TabsList className="mb-5 flex h-auto flex-wrap justify-start">
            <TabsTrigger value="identity">Identity</TabsTrigger>
            <TabsTrigger value="about">About &amp; content</TabsTrigger>
            <TabsTrigger value="policies">Policies</TabsTrigger>
            <TabsTrigger value="contact">Contact &amp; uploads</TabsTrigger>
            <TabsTrigger value="security">Security</TabsTrigger>
          </TabsList>

          <TabsContent value="identity">
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Public identity</CardTitle>
                <p className="text-xs text-muted-foreground">The name and tagline shown in the header, footer and about page.</p>
              </CardHeader>
              <CardContent className="grid gap-5 pt-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="site-name">Site name (English)</Label>
                  <Input id="site-name" {...form.register("siteName")} />
                  {form.formState.errors.siteName && <p className="text-xs text-red-600">{form.formState.errors.siteName.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="site-name-ml">Site name (Malayalam)</Label>
                  <Input id="site-name-ml" className="font-malayalam" {...form.register("siteNameMl")} />
                  {form.formState.errors.siteNameMl && <p className="text-xs text-red-600">{form.formState.errors.siteNameMl.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tagline">Tagline (English)</Label>
                  <Input id="tagline" {...form.register("tagline")} />
                  {form.formState.errors.tagline && <p className="text-xs text-red-600">{form.formState.errors.tagline.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tagline-ml">Tagline (Malayalam)</Label>
                  <Input id="tagline-ml" className="font-malayalam" {...form.register("taglineMl")} />
                  {form.formState.errors.taglineMl && <p className="text-xs text-red-600">{form.formState.errors.taglineMl.message}</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="about">
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>About the library</CardTitle>
                <p className="text-xs text-muted-foreground">These paragraphs appear on the public about page. Line breaks are preserved.</p>
              </CardHeader>
              <CardContent className="space-y-5 pt-5">
                <div className="space-y-1.5">
                  <Label htmlFor="about-text">About text (English)</Label>
                  <Textarea id="about-text" rows={8} {...form.register("aboutText")} />
                  {form.formState.errors.aboutText && <p className="text-xs text-red-600">{form.formState.errors.aboutText.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="about-text-ml">About text (Malayalam)</Label>
                  <Textarea id="about-text-ml" rows={8} className="font-malayalam" {...form.register("aboutTextMl")} />
                  {form.formState.errors.aboutTextMl && <p className="text-xs text-red-600">{form.formState.errors.aboutTextMl.message}</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="policies">
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Submission guidelines and privacy policy</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Students accept these documents at registration and before submission. Write in plain language.
                </p>
              </CardHeader>
              <CardContent className="space-y-5 pt-5">
                <div className="space-y-1.5">
                  <Label htmlFor="guidelines">Submission guidelines</Label>
                  <Textarea id="guidelines" rows={10} {...form.register("submissionGuidelines")} />
                  {form.formState.errors.submissionGuidelines && <p className="text-xs text-red-600">{form.formState.errors.submissionGuidelines.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="privacy">Privacy policy</Label>
                  <Textarea id="privacy" rows={10} {...form.register("privacyPolicy")} />
                  {form.formState.errors.privacyPolicy && <p className="text-xs text-red-600">{form.formState.errors.privacyPolicy.message}</p>}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="contact">
            <Card>
              <CardHeader className="border-b border-border">
                <CardTitle>Contact details and uploads</CardTitle>
                <p className="text-xs text-muted-foreground">Shown on the contact page and used to validate student uploads.</p>
              </CardHeader>
              <CardContent className="grid gap-5 pt-5 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="contact-email">Contact email</Label>
                  <Input id="contact-email" type="email" {...form.register("contactEmail")} />
                  {form.formState.errors.contactEmail && <p className="text-xs text-red-600">{form.formState.errors.contactEmail.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="contact-phone">Contact phone</Label>
                  <Input id="contact-phone" {...form.register("contactPhone")} />
                  {form.formState.errors.contactPhone && <p className="text-xs text-red-600">{form.formState.errors.contactPhone.message}</p>}
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Textarea id="address" rows={3} {...form.register("address")} />
                  {form.formState.errors.address && <p className="text-xs text-red-600">{form.formState.errors.address.message}</p>}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="max-upload">Maximum upload size (MB)</Label>
                  <Input id="max-upload" type="number" min={1} max={25} {...form.register("maxUploadSizeMb", { valueAsNumber: true })} />
                  {form.formState.errors.maxUploadSizeMb && <p className="text-xs text-red-600">{form.formState.errors.maxUploadSizeMb.message}</p>}
                  <p className="text-[11px] text-muted-foreground">The server validates uploaded documents against this limit.</p>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div>
                    <p className="text-sm font-medium">Allow public downloads</p>
                    <p className="text-[11px] text-muted-foreground">Permit original-document downloads when an author authorizes it.</p>
                  </div>
                  <Switch checked={form.watch("allowPublicDownloads")} onCheckedChange={(checked) => form.setValue("allowPublicDownloads", checked, { shouldDirty: true })} />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security">
            <div className="grid gap-5 lg:grid-cols-2">
              <Card>
                <CardHeader className="border-b border-border">
                  <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4" /> Administrator access</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 pt-5 text-sm leading-relaxed text-slate-600">
                  <p>
                    Administrator access requires both a Firestore role of <code className="rounded bg-muted px-1.5 py-0.5 text-xs">admin</code> and a
                    Firebase Authentication custom claim <code className="rounded bg-muted px-1.5 py-0.5 text-xs">admin: true</code>.
                  </p>
                  <p>
                    The first administrator must be assigned from a trusted machine using the <code className="rounded bg-muted px-1.5 py-0.5 text-xs">scripts/set-admin.mjs</code> script
                    with Firebase Admin credentials. Role changes cannot be made from this interface.
                  </p>
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Do not grant administrator access by editing Firestore documents alone. The custom claim is required for privileged server calls.
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="border-b border-border">
                  <CardTitle className="flex items-center gap-2"><Lock className="size-4" /> Record information</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 pt-5 text-xs text-muted-foreground">
                  <p>Last settings update: {settings?.updatedAt ? formatDateTime(settings.updatedAt) : "Never"}</p>
                  <p>Updated by UID: {settings?.updatedBy ?? "—"}</p>
                  <p className="pt-2 leading-relaxed">
                    Settings are written through a trusted Cloud Function. Firestore client rules deny writes to the settings document.
                    All privileged actions are recorded in the audit log with the acting administrator.
                  </p>
                  <p className="flex items-center gap-1.5 pt-2 text-green-700"><CheckCircle2 className="size-3.5" /> Server-side validation is enabled for every settings field.</p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>

        <div className="mt-6 flex justify-end">
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Save />}
            {saving ? "Saving…" : "Save settings"}
          </Button>
        </div>
      </form>
    </div>
  );
}
