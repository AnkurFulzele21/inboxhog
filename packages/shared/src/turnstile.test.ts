import { describe, expect, it } from "vitest";
import {
  evaluateTurnstileResponse,
  isValidTurnstileToken,
  resolveTurnstileHostnames,
} from "./turnstile.js";

describe("turnstile helpers", () => {
  it("validates token shape and length", () => {
    expect(isValidTurnstileToken("0.abc.def")).toBe(true);
    expect(isValidTurnstileToken("")).toBe(false);
    expect(isValidTurnstileToken("   ")).toBe(false);
    expect(isValidTurnstileToken(null)).toBe(false);
    expect(isValidTurnstileToken("a".repeat(2049))).toBe(false);
  });

  it("derives hostname from canonicalOrigin when env is empty", () => {
    const hosts = resolveTurnstileHostnames({
      canonicalOrigin: "https://inboxhog.com",
      nodeEnv: "production",
    });
    expect(Array.from(hosts)).toEqual(["inboxhog.com"]);
  });

  it("strips localhost in production when canonicalOrigin is non-local", () => {
    const hosts = resolveTurnstileHostnames({
      envHostnames: "inboxhog.com, localhost, 127.0.0.1",
      canonicalOrigin: "https://inboxhog.com",
      nodeEnv: "production",
    });
    expect(Array.from(hosts)).toEqual(["inboxhog.com"]);
  });

  it("keeps localhost when canonicalOrigin is localhost", () => {
    const hosts = resolveTurnstileHostnames({
      envHostnames: "inboxhog.com, localhost",
      canonicalOrigin: "http://localhost:3005",
      nodeEnv: "production",
    });
    expect(hosts.has("localhost")).toBe(true);
    expect(hosts.has("inboxhog.com")).toBe(true);
  });

  it("evaluates siteverify response strictly", () => {
    const hosts = new Set(["inboxhog.com"]);

    expect(
      evaluateTurnstileResponse({
        result: { success: true, action: "auth", hostname: "inboxhog.com" },
        expectedAction: "auth",
        expectedHostnames: hosts,
      })
    ).toEqual({ ok: true });

    expect(
      evaluateTurnstileResponse({
        result: { success: true, action: "other", hostname: "inboxhog.com" },
        expectedAction: "auth",
        expectedHostnames: hosts,
      }).ok
    ).toBe(false);

    expect(
      evaluateTurnstileResponse({
        result: { success: true, action: "auth", hostname: "evil.example" },
        expectedAction: "auth",
        expectedHostnames: hosts,
      }).ok
    ).toBe(false);

    expect(
      evaluateTurnstileResponse({
        result: { success: false, action: "auth", hostname: "inboxhog.com" },
        expectedAction: "auth",
        expectedHostnames: hosts,
      }).ok
    ).toBe(false);

    expect(
      evaluateTurnstileResponse({
        result: null,
        expectedAction: "auth",
        expectedHostnames: hosts,
      }).ok
    ).toBe(false);

    expect(
      evaluateTurnstileResponse({
        result: { success: true, action: "auth", hostname: "inboxhog.com" },
        expectedAction: "auth",
        expectedHostnames: new Set(),
      }).ok
    ).toBe(false);

    expect(
      evaluateTurnstileResponse({
        result: { success: true, action: "auth" },
        expectedAction: "auth",
        expectedHostnames: hosts,
      }).ok
    ).toBe(false);

    const ipv6Hosts = resolveTurnstileHostnames({
      envHostnames: "inboxhog.com, ::1, [::1]",
      canonicalOrigin: "https://inboxhog.com",
      nodeEnv: "production",
    });
    expect(Array.from(ipv6Hosts)).toEqual(["inboxhog.com"]);
  });
});
