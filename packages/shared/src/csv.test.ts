import { describe, expect, it } from "vitest";
import { leadsToCsv, sanitizeCsvCell } from "./csv.js";

describe("csv sanitization", () => {
  it("neutralizes Excel and Google Sheets formula injection prefixes", () => {
    expect(sanitizeCsvCell("=CMD|' /C calc'!A0")).toBe("'=CMD|' /C calc'!A0");
    expect(sanitizeCsvCell("+1+1")).toBe("'+1+1");
    expect(sanitizeCsvCell("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvCell("@SUM(1,2)")).toBe("\"'@SUM(1,2)\"");
    expect(sanitizeCsvCell("  =HYPERLINK(\"https://evil.example\")")).toBe(
      "\"'  =HYPERLINK(\"\"https://evil.example\"\")\""
    );
  });

  it("handles quotes, commas, newlines, and null values cleanly", () => {
    expect(sanitizeCsvCell(null)).toBe("");
    expect(sanitizeCsvCell('Hello, "world"')).toBe('"Hello, ""world"""');
    expect(sanitizeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("serializes leads safely", () => {
    const csv = leadsToCsv([
      {
        ig_handle: "sarah",
        full_name: "Sarah, Dev",
        email: "sarah@example.com",
        intent: "hot",
        notes: "=1+1",
        source_post_id: null,
        created_at: "2026-12-23T00:00:00Z",
      },
    ]);
    expect(csv).toBe(
      'ig_handle,full_name,email,intent,notes,source_post_id,created_at\r\nsarah,"Sarah, Dev",sarah@example.com,hot,\'=1+1,,2026-12-23T00:00:00Z'
    );
  });
});
