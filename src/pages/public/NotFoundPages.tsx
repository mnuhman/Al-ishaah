import { Link } from "react-router-dom";
import { ArrowLeft, BookOpen, Compass, LockKeyhole } from "lucide-react";
import { useDocumentTitle } from "@/features/i18n";
import { Button } from "@/components/ui/button";

export function NotFoundPage() {
  useDocumentTitle("Page not found");
  return (
    <div className="page-container flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="font-serif text-7xl font-semibold text-blue-100">404</p>
      <h1 className="mt-2 font-serif text-3xl font-semibold text-primary">This page has left the shelf</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
        The page you are looking for does not exist, or it may have moved. Return to the library to continue reading.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/library">
            <BookOpen />
            Browse the library
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/">
            <ArrowLeft />
            Back to home
          </Link>
        </Button>
      </div>
    </div>
  );
}

export function ForbiddenPage() {
  useDocumentTitle("Access denied");
  return (
    <div className="page-container flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-red-50 text-red-700">
        <LockKeyhole className="size-6" />
      </span>
      <h1 className="mt-4 font-serif text-3xl font-semibold text-primary">Access denied</h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
        This area is restricted. Administrator access requires a trusted server-side role assignment, not just a signed-in account.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to="/library">
            <BookOpen />
            Browse the library
          </Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to="/">
            <Compass />
            Public website
          </Link>
        </Button>
      </div>
    </div>
  );
}
