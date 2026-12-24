import { describe, expect, it } from "vitest";
import {
  normalizeMetaMessageId,
  parseMetaWebhookPayload,
} from "./meta-webhook.js";

describe("parseMetaWebhookPayload", () => {
  it("ignores non-instagram objects and malformed payloads", () => {
    expect(parseMetaWebhookPayload(null)).toEqual([]);
    expect(parseMetaWebhookPayload({ object: "page", entry: [] })).toEqual([]);
    expect(parseMetaWebhookPayload({ object: "instagram", entry: "bad" })).toEqual([]);
  });

  it("parses comment changes including mediaId and self-comment detection", () => {
    const events = parseMetaWebhookPayload({
      object: "instagram",
      entry: [
        {
          id: "ig_owner_1",
          time: 1700000001,
          changes: [
            {
              field: "comments",
              value: {
                id: "c_101",
                text: "Send GUIDE please!",
                from: { id: "user_55", username: "sarah.builds" },
                media: { id: "media_99" },
              },
            },
            {
              field: "comments",
              value: {
                id: "c_102",
                text: "Thanks for watching!",
                from: { id: "ig_owner_1", username: "creator" },
                media: { id: "media_99" },
              },
            },
            {
              field: "mentions",
              value: { id: "ignored" },
            },
          ],
        },
      ],
    });

    expect(events).toHaveLength(2);
    expect(events[0]).toEqual({
      channel: "instagram",
      externalEventId: "comment:c_101",
      eventType: "comment",
      igAccountId: "ig_owner_1",
      participantId: "user_55",
      participantHandle: "sarah.builds",
      text: "Send GUIDE please!",
      commentId: "c_101",
      mediaId: "media_99",
      externalMessageId: null,
      appId: null,
      isEcho: false,
      timestamp: 1700000001,
    });
    expect(events[1].isEcho).toBe(true);
  });

  it("parses dm_inbound, story_reply, dm_echo, and postback events", () => {
    const events = parseMetaWebhookPayload({
      object: "instagram",
      entry: [
        {
          id: "ig_owner_1",
          messaging: [
            {
              sender: { id: "fan_1" },
              recipient: { id: "ig_owner_1" },
              timestamp: 100,
              message: { mid: "m_1", text: "Hello!" },
            },
            {
              sender: { id: "fan_2" },
              recipient: { id: "ig_owner_1" },
              timestamp: 101,
              message: {
                mid: "m_2",
                text: "GUIDE",
                reply_to: { story: { id: "story_77" } },
              },
            },
            {
              sender: { id: "ig_owner_1" },
              recipient: { id: "fan_1" },
              timestamp: 102,
              message: {
                mid: "m_3",
                text: "Replying manually",
                is_echo: true,
                app_id: "1477061157871830",
              },
            },
            {
              sender: { id: "fan_3" },
              recipient: { id: "ig_owner_1" },
              timestamp: 103,
              postback: { mid: "pb_1", payload: "GET_LINK", title: "Get Link" },
            },
          ],
        },
      ],
    });

    expect(events.map((e) => [e.externalEventId, e.eventType, e.participantId, e.isEcho])).toEqual([
      ["msg:m_1", "dm_inbound", "fan_1", false],
      ["msg:m_2", "story_reply", "fan_2", false],
      ["msg:m_3", "dm_echo", "fan_1", true],
      ["postback:pb_1", "dm_inbound", "fan_3", false],
    ]);
    expect(events[1].mediaId).toBe("story_77");
    expect(events[2].appId).toBe("1477061157871830");
    expect(events[3].text).toBe("Get Link");
    expect(events[3].postbackPayload).toBe("GET_LINK");
  });

  it("skips malformed entries without throwing", () => {
    const events = parseMetaWebhookPayload({
      object: "instagram",
      entry: [
        null,
        { id: "", changes: [] },
        {
          id: "ig_owner_1",
          changes: [{ field: "comments", value: { id: "missing_from" } }],
          messaging: [{ sender: { id: "fan_1" }, message: { text: "missing mid" } }],
        },
      ],
    });
    expect(events).toEqual([]);
  });
});

describe("normalizeMetaMessageId", () => {
  it("matches Meta new_ig_dm_item send IDs with ig_dm_item echo IDs", () => {
    const sentId =
      "bmV3X2lnX2RtX2l0ZAW06MTpJR01lc3NhZA2VJRDoxNzg0MTQzNTExMzMzOTIxOTozNDAyODIzNjY4NDE3MTAzMDEyNDQyNTkyMzQ4ODgzNTA4OTY3MjA6MzMxNjc5MDQ5OTExMzMzMDk2NDYyOTk4NTQyMDMyNTY4MzIZD";
    const echoId =
      "aWdfZAG1faXRlbToxOklHTWVzc2FnZAUlEOjE3ODQxNDM1MTEzMzM5MjE5OjM0MDI4MjM2Njg0MTcxMDMwMTI0NDI1OTIzNDg4ODM1MDg5NjcyMDozMzE2NzkwNDk5MTEzMzMwOTY0NjI5OTg1NDIwMzI1NjgzMgZDZD";
    const otherSentId =
      "bmV3X2lnX2RtX2l0ZAW06MTpJR01lc3NhZA2VJRDoxNzg0MTQzNTExMzMzOTIxOTozNDAyODIzNjY4NDE3MTAzMDEyNDQyNTkyMzQ4ODgzNTA4OTY3MjA6MzMxNjc5MDE4MDA1MjYzNDc0MTM2NjM2MjE2MTIzMDY0MzIZD";

    expect(normalizeMetaMessageId(sentId)).toBe(
      "IGMessageID:17841435113339219:340282366841710301244259234888350896720:33167904991133309646299854203256832"
    );
    expect(normalizeMetaMessageId(echoId)).toBe(normalizeMetaMessageId(sentId));
    expect(normalizeMetaMessageId(otherSentId)).not.toBe(
      normalizeMetaMessageId(sentId)
    );
    expect(normalizeMetaMessageId("plain_mid_123")).toBe("plain_mid_123");
    expect(normalizeMetaMessageId(null)).toBe("");

    // Unpadded base64url encoding of an IGMessageID cursor must not throw.
    const unpaddedUrlSafe = Buffer.from(
      "ig_dm_item:1:IGMessageID:111111111111111:222222222222222:333333333333333",
      "utf8"
    )
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
    expect(normalizeMetaMessageId(unpaddedUrlSafe)).toBe(
      "IGMessageID:111111111111111:222222222222222:333333333333333"
    );
  });
});
