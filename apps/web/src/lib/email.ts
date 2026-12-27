export interface AlertEmailInput {
  to: string;
  subject: string;
  html: string;
}

/**
 * Returns true when both `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are configured.
 */
export function isResendConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.RESEND_FROM_EMAIL?.trim()
  );
}

function formatFromAddress(rawFrom: string): string {
  const trimmed = rawFrom.trim();
  return trimmed.includes("<") ? trimmed : `InboxHog <${trimmed}>`;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Shared branded HTML email layout matching InboxHog's cobalt editorial system.
 * Uses table-based centering for consistent rendering across Gmail, Apple Mail, and Outlook.
 */
function renderInboxHogEmailLayout(input: {
  badge: string;
  heading: string;
  intro: string;
  bodyHtml?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  fallbackUrl?: string;
  footerNote?: string;
}): string {
  const safeBadge = escapeHtml(input.badge);
  const safeHeading = escapeHtml(input.heading);
  const safeIntro = input.intro;
  const safeCtaUrl = input.ctaUrl ? escapeHtml(input.ctaUrl) : "";
  const safeCtaLabel = input.ctaLabel ? escapeHtml(input.ctaLabel) : "";
  const safeFallbackUrl = input.fallbackUrl ? escapeHtml(input.fallbackUrl) : "";
  const safeFooterNote = input.footerNote ? escapeHtml(input.footerNote) : "";

  const ctaBlock =
    safeCtaUrl && safeCtaLabel
      ? `<tr>
          <td style="padding: 24px 0 4px;">
            <a href="${safeCtaUrl}" style="display: inline-block; background-color: #1D4ED8; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; line-height: 1; padding: 13px 26px; border-radius: 999px;">${safeCtaLabel}</a>
          </td>
        </tr>`
      : "";

  const fallbackBlock = safeFallbackUrl
    ? `<tr>
        <td style="padding: 18px 0 0; font-size: 12px; line-height: 1.5; color: #667085;">
          If the button doesn&apos;t work, copy and paste this link into your browser:<br />
          <a href="${safeFallbackUrl}" style="color: #1D4ED8; word-break: break-all; text-decoration: none;">${safeFallbackUrl}</a>
        </td>
      </tr>`
    : "";

  const noteBlock = safeFooterNote
    ? `<tr>
        <td style="padding: 14px 0 0; font-size: 12px; line-height: 1.5; color: #98A2B3;">
          ${safeFooterNote}
        </td>
      </tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeHeading}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F6F8FC; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0B0D12;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F6F8FC; padding: 28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 560px; background-color: #FFFFFF; border: 1px solid #E4E7EC; border-radius: 16px; overflow: hidden;">
          <tr>
            <td style="height: 3px; background-color: #1D4ED8; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <tr>
            <td style="padding: 24px 28px 0;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align: middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                      <tr>
                        <td style="vertical-align: middle; padding-right: 10px;">
                          <img src="https://inboxhog.com/icon.png" alt="InboxHog" width="28" height="28" style="display: block; border-radius: 8px; border: 0;" />
                        </td>
                        <td style="vertical-align: middle; font-size: 16px; font-weight: 700; color: #0B0D12; letter-spacing: -0.02em;">InboxHog</td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align: middle;">
                    <span style="display: inline-block; background-color: #EFF6FF; color: #1D4ED8; font-size: 11px; font-weight: 600; padding: 4px 10px; border-radius: 999px; border: 1px solid #DBEAFE;">${safeBadge}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 22px 28px 26px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="font-size: 22px; font-weight: 700; line-height: 1.3; letter-spacing: -0.02em; color: #0B0D12; padding-bottom: 10px;">
                    ${safeHeading}
                  </td>
                </tr>
                <tr>
                  <td style="font-size: 14.5px; line-height: 1.6; color: #475467;">
                    ${safeIntro}
                  </td>
                </tr>
                ${input.bodyHtml ? `<tr><td style="padding-top: 16px;">${input.bodyHtml}</td></tr>` : ""}
                ${ctaBlock}
                ${fallbackBlock}
                ${noteBlock}
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding: 16px 28px; background-color: #F8FAFC; border-top: 1px solid #EAECF0; font-size: 12px; line-height: 1.5; color: #667085;">
              InboxHog &middot; Buildkar Media &middot;
              <a href="https://inboxhog.com" style="color: #1D4ED8; text-decoration: none;">inboxhog.com</a> &middot;
              <a href="mailto:support@inboxhog.com" style="color: #1D4ED8; text-decoration: none;">support@inboxhog.com</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();
}

/**
 * Optional operational alert sender via Resend HTTP API.
 * Gracefully skips if `RESEND_API_KEY` or `RESEND_FROM_EMAIL` is not configured.
 */
export async function sendOperationalAlertEmail(
  input: AlertEmailInput
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const rawFrom = process.env.RESEND_FROM_EMAIL?.trim() ?? "";
  if (!apiKey || !rawFrom) {
    return { sent: false, skipped: true };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: formatFromAddress(rawFrom),
        to: [input.to],
        reply_to: "support@inboxhog.com",
        subject: input.subject,
        html: input.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!res.ok) {
      return { sent: false, error: `Resend HTTP ${res.status}` };
    }
    return { sent: true };
  } catch (err) {
    return {
      sent: false,
      error: err instanceof Error ? err.message : "Resend request failed",
    };
  }
}

/**
 * Sends a branded InboxHog signup email verification link pointing to our own
 * `/auth/callback?token_hash=...&type=signup` endpoint instead of Supabase's default mailer.
 */
export async function sendVerifyEmail(input: {
  to: string;
  verifyUrl: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const subject = "Verify your email for InboxHog";
  const html = renderInboxHogEmailLayout({
    badge: "Verify Email",
    heading: "Confirm your email address",
    intro:
      "Thanks for signing up for InboxHog! Confirm your email below to activate your account and launch your Instagram automation studio.",
    ctaLabel: "Verify email address",
    ctaUrl: input.verifyUrl,
    fallbackUrl: input.verifyUrl,
    footerNote:
      "This verification link expires in 24 hours. If you didn't sign up for InboxHog, you can safely ignore this email.",
  });

  return sendOperationalAlertEmail({ to: input.to, subject, html });
}

/**
 * Sends a branded welcome email with a 3-step quick-start card and a short personal
 * note from Ankur inviting new signups or trial users to reply or book a quick setup call.
 */
export async function sendFounderWelcomeEmail(input: {
  to: string;
  trigger: "signup" | "trial";
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const rawBooking =
    process.env.NEXT_PUBLIC_BOOKING_URL?.trim() ||
    "mailto:support@inboxhog.com?subject=15-min%20InboxHog%20Setup%20Call";
  const bookingUrl =
    rawBooking.startsWith("https://") || rawBooking.startsWith("mailto:")
      ? rawBooking
      : "mailto:support@inboxhog.com?subject=15-min%20InboxHog%20Setup%20Call";
  const safeHref = escapeHtml(bookingUrl);

  const subject =
    input.trigger === "trial"
      ? "Your 7-day InboxHog trial is live"
      : "Welcome to InboxHog — let's get your first automation live";

  const heading =
    input.trigger === "trial"
      ? "Your 7-day trial is live"
      : "Welcome to InboxHog";

  const intro =
    input.trigger === "trial"
      ? "You&apos;re all set to explore Comment-to-DM workflows, Reel scheduling, and AI Inbox replies. Here&apos;s the fastest way to get your first win today:"
      : "We&apos;re glad you&apos;re here. Your account is ready — follow these three quick steps to put your Instagram studio on autopilot:";

  const bodyHtml = `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8FAFC; border: 1px solid #EAECF0; border-radius: 12px;">
      <tr>
        <td style="padding: 16px 18px;">
          <p style="margin: 0 0 12px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: #1D4ED8;">Quick start checklist</p>
          <p style="margin: 0 0 9px; font-size: 13.5px; line-height: 1.5; color: #344054;"><strong style="color: #0B0D12;">1. Connect Instagram</strong> &mdash; Link any Creator or Business account in 30 seconds.</p>
          <p style="margin: 0 0 9px; font-size: 13.5px; line-height: 1.5; color: #344054;"><strong style="color: #0B0D12;">2. Launch your first trigger</strong> &mdash; Turn Reel comments (like &ldquo;GUIDE&rdquo;) into instant DMs.</p>
          <p style="margin: 0; font-size: 13.5px; line-height: 1.5; color: #344054;"><strong style="color: #0B0D12;">3. Schedule Reels or connect AI agents</strong> &mdash; Use the calendar or connect Claude &amp; ChatGPT via MCP.</p>
        </td>
      </tr>
    </table>
    <p style="margin: 16px 0 0; font-size: 13.5px; line-height: 1.6; color: #475467;">
      Need help migrating from ManyChat or picking your first flow? Just hit reply with your Instagram handle, or <a href="${safeHref}" style="color: #1D4ED8; font-weight: 600; text-decoration: none;">book a free 15-min setup call</a> with me.<br />
      <span style="color: #0B0D12; font-weight: 600;">&mdash; Ankur Fulzele</span>, Founder
    </p>
  `.trim();

  const html = renderInboxHogEmailLayout({
    badge: "Welcome",
    heading,
    intro,
    bodyHtml,
    ctaLabel: "Open InboxHog Studio",
    ctaUrl: "https://inboxhog.com/dashboard",
  });

  return sendOperationalAlertEmail({ to: input.to, subject, html });
}

/**
 * Sends a branded InboxHog password reset email pointing to our own
 * `/auth/callback?token_hash=...&type=recovery` endpoint instead of Supabase's default mailer.
 */
export async function sendPasswordResetEmail(input: {
  to: string;
  resetUrl: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const subject = "Reset your InboxHog password";
  const html = renderInboxHogEmailLayout({
    badge: "Account Security",
    heading: "Reset your InboxHog password",
    intro:
      "We received a request to reset the password for your InboxHog account. Click the button below to choose a new password.",
    ctaLabel: "Reset password",
    ctaUrl: input.resetUrl,
    fallbackUrl: input.resetUrl,
    footerNote:
      "This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email — your password won't change.",
  });

  return sendOperationalAlertEmail({ to: input.to, subject, html });
}

/**
 * Sends a team workspace invitation email containing a signed accept link.
 */
export async function sendTeamInviteEmail(input: {
  to: string;
  inviterName: string;
  workspaceName: string;
  role: string;
  groupName: string;
  inviteUrl: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const safeInviter = escapeHtml(input.inviterName.trim() || "A teammate");
  const safeWorkspace = escapeHtml(input.workspaceName.trim() || "InboxHog");
  const safeRole = escapeHtml(input.role.trim() || "member");
  const safeGroup = escapeHtml(input.groupName.trim() || "General");

  const subject = `${input.inviterName.trim() || "Your teammate"} invited you to ${input.workspaceName.trim() || "InboxHog"}`;

  const html = renderInboxHogEmailLayout({
    badge: "Workspace Invite",
    heading: `Join ${input.workspaceName.trim() || "InboxHog"}`,
    intro: `<strong>${safeInviter}</strong> invited you to collaborate in <strong>${safeWorkspace}</strong> as a <strong>${safeRole}</strong> in the <strong>${safeGroup}</strong> group.`,
    ctaLabel: "Accept invitation",
    ctaUrl: input.inviteUrl,
    fallbackUrl: input.inviteUrl,
    footerNote:
      "This invitation expires in 7 days. If you weren't expecting this invite, you can safely ignore this email.",
  });

  return sendOperationalAlertEmail({ to: input.to, subject, html });
}

/**
 * Postiz-style retention email reminding a workspace owner to publish or
 * trigger an automation before their active daily streak resets at midnight UTC.
 */
export async function sendStreakExpiryReminderEmail(input: {
  to: string;
  workspaceName: string;
  streakDays: number;
  dashboardUrl: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const safeWorkspace = escapeHtml(input.workspaceName.trim() || "InboxHog");
  const days = Math.max(1, Math.floor(input.streakDays));
  const subject = `Your ${days}-day InboxHog streak ends in ~2 hours`;

  const html = renderInboxHogEmailLayout({
    badge: "Activity Streak",
    heading: `Keep your ${days}-day streak alive`,
    intro: `<strong>${safeWorkspace}</strong> hasn&apos;t had Reel or DM activity yet today. Schedule a quick Reel or reply to an open thread before midnight UTC to keep your momentum going.`,
    ctaLabel: "Open InboxHog Studio",
    ctaUrl: input.dashboardUrl,
    footerNote: "You're receiving this because you own an active InboxHog workspace.",
  });

  return sendOperationalAlertEmail({ to: input.to, subject, html });
}
