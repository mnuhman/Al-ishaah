import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PrintButton({ label = "Print", variant = "outline", className }: { label?: string; variant?: "outline" | "ghost" | "default"; className?: string }) {
  return (
    <Button type="button" variant={variant} size="sm" onClick={() => window.print()} className={className}>
      <Printer />
      {label}
    </Button>
  );
}
