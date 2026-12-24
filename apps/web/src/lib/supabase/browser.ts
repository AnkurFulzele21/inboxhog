import { createBrowserClient } from "@supabase/ssr";

function makeBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  return createBrowserClient(url, anonKey);
}

let browserClient: ReturnType<typeof makeBrowserClient> | null = null;

/**
 * Returns a module-scoped singleton Supabase browser client so all dashboard
 * views share one Realtime WebSocket connection instead of opening duplicates.
 */
export function createSupabaseBrowserClient() {
  if (browserClient) {
    return browserClient;
  }
  browserClient = makeBrowserClient();
  return browserClient;
}

/**
 * Resets the singleton client on sign-out or workspace switch so stale
 * Realtime sockets or cached auth state never bleed across sessions.
 */
export function resetSupabaseBrowserClient(): void {
  if (browserClient) {
    try {
      void browserClient.removeAllChannels();
    } catch {
      // Ignore teardown errors during navigation/sign-out.
    }
    browserClient = null;
  }
}
