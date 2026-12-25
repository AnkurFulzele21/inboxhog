import { describe, expect, it } from "vitest";
import {
  isPrivateOrReservedIp,
  isSafeOutboundWebhookUrl,
  signOutboundWebhookPayload,
} from "./outbound-webhook.js";

describe("outbound-webhook helpers", () => {
  it("produces deterministic Stripe-style HMAC signatures", () => {
    const a = signOutboundWebhookPayload('{"event":"lead.hot"}', "whsec_123", 1700000000);
    const b = signOutboundWebhookPayload('{"event":"lead.hot"}', "whsec_123", 1700000000);
    expect(a).toEqual(b);
    expect(a.header).toMatch(/^t=1700000000,v1=[0-9a-f]{64}$/);
  });

  it("blocks private, loopback, metadata, NAT64, multicast, and mapped IPv6 addresses", () => {
    for (const ip of [
      "127.0.0.1",
      "10.0.0.1",
      "172.16.0.5",
      "192.168.1.10",
      "169.254.169.254",
      "100.64.0.1",
      "192.0.0.1",
      "192.0.2.1",
      "192.88.99.1",
      "198.18.0.1",
      "198.51.100.1",
      "203.0.113.5",
      "::1",
      "fc00::1",
      "fe80::1",
      "ff02::1",
      "64:ff9b::127.0.0.1",
      "2002:7f00:0001::",
      "::ffff:127.0.0.1",
      "::ffff:7f00:1",
      "::ffff:169.254.169.254",
      "::ffff:a9fe:a9fe",
      "0:0:0:0:0:ffff:127.0.0.1",
      "0:0:0:0:0:ffff:7f00:1",
      "0:0:0:0:0:0:0:1",
      "2001:0:4136:e378:8000:63bf:3fff:fdd2",
      "fec0::1",
      "2001:db8::1",
    ]) {
      expect(isPrivateOrReservedIp(ip)).toBe(true);
    }
    expect(isPrivateOrReservedIp("93.184.216.34")).toBe(false);
    expect(isPrivateOrReservedIp("2606:2800:220:1:248:1893:25c8:1946")).toBe(false);
  });

  it("validates outbound webhook URLs against SSRF targets including IPv6 canonical forms", () => {
    expect(isSafeOutboundWebhookUrl("http://hooks.example.com/in")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://user:pass@hooks.example.com/in")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://localhost/hook")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://localhost./hook")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://service.internal/hook")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://169.254.169.254/latest/meta-data")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://[::1]/hook")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://[::ffff:127.0.0.1]/hook")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://[::ffff:169.254.169.254]/hook")).toBe(false);
    expect(isSafeOutboundWebhookUrl("https://hooks.zapier.com/hooks/catch/123")).toBe(true);
  });
});
