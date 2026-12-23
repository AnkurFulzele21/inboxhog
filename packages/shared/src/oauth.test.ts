import { describe, expect, it } from "vitest";
import {
  OAUTH_SCOPES,
  computePkceS256Challenge,
  isAllowedDcrRedirectUri,
  isAllowedRedirectUri,
  normalizeRequestedScopes,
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
