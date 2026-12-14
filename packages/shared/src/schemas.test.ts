import { describe, expect, it } from "vitest";
import { PlaybookInputSchema, validateApprovedLinks } from "./schemas.js";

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
});
