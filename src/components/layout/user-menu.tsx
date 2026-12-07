import { Link, useNavigate } from "react-router-dom";
import { LayoutDashboard, LogOut, Settings, ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/features/authentication/AuthProvider";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/primitives";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export function UserMenu() {
  const { profile, firebaseUser, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  if (!firebaseUser || !profile) return null;

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("You have been signed out.");
      navigate("/");
    } catch {
      toast.error("Sign out failed. Please try again.");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-10 gap-2 px-1.5" aria-label="Account menu">
          <Avatar className="size-8">
            {profile.avatarUrl && <AvatarImage src={profile.avatarUrl} alt="" />}
            <AvatarFallback name={profile.displayName} />
          </Avatar>
          <span className="hidden max-w-28 truncate text-sm font-medium sm:block">{profile.displayName.split(" ")[0]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-semibold">{profile.displayName}</p>
          <p className="truncate text-xs font-normal text-muted-foreground">{profile.email}</p>
          <p className="mt-1 text-[10px] font-medium tracking-wide text-blue-700 uppercase">
            {profile.role === "admin" ? "Administrator" : "Student"}
            {profile.studentId ? ` · ${profile.studentId}` : ""}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link to={profile.role === "admin" ? "/admin" : "/student"}>
            <LayoutDashboard />
            Dashboard
          </Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link to="/admin">
              <ShieldCheck />
              Admin console
            </Link>
          </DropdownMenuItem>
        )}
        {profile.role === "student" && (
          <DropdownMenuItem asChild>
            <Link to="/student/profile">
              <UserRound />
              Profile
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link to={profile.role === "admin" ? "/admin/settings" : "/student/settings"}>
            <Settings />
            Account settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void handleLogout()} className="text-red-700 focus:bg-red-50 focus:text-red-800">
          <LogOut />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
