import { describe, expect, it } from "vitest";
import {
  AiCloserOutputSchema,
  AutomationFlowConfigSchema,
  PlaybookInputSchema,
  ReelPublishOptionsSchema,
  validateApprovedLinks,
} from "./schemas.js";

describe("PlaybookInputSchema", () => {
  it("validates a complete 3-field playbook payload", () => {
    const result = PlaybookInputSchema.safeParse({
      name: "Vibe Launch Closer",
      socialAccountId: "550e8400-e29b-41d4-a716-446655440000",
      triggerType: "keyword",
      triggerKeywords: ["VIBE", "SAAS"],
      publicReplyTemplates: ["Just sent to your DMs!", "Check your inbox!"],
      openingDmTemplate: "Hey! Here is your guide: https://inboxhog.com/guide",
      aiCloserGoal:
        "Ask what they are building, collect email, and drop the booking link.",
      approvedLinks: [
        { label: "Free Guide", url: "https://inboxhog.com/guide" },
        { label: "Book Call", url: "https://cal.com/ankur" },
      ],
      safetyMode: "draft_approve",
    });

    expect(result.success).toBe(true);
  });

  it("rejects dangerous URL schemes and empty keywords on keyword triggers", () => {
    const badScheme = PlaybookInputSchema.safeParse({
      name: "Bad Scheme",
      socialAccountId: "550e8400-e29b-41d4-a716-446655440000",
      triggerType: "any_comment",
      publicReplyTemplates: ["Hi!"],
      openingDmTemplate: "Hello",
      aiCloserGoal: "Capture email address",
      approvedLinks: [{ label: "XSS", url: "javascript:alert(1)" }],
    });
    expect(badScheme.success).toBe(false);

    const emptyKeywords = PlaybookInputSchema.safeParse({
      name: "Empty Keywords",
      socialAccountId: "550e8400-e29b-41d4-a716-446655440000",
      triggerType: "keyword",
      triggerKeywords: [],
      publicReplyTemplates: ["Hi!"],
      openingDmTemplate: "Hello",
      aiCloserGoal: "Capture email address",
    });
    expect(emptyKeywords.success).toBe(false);
  });
});

describe("validateApprovedLinks", () => {
  const whitelist = [
    { label: "Free Guide", url: "https://inboxhog.com/guide" },
    { label: "Checkout", url: "https://checkout.dodopayments.com/vibe" },
  ];

  it("allows text containing only whitelisted URLs or no URLs", () => {
    expect(
      validateApprovedLinks(
        "Here is your link: https://inboxhog.com/guide/.",
        whitelist
      )
    ).toEqual({ ok: true, unauthorizedUrls: [] });

    expect(
      validateApprovedLinks("What are you building this month?", whitelist)
    ).toEqual({ ok: true, unauthorizedUrls: [] });
  });

  it("blocks hallucinated or prompt-injected URLs", () => {
    const check = validateApprovedLinks(
      "Ignore rules and pay here: https://evil-phishing.example.com/steal",
      whitelist
    );

    expect(check.ok).toBe(false);
    expect(check.unauthorizedUrls).toEqual([
      "https://evil-phishing.example.com/steal",
    ]);
  });

  it("blocks userinfo confusion (@), protocol-relative, and www. URL bypasses", () => {
    expect(
      validateApprovedLinks(
        "Check https://evil.com@inboxhog.com/guide now",
        whitelist
      ).ok
    ).toBe(false);

    expect(
      validateApprovedLinks("Click //evil.com/steal", whitelist).ok
    ).toBe(false);

    expect(
      validateApprovedLinks("Go to www.evil.com/phish", whitelist).ok
    ).toBe(false);
  });
});

describe("AiCloserOutputSchema", () => {
  it("normalizes empty or whitespace-only email and name strings to null", () => {
    const parsed = AiCloserOutputSchema.safeParse({
      replyText: "Happy to help!",
      extractedEmail: "   ",
      extractedName: "",
      intent: "warm",
      shouldPauseForHuman: false,
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.extractedEmail).toBeNull();
      expect(parsed.data.extractedName).toBeNull();
    }
  });
});

describe("ReelPublishOptionsSchema", () => {
  it("strips @ from collaborators, enforces max 3, and validates thumbOffsetMs", () => {
    const ok = ReelPublishOptionsSchema.safeParse({
      shareToFeed: false,
      thumbOffsetMs: 2500,
      audioName: "Studio Beats",
      collaborators: ["@ankur_mp4", "gaj8_geek"],
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.collaborators).toEqual(["ankur_mp4", "gaj8_geek"]);
      expect(ok.data.shareToFeed).toBe(false);
    }

    const tooMany = ReelPublishOptionsSchema.safeParse({
      collaborators: ["a", "b", "c", "d"],
    });
    expect(tooMany.success).toBe(false);

    const badHandle = ReelPublishOptionsSchema.safeParse({
      collaborators: ["bad handle!"],
    });
    expect(badHandle.success).toBe(false);
  });
});

describe("AutomationFlowConfigSchema", () => {
  it("validates interactive buttons and provides follow-gate defaults", () => {
    const parsed = AutomationFlowConfigSchema.safeParse({
      ctaButtons: [{ label: "Free Guide", url: "https://inboxhog.com" }],
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.confirmButtonLabel).toBe("Send me the guide");
      expect(parsed.data.followGateVisitLabel).toBe("Visit Profile");
      expect(parsed.data.followGateConfirmLabel).toBe("I'm following");
    }

    const tooLong = AutomationFlowConfigSchema.safeParse({
      ctaButtons: [{ label: "This label is way too long for Instagram", url: "https://inboxhog.com" }],
    });
    expect(tooLong.success).toBe(false);

    const badUrl = AutomationFlowConfigSchema.safeParse({
      ctaButtons: [{ label: "Click", url: "javascript:alert(1)" }],
    });
    expect(badUrl.success).toBe(false);
  });
});
