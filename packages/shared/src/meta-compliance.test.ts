import { describe, expect, it } from "vitest";
import {
  classifyMetaError,
  computeComplianceDelaySeconds,
  detectConsentKeyword,
  META_MAX_DM_CHARS,
  parseMetaUsageHeaders,
  validateOutboundDmCompliance,
} from "./meta-compliance.js";

describe("detectConsentKeyword", () => {
  it("detects exact opt-out keywords with punctuation and mixed case", () => {
    expect(detectConsentKeyword("STOP")).toBe("opt_out");
    expect(detectConsentKeyword("  stop! ")).toBe("opt_out");
    expect(detectConsentKeyword("Unsubscribe.")).toBe("opt_out");
    expect(detectConsentKeyword("opt out")).toBe("opt_out");
    expect(detectConsentKeyword("STOP ALL")).toBe("opt_out");
    expect(detectConsentKeyword("opt-out")).toBe("opt_out");
    expect(detectConsentKeyword("remove me")).toBe("opt_out");
  });

  it("detects exact opt-in keywords", () => {
    expect(detectConsentKeyword("START")).toBe("opt_in");
    expect(detectConsentKeyword("resume!")).toBe("opt_in");
    expect(detectConsentKeyword("Unstop")).toBe("opt_in");
    expect(detectConsentKeyword("opt in")).toBe("opt_in");
  });

  it("does not falsely match conversational sentences", () => {
    expect(detectConsentKeyword("don't stop making videos!")).toBeNull();
    expect(detectConsentKeyword("how do I start?")).toBeNull();
    expect(detectConsentKeyword("Please send me the link")).toBeNull();
    expect(detectConsentKeyword("")).toBeNull();
    expect(detectConsentKeyword("stop ".repeat(10))).toBeNull();
  });

  it("strips smart quotes and zero-width characters", () => {
    expect(detectConsentKeyword("\u200B“STOP”\uFEFF")).toBe("opt_out");
    expect(detectConsentKeyword("‘start’")).toBe("opt_in");
  });
});

describe("parseMetaUsageHeaders", () => {
  it("parses x-app-usage and x-business-use-case-usage headers", () => {
    const headers = new Headers({
      "x-app-usage": JSON.stringify({
        call_count: 68,
        total_cputime: 42,
        total_time: 79,
      }),
      "x-business-use-case-usage": JSON.stringify({
        "17841400000": [
          {
            type: "instagram",
            call_count: 82,
            total_cputime: 20,
            total_time: 30,
            estimated_time_to_regain_access: 0,
          },
        ],
      }),
    });

    const telemetry = parseMetaUsageHeaders(headers);
    expect(telemetry.hasHeader).toBe(true);
    expect(telemetry.callCountPct).toBe(82);
    expect(telemetry.totalTimePct).toBe(79);
    expect(telemetry.maxUsagePct).toBe(82);
    expect(telemetry.shouldThrottle).toBe(true);
    expect(telemetry.shouldPause).toBe(false);
  });

  it("marks shouldPause when regain time > 0 or usage >= 95", () => {
    const telemetry = parseMetaUsageHeaders({
      "X-Business-Use-Case-Usage": JSON.stringify({
        "123": [{ call_count: 96, estimated_time_to_regain_access: 25 }],
      }),
    });
    expect(telemetry.shouldPause).toBe(true);
    expect(telemetry.estimatedRegainMinutes).toBe(25);
  });

  it("never throws on missing, oversized, boolean, or malformed headers", () => {
    const telemetry = parseMetaUsageHeaders({
      "x-app-usage": "{broken-json",
      "x-business-use-case-usage": "not json",
    });
    expect(telemetry.hasHeader).toBe(false);
    expect(telemetry.maxUsagePct).toBe(0);
    expect(telemetry.shouldThrottle).toBe(false);
    expect(telemetry.shouldPause).toBe(false);

    const bogusTypes = parseMetaUsageHeaders({
      "x-app-usage": JSON.stringify({ call_count: true, total_cputime: "" }),
    });
    expect(bogusTypes.hasHeader).toBe(false);

    const oversized = parseMetaUsageHeaders({
      "x-app-usage": " ".repeat(17_000) + JSON.stringify({ call_count: 99 }),
    });
    expect(oversized.hasHeader).toBe(false);
  });
});

describe("classifyMetaError", () => {
  it("trips circuit breaker and never retries policy blocks (368 / 2022)", () => {
    const res = classifyMetaError({ status: 400, code: 368 });
    expect(res.category).toBe("policy_block");
    expect(res.isRetryable).toBe(false);
    expect(res.tripCircuitBreaker).toBe(true);
    expect(res.cooldownMinutes).toBe(60);

    const res2 = classifyMetaError({ status: 400, code: 2022 });
    expect(res2.category).toBe("policy_block");
    expect(res2.isRetryable).toBe(false);
  });

  it("marks token errors as needsReconnect", () => {
    expect(classifyMetaError({ status: 401, code: 190 }).needsReconnect).toBe(
      true
    );
    expect(
      classifyMetaError({ status: 400, subcode: 463 }).category
    ).toBe("token_invalid");
  });

  it("classifies rate limits, closed windows, already replied, and 5xx", () => {
    expect(classifyMetaError({ status: 429 }).category).toBe("rate_limit");
    expect(classifyMetaError({ status: 400, code: 613 }).isRetryable).toBe(true);
    expect(
      classifyMetaError({ status: 400, code: 10, message: "outside allowed window" })
        .category
    ).toBe("window_closed");
    expect(
      classifyMetaError({ status: 400, subcode: 2534014 }).category
    ).toBe("already_replied");
    expect(classifyMetaError({ status: 503 }).isRetryable).toBe(true);
    expect(
      classifyMetaError({
        status: 400,
        code: 9007,
        message: "Media ID is not available",
      }).isRetryable
    ).toBe(true);
    expect(
      classifyMetaError({
        status: 400,
        subcode: 2207027,
        message: "The media is not ready for publishing",
      }).isRetryable
    ).toBe(true);
    expect(classifyMetaError({ status: 400, code: 100 }).category).toBe(
      "permanent"
    );
  });
});

describe("validateOutboundDmCompliance", () => {
  it("normalizes newlines and flags > 3 links", () => {
    const res = validateOutboundDmCompliance(
      "Hi!\r\n\r\n\r\n\r\n\r\nhttps://a.com https://b.com https://c.com https://d.com"
    );
    expect(res.ok).toBe(true);
    expect(res.sanitizedText).not.toContain("\r");
    expect(res.sanitizedText).not.toContain("\n\n\n\n");
    expect(res.linkCount).toBe(4);
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it("truncates long messages cleanly to <= 1000 chars", () => {
    const longText = "hello world ".repeat(120);
    const res = validateOutboundDmCompliance(longText);
    expect(res.truncated).toBe(true);
    expect(res.sanitizedText.length).toBeLessThanOrEqual(META_MAX_DM_CHARS);
    expect(res.sanitizedText.endsWith("…")).toBe(true);
  });

  it("does not split a UTF-16 surrogate pair when truncating", () => {
    const text = "a".repeat(998) + "🚀 extra words that push past one thousand chars";
    const res = validateOutboundDmCompliance(text);
    expect(res.truncated).toBe(true);
    expect(res.sanitizedText.endsWith("…")).toBe(true);
    const beforeEllipsis = res.sanitizedText.charCodeAt(res.sanitizedText.length - 2);
    expect(beforeEllipsis < 0xd800 || beforeEllipsis > 0xdbff).toBe(true);
  });

  it("marks empty string as not ok", () => {
    expect(validateOutboundDmCompliance("   \n  ").ok).toBe(false);
  });
});

describe("computeComplianceDelaySeconds", () => {
  it("applies event-based pacing and adaptive Meta usage backoff", () => {
    const fixed = (min: number) => min;
    expect(
      computeComplianceDelaySeconds({
        eventType: "dm_echo",
        metaUsagePct: 99,
        randomInt: fixed,
      })
    ).toBe(1);
    expect(
      computeComplianceDelaySeconds({
        eventType: "dm_inbound",
        metaUsagePct: 20,
        randomInt: fixed,
      })
    ).toBe(1);
    expect(
      computeComplianceDelaySeconds({
        eventType: "story_reply",
        metaUsagePct: 20,
        randomInt: fixed,
      })
    ).toBe(2);
    expect(
      computeComplianceDelaySeconds({
        eventType: "comment",
        metaUsagePct: 80,
        randomInt: fixed,
      })
    ).toBe(15);
    expect(
      computeComplianceDelaySeconds({
        eventType: "comment",
        metaUsagePct: 95,
        randomInt: fixed,
      })
    ).toBe(33);
  });
});
