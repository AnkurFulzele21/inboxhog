import type { NormalizedMetaEvent } from "./meta-webhook.js";
import type { SafetyMode, TargetScope, TriggerType } from "./schemas.js";

export interface MatchablePlaybook {
  id: string;
  triggerType: TriggerType;
  triggerKeywords: string[];
  publicReplyTemplates: string[];
  openingDmTemplate: string;
  safetyMode: SafetyMode;
  isActive: boolean;
  targetScope?: TargetScope;
  targetMediaId?: string | null;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesKeyword(text: string, keywords: ReadonlyArray<string>): boolean {
  const normalizedText = text.toLowerCase();
  for (const rawKeyword of keywords) {
    const keyword = rawKeyword.trim().toLowerCase();
    if (!keyword) continue;

    // ASCII word/phrase keywords use boundary checks so "ai" doesn't match "wait".
    if (/^[a-z0-9][a-z0-9\s\-_]*[a-z0-9]$|^[a-z0-9]$/i.test(keyword)) {
      const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(keyword)}(?:$|[^a-z0-9])`, "i");
      if (pattern.test(normalizedText)) return true;
    } else if (normalizedText.includes(keyword)) {
      return true;
    }
  }
  return false;
}

function isPlaybookCompatible(
  playbook: MatchablePlaybook,
  event: NormalizedMetaEvent
): boolean {
  if (!playbook.isActive) return false;
  switch (event.eventType) {
    case "comment":
      if (playbook.targetScope === "next_post") {
        // Pending next_post Playbooks do not match existing Reels until bound on publish.
        return false;
      }
      if (playbook.targetScope === "specific_post") {
        if (!playbook.targetMediaId || !event.mediaId || playbook.targetMediaId !== event.mediaId) {
          return false;
        }
      }
      if (playbook.triggerType === "any_comment") return true;
      if (playbook.triggerType === "keyword") {
        return matchesKeyword(event.text, playbook.triggerKeywords);
      }
      return false;
    case "story_reply":
      if (playbook.triggerType !== "story_reply") return false;
      return playbook.triggerKeywords.length === 0
        ? true
        : matchesKeyword(event.text, playbook.triggerKeywords);
    case "dm_inbound":
      if (playbook.triggerType !== "dm_inbound") return false;
      return playbook.triggerKeywords.length === 0
        ? true
        : matchesKeyword(event.text, playbook.triggerKeywords);
    case "dm_echo":
      return false;
  }
}

/**
 * Selects the highest-priority active Playbook for a normalized Meta event.
 * Never matches echo events or inactive Playbooks.
 */
export function matchPlaybook(
  event: NormalizedMetaEvent,
  playbooks: ReadonlyArray<MatchablePlaybook>,
  boundPlaybookId?: string | null
): MatchablePlaybook | null {
  if (event.isEcho || event.eventType === "dm_echo") return null;

  const active = playbooks.filter((p) => p.isActive);
  if (active.length === 0) return null;

  // 1. Direct Playbook binding from scheduled_posts.external_media_id
  if (boundPlaybookId) {
    const bound = active.find((p) => p.id === boundPlaybookId);
    if (bound && isPlaybookCompatible(bound, event)) {
      return bound;
    }
  }

  // 2. Event-type priority matching
  if (event.eventType === "comment") {
    const specificKeyword = active.find(
      (p) =>
        p.targetScope === "specific_post" &&
        p.triggerType === "keyword" &&
        isPlaybookCompatible(p, event)
    );
    if (specificKeyword) return specificKeyword;

    const specificAny = active.find(
      (p) =>
        p.targetScope === "specific_post" &&
        p.triggerType === "any_comment" &&
        isPlaybookCompatible(p, event)
    );
    if (specificAny) return specificAny;

    const keywordMatch = active.find(
      (p) => p.triggerType === "keyword" && isPlaybookCompatible(p, event)
    );
    if (keywordMatch) return keywordMatch;

    return (
      active.find(
        (p) => p.triggerType === "any_comment" && isPlaybookCompatible(p, event)
      ) ?? null
    );
  }

  if (event.eventType === "story_reply") {
    const specificMatch = active.find(
      (p) =>
        p.triggerType === "story_reply" &&
        p.triggerKeywords.length > 0 &&
        matchesKeyword(event.text, p.triggerKeywords)
    );
    if (specificMatch) return specificMatch;

    return (
      active.find(
        (p) => p.triggerType === "story_reply" && p.triggerKeywords.length === 0
      ) ?? null
    );
  }

  if (event.eventType === "dm_inbound") {
    const specificMatch = active.find(
      (p) =>
        p.triggerType === "dm_inbound" &&
        p.triggerKeywords.length > 0 &&
        matchesKeyword(event.text, p.triggerKeywords)
    );
    if (specificMatch) return specificMatch;

    return (
      active.find(
        (p) => p.triggerType === "dm_inbound" && p.triggerKeywords.length === 0
      ) ?? null
    );
  }

  return null;
}

/**
 * Safely substitutes `{{handle}}` and `{{username}}` tokens in reply/DM templates.
 */
export function renderPlaybookTemplate(
  template: string,
  vars: { handle?: string }
): string {
  const cleanHandle = (vars.handle ?? "").replace(/^@+/, "").trim() || "there";
  return template
    .replace(/\{\{\s*handle\s*\}\}/gi, `@${cleanHandle}`)
    .replace(/\{\{\s*username\s*\}\}/gi, cleanHandle);
}
