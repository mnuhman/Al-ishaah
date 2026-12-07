import { Link } from "react-router-dom";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { useUiLanguage } from "@/features/i18n";

export function Brand({ variant = "default", className }: { variant?: "default" | "light"; className?: string }) {
  const { language } = useUiLanguage();
  return (
    <Link to="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label="Student Writing Portal home">
      <span
        className={cn(
          "flex size-10 items-center justify-center rounded-lg border",
          variant === "light"
            ? "border-white/15 bg-white/10 text-white"
            : "border-primary/10 bg-primary text-white shadow-sm",
        )}
      >
        <BookOpen className="size-5" aria-hidden="true" />
      </span>
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            "font-serif text-[1.05rem] font-semibold tracking-tight",
            variant === "light" ? "text-white" : "text-primary",
          )}
        >
          {language === "ml" ? "വിദ്യാർത്ഥി രചനാ പോർട്ടൽ" : "Student Writing Portal"}
        </span>
        <span
          className={cn(
            "text-[10px] font-medium tracking-[0.14em] uppercase",
            variant === "light" ? "text-slate-300" : "text-muted-foreground",
          )}
        >
          {language === "ml" ? "എഴുത്തുകളുടെ ഡിജിറ്റൽ ഗ്രന്ഥശാല" : "A literary archive of student voices"}
        </span>
      </span>
    </Link>
  );
}
