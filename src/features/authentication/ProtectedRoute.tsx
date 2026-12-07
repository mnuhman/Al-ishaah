import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/features/authentication/AuthProvider";
import { LoadingScreen } from "@/components/common/loading";
import { FirebaseSetupNotice } from "@/components/common/firebase-setup-notice";
import { firebaseConfigured } from "@/lib/firebase";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ProtectedRoute({ children, role }: { children: ReactNode; role?: "student" | "admin" }) {
  const { firebaseUser, profile, loading, isAdmin, isAdminLoading } = useAuth();
  const location = useLocation();

  if (!firebaseConfigured) return <FirebaseSetupNotice />;
  if (loading) return <LoadingScreen label="Checking your account…" />;
  if (!firebaseUser) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!profile) {
    return (
      <div className="page-container py-16">
        <Card className="mx-auto max-w-lg">
          <CardHeader>
            <CardTitle>Account setup incomplete</CardTitle>
            <CardDescription>
              We could not load your profile. If this continues, contact the library administrator.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }
  if (role === "admin" && isAdminLoading) return <LoadingScreen label="Verifying administrator access…" />;
  if (role === "admin" && !isAdmin) return <Navigate to="/forbidden" replace />;
  if (role === "student" && profile.role === "admin") return <Navigate to="/admin" replace />;
  return <>{children}</>;
}
