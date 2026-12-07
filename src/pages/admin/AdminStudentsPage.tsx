import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, SearchX, ShieldOff, UserCheck, Users } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { getAdminUserCounts, listStudents, setStudentActive } from "@/services/users.service";
import type { AppUser } from "@/types";
import { useCursorPagination } from "@/hooks/useCursorPagination";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { ErrorState } from "@/components/common/loading";
import { Pagination } from "@/components/common/pagination";
import { SearchInput } from "@/components/common/search-input";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/primitives";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage, formatDate } from "@/lib/utils";
import { toast } from "sonner";

export function AdminStudentsPage() {
  useDocumentTitle("Students");
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 350);
  const [counts, setCounts] = useState<{ students: number; active: number } | null>(null);
  const [countsError, setCountsError] = useState<string | null>(null);
  const [target, setTarget] = useState<AppUser | null>(null);
  const [acting, setActing] = useState(false);

  const pagination = useCursorPagination<AppUser>(
    (cursor) => listStudents(cursor, 20, debouncedSearch.trim() || undefined),
    debouncedSearch.trim(),
  );

  const loadCounts = async () => {
    setCountsError(null);
    try {
      setCounts(await getAdminUserCounts());
    } catch (err) {
      setCountsError(errorMessage(err));
    }
  };

  useEffect(() => {
    void loadCounts();
  }, []);

  const handleToggleActive = async () => {
    if (!target) return;
    setActing(true);
    try {
      await setStudentActive(target.uid, !target.isActive);
      toast.success(target.isActive ? "Student account deactivated." : "Student account reactivated.");
      setTarget(null);
      pagination.refresh();
      void loadCounts();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setActing(false);
    }
  };

  return (
    <div>
      <PageHeader
        eyebrow="People"
        title="Students"
        description="Registered student writers. Deactivated accounts cannot sign in or submit new work; existing writings are preserved."
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)]">
          <p className="text-xs font-medium text-muted-foreground">Registered students</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-primary">{counts?.students ?? "—"}</p>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)]">
          <p className="text-xs font-medium text-muted-foreground">Active accounts</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-green-700">{counts?.active ?? "—"}</p>
        </div>
        <div className="rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)]">
          <p className="text-xs font-medium text-muted-foreground">Deactivated accounts</p>
          <p className="mt-1 font-serif text-2xl font-semibold text-slate-500">
            {counts ? counts.students - counts.active : "—"}
          </p>
        </div>
      </div>

      {countsError && <p className="mb-4 text-xs text-red-600">{countsError}</p>}

      <div className="mb-5 rounded-xl border border-border bg-white p-4 shadow-[var(--shadow-soft)]">
        <SearchInput value={search} onChange={setSearch} placeholder="Search students by name" label="Search students" />
      </div>

      {pagination.error && pagination.items.length === 0 ? (
        <ErrorState message={pagination.error} onRetry={pagination.refresh} />
      ) : pagination.loading && pagination.items.length === 0 ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl border border-border bg-white" />)}
        </div>
      ) : pagination.items.length === 0 ? (
        <EmptyState
          icon={debouncedSearch.trim() ? SearchX : Users}
          title={debouncedSearch.trim() ? "No students match this search" : "No students yet"}
          description={debouncedSearch.trim() ? "Try a shorter name or a different spelling." : "Student accounts will appear here after registration."}
          actionLabel={debouncedSearch.trim() ? "Clear search" : undefined}
          onAction={debouncedSearch.trim() ? () => setSearch("") : undefined}
        />
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-border bg-white shadow-[var(--shadow-soft)]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Class / batch</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagination.items.map((student) => (
                  <TableRow key={student.uid}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback name={student.displayName} />
                        </Avatar>
                        <div className="min-w-0">
                          <Link to={`/admin/students/${student.uid}`} className="block truncate font-medium text-foreground hover:text-blue-700">
                            {student.displayName}
                          </Link>
                          <p className="text-[11px] text-muted-foreground">{student.studentId ?? "No student ID"}</p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-56 truncate text-xs text-muted-foreground">{student.email}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{student.className || "—"}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        <Badge variant={student.isActive ? "green" : "slate"}>{student.isActive ? "Active" : "Deactivated"}</Badge>
                        {student.profileVisibility === "public" && <Badge variant="outline">Public profile</Badge>}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(student.createdAt)}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="icon-sm" asChild aria-label={`View ${student.displayName}`}>
                          <Link to={`/admin/students/${student.uid}`}><Eye /></Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setTarget(student)}
                          aria-label={student.isActive ? `Deactivate ${student.displayName}` : `Reactivate ${student.displayName}`}
                          className={student.isActive ? "text-amber-700 hover:bg-amber-50" : "text-green-700 hover:bg-green-50"}
                        >
                          {student.isActive ? <ShieldOff /> : <UserCheck />}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pagination
            className="mt-6"
            page={pagination.page}
            hasMore={pagination.hasMore}
            loading={pagination.loading}
            onPrevious={pagination.previous}
            onNext={pagination.next}
          />
        </>
      )}

      <ConfirmDialog
        open={Boolean(target)}
        onOpenChange={(open) => !open && setTarget(null)}
        title={target?.isActive ? "Deactivate this student account?" : "Reactivate this student account?"}
        description={
          target?.isActive
            ? `${target.displayName} will no longer be able to sign in or submit writings. Their published work remains in the library. This action is recorded in the audit log.`
            : `${target?.displayName ?? "This student"} will be able to sign in and submit writings again.`
        }
        confirmLabel={target?.isActive ? "Deactivate account" : "Reactivate account"}
        destructive={Boolean(target?.isActive)}
        loading={acting}
        onConfirm={() => void handleToggleActive()}
      />
    </div>
  );
}
