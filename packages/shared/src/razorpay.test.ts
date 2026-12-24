import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  isAllowedRazorpayRedirectUrl,
  mapRazorpaySubscriptionStatus,
  resolveRazorpayPlanFromPlanId,
  verifyRazorpayWebhookSignature,
} from "./razorpay.js";

describe("razorpay helpers", () => {
  it("verifies valid HMAC-SHA256 webhook signatures and rejects invalid ones", () => {
    const secret = "whsec_test_razorpay_123456";
    const rawBody = JSON.stringify({ event: "subscription.activated", payload: {} });
    const sig = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

    expect(verifyRazorpayWebhookSignature({ rawBody, signature: sig, webhookSecret: secret })).toBe(true);
    expect(verifyRazorpayWebhookSignature({ rawBody, signature: sig.toUpperCase(), webhookSecret: secret })).toBe(true);
    expect(verifyRazorpayWebhookSignature({ rawBody: rawBody + " ", signature: sig, webhookSecret: secret })).toBe(false);
    expect(verifyRazorpayWebhookSignature({ rawBody, signature: "not-hex", webhookSecret: secret })).toBe(false);
    expect(verifyRazorpayWebhookSignature({ rawBody, signature: null, webhookSecret: secret })).toBe(false);
    expect(verifyRazorpayWebhookSignature({ rawBody, signature: sig, webhookSecret: "" })).toBe(false);
  });

  it("allows only strict HTTPS Razorpay hosted redirect hosts", () => {
    expect(isAllowedRazorpayRedirectUrl("https://rzp.io/i/abc123")).toBe(true);
    expect(isAllowedRazorpayRedirectUrl("https://subscriptions.razorpay.com/pay/1")).toBe(true);
    expect(isAllowedRazorpayRedirectUrl("https://pages.razorpay.com/pl_123")).toBe(true);
    expect(isAllowedRazorpayRedirectUrl("https://api.razorpay.com/v1/x")).toBe(false);
    expect(isAllowedRazorpayRedirectUrl("https://rzp.io:8443/i/abc123")).toBe(false);
    expect(isAllowedRazorpayRedirectUrl("http://rzp.io/i/abc123")).toBe(false);
    expect(isAllowedRazorpayRedirectUrl("https://evil.razorpay.com/phish")).toBe(false);
    expect(isAllowedRazorpayRedirectUrl("https://rzp.io.evil.com/x")).toBe(false);
    expect(isAllowedRazorpayRedirectUrl("https://user:pass@rzp.io/i/abc")).toBe(false);
  });

  it("maps Razorpay subscription statuses deterministically", () => {
    expect(mapRazorpaySubscriptionStatus("authenticated")).toBe("active");
    expect(mapRazorpaySubscriptionStatus("active")).toBe("active");
    expect(mapRazorpaySubscriptionStatus("created")).toBe("pending");
    expect(mapRazorpaySubscriptionStatus("pending")).toBe("on_hold");
    expect(mapRazorpaySubscriptionStatus("halted")).toBe("on_hold");
    expect(mapRazorpaySubscriptionStatus("paused")).toBe("paused");
    expect(mapRazorpaySubscriptionStatus("cancelled")).toBe("cancelled");
    expect(mapRazorpaySubscriptionStatus("completed")).toBe("expired");
    expect(mapRazorpaySubscriptionStatus("expired")).toBe("expired");
    expect(mapRazorpaySubscriptionStatus("unknown_state")).toBe("pending");
  });

  it("resolves plan tier strictly from env-mapped Razorpay plan IDs", () => {
    const envMap = { starter: "plan_s1", pro: "plan_p1", agency: "plan_a1" };
    expect(resolveRazorpayPlanFromPlanId("plan_s1", envMap)).toBe("starter");
    expect(resolveRazorpayPlanFromPlanId("plan_p1", envMap)).toBe("pro");
    expect(resolveRazorpayPlanFromPlanId("plan_a1", envMap)).toBe("agency");
    expect(resolveRazorpayPlanFromPlanId("plan_unknown", envMap)).toBeUndefined();
    expect(resolveRazorpayPlanFromPlanId("", envMap)).toBeUndefined();
  });
});
