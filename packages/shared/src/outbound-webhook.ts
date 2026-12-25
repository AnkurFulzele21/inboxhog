import crypto from "node:crypto";
import net from "node:net";

/**
 * Computes Stripe-style HMAC-SHA256 webhook signature header (`t=<ts>,v1=<hex>`).
 */
export function signOutboundWebhookPayload(
  rawBody: string,
  secret: string,
  timestampSec?: number
): { header: string; timestamp: number } {
  const timestamp = timestampSec ?? Math.floor(Date.now() / 1000);
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  return {
    header: `t=${timestamp},v1=${digest}`,
    timestamp,
  };
}

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF / TEST-NET-1
  if (a === 192 && b === 88 && c === 99) return true; // 6to4 relay anycast
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function parseIpv6Groups(ip: string): number[] | null {
  const withoutZone = ip.split("%")[0];
  if (!withoutZone) return null;

  const halves = withoutZone.split("::");
  if (halves.length > 2) return null;

  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const tokens = side.split(":");
    const groups: number[] = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.includes(".")) {
        // Dotted-quad IPv4 tail is only valid as the final token.
        if (i !== tokens.length - 1 || net.isIP(tok) !== 4) return null;
        const octets = tok.split(".").map((n) => Number(n));
        if (octets.length !== 4 || octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
          return null;
        }
        groups.push((octets[0] << 8) | octets[1]);
        groups.push((octets[2] << 8) | octets[3]);
      } else {
        if (!/^[0-9a-f]{1,4}$/i.test(tok)) return null;
        groups.push(parseInt(tok, 16));
      }
    }
    return groups;
  };

  const left = parseSide(halves[0]);
  if (!left) return null;

  if (halves.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = parseSide(halves[1]);
  if (!right) return null;
  const missing = 8 - left.length - right.length;
  if (missing < 1) return null;

  return [...left, ...new Array<number>(missing).fill(0), ...right];
}

function groupsToIpv4(hi: number, lo: number): string {
  return `${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`;
}

/**
 * Blocks loopback, RFC-1918, link-local (including cloud metadata 169.254.169.254),
 * CGNAT, multicast, NAT64, 6to4, Teredo, documentation, benchmarking, discard,
 * site-local, ULA, and IPv4-mapped/translated/compatible IPv6 (both compressed and expanded).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const version = net.isIP(normalized);
  if (version === 4) return isPrivateIpv4(normalized);
  if (version === 6) {
    const g = parseIpv6Groups(normalized);
    if (!g) return true;

    const allZeroPrefix6 =
      g[0] === 0 && g[1] === 0 && g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0;
    // Unspecified (::) and loopback (::1)
    if (allZeroPrefix6 && g[6] === 0 && (g[7] === 0 || g[7] === 1)) return true;
    // Deprecated IPv4-compatible IPv6 (::/96)
    if (allZeroPrefix6) return true;
    // IPv4-mapped IPv6 (::ffff:0:0/96)
    if (
      g[0] === 0 &&
      g[1] === 0 &&
      g[2] === 0 &&
      g[3] === 0 &&
      g[4] === 0 &&
      g[5] === 0xffff
    ) {
      return isPrivateIpv4(groupsToIpv4(g[6], g[7]));
    }
    // IPv4-translated IPv6 (::ffff:0:0:0/96)
    if (
      g[0] === 0 &&
      g[1] === 0 &&
      g[2] === 0 &&
      g[3] === 0 &&
      g[4] === 0xffff &&
      g[5] === 0
    ) {
      return true;
    }
    // Discard-only prefix (100::/64)
    if (g[0] === 0x0100 && g[1] === 0 && g[2] === 0 && g[3] === 0) return true;
    // NAT64 well-known (64:ff9b::/96) and local-use (64:ff9b:1::/48)
    if (
      g[0] === 0x0064 &&
      g[1] === 0xff9b &&
      ((g[2] === 0 && g[3] === 0 && g[4] === 0 && g[5] === 0) || g[2] === 0x0001)
    ) {
      return true;
    }
    // Teredo (2001:0000::/32)
    if (g[0] === 0x2001 && g[1] === 0x0000) return true;
    // Benchmarking (2001:0002::/48)
    if (g[0] === 0x2001 && g[1] === 0x0002 && g[2] === 0x0000) return true;
    // Documentation (2001:db8::/32)
    if (g[0] === 0x2001 && g[1] === 0x0db8) return true;
    // 6to4 (2002::/16)
    if (g[0] === 0x2002) return true;
    // ULA (fc00::/7)
    if ((g[0] & 0xfe00) === 0xfc00) return true;
    // Link-local (fe80::/10)
    if ((g[0] & 0xffc0) === 0xfe80) return true;
    // Deprecated site-local (fec0::/10)
    if ((g[0] & 0xffc0) === 0xfec0) return true;
    // Multicast (ff00::/8)
    if ((g[0] & 0xff00) === 0xff00) return true;

    return false;
  }
  return true;
}

/**
 * Validates that an outgoing webhook URL is strictly HTTPS, free of credentials,
 * and does not target localhost, internal suffixes, or literal private IPs.
 */
export function isSafeOutboundWebhookUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }

  if (parsed.protocol !== "https:") return false;
  if (parsed.port && parsed.port !== "443" && parsed.port !== "8443") {
    return false;
  }
  if (parsed.username || parsed.password) return false;

  const host = parsed.hostname
    .toLowerCase()
    .replace(/^\[|\]$/g, "")
    .replace(/\.+$/, "");
  if (!host) return false;
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    return false;
  }

  if (net.isIP(host) !== 0 && isPrivateOrReservedIp(host)) {
    return false;
  }

  return true;
}
