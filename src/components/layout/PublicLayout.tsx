import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { BookOpen, Menu, Search } from "lucide-react";
import { Brand } from "@/components/layout/brand";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { NotificationBell } from "@/components/layout/notification-bell";
import { UserMenu } from "@/components/layout/user-menu";
import { useAuth } from "@/features/authentication/AuthProvider";
import { useUiLanguage } from "@/features/i18n";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

function PublicHeader() {
  const { t, language } = useUiLanguage();
  const { firebaseUser, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { label: t("nav.library"), to: "/library" },
    { label: t("nav.categories"), to: "/categories" },
    { label: t("nav.about"), to: "/about" },
    { label: t("nav.contact"), to: "/contact" },
  ];

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cn(
      "rounded-md px-3 py-2 text-sm font-medium transition-colors",
      isActive ? "bg-secondary text-primary" : "text-slate-600 hover:bg-muted hover:text-foreground",
    );

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <div className="page-container flex h-16 items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <Brand />
          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Public navigation">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={linkClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-1.5">
          <Link
            to="/library"
            className="hidden size-9 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-muted sm:flex"
            aria-label={t("common.search")}
          >
            <Search className="size-4" />
          </Link>
          <LanguageSwitcher className="hidden md:inline-flex" />
          {firebaseUser && profile ? (
            <>
              <NotificationBell />
              <UserMenu />
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
                <Link to="/login">{t("nav.login")}</Link>
              </Button>
              <Button size="sm" asChild className="hidden sm:inline-flex">
                <Link to="/register">{t("nav.register")}</Link>
              </Button>
            </>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu />
          </Button>
        </div>
      </div>
      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent className="top-0 right-0 left-auto h-full max-h-full w-[min(88vw,22rem)] max-w-none translate-x-0 translate-y-0 rounded-none border-y-0 border-r-0 p-0">
          <DialogHeader className="border-b border-border p-5">
            <DialogTitle asChild>
              <div>
                <Brand />
              </div>
            </DialogTitle>
            <DialogDescription className="sr-only">Mobile navigation menu</DialogDescription>
          </DialogHeader>
          <nav className="flex flex-col gap-1 p-4" aria-label="Mobile navigation">
            <Link to="/" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-muted">
              {t("nav.home")}
            </Link>
            {navItems.map((item) => (
              <Link key={item.to} to={item.to} onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-muted">
                {item.label}
              </Link>
            ))}
            <div className="my-2 h-px bg-border" />
            {firebaseUser && profile ? (
              <Link
                to={profile.role === "admin" ? "/admin" : "/student"}
                onClick={() => setMobileOpen(false)}
                className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-muted"
              >
                {t("nav.dashboard")}
              </Link>
            ) : (
              <>
                <Link to="/login" onClick={() => setMobileOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium hover:bg-muted">
                  {t("nav.login")}
                </Link>
                <Link to="/register" onClick={() => setMobileOpen(false)} className="rounded-md bg-primary px-3 py-2.5 text-sm font-medium text-white hover:bg-primary/90">
                  {t("nav.register")}
                </Link>
              </>
            )}
            <div className="mt-4 flex items-center justify-between px-1">
              <span className="text-xs text-muted-foreground">{language === "en" ? "Interface language" : "സംവേദന ഭാഷ"}</span>
              <LanguageSwitcher />
            </div>
          </nav>
        </DialogContent>
      </Dialog>
    </header>
  );
}

function PublicFooter() {
  const { t, language } = useUiLanguage();
  return (
    <footer className="mt-20 border-t border-border bg-white">
      <div className="page-container grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <Brand />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            {language === "ml"
              ? "വിദ്യാർത്ഥികളുടെ സാഹിത്യരചനകൾ അവലോകനം ചെയ്ത് സംരക്ഷിച്ച് പ്രസിദ്ധീകരിക്കുന്ന ഒരു ഡിജിറ്റൽ ഗ്രന്ഥശാല."
              : "A curated digital library that reviews, preserves and publishes literary writing by students."}
          </p>
        </div>
        <div>
          <h3 className="mb-3 text-xs font-semibold tracking-wider text-foreground uppercase">{t("footer.explore")}</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/library" className="hover:text-primary">{t("nav.library")}</Link></li>
            <li><Link to="/categories" className="hover:text-primary">{t("nav.categories")}</Link></li>
            <li><Link to="/about" className="hover:text-primary">{t("nav.about")}</Link></li>
            <li><Link to="/contact" className="hover:text-primary">{t("nav.contact")}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-xs font-semibold tracking-wider text-foreground uppercase">For students</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link to="/register" className="hover:text-primary">Create an account</Link></li>
            <li><Link to="/login" className="hover:text-primary">Sign in</Link></li>
            <li><Link to="/terms" className="hover:text-primary">{t("footer.guidelines")}</Link></li>
            <li><Link to="/privacy" className="hover:text-primary">{t("footer.privacy")}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-xs font-semibold tracking-wider text-foreground uppercase">{t("nav.about")}</h3>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {language === "ml"
              ? "വിദ്യാർത്ഥി ശബ്ദങ്ങൾക്ക് ഒരു വീട്. സമർപ്പിക്കുക, അവലോകനം ചെയ്യപ്പെടുക, പ്രസിദ്ധീകരിക്കപ്പെടുക."
              : "A home for student voices. Submit, be reviewed, and see your work published."}
          </p>
          <Link to="/register" className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline">
            <BookOpen className="size-4" />
            {t("home.ctaButton")}
          </Link>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="page-container flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Student Writing Portal. {t("footer.rights")}</p>
          <div className="flex gap-4">
            <Link to="/privacy" className="hover:text-primary">{t("footer.privacy")}</Link>
            <Link to="/terms" className="hover:text-primary">{t("footer.guidelines")}</Link>
            <Link to="/contact" className="hover:text-primary">{t("nav.contact")}</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicHeader />
      <main className="flex-1">
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
}
