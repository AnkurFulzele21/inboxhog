const ALLOWED_RAZORPAY_HOSTS = new Set([
  "rzp.io",
  "pages.razorpay.com",
  "subscriptions.razorpay.com",
]);

/**
 * Strict allowlist validator for Razorpay hosted checkout redirect URLs.
 * Safe for both server and client bundles (zero Node built-ins).
 */
export function isAllowedRazorpayRedirectUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== "https:") return false;
    if (parsed.port) return false;
    if (parsed.username || parsed.password) return false;
    return ALLOWED_RAZORPAY_HOSTS.has(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}
