import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  BookMarked,
  BookOpenCheck,
  ClipboardCheck,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  NotebookPen,
  ScrollText,
  Settings,
  SquarePen,
  Tags,
  UserRound,
  Users,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { NotificationBell } from "@/components/layout/notification-bell";
import { UserMenu } from "@/components/layout/user-menu";
import { useAuth } from "@/features/authentication/AuthProvider";
import { ADMIN_NAV, STUDENT_NAV } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/primitives";
import { toast } from "sonner";

const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  NotebookPen,
  SquarePen,
  Bell,
  UserRound,
  Settings,
  ClipboardCheck,
  Library,
  BookOpenCheck,
  BookMarked,
  Tags,
  Users,
  ScrollText,
};

function SidebarContent({ variant, onNavigate }: { variant: "student" | "admin"; onNavigate?: () => void }) {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const nav = variant === "admin" ? ADMIN_NAV : STUDENT_NAV;

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Signed out.");
      navigate("/");
    } catch {
      toast.error("Sign out failed. Please try again.");
    }
  };

  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      <div className="border-b border-sidebar-border px-5 py-5">
        <Brand variant="light" />
        <p className="mt-3 inline-flex rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-semibold tracking-[0.14em] uppercase text-slate-300">
          {variant === "admin" ? "Administration" : "Student workspace"}
        </p>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label={variant === "admin" ? "Administration navigation" : "Student navigation"}>
        {nav.map((item) => {
          const Icon = ICONS[item.icon] ?? LayoutDashboard;
          const isRoot = item.href === "/admin" || item.href === "/student";
          return (
            <NavLink
              key={item.href}
              to={item.href}
              end={isRoot}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-white text-primary shadow-sm"
                    : "text-slate-300 hover:bg-sidebar-accent hover:text-white",
                )
              }
            >
              <Icon className="size-4.5 shrink-0" aria-hidden="true" />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
      <div className="border-t border-sidebar-border p-3">
        <Link
          to="/library"
          onClick={onNavigate}
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-300 transition-colors hover:bg-sidebar-accent hover:text-white"
        >
          <Library className="size-4" aria-hidden="true" />
          View public library
        </Link>
        <div className="mt-2 flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2.5">
          <Avatar className="size-9 border-white/15">
            {profile?.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="" />}
            <AvatarFallback name={profile?.displayName ?? "U"} className="bg-white/10 text-white" />
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-white">{profile?.displayName}</p>
            <p className="truncate text-[10px] text-slate-400">{profile?.studentId ?? profile?.email}</p>
          </div>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            aria-label="Sign out"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function DashboardLayout({ variant }: { variant: "student" | "admin" }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <SidebarContent variant={variant} />
      </aside>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
              <Menu />
            </Button>
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {variant === "admin" ? "Administrator console" : "Student dashboard"}
              </p>
              <p className="font-serif text-sm font-semibold text-primary">
                {variant === "admin" ? "Review, publish and preserve" : "Write, submit and grow"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <NotificationBell />
            <UserMenu />
          </div>
        </header>
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent hideClose className="top-0 left-0 h-full max-h-full w-[280px] max-w-[280px] translate-x-0 translate-y-0 gap-0 rounded-none border-0 p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>Navigation</DialogTitle>
            <DialogDescription>Dashboard navigation menu</DialogDescription>
          </DialogHeader>
          <div className="relative h-full">
            <button
              type="button"
              className="absolute top-4 right-4 z-10 rounded-md p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
            >
              <X className="size-4" />
            </button>
            <SidebarContent variant={variant} onNavigate={() => setMobileOpen(false)} />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function StudentLayout() {
  return <DashboardLayout variant="student" />;
}

export function AdminLayout() {
  return <DashboardLayout variant="admin" />;
}
