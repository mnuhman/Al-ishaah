const rawUrl = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();
const bucket = (import.meta.env.VITE_SUPABASE_BUCKET ?? "").trim();

function normalizedUrl(value: string): string {
  return value.replace(/\/+$/, "");
}

export const supabaseStorageConfig = {
  url: normalizedUrl(rawUrl),
  anonKey,
  bucket,
};

export const supabaseConfigured = Boolean(
  supabaseStorageConfig.url && supabaseStorageConfig.anonKey && supabaseStorageConfig.bucket,
);

export function requireSupabaseStorageConfig(): typeof supabaseStorageConfig {
  if (!supabaseConfigured) {
    throw new Error(
      "File storage is not configured. Add VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY and VITE_SUPABASE_BUCKET to the environment and restart the app.",
    );
  }
  return supabaseStorageConfig;
}
