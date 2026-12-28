import { NextRequest, NextResponse } from "next/server";
import { DODO_PLANS } from "@inboxhog/shared";
import { getActiveWorkspaceContext } from "@/lib/supabase/workspace";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { enforceRateLimit, rateLimitJsonResponse } from "@/lib/rate-limit";

/**
 * Escapes text for PDF literal string objects using Helvetica (WinAnsi).
 * Non-ASCII glyphs (e.g. ₹) are normalized cleanly so PDF viewers never render garbled bytes.
 */
function pdfText(input: string): string {
  const normalized = input
    .replace(/₹/g, "INR ")
    .replace(/–|—/g, "-")
    .replace(/·/g, "|")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return normalized
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = text.replace(/\r/g, "").trim();
  if (!clean) return [];
  const paragraphs = clean.split("\n");
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      if ((current + " " + words[i]).length <= maxChars) {
        current += " " + words[i];
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function formatDate(iso: string | null | undefined): string {
  if (!iso) return "N/A";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "N/A";
  return d.toISOString().slice(0, 10);
}

interface InvoicePdfData {
  reference: string;
  issuedAt: string;
  periodEnd: string | null;
  status: string;
  providerLabel: string;
  isDodo: boolean;
  planName: string;
  description: string;
  amountLabel: string;
  billedToName: string;
  billedToEmail: string;
  taxId: string;
  address: string;
  subscriptionId: string;
}

function buildInvoicePdf(inv: InvoicePdfData): Buffer {
  // A4 dimensions in points: 595 x 842
  const W = 595;
  const H = 842;
  const M = 48;
  const cmds: string[] = [];

  const text = (
    str: string,
    x: number,
    y: number,
    size: number,
    font: "F1" | "F2" = "F1",
    rgb = "0.043 0.051 0.071"
  ) => {
    cmds.push(`BT /${font} ${size} Tf ${rgb} rg 1 0 0 1 ${x} ${y} Tm (${pdfText(str)}) Tj ET`);
  };

  const textRight = (
    str: string,
    rightX: number,
    y: number,
    size: number,
    font: "F1" | "F2" = "F1",
    rgb = "0.043 0.051 0.071"
  ) => {
    const clean = str
      .replace(/₹/g, "INR ")
      .replace(/[^\x20-\x7E]/g, " ")
      .trim();
    const estWidth = clean.length * size * (font === "F2" ? 0.56 : 0.52);
    text(str, Math.max(M, Math.round(rightX - estWidth)), y, size, font, rgb);
  };

  const rectFill = (x: number, y: number, w: number, h: number, rgb: string) => {
    cmds.push(`${rgb} rg ${x} ${y} ${w} ${h} re f`);
  };

  const rectStroke = (x: number, y: number, w: number, h: number, rgb: string, lw = 0.75) => {
    cmds.push(`${rgb} RG ${lw} w ${x} ${y} ${w} ${h} re S`);
  };

  const line = (x1: number, y1: number, x2: number, y2: number, rgb = "0.88 0.90 0.94", lw = 0.75) => {
    cmds.push(`${rgb} RG ${lw} w ${x1} ${y1} m ${x2} ${y2} l S`);
  };

  const COBALT = "0.114 0.306 0.847"; // #1D4ED8
  const COBALT_SOFT = "0.937 0.965 1.000"; // #EFF6FF
  const INK = "0.043 0.051 0.071"; // #0B0D12
  const MUTED = "0.322 0.345 0.400"; // #525866
  const SUBTLE = "0.973 0.980 0.988"; // #F8FAFC
  const BORDER = "0.880 0.905 0.940";

  // Top accent bar
  rectFill(0, H - 10, W, 10, COBALT);

  // Header brand + invoice title
  text("InboxHog", M, H - 62, 22, "F2", COBALT);
  text("Instagram Reels, DMs & AI Agent Workspace", M, H - 80, 9.5, "F1", MUTED);

  textRight("RECEIPT / INVOICE", W - M, H - 60, 14, "F2", INK);
  textRight(inv.reference, W - M, H - 78, 10, "F2", MUTED);

  // Status pill
  rectFill(W - M - 74, H - 106, 74, 18, COBALT_SOFT);
  rectStroke(W - M - 74, H - 106, 74, 18, COBALT, 0.6);
  textRight(inv.status.toUpperCase(), W - M - 14, H - 100.5, 8.5, "F2", COBALT);

  line(M, H - 122, W - M, H - 122, BORDER, 1);

  // Metadata strip
  const metaY = H - 150;
  rectFill(M, metaY - 34, W - M * 2, 48, SUBTLE);
  rectStroke(M, metaY - 34, W - M * 2, 48, BORDER, 0.75);

  const cols = [M + 14, M + 150, M + 275, M + 388];
  text("RECEIPT ID", cols[0], metaY - 2, 7.5, "F2", MUTED);
  text(inv.reference, cols[0], metaY - 18, 9.5, "F2", INK);

  text("DATE ISSUED", cols[1], metaY - 2, 7.5, "F2", MUTED);
  text(formatDate(inv.issuedAt), cols[1], metaY - 18, 9.5, "F1", INK);

  text("PERIOD ENDS", cols[2], metaY - 2, 7.5, "F2", MUTED);
  text(formatDate(inv.periodEnd), cols[2], metaY - 18, 9.5, "F1", INK);

  text("PAYMENT METHOD", cols[3], metaY - 2, 7.5, "F2", MUTED);
  text(inv.providerLabel, cols[3], metaY - 18, 9.5, "F1", INK);

  // From / Billed To two-column section
  let y = metaY - 70;
  text("ISSUED BY", M, y, 8, "F2", MUTED);
  text("BILLED TO", W / 2 + 12, y, 8, "F2", MUTED);
  y -= 16;

  // Left: Merchant / Buildkar Media
  let ly = y;
  text("Buildkar Media (InboxHog)", M, ly, 10.5, "F2", INK);
  ly -= 14;
  text("support@inboxhog.com", M, ly, 9, "F1", MUTED);
  ly -= 13;
  text("https://inboxhog.com", M, ly, 9, "F1", MUTED);
  ly -= 13;
  if (inv.isDodo) {
    text("Merchant of Record: Dodo Payments", M, ly, 8.5, "F1", MUTED);
    ly -= 12;
    text("Collects & remits applicable sales tax/VAT/GST", M, ly, 8, "F1", MUTED);
  } else {
    text("GSTIN: 27AILPF1568M1ZU", M, ly, 8.5, "F1", MUTED);
    ly -= 12;
    text("MSME Udyam: UDYAM-MH-10-0032909", M, ly, 8, "F1", MUTED);
  }

  // Right: Customer
  let ry = y;
  text(inv.billedToName, W / 2 + 12, ry, 10.5, "F2", INK);
  ry -= 14;
  if (inv.billedToEmail) {
    text(inv.billedToEmail, W / 2 + 12, ry, 9, "F1", MUTED);
    ry -= 13;
  }
  if (inv.taxId) {
    text("Tax / GST ID: " + inv.taxId, W / 2 + 12, ry, 8.5, "F1", INK);
    ry -= 13;
  }
  if (inv.address) {
    const addrLines = wrapText(inv.address, 38).slice(0, 4);
    for (const al of addrLines) {
      text(al, W / 2 + 12, ry, 8.5, "F1", MUTED);
      ry -= 12;
    }
  }

  y = Math.min(ly, ry) - 34;

  // Line items table header
  rectFill(M, y, W - M * 2, 26, INK);
  text("DESCRIPTION", M + 12, y + 9, 8, "F2", "1 1 1");
  text("QTY", M + 310, y + 9, 8, "F2", "1 1 1");
  textRight("RATE", W - M - 12, y + 9, 8, "F2", "1 1 1");

  // Line item row
  y -= 44;
  rectStroke(M, y, W - M * 2, 44, BORDER, 0.75);
  text(inv.description, M + 12, y + 25, 10, "F2", INK);
  text(
    "Subscription ID: " + inv.subscriptionId,
    M + 12,
    y + 11,
    8,
    "F1",
    MUTED
  );
  text("1", M + 314, y + 18, 9.5, "F1", INK);
  textRight(inv.amountLabel, W - M - 12, y + 18, 10, "F2", INK);

  // Totals box
  y -= 66;
  const boxX = W - M - 210;
  rectFill(boxX, y, 210, 52, COBALT_SOFT);
  rectStroke(boxX, y, 210, 52, COBALT, 0.75);
  text("PLAN RATE", boxX + 12, y + 32, 8.5, "F2", MUTED);
  textRight(inv.amountLabel, W - M - 12, y + 32, 9.5, "F1", INK);
  line(boxX + 12, y + 23, W - M - 12, y + 23, "0.75 0.84 0.98", 0.6);
  text("STATUS", boxX + 12, y + 8, 8.5, "F2", COBALT);
  textRight(inv.status.toUpperCase(), W - M - 12, y + 8, 9.5, "F2", COBALT);

  // Notes section
  y -= 54;
  text("NOTES & TAX INFORMATION", M, y, 8, "F2", MUTED);
  y -= 14;
  const noteLines = inv.isDodo
    ? [
        "This receipt confirms your InboxHog Cloud subscription record processed via Dodo Payments (Merchant of Record).",
        "If a promotional discount code was applied during checkout, Dodo Payments' emailed tax invoice reflects the exact",
        "final amount charged after discount and applicable sales tax / VAT / GST.",
      ]
    : [
        "This receipt confirms your InboxHog Cloud subscription record billed via Razorpay directly by Buildkar Media.",
        "GSTIN: 27AILPF1568M1ZU | MSME Udyam: UDYAM-MH-10-0032909.",
        "For billing inquiries or GST invoice adjustments, contact support@inboxhog.com.",
      ];
  for (const nl of noteLines) {
    text(nl, M, y, 8.5, "F1", MUTED);
    y -= 12;
  }

  // Footer
  line(M, 64, W - M, 64, BORDER, 0.75);
  text("InboxHog by Buildkar Media  |  support@inboxhog.com  |  https://inboxhog.com/refund", M, 46, 8, "F1", MUTED);
  textRight("Generated " + new Date().toISOString().slice(0, 10), W - M, 46, 8, "F1", MUTED);

  const streamContent = cmds.join("\n");
  const streamBytes = Buffer.byteLength(streamContent, "utf8");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n`,
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n",
    "5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n",
    `6 0 obj\n<< /Length ${streamBytes} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  const header = "%PDF-1.4\n";
  const parts: string[] = [header];
  const offsets: number[] = [0];
  let bytePos = Buffer.byteLength(header, "utf8");

  for (const obj of objects) {
    offsets.push(bytePos);
    parts.push(obj);
    bytePos += Buffer.byteLength(obj, "utf8");
  }

  const xrefPos = bytePos;
  const xrefLines = [`xref\n0 ${objects.length + 1}\n`, "0000000000 65535 f \n"];
  for (let i = 1; i <= objects.length; i++) {
    xrefLines.push(String(offsets[i]).padStart(10, "0") + " 00000 n \n");
  }

  const trailer =
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefPos}\n%%EOF\n`;

  parts.push(xrefLines.join(""), trailer);
  return Buffer.from(parts.join(""), "utf8");
}

export async function GET(request: NextRequest) {
  const rl = enforceRateLimit(request, "billing:invoice:download", {
    windowMs: 60_000,
    maxRequests: 30,
  });
  if (!rl.ok) {
    return rateLimitJsonResponse(rl.retryAfterSec);
  }

  const { authenticated, context } = await getActiveWorkspaceContext();
  if (!authenticated || !context) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  if (context.role !== "owner" && context.role !== "admin") {
    return NextResponse.json(
      { error: "Only workspace owners and admins can download invoices." },
      { status: 403 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const [subRes, wsRes] = await Promise.all([
    supabase
      .from("subscriptions")
      .select(
        "provider, plan, status, external_subscription_id, current_period_end, updated_at"
      )
      .eq("workspace_id", context.workspaceId)
      .maybeSingle(),
    supabase
      .from("workspaces")
      .select("invoice_details")
      .eq("id", context.workspaceId)
      .maybeSingle(),
  ]);

  const sub = subRes.data;
  if (!sub || sub.plan === "free" || sub.provider === "inboxhog_trial") {
    return NextResponse.json(
      { error: "No paid subscription invoice found for this workspace yet." },
      { status: 404 }
    );
  }

  const planDef = DODO_PLANS.find((p) => p.id === sub.plan);
  const provider = sub.provider || "dodo_payments";
  const isRazorpay = provider === "razorpay";
  const extId = sub.external_subscription_id?.trim() || "";
  const reference = extId
    ? `IH-${extId.slice(-8).toUpperCase()}`
    : `IH-${context.workspaceId.slice(0, 8).toUpperCase()}`;

  const rawInv =
    wsRes.data?.invoice_details && typeof wsRes.data.invoice_details === "object"
      ? (wsRes.data.invoice_details as Record<string, unknown>)
      : {};

  const amountLabel = isRazorpay
    ? planDef
      ? `INR ${planDef.monthlyPriceInr.toLocaleString("en-IN")}/mo`
      : "Active"
    : planDef
      ? `$${planDef.monthlyPriceUsd.toFixed(2)} USD/mo`
      : "Active";

  const pdfBuffer = buildInvoicePdf({
    reference,
    issuedAt: sub.updated_at || new Date().toISOString(),
    periodEnd: sub.current_period_end ?? null,
    status: sub.status === "active" || sub.status === "trialing" ? "paid" : sub.status,
    providerLabel: isRazorpay ? "Razorpay" : "Dodo Payments",
    isDodo: !isRazorpay,
    planName: planDef?.name ?? sub.plan,
    description: `InboxHog ${planDef?.name ?? sub.plan} Cloud Subscription`,
    amountLabel,
    billedToName:
      typeof rawInv.companyName === "string" && rawInv.companyName.trim()
        ? rawInv.companyName.trim()
        : context.workspaceName || "InboxHog Workspace",
    billedToEmail: context.email ?? "",
    taxId: typeof rawInv.taxId === "string" ? rawInv.taxId.trim() : "",
    address: typeof rawInv.address === "string" ? rawInv.address.trim() : "",
    subscriptionId: extId || context.workspaceId,
  });

  const safeRef = reference.replace(/[^A-Za-z0-9_-]/g, "");
  return new NextResponse(new Uint8Array(pdfBuffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="InboxHog-Invoice-${safeRef}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
