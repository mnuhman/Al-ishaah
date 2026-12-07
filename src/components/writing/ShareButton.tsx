import { useCallback, useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { absoluteUrl } from "@/lib/utils";
import { toast } from "sonner";

export function ShareButton({ path, title, className }: { path: string; title: string; className?: string }) {
  const [copied, setCopied] = useState(false);

  const share = useCallback(async () => {
    const url = absoluteUrl(path);
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `Read "${title}" in the Student Writing Portal`, url });
        return;
      } catch {
        // User cancelled the native share sheet; fall back to clipboard.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success("Link copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy the link. Copy it from your browser's address bar.");
    }
  }, [path, title]);

  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void share()} className={className}>
      {copied ? <Check /> : <Share2 />}
      {copied ? "Copied" : "Share"}
      <Link2 className="hidden" />
    </Button>
  );
}
