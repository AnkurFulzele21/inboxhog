import { createBrowserClient } from "@supabase/ssr";

interface RuntimeSupabaseConfig {
  url: string;
  anonKey: string;
}

const GLOBAL_CFG_KEY = "__INBOXHOG_SUPABASE_CONFIG__" as const;

/**
 * Sets runtime Supabase public config injected from Server Components so
 * pre-built GHCR Docker images work without baking tenant URLs at build time.
 * Zero inline scripts — 100% compatible with strict CSP headers.
 */
export function setRuntimeSupabaseConfig(url: string, anonKey: string): void {
  const cleanUrl = url.trim();
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) return;
  const g = globalThis as typeof globalThis & {
    [GLOBAL_CFG_KEY]?: RuntimeSupabaseConfig;
  };
  const prev = g[GLOBAL_CFG_KEY];
  if (prev && prev.url === cleanUrl && prev.anonKey === cleanKey) return;
  g[GLOBAL_CFG_KEY] = { url: cleanUrl, anonKey: cleanKey };
}

function readRuntimeSupabaseConfig(): RuntimeSupabaseConfig | undefined {
  const g = globalThis as typeof globalThis & {
    [GLOBAL_CFG_KEY]?: RuntimeSupabaseConfig;
  };
  return g[GLOBAL_CFG_KEY];
}

function makeBrowserClient() {
  const runtime = readRuntimeSupabaseConfig();
  const url = runtime?.url || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = runtime?.anonKey || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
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
