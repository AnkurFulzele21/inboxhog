import { describe, expect, it } from "vitest";
import type { NormalizedMetaEvent } from "./meta-webhook.js";
import { matchPlaybook, renderPlaybookTemplate, type MatchablePlaybook } from "./playbook-matcher.js";

function makeEvent(overrides: Partial<NormalizedMetaEvent>): NormalizedMetaEvent {
  return {
    channel: "instagram",
    externalEventId: "comment:1",
    eventType: "comment",
    igAccountId: "ig_1",
    participantId: "u_1",
    participantHandle: "ankur",
    text: "Send guide please",
    commentId: "1",
    mediaId: "m_1",
    externalMessageId: null,
    isEcho: false,
    timestamp: 1000,
    ...overrides,
  };
}

function makePlaybook(overrides: Partial<MatchablePlaybook>): MatchablePlaybook {
  return {
    id: "pb_default",
    triggerType: "any_comment",
    triggerKeywords: [],
    publicReplyTemplates: ["Sent!"],
    openingDmTemplate: "Hey {{handle}}",
    safetyMode: "draft_approve",
    isActive: true,
    ...overrides,
  };
}

describe("matchPlaybook", () => {
  it("never matches echo events or inactive playbooks", () => {
    const playbooks = [makePlaybook({ id: "p1", isActive: false })];
    expect(matchPlaybook(makeEvent({ isEcho: true }), [makePlaybook({})])).toBeNull();
    expect(matchPlaybook(makeEvent({ eventType: "dm_echo" }), [makePlaybook({})])).toBeNull();
    expect(matchPlaybook(makeEvent({}), playbooks)).toBeNull();
  });

  it("prioritizes boundPlaybookId from scheduled_posts when compatible", () => {
    const generic = makePlaybook({ id: "kw_gen", triggerType: "keyword", triggerKeywords: ["guide"] });
    const bound = makePlaybook({ id: "kw_bound", triggerType: "any_comment" });
    const matched = matchPlaybook(makeEvent({ text: "guide" }), [generic, bound], "kw_bound");
    expect(matched?.id).toBe("kw_bound");
  });

  it("prefers keyword playbook over any_comment and enforces word boundaries", () => {
    const anyPb = makePlaybook({ id: "any", triggerType: "any_comment" });
    const aiPb = makePlaybook({ id: "ai", triggerType: "keyword", triggerKeywords: ["ai"] });

    expect(matchPlaybook(makeEvent({ text: "wait for me" }), [anyPb, aiPb])?.id).toBe("any");
    expect(matchPlaybook(makeEvent({ text: "need AI workflow" }), [anyPb, aiPb])?.id).toBe("ai");
  });

  it("supports emoji keywords", () => {
    const firePb = makePlaybook({ id: "fire", triggerType: "keyword", triggerKeywords: ["🔥"] });
    expect(matchPlaybook(makeEvent({ text: "this is 🔥!" }), [firePb])?.id).toBe("fire");
  });

  it("matches story_reply and dm_inbound preferring keyword-specific over catch-all", () => {
    const storyAll = makePlaybook({ id: "s_all", triggerType: "story_reply" });
    const storyKw = makePlaybook({ id: "s_kw", triggerType: "story_reply", triggerKeywords: ["link"] });

    expect(
      matchPlaybook(makeEvent({ eventType: "story_reply", text: "send link" }), [storyAll, storyKw])?.id
    ).toBe("s_kw");
    expect(
      matchPlaybook(makeEvent({ eventType: "story_reply", text: "nice shot" }), [storyAll, storyKw])?.id
    ).toBe("s_all");

    const dmPb = makePlaybook({ id: "dm_kw", triggerType: "dm_inbound", triggerKeywords: ["pricing"] });
    expect(
      matchPlaybook(makeEvent({ eventType: "dm_inbound", text: "what is your pricing?" }), [dmPb])?.id
    ).toBe("dm_kw");
  });
});

describe("renderPlaybookTemplate", () => {
  it("substitutes handle and username safely", () => {
    expect(renderPlaybookTemplate("Hey {{handle}}, hi {{username}}!", { handle: "@ankur" })).toBe(
      "Hey @ankur, hi ankur!"
    );
    expect(renderPlaybookTemplate("Hey {{username}}!", {})).toBe("Hey there!");
  });
});
