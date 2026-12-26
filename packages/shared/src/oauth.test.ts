import { describe, expect, it } from "vitest";
import {
  OAUTH_SCOPES,
  WORKSPACE_API_KEY_PREFIX,
  computePkceS256Challenge,
  detectOAuthOriginLabel,
  isAllowedDcrRedirectUri,
  isAllowedRedirectUri,
  isWorkspaceApiKeyFormat,
  normalizeRequestedScopes,
  sanitizeAuthNextPath,
  sanitizeMetaReturnTo,
  sha256Hex,
  verifyPkceS256,
} from "./oauth.js";

describe("oauth PKCE & hashing helpers", () => {
  it("produces deterministic sha256 hex digests", () => {
    expect(sha256Hex("inboxhog")).toBe(sha256Hex("inboxhog"));
    expect(sha256Hex("inboxhog")).toHaveLength(64);
    expect(sha256Hex("a")).not.toBe(sha256Hex("b"));
  });

  it("verifies valid RFC 7636 PKCE S256 verifier and rejects bad ones", () => {
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const challenge = computePkceS256Challenge(verifier);

    expect(challenge).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect(verifyPkceS256(verifier, challenge)).toBe(true);
    expect(verifyPkceS256(verifier + "x", challenge)).toBe(false);
    expect(verifyPkceS256("short", challenge)).toBe(false);
    expect(verifyPkceS256("invalid char!".repeat(5), challenge)).toBe(false);
  });
});

describe("oauth redirect URI validation", () => {
  it("supports exact matches and RFC 8252 loopback dynamic ports", () => {
    const registered = [
      "https://claude.ai/api/mcp/auth_callback",
      "http://127.0.0.1/callback",
      "http://localhost/callback",
    ];

    expect(
      isAllowedRedirectUri(registered, "https://claude.ai/api/mcp/auth_callback")
    ).toBe(true);
    expect(
      isAllowedRedirectUri(registered, "http://127.0.0.1:49152/callback")
    ).toBe(true);
    expect(
      isAllowedRedirectUri(registered, "http://localhost:8787/callback")
    ).toBe(true);

    // Reject mismatches, fragments, userinfo, and wrong hosts.
    expect(
      isAllowedRedirectUri(registered, "http://127.0.0.1:49152/other")
    ).toBe(false);
    expect(
      isAllowedRedirectUri(
        registered,
        "https://claude.ai/api/mcp/auth_callback#frag"
      )
    ).toBe(false);
    expect(
      isAllowedRedirectUri(
        registered,
        "https://user:pass@claude.ai/api/mcp/auth_callback"
      )
    ).toBe(false);
    expect(isAllowedRedirectUri(registered, "https://evil.example/cb")).toBe(
      false
    );
  });

  it("allows safe HTTPS and loopback DCR redirect URIs while blocking SSRF targets", () => {
    expect(
      isAllowedDcrRedirectUri("https://chatgpt.com/connector_platform_oauth_redirect")
    ).toBe(true);
    expect(isAllowedDcrRedirectUri("http://127.0.0.1:4567/callback")).toBe(true);

    expect(isAllowedDcrRedirectUri("http://evil.example/cb")).toBe(false);
    expect(isAllowedDcrRedirectUri("https://127.0.0.1/cb")).toBe(false);
    expect(isAllowedDcrRedirectUri("https://169.254.169.254/latest/meta-data")).toBe(
      false
    );
    expect(isAllowedDcrRedirectUri("https://10.0.0.1/cb")).toBe(false);
    expect(isAllowedDcrRedirectUri("https://[::ffff:7f00:1]/cb")).toBe(false);
    expect(isAllowedDcrRedirectUri("https://claude.ai/cb#frag")).toBe(false);
  });
});

describe("normalizeRequestedScopes", () => {
  it("filters unknown scopes and defaults to all scopes when empty", () => {
    expect(normalizeRequestedScopes(null)).toEqual([...OAUTH_SCOPES]);
    expect(normalizeRequestedScopes("")).toEqual([...OAUTH_SCOPES]);
    expect(
      normalizeRequestedScopes("inbox:read evil:admin mcp:tools inbox:read")
    ).toEqual(["inbox:read", "mcp:tools"]);
    expect(normalizeRequestedScopes("unknown:only")).toEqual([]);
  });
});

describe("workspace API key format & Meta returnTo sanitization", () => {
  it("validates ih_live_ + 48 lowercase hex chars", () => {
    const valid = `${WORKSPACE_API_KEY_PREFIX}${"a1b2c3d4".repeat(6)}`;
    expect(isWorkspaceApiKeyFormat(valid)).toBe(true);
    expect(isWorkspaceApiKeyFormat(`  ${valid}  `)).toBe(true);
    expect(isWorkspaceApiKeyFormat("ih_at_abcdef")).toBe(false);
    expect(isWorkspaceApiKeyFormat(`${WORKSPACE_API_KEY_PREFIX}SHORT`)).toBe(false);
    expect(
      isWorkspaceApiKeyFormat(`${WORKSPACE_API_KEY_PREFIX}${"A1B2C3D4".repeat(6)}`)
    ).toBe(false);
    expect(
      isWorkspaceApiKeyFormat(`${WORKSPACE_API_KEY_PREFIX}${"g1b2c3d4".repeat(6)}`)
    ).toBe(false);
  });

  it("allows only /dashboard/settings or /oauth/authorize and strips meta query flags", () => {
    expect(sanitizeMetaReturnTo(null)).toBe("/dashboard/settings");
    expect(sanitizeMetaReturnTo("")).toBe("/dashboard/settings");
    expect(
      sanitizeMetaReturnTo(
        "/oauth/authorize?client_id=inboxhog-cli&state=abc&meta_error=old&meta_connected=1#frag"
      )
    ).toBe("/oauth/authorize?client_id=inboxhog-cli&state=abc");
    expect(
      sanitizeMetaReturnTo("/dashboard/settings?meta_connected=1")
    ).toBe("/dashboard/settings");
    expect(
      sanitizeMetaReturnTo("/dashboard/accounts?meta_connected=1")
    ).toBe("/dashboard/accounts");
    expect(
      sanitizeMetaReturnTo("/dashboard?meta_connected=1")
    ).toBe("/dashboard");
    expect(
      sanitizeMetaReturnTo("/dashboard/schedule?meta_connected=1")
    ).toBe("/dashboard/schedule");

    // Reject open redirects, wrong routes, backslashes, control chars, oversize paths
    expect(sanitizeMetaReturnTo("https://evil.com/oauth/authorize")).toBe(
      "/dashboard/settings"
    );
    expect(sanitizeMetaReturnTo("//evil.com/oauth/authorize")).toBe(
      "/dashboard/settings"
    );
    expect(sanitizeMetaReturnTo("/\\evil.com")).toBe("/dashboard/settings");
    expect(sanitizeMetaReturnTo("/dashboard/billing")).toBe(
      "/dashboard/settings"
    );
    expect(sanitizeMetaReturnTo("/oauth/authorize\r\nSet-Cookie:x=1")).toBe(
      "/dashboard/settings"
    );
    expect(sanitizeMetaReturnTo(`/oauth/authorize?x=${"a".repeat(3100)}`)).toBe(
      "/dashboard/settings"
    );
    // Reject non-ASCII strings that expand past 2400 bytes after percent-encoding
    expect(sanitizeMetaReturnTo(`/oauth/authorize?state=${"é".repeat(450)}`)).toBe(
      "/dashboard/settings"
    );
  });

  it("preserves long OAuth 2.1 authorize URLs across sanitizeAuthNextPath and sanitizeMetaReturnTo", () => {
    const longState = "s".repeat(600);
    const oauthPath = `/oauth/authorize?client_id=ih_dcr_12345&redirect_uri=${encodeURIComponent(
      "https://claude.ai/api/mcp/auth_callback"
    )}&response_type=code&scope=mcp%3Atools+inbox%3Aread&state=${longState}&code_challenge=E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM&code_challenge_method=S256`;

    expect(oauthPath.length).toBeGreaterThan(750);
    expect(sanitizeAuthNextPath(oauthPath, "https://inboxhog.com")).toBe(oauthPath);
    expect(sanitizeMetaReturnTo(oauthPath)).toBe(oauthPath);

    // Reject open redirects, backslashes, control chars, and >2500-char paths
    expect(sanitizeAuthNextPath("https://evil.com/oauth/authorize", "https://inboxhog.com")).toBe("/dashboard");
    expect(sanitizeAuthNextPath("//evil.com/oauth/authorize", "https://inboxhog.com")).toBe("/dashboard");
    expect(sanitizeAuthNextPath("/\\evil.com", "https://inboxhog.com")).toBe("/dashboard");
    expect(sanitizeAuthNextPath("/oauth/authorize\r\nX:1", "https://inboxhog.com")).toBe("/dashboard");
    expect(sanitizeAuthNextPath(`/oauth/authorize?x=${"a".repeat(2501)}`, "https://inboxhog.com")).toBe("/dashboard");
  });

  it("detects friendly OAuth origin labels", () => {
    expect(
      detectOAuthOriginLabel("/oauth/authorize?client_id=ih_dcr_1&redirect_uri=https%3A%2F%2Fclaude.ai%2Fapi%2Fmcp%2Fauth_callback")
    ).toBe("Claude");
    expect(
      detectOAuthOriginLabel("/oauth/authorize?client_id=ih_dcr_2&redirect_uri=https%3A%2F%2Fchatgpt.com%2Fconnector_platform_oauth_redirect")
    ).toBe("ChatGPT");
    expect(
      detectOAuthOriginLabel("/oauth/authorize?client_id=inboxhog-cli&redirect_uri=http%3A%2F%2F127.0.0.1%3A51234%2Fcallback")
    ).toBe("InboxHog CLI");
    expect(
      detectOAuthOriginLabel("/oauth/authorize?client_id=ih_dcr_3&redirect_uri=http%3A%2F%2F127.0.0.1%3A51234%2Fcallback")
    ).toBe("your local agent");
    expect(detectOAuthOriginLabel("/dashboard")).toBeNull();
  });
});
