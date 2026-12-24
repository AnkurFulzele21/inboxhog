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

export const ReelPublishOptionsSchema = z.object({
  shareToFeed: z.boolean().default(true),
  thumbOffsetMs: z.number().int().min(0).max(3_600_000).optional(),
  audioName: z.string().trim().max(80).optional(),
  collaborators: z
    .array(
      z
        .string()
        .trim()
        .transform((s) => s.replace(/^@+/, ""))
        .pipe(z.string().regex(/^[a-zA-Z0-9._]{1,30}$/))
    )
    .max(3)
    .transform((items) => {
      const seen = new Set<string>();
      const out: string[] = [];
      for (const item of items) {
        const key = item.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          out.push(item);
        }
      }
      return out;
    })
    .default([]),
  coverObjectKey: z.string().trim().min(10).max(300).optional(),
});
export type ReelPublishOptions = z.infer<typeof ReelPublishOptionsSchema>;

export const TriggerTypeSchema = z.enum([
  "keyword",
  "any_comment",
  "story_reply",
  "dm_inbound",
]);
export type TriggerType = z.infer<typeof TriggerTypeSchema>;

export const TargetScopeSchema = z.enum([
  "any_post",
  "specific_post",
  "next_post",
]);
export type TargetScope = z.infer<typeof TargetScopeSchema>;

export const ApprovedLinkSchema = z.object({
  label: z.string().trim().min(1).max(80),
  url: z
    .string()
    .max(2048)
    .url()
    .refine((value) => {
      try {
        const parsed = new URL(value);
        if (parsed.username || parsed.password) return false;
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    }, "Only HTTP(S) URLs without userinfo are allowed."),
});
export type ApprovedLink = z.infer<typeof ApprovedLinkSchema>;

export const DmCtaButtonSchema = z.object({
  label: z.string().trim().min(1).max(20),
  url: z
    .string()
    .max(2048)
    .url()
    .refine((value) => {
      try {
        const parsed = new URL(value);
        if (parsed.username || parsed.password) return false;
        return parsed.protocol === "https:" || parsed.protocol === "http:";
      } catch {
        return false;
      }
    }, "Only HTTP(S) URLs without userinfo are allowed."),
});
export type DmCtaButton = z.infer<typeof DmCtaButtonSchema>;

export const AutomationFlowStepSchema = z.discriminatedUnion("type", [
  z.object({
    id: z.string().trim().min(1).max(64),
    type: z.literal("button_prompt"),
    message: z.string().trim().min(1).max(640),
    buttonLabel: z.string().trim().min(1).max(20).default("Send me the access"),
  }),
  z.object({
    id: z.string().trim().min(1).max(64),
    type: z.literal("follow_gate"),
    message: z.string().trim().min(1).max(500),
    visitLabel: z.string().trim().min(1).max(20).default("Visit Profile"),
    confirmLabel: z.string().trim().min(1).max(20).default("I'm following"),
    notFollowingMessage: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .default(
        "Oops! Looks like you haven't followed me yet. Tap Visit Profile, hit Follow, then tap I'm following below."
      ),
  }),
  z.object({
    id: z.string().trim().min(1).max(64),
    type: z.literal("link_delivery"),
    message: z.string().trim().min(1).max(640),
    buttons: z.array(DmCtaButtonSchema).min(1).max(3),
  }),
  z.object({
    id: z.string().trim().min(1).max(64),
    type: z.literal("ask_question"),
    message: z.string().trim().min(1).max(640),
    buttonLabel: z.string().trim().min(1).max(20).optional(),
  }),
]);
export type AutomationFlowStep = z.infer<typeof AutomationFlowStepSchema>;

export const AutomationFlowConfigSchema = z
  .object({
    ctaButtons: z.array(DmCtaButtonSchema).max(3).default([]),
    confirmBeforeLink: z.boolean().default(false),
    confirmButtonLabel: z.string().trim().min(1).max(20).default("Send me the guide"),
    followGateVisitLabel: z.string().trim().min(1).max(20).default("Visit Profile"),
    followGateConfirmLabel: z.string().trim().min(1).max(20).default("I'm following"),
    followGateNotFollowingMessage: z
      .string()
      .trim()
      .min(1)
      .max(500)
      .default(
        "Looks like you're not following yet! Tap Visit Profile, hit Follow, then tap I'm following to unlock your link."
      ),
    rewardDmMessage: z.string().trim().max(900).optional(),
    steps: z.array(AutomationFlowStepSchema).max(6).optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.steps) return;
    const seen = new Set<string>();
    for (let i = 0; i < data.steps.length; i++) {
      const id = data.steps[i].id;
      if (seen.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["steps", i, "id"],
          message: "Flow step IDs must be unique.",
        });
      }
      seen.add(id);
    }
  });
export type AutomationFlowConfig = z.infer<typeof AutomationFlowConfigSchema>;

export const PlaybookInputSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    socialAccountId: z.string().uuid(),
    triggerType: TriggerTypeSchema,
    triggerKeywords: z.array(z.string().trim().min(1).max(40)).max(25).default([]),
    publicReplyTemplates: z
      .array(z.string().trim().min(1).max(200))
      .max(10),
    openingDmTemplate: z.string().trim().min(1).max(900),
    aiCloserGoal: z.string().trim().min(5).max(1000),
    approvedLinks: z.array(ApprovedLinkSchema).max(10).default([]),
    safetyMode: SafetyModeSchema.default("draft_approve"),
    folderId: z.string().uuid().nullable().optional(),
    targetScope: TargetScopeSchema.default("any_post"),
    targetMediaId: z.string().trim().max(120).nullable().optional(),
    followGateEnabled: z.boolean().default(false),
    followGateMessage: z.string().trim().max(500).nullable().optional(),
    flowConfig: AutomationFlowConfigSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.triggerType === "keyword" && data.triggerKeywords.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["triggerKeywords"],
        message: "At least one keyword is required when triggerType is 'keyword'.",
      });
    }
    if (
      data.targetScope === "specific_post" &&
      !data.targetMediaId?.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["targetMediaId"],
        message:
          "Instagram Media ID is required when targeting a specific Reel or post.",
      });
    }
  });
export type PlaybookInput = z.infer<typeof PlaybookInputSchema>;

const emptyStringToNull = (val: unknown) =>
  typeof val === "string" && !val.trim() ? null : val;

export const AiCloserOutputSchema = z.object({
  replyText: z.string().trim().min(1).max(500),
  extractedEmail: z.preprocess(emptyStringToNull, z.string().email().nullable()),
  extractedName: z.preprocess(
    emptyStringToNull,
    z.string().trim().min(1).max(120).nullable()
  ),
  intent: LeadIntentSchema,
  shouldPauseForHuman: z.boolean(),
});
export type AiCloserOutput = z.infer<typeof AiCloserOutputSchema>;

function normalizeUrl(raw: string): string | null {
  const cleaned = raw.replace(/[),.!?;:'"]+$/g, "");
  try {
    const withScheme = cleaned.startsWith("//") ? `https:${cleaned}` : cleaned;
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    const pathname =
      parsed.pathname.length > 1
        ? parsed.pathname.replace(/\/+$/, "")
        : parsed.pathname;
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return null;
  }
}

/**
 * Anti-hallucination guardrail: checks every HTTP(S), protocol-relative (`//`),
 * and bare `www.` URL in an AI-drafted DM and blocks any URL that is invalid,
 * uses userinfo confusion (`@`), or is missing from the Playbook's whitelist.
 */
export function validateApprovedLinks(
  text: string,
  approvedLinks: ReadonlyArray<{ label: string; url: string }>
): { ok: boolean; unauthorizedUrls: string[] } {
  const urlMatches =
    text.match(/(?:https?:\/\/|(?<!:)\/\/|(?<!@)\bwww\.)[^\s<>"']+/gi) ?? [];
  if (urlMatches.length === 0) {
    return { ok: true, unauthorizedUrls: [] };
  }

  const allowedSet = new Set(
    approvedLinks
      .map((item) => normalizeUrl(item.url))
      .filter((u): u is string => u !== null)
  );
  const unauthorizedUrls: string[] = [];

  for (const rawUrl of urlMatches) {
    const cleaned = rawUrl.replace(/[),.!?;:'"]+$/g, "");
    const candidate = /^www\./i.test(cleaned) ? `https://${cleaned}` : cleaned;
    const normalized = normalizeUrl(candidate);
    if (!normalized || !allowedSet.has(normalized)) {
      unauthorizedUrls.push(cleaned);
    }
  }

  return {
    ok: unauthorizedUrls.length === 0,
    unauthorizedUrls,
  };
}
