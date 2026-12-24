export interface NormalizedMetaEvent {
  channel: "instagram";
  externalEventId: string;
  eventType: "comment" | "story_reply" | "dm_inbound" | "dm_echo";
  igAccountId: string;
  participantId: string;
  participantHandle: string;
  text: string;
  commentId: string | null;
  mediaId: string | null;
  externalMessageId: string | null;
  postbackPayload?: string | null;
  appId?: string | null;
  isEcho: boolean;
  timestamp: number;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string {
  if (typeof value === "string") return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

const META_ESCAPE_MAP: Record<string, string> = {
  A: "Z",
  B: "+",
  C: "/",
  D: "=",
};

/**
 * Canonicalizes Meta Graph API Instagram DM message IDs so `new_ig_dm_item:1:IGMessageID:...`
 * (returned by `POST /messages`) matches `ig_dm_item:1:IGMessageID:...` (delivered in `dm_echo`).
 */
export function normalizeMetaMessageId(mid: string | null | undefined): string {
  const trimmed = (mid ?? "").trim();
  if (!trimmed) return "";

  if (/^[A-Za-z0-9+/=_-]{24,}$/.test(trimmed)) {
    try {
      const unescaped = trimmed
        .replace(
          /Z([A-D])/g,
          (_, code: string) => META_ESCAPE_MAP[code] ?? code
        )
        .replace(/-/g, "+")
        .replace(/_/g, "/");
      const padded =
        unescaped.length % 4 === 0
          ? unescaped
          : unescaped + "=".repeat(4 - (unescaped.length % 4));
      const decoded = globalThis.atob(padded).replace(/\0+$/g, "");
      const markerIdx = decoded.indexOf("IGMessageID:");
      if (markerIdx !== -1) {
        return decoded.slice(markerIdx);
      }
      const segments = decoded.match(/\d{12,}/g);
      if (segments && segments.length >= 2) {
        return segments.slice(-2).join(":");
      }
    } catch {
      // Not a valid Meta Base64 cursor; fall back to raw trimmed ID.
    }
  }

  return trimmed;
}

/**
 * Normalizes Instagram Graph API webhook payloads (`comments`, `messages`,
 * `story_reply`, `dm_echo`, and `messaging_postbacks`) into a strict flat list.
 * Malformed entries are skipped safely without throwing.
 */
export function parseMetaWebhookPayload(payload: unknown): NormalizedMetaEvent[] {
  const root = asRecord(payload);
  if (!root || root.object !== "instagram" || !Array.isArray(root.entry)) {
    return [];
  }

  const events: NormalizedMetaEvent[] = [];

  for (const rawEntry of root.entry) {
    const entry = asRecord(rawEntry);
    if (!entry) continue;

    const igAccountId = asString(entry.id).trim();
    if (!igAccountId) continue;
    const entryTime =
      typeof entry.time === "number" && Number.isFinite(entry.time)
        ? entry.time
        : Date.now();

    // 1. Comment changes (`entry.changes`)
    if (Array.isArray(entry.changes)) {
      for (const rawChange of entry.changes) {
        const change = asRecord(rawChange);
        if (!change || change.field !== "comments") continue;
        const value = asRecord(change.value);
        if (!value) continue;

        const commentId = asString(value.id).trim();
        if (!commentId) continue;

        const from = asRecord(value.from);
        const participantId = asString(from?.id).trim();
        if (!participantId) continue;

        const participantHandle = asString(from?.username).trim() || participantId;
        const media = asRecord(value.media);
        const mediaId = asString(media?.id).trim() || null;
        const text = asString(value.text);
        const isEcho = participantId === igAccountId;

        events.push({
          channel: "instagram",
          externalEventId: `comment:${commentId}`,
          eventType: "comment",
          igAccountId,
          participantId,
          participantHandle,
          text,
          commentId,
          mediaId,
          externalMessageId: null,
          appId: null,
          isEcho,
          timestamp: entryTime,
        });
      }
    }

    // 2. Direct messages, story replies, echoes & postbacks (`entry.messaging`)
    if (Array.isArray(entry.messaging)) {
      for (const rawItem of entry.messaging) {
        const item = asRecord(rawItem);
        if (!item) continue;

        const sender = asRecord(item.sender);
        const recipient = asRecord(item.recipient);
        const itemTimestamp =
          typeof item.timestamp === "number" && Number.isFinite(item.timestamp)
            ? item.timestamp
            : entryTime;

        const message = asRecord(item.message);
        if (message) {
          const mid = asString(message.mid).trim();
          if (!mid) continue;

          const isEcho = Boolean(message.is_echo);
          const replyTo = asRecord(message.reply_to);
          const story = asRecord(replyTo?.story);
          const isStoryReply = Boolean(story);
          const eventType: NormalizedMetaEvent["eventType"] = isEcho
            ? "dm_echo"
            : isStoryReply
              ? "story_reply"
              : "dm_inbound";

          const participantId = asString(
            isEcho ? recipient?.id : sender?.id
          ).trim();
          if (!participantId) continue;

          const mediaId = asString(story?.id).trim() || null;
          const text = asString(message.text);
          const appId = asString(message.app_id).trim() || null;

          events.push({
            channel: "instagram",
            externalEventId: `msg:${mid}`,
            eventType,
            igAccountId,
            participantId,
            participantHandle: participantId,
            text,
            commentId: null,
            mediaId,
            externalMessageId: mid,
            appId,
            isEcho,
            timestamp: itemTimestamp,
          });
          continue;
        }

        const postback = asRecord(item.postback);
        if (postback) {
          const participantId = asString(sender?.id).trim();
          if (!participantId) continue;

          const postbackMid = asString(postback.mid).trim();
          const postbackPayload = asString(postback.payload).trim() || null;
          const fallbackSuffix = (postbackPayload || asString(postback.title).trim()).slice(0, 32);
          const fallbackId = `${igAccountId}:${participantId}:${itemTimestamp}:${fallbackSuffix}`;
          const text =
            asString(postback.title).trim() || postbackPayload || "";

          events.push({
            channel: "instagram",
            externalEventId: `postback:${postbackMid || fallbackId}`,
            eventType: "dm_inbound",
            igAccountId,
            participantId,
            participantHandle: participantId,
            text,
            commentId: null,
            mediaId: null,
            externalMessageId: postbackMid || null,
            postbackPayload,
            appId: null,
            isEcho: participantId === igAccountId,
            timestamp: itemTimestamp,
          });
        }
      }
    }
  }

  return events;
}
