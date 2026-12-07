import { useEffect, useState } from "react";
import type { SiteSettings } from "@/types";
import { DEFAULT_SETTINGS, getSiteSettings } from "@/services/settings.service";
import { errorMessage } from "@/lib/utils";

export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>({ ...DEFAULT_SETTINGS, updatedAt: null, updatedBy: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getSiteSettings()
      .then((value) => {
        if (active) setSettings(value);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { settings, loading, error };
}
