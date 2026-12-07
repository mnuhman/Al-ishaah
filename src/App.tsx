import { useEffect } from "react";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { firebaseConfigured } from "@/lib/firebase";
import { FirebaseSetupNotice } from "@/components/common/firebase-setup-notice";
import { I18nProvider } from "@/features/i18n";
import { AuthProvider } from "@/features/authentication/AuthProvider";
import { CategoriesProvider } from "@/features/categories/CategoriesProvider";
import { ProtectedRoute } from "@/features/authentication/ProtectedRoute";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { AdminLayout, StudentLayout } from "@/components/layout/DashboardLayout";
import { Toaster } from "@/components/ui/toaster";
import { HomePage } from "@/pages/public/HomePage";
import { LibraryPage } from "@/pages/public/LibraryPage";
import { CategoriesPage, CategoryPage } from "@/pages/public/CategoriesPages";
import { WritingDetailsPage } from "@/pages/public/WritingDetailsPage";
import { AuthorProfilePage } from "@/pages/public/AuthorProfilePage";
import { AboutPage } from "@/pages/public/AboutPage";
import { ContactPage } from "@/pages/public/ContactPage";
import { PrivacyPage, TermsPage } from "@/pages/public/PolicyPages";
import { ForbiddenPage, NotFoundPage } from "@/pages/public/NotFoundPages";
import { LoginPage } from "@/pages/auth/LoginPage";
import { RegisterPage } from "@/pages/auth/RegisterPage";
import { StudentDashboardPage } from "@/pages/student/StudentDashboardPage";
import { MyWritingsPage } from "@/pages/student/MyWritingsPage";
import { WritingEditorPage } from "@/pages/student/WritingEditorPage";
import { StudentWritingDetailsPage } from "@/pages/student/StudentWritingDetailsPage";
import { StudentNotificationsPage } from "@/pages/student/StudentNotificationsPage";
import { StudentProfilePage } from "@/pages/student/StudentProfilePage";
import { StudentSettingsPage } from "@/pages/student/StudentSettingsPage";
import { AdminDashboardPage } from "@/pages/admin/AdminDashboardPage";
import { ReviewQueuePage } from "@/pages/admin/ReviewQueuePage";
import { AdminWritingDetailPage } from "@/pages/admin/AdminWritingDetailPage";
import { AdminWritingsPage } from "@/pages/admin/AdminWritingsPage";
import { AdminPublishedPage } from "@/pages/admin/AdminPublishedPage";
import { AdminCategoriesPage } from "@/pages/admin/AdminCategoriesPage";
import { AdminStudentsPage } from "@/pages/admin/AdminStudentsPage";
import { AdminStudentDetailPage } from "@/pages/admin/AdminStudentDetailPage";
import { AdminNotificationsPage } from "@/pages/admin/AdminNotificationsPage";
import { AdminAuditPage } from "@/pages/admin/AdminAuditPage";
import { AdminSettingsPage } from "@/pages/admin/AdminSettingsPage";
import { AdminAnthologyPage } from "@/pages/admin/AdminAnthologyPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

export function App() {
  if (!firebaseConfigured) {
    return (
      <I18nProvider>
        <FirebaseSetupNotice />
      </I18nProvider>
    );
  }

  return (
    <I18nProvider>
      <AuthProvider>
        <CategoriesProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              <Route element={<PublicLayout />}>
                <Route index element={<HomePage />} />
                <Route path="library" element={<LibraryPage />} />
                <Route path="library/:writingId" element={<WritingDetailsPage />} />
                <Route path="search" element={<LibraryPage />} />
                <Route path="categories" element={<CategoriesPage />} />
                <Route path="categories/:categoryId" element={<CategoryPage />} />
                <Route path="authors/:authorId" element={<AuthorProfilePage />} />
                <Route path="about" element={<AboutPage />} />
                <Route path="contact" element={<ContactPage />} />
                <Route path="privacy" element={<PrivacyPage />} />
                <Route path="terms" element={<TermsPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="register" element={<RegisterPage />} />
                <Route path="forbidden" element={<ForbiddenPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>

              <Route
                path="student"
                element={
                  <ProtectedRoute role="student">
                    <StudentLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<StudentDashboardPage />} />
                <Route path="writings" element={<MyWritingsPage />} />
                <Route path="writings/new" element={<WritingEditorPage />} />
                <Route path="writings/:writingId" element={<StudentWritingDetailsPage />} />
                <Route path="writings/:writingId/edit" element={<WritingEditorPage />} />
                <Route path="notifications" element={<StudentNotificationsPage />} />
                <Route path="profile" element={<StudentProfilePage />} />
                <Route path="settings" element={<StudentSettingsPage />} />
              </Route>

              <Route
                path="admin"
                element={
                  <ProtectedRoute role="admin">
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<AdminDashboardPage />} />
                <Route path="review" element={<ReviewQueuePage />} />
                <Route path="review/:writingId" element={<AdminWritingDetailPage />} />
                <Route path="writings" element={<AdminWritingsPage />} />
                <Route path="writings/:writingId" element={<AdminWritingDetailPage />} />
                <Route path="published" element={<AdminPublishedPage />} />
                <Route path="categories" element={<AdminCategoriesPage />} />
                <Route path="students" element={<AdminStudentsPage />} />
                <Route path="students/:uid" element={<AdminStudentDetailPage />} />
                <Route path="notifications" element={<AdminNotificationsPage />} />
                <Route path="audit" element={<AdminAuditPage />} />
                <Route path="settings" element={<AdminSettingsPage />} />
                <Route path="anthology" element={<AdminAnthologyPage />} />
              </Route>
            </Routes>
            <Toaster />
          </BrowserRouter>
        </CategoriesProvider>
      </AuthProvider>
    </I18nProvider>
  );
}
