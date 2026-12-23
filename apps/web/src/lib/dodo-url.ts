/**
 * Strict allowlist validator for Dodo Payments checkout and portal redirect URLs.
 * Safe for both server and client bundles (zero Node built-ins).
 */
export function isAllowedDodoRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return host === "dodopayments.com" || host.endsWith(".dodopayments.com");
  } catch {
    return false;
  }
}
