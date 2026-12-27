"use client";

import { setRuntimeSupabaseConfig } from "@/lib/supabase/browser";

/**
 * Synchronously hydrates public Supabase config into memory during render
 * before child `useEffect` hooks call `createSupabaseBrowserClient()`.
 * Renders nothing and uses zero inline `<script>` tags (strict CSP safe).
 */
export function RuntimeSupabaseConfig({
  url,
  anonKey,
}: {
  url: string;
  anonKey: string;
}) {
  if (url && anonKey) {
    setRuntimeSupabaseConfig(url, anonKey);
  }
  return null;
}
