import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BadgeCheck, ExternalLink, Loader2, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useDocumentTitle } from "@/features/i18n";
import { updateOwnProfile } from "@/services/auth.service";
import { profileSchema, type ProfileValues } from "@/schemas/auth";
import { formatDate, errorMessage } from "@/lib/utils";
import { PageHeader } from "@/components/common/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

export function StudentProfilePage() {
  useDocumentTitle("My Profile");
  const { profile, firebaseUser, refreshProfile } = useAuth();
  const [saving, setSaving] = useState(false);
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      displayName: profile?.displayName ?? "",
      className: profile?.className ?? "",
      bio: profile?.bio ?? "",
      profileVisibility: profile?.profileVisibility ?? "public",
    },
  });
  const bio = form.watch("bio");
  const visibility = form.watch("profileVisibility");

  useEffect(() => {
    if (!profile) return;
    form.reset({
      displayName: profile.displayName,
      className: profile.className ?? "",
      bio: profile.bio ?? "",
      profileVisibility: profile.profileVisibility,
    });
  }, [profile, form]);

  const onSubmit = async (values: ProfileValues) => {
    setSaving(true);
    try {
      await updateOwnProfile(values);
      await refreshProfile();
      toast.success("Profile updated.");
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (!profile || !firebaseUser) return null;

  return (
    <div>
      <PageHeader
        eyebrow="Student workspace"
        title="Your profile"
        description="Manage how your author profile appears in the public library."
        actions={
          profile.profileVisibility === "public" && profile.studentId ? (
            <Button variant="outline" asChild>
              <Link to={`/authors/${profile.uid}`} target="_blank">
                <ExternalLink />
                View public profile
              </Link>
            </Button>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <div className="rounded-xl border border-border bg-white p-6 text-center shadow-[var(--shadow-soft)]">
            <Avatar className="mx-auto size-20">
              <AvatarFallback name={profile.displayName} className="text-xl" />
            </Avatar>
            <h2 className="mt-3 font-serif text-xl font-semibold text-primary">{profile.displayName}</h2>
            <p className="text-sm text-muted-foreground">{profile.className || "Class not set"}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <Badge variant="secondary">Student</Badge>
              {profile.studentId && <Badge variant="outline">{profile.studentId}</Badge>}
              {firebaseUser.emailVerified ? (
                <Badge variant="green"><BadgeCheck className="size-3" /> Verified</Badge>
              ) : (
                <Badge variant="amber">Email unverified</Badge>
              )}
            </div>
            <dl className="mt-5 space-y-2 border-t border-border pt-4 text-left text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Email</dt>
                <dd className="max-w-44 truncate font-medium">{profile.email}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Student ID</dt>
                <dd className="font-medium">{profile.studentId ?? "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">Joined</dt>
                <dd className="font-medium">{formatDate(profile.createdAt)}</dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-blue-100 bg-secondary p-5">
            <ShieldCheck className="mb-2 size-5 text-blue-700" />
            <h2 className="font-serif text-base font-semibold text-primary">About public profiles</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              A public profile shows your display name, class or batch, bio and published writings. Your email address,
              student ID and account details are never shown publicly. Choosing a private profile hides the author page;
              already published writings remain in the library.
            </p>
          </div>
        </aside>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <section className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)]">
            <h2 className="font-serif text-lg font-semibold text-primary">Profile details</h2>
            <p className="mt-1 text-sm text-muted-foreground">This information may appear on your public author page.</p>
            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Display name</Label>
                <Input id="profile-name" {...form.register("displayName")} />
                {form.formState.errors.displayName && <p className="text-xs text-red-600">{form.formState.errors.displayName.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-class">Class or batch <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Input id="profile-class" placeholder="e.g. Grade 11, Batch 2026" {...form.register("className")} />
                {form.formState.errors.className && <p className="text-xs text-red-600">{form.formState.errors.className.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-bio">Short bio <span className="font-normal text-muted-foreground">(optional)</span></Label>
                <Textarea id="profile-bio" rows={4} placeholder="Tell readers a little about yourself and your writing." {...form.register("bio")} />
                <div className="flex justify-between text-[11px] text-muted-foreground">
                  <span>Maximum 600 characters.</span>
                  <span>{bio.length}/600</span>
                </div>
                {form.formState.errors.bio && <p className="text-xs text-red-600">{form.formState.errors.bio.message}</p>}
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-border bg-white p-6 shadow-[var(--shadow-soft)]">
            <h2 className="font-serif text-lg font-semibold text-primary">Profile visibility</h2>
            <p className="mt-1 text-sm text-muted-foreground">Choose whether readers can open your author profile.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className={`cursor-pointer rounded-lg border p-4 transition-colors ${visibility === "public" ? "border-primary bg-secondary ring-1 ring-primary" : "border-border"}`}>
                <input type="radio" value="public" className="sr-only" {...form.register("profileVisibility")} />
                <span className="flex items-center gap-2 text-sm font-semibold text-primary"><UserRound className="size-4" /> Public profile</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Readers can see your name, class, bio and published writings.</span>
              </label>
              <label className={`cursor-pointer rounded-lg border p-4 transition-colors ${visibility === "private" ? "border-primary bg-secondary ring-1 ring-primary" : "border-border"}`}>
                <input type="radio" value="private" className="sr-only" {...form.register("profileVisibility")} />
                <span className="flex items-center gap-2 text-sm font-semibold text-primary"><ShieldCheck className="size-4" /> Private profile</span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">Your author page is hidden. Published writings remain available.</span>
              </label>
            </div>
          </section>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {saving ? "Saving…" : "Save profile"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
