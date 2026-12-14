import { z } from "zod";

export const SocialChannelSchema = z.enum([
  "instagram",
  "whatsapp",
  "messenger",
  "telegram",
]);
export type SocialChannel = z.infer<typeof SocialChannelSchema>;

export const SafetyModeSchema = z.enum(["auto_send", "draft_approve"]);
export type SafetyMode = z.infer<typeof SafetyModeSchema>;

export const LeadIntentSchema = z.enum(["hot", "warm", "cold"]);
export type LeadIntent = z.infer<typeof LeadIntentSchema>;

export const TriggerTypeSchema = z.enum([
  "keyword",
  "any_comment",
  "story_reply",
  "dm_inbound",
]);
export type TriggerType = z.infer<typeof TriggerTypeSchema>;

export const ApprovedLinkSchema = z.object({
  label: z.string().trim().min(1).max(80),
  url: z.string().url(),
});
export type ApprovedLink = z.infer<typeof ApprovedLinkSchema>;

export const PlaybookInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  socialAccountId: z.string().uuid(),
  triggerType: TriggerTypeSchema,
  triggerKeywords: z.array(z.string().trim().min(1).max(40)).max(25).default([]),
  publicReplyTemplates: z
    .array(z.string().trim().min(1).max(200))
    .min(1)
    .max(10),
  openingDmTemplate: z.string().trim().min(1).max(900),
  aiCloserGoal: z.string().trim().min(5).max(1000),
  approvedLinks: z.array(ApprovedLinkSchema).max(10).default([]),
  safetyMode: SafetyModeSchema.default("draft_approve"),
});
export type PlaybookInput = z.infer<typeof PlaybookInputSchema>;

export const AiCloserOutputSchema = z.object({
  replyText: z.string().trim().min(1).max(500),
  extractedEmail: z.string().email().nullable(),
  extractedName: z.string().trim().min(1).max(120).nullable(),
  intent: LeadIntentSchema,
  shouldPauseForHuman: z.boolean(),
});
export type AiCloserOutput = z.infer<typeof AiCloserOutputSchema>;

function normalizeUrl(raw: string): string {
  const cleaned = raw.replace(/[),.!?;:'"]+$/g, "");
  try {
    const parsed = new URL(cleaned);
    const pathname =
      parsed.pathname.length > 1
        ? parsed.pathname.replace(/\/+$/, "")
        : parsed.pathname;
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return cleaned.toLowerCase();
  }
}

/**
 * Anti-hallucination guardrail: checks every HTTP(S) URL in an AI-drafted DM
 * and blocks any URL that is not explicitly present in the Playbook's whitelist.
 */
export function validateApprovedLinks(
  text: string,
  approvedLinks: ReadonlyArray<{ label: string; url: string }>
): { ok: boolean; unauthorizedUrls: string[] } {
  const matches = text.match(/https?:\/\/[^\s<>"']+/gi) ?? [];
  if (matches.length === 0) {
    return { ok: true, unauthorizedUrls: [] };
  }

  const allowedSet = new Set(approvedLinks.map((item) => normalizeUrl(item.url)));
  const unauthorizedUrls: string[] = [];

  for (const rawUrl of matches) {
    const normalized = normalizeUrl(rawUrl);
    if (!allowedSet.has(normalized)) {
      unauthorizedUrls.push(rawUrl.replace(/[),.!?;:'"]+$/g, ""));
    }
  }

  return {
    ok: unauthorizedUrls.length === 0,
    unauthorizedUrls,
  };
}
