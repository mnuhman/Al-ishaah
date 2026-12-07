import { useUiLanguage } from "@/features/i18n";
import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { language, setLanguage } = useUiLanguage();
  return (
    <div className={cn("inline-flex items-center rounded-full border border-border bg-white p-0.5", className)} role="group" aria-label="Interface language">
      <Languages className="ml-1.5 size-3.5 text-muted-foreground" aria-hidden="true" />
      <button
        type="button"
        onClick={() => setLanguage("en")}
        aria-pressed={language === "en"}
        className={cn(
          "rounded-full px-2 py-1 text-[11px] font-semibold transition-colors",
          language === "en" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground",
        )}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLanguage("ml")}
        aria-pressed={language === "ml"}
        className={cn(
          "font-malayalam rounded-full px-2 py-1 text-[11px] font-semibold transition-colors",
          language === "ml" ? "bg-primary text-white" : "text-muted-foreground hover:text-foreground",
        )}
      >
        മലയാളം
      </button>
    </div>
  );
}
