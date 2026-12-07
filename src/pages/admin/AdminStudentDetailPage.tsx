import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  GraduationCap,
  Mail,
  ShieldOff,
  UserCheck,
} from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { getUserProfile, setStudentActive } from "@/services/users.service";
import { getStudentStats, listAdminWritings, type StudentStats } from "@/services/writings.service";
import type { AppUser, Writing } from "@/types";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState, LoadingScreen } from "@/components/common/loading";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/primitives";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage, formatDate } from "@/lib/utils";
import { toast } from "sonner";

export function AdminStudentDetailPage() {
  const { uid } = useParams<{ uid: string }>();
  const [student, setStudent] = useState<AppUser | null>(null);
  const [stats, setStats] = useState<StudentStats | null>(null);
  const [writings, setWritings] = useState<Writing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmToggle, setConfirmToggle] = useState(false);
  const [acting, setActing] = useState(false);
  useDocumentTitle(student?.displayName ?? "Student record");

  const load = async () => {
    if (!uid) return;
    setLoading(true);
    setError(null);
    try {
      const profile = await getUserProfile(uid);
      if (!profile) {
        setError("This student record could not be found.");
        return;
      }
      setStudent(profile);
      const [statsValue, writingsValue] = await Promise.all([
        getStudentStats(uid),
        listAdminWritings({ authorId: uid, status: "all" }, null, 50),
      ]);
      setStats(statsValue);
      setWritings(writingsValue.items);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);

  const handleToggle = async () => {
    if (!student) return;
    setActing(true);
    try {
      await setStudentActive(student.uid, !student.isActive);
      toast.success(student.isActive ? "Student account deactivated." : "Student account reactivated.");
      setConfirmToggle(false);
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActing(false);
    }
  };

  if (loading) return <LoadingScreen label="Loading student record…" />;

  if (error || !student) {
    return (
      <div>
        <PageHeader title="Student record unavailable" />
        <ErrorState message={error ?? "This student could not be loaded."} onRetry={() => void load()} />
        <div className="mt-4">
          <Button variant="outline" asChild>
            <Link to="/admin/students"><ArrowLeft /> Back to students</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <Button variant="ghost" size="sm" asChild className="mb-4 -ml-2 text-muted-foreground">
        <Link to="/admin/students"><ArrowLeft /> Students</Link>
      </Button>

      <PageHeader
        eyebrow="Student record"
        title={student.displayName}
        description={student.bio || "This student has not written a public bio."}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <a href={`mailto:${student.email}`}>
                <Mail /> Email student
              </a>
            </Button>
            {student.profileVisibility === "public" && (
              <Button variant="outline" asChild>
                <Link to={`/authors/${student.uid}`} target="_blank">
                  <ExternalLink /> Public profile
                </Link>
              </Button>
            )}
            <Button
              variant={student.isActive ? "outline" : "success"}
              onClick={() => setConfirmToggle(true)}
              className={student.isActive ? "text-amber-700" : ""}
            >
              {student.isActive ? <ShieldOff /> : <UserCheck />}
              {student.isActive ? "Deactivate" : "Reactivate"}
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
        <aside className="space-y-5">
          <Card>
            <CardContent className="flex flex-col items-center pt-6 text-center">
              <Avatar className="size-20">
                <AvatarFallback name={student.displayName} className="text-xl" />
              </Avatar>
              <h2 className="mt-3 font-serif text-xl font-semibold text-primary">{student.displayName}</h2>
              <p className="text-sm text-muted-foreground">{student.className || "Class not set"}</p>
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                <Badge variant={student.isActive ? "green" : "slate"}>{student.isActive ? "Active account" : "Deactivated"}</Badge>
                <Badge variant="secondary">Student</Badge>
                {student.studentId && <Badge variant="outline">{student.studentId}</Badge>}
              </div>
              <dl className="mt-5 w-full space-y-2 border-t border-border pt-4 text-left text-xs">
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Email</dt>
                  <dd className="max-w-48 truncate font-medium">{student.email}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Student ID</dt>
                  <dd className="font-medium">{student.studentId ?? "—"}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Joined</dt>
                  <dd className="font-medium">{formatDate(student.createdAt)}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Profile</dt>
                  <dd className="font-medium capitalize">{student.profileVisibility}</dd>
                </div>
                <div className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">Last updated</dt>
                  <dd className="font-medium">{formatDate(student.updatedAt)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          {stats && (
            <Card>
              <CardHeader className="pb-3"><CardTitle className="text-base">Writing activity</CardTitle></CardHeader>
              <CardContent>
                <dl className="space-y-2 text-xs">
                  <div className="flex justify-between"><dt className="text-muted-foreground">Total writings</dt><dd className="font-semibold">{stats.total}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Drafts</dt><dd className="font-semibold">{stats.draft}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Pending / under review</dt><dd className="font-semibold">{stats.pending + stats.under_review}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Revision requested</dt><dd className="font-semibold">{stats.revision_requested}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Published</dt><dd className="font-semibold text-green-700">{stats.approved}</dd></div>
                  <div className="flex justify-between"><dt className="text-muted-foreground">Rejected</dt><dd className="font-semibold text-red-700">{stats.rejected}</dd></div>
                </dl>
              </CardContent>
            </Card>
          )}

          <Card className="border-blue-100 bg-secondary">
            <CardHeader className="pb-2"><CardTitle className="text-base">Privacy reminder</CardTitle></CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600">
              Student emails, student IDs and private drafts are visible only in the administration console. Never share them publicly.
            </CardContent>
          </Card>
        </aside>

        <div className="space-y-6">
          <Card>
            <CardHeader className="border-b border-border">
              <CardTitle className="flex items-center gap-2"><GraduationCap className="size-4" /> Profile information</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 pt-5 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Display name</p>
                <p className="mt-1 font-medium">{student.displayName}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground uppercase">Class or batch</p>
                <p className="mt-1">{student.className || "Not provided"}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-muted-foreground uppercase">Bio</p>
                <p className="mt-1 whitespace-pre-line leading-relaxed text-slate-600">{student.bio || "No bio has been written."}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between border-b border-border">
              <CardTitle className="flex items-center gap-2"><BookOpen className="size-4" /> Writings</CardTitle>
              <span className="text-xs text-muted-foreground">{writings.length} shown</span>
            </CardHeader>
            {writings.length === 0 ? (
              <CardContent className="py-8">
                <EmptyState
                  icon={BookOpen}
                  title="No writings yet"
                  description="This student has not created any drafts or submissions."
                  className="border-0 bg-transparent py-4"
                />
              </CardContent>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Writing</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Updated</TableHead>
                    <TableHead className="text-right">Open</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {writings.map((writing) => (
                    <TableRow key={writing.id}>
                      <TableCell>
                        <Link to={`/admin/writings/${writing.id}`} className="block max-w-sm">
                          <p className="truncate font-medium hover:text-blue-700">{writing.title}</p>
                          <p className="text-xs text-muted-foreground">{writing.categoryName} · v{writing.version}</p>
                        </Link>
                      </TableCell>
                      <TableCell><StatusBadge status={writing.status} /></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(writing.updatedAt)}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="ghost" size="sm" asChild>
                          <Link to={`/admin/writings/${writing.id}`}>Open</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmToggle}
        onOpenChange={setConfirmToggle}
        title={student.isActive ? "Deactivate this student account?" : "Reactivate this student account?"}
        description={
          student.isActive
            ? `${student.displayName} will no longer be able to sign in or submit writings. Their published work remains in the library. This action is recorded in the audit log.`
            : `${student.displayName} will be able to sign in and submit writings again.`
        }
        confirmLabel={student.isActive ? "Deactivate account" : "Reactivate account"}
        destructive={student.isActive}
        loading={acting}
        onConfirm={() => void handleToggle()}
      />
    </div>
  );
}
