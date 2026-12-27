export interface AlertEmailInput {
  to: string;
  subject: string;
  html: string;
}

/**
 * Optional operational alert sender via Resend HTTP API.
 * Gracefully skips if `RESEND_API_KEY` or `RESEND_FROM_EMAIL` is not configured.
 */
export async function sendOperationalAlertEmail(
  input: AlertEmailInput
): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const from = process.env.RESEND_FROM_EMAIL?.trim() ?? "";
  if (!apiKey || !from) {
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
        from,
        to: [input.to],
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
 * Sends a short, plain founder welcome email inviting new signups or trial users
 * to reply with their Instagram handle or book a quick 15-min setup call.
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
  const safeHref = bookingUrl.replace(/"/g, "&quot;");

  const subject =
    input.trigger === "trial"
      ? "Quick help setting up your first InboxHog Reel?"
      : "Welcome to InboxHog — quick note from Ankur";

  const lead =
    input.trigger === "trial"
      ? "Your 7-day InboxHog trial is live! If you want to get your first Comment-to-DM automation running in under 10 minutes, just hit reply with your Instagram handle."
      : "Thanks for signing up for InboxHog! I'm Ankur, the founder. If you'd like help connecting Instagram or migrating your flows from ManyChat, just hit reply with your Instagram handle.";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0B0D12; line-height: 1.6; max-width: 560px;">
      <p>Hey there,</p>
      <p>${lead}</p>
      <p>Prefer a quick screen-share? <a href="${safeHref}" style="color: #1D4ED8; font-weight: 600;">Book a free 15-min setup call</a> and I'll walk through it with you live.</p>
      <p>Talk soon,<br/><strong>Ankur Fulzele</strong><br/>Founder, InboxHog (Buildkar Media)<br/><a href="https://inboxhog.com" style="color: #1D4ED8;">inboxhog.com</a></p>
    </div>
  `.trim();

  return sendOperationalAlertEmail({ to: input.to, subject, html });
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
  const safeUrl = escapeHtml(input.inviteUrl);

  const subject = `${input.inviterName.trim() || "Your teammate"} invited you to ${input.workspaceName.trim() || "InboxHog"}`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0B0D12; line-height: 1.6; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #E4E7EC; border-radius: 16px; background: #FFFFFF;">
      <p style="margin: 0 0 12px; font-size: 15px; font-weight: 600; color: #1D4ED8;">InboxHog Workspace Invitation</p>
      <h1 style="margin: 0 0 12px; font-size: 22px; line-height: 1.3; color: #0B0D12;">Join ${safeWorkspace} on InboxHog</h1>
      <p style="margin: 0 0 18px; font-size: 14px; color: #475467;">
        <strong>${safeInviter}</strong> invited you to collaborate in <strong>${safeWorkspace}</strong> as a <strong>${safeRole}</strong> in the <strong>${safeGroup}</strong> group.
      </p>
      <p style="margin: 0 0 22px;">
        <a href="${safeUrl}" style="display: inline-block; background: #1D4ED8; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; padding: 11px 22px; border-radius: 999px;">Accept invitation</a>
      </p>
      <p style="margin: 0 0 8px; font-size: 12px; color: #667085;">
        This link expires in 7 days. If the button doesn&apos;t work, copy and paste this URL into your browser:
      </p>
      <p style="margin: 0 0 16px; font-size: 12px; color: #1D4ED8; word-break: break-all;">${safeUrl}</p>
      <p style="margin: 0; font-size: 12px; color: #98A2B3;">If you weren&apos;t expecting this invite, you can safely ignore this email.</p>
    </div>
  `.trim();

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
  const safeUrl = escapeHtml(input.dashboardUrl);
  const days = Math.max(1, Math.floor(input.streakDays));

  const subject = `Your ${days}-day InboxHog streak ends in ~2 hours`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0B0D12; line-height: 1.6; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #E4E7EC; border-radius: 16px; background: #FFFFFF;">
      <p style="margin: 0 0 10px; font-size: 13px; font-weight: 600; color: #1D4ED8;">InboxHog Activity Streak</p>
      <h1 style="margin: 0 0 12px; font-size: 22px; line-height: 1.3; color: #0B0D12;">Keep your ${days}-day streak alive</h1>
      <p style="margin: 0 0 18px; font-size: 14px; color: #475467;">
        <strong>${safeWorkspace}</strong> hasn&apos;t had Reel or DM activity yet today. Schedule a quick Reel or reply to an open thread before midnight UTC to keep your momentum going.
      </p>
      <p style="margin: 0 0 20px;">
        <a href="${safeUrl}" style="display: inline-block; background: #1D4ED8; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; padding: 11px 22px; border-radius: 999px;">Open InboxHog Studio</a>
      </p>
      <p style="margin: 0; font-size: 12px; color: #98A2B3;">You&apos;re receiving this because you own an active InboxHog workspace.</p>
    </div>
  `.trim();

  return sendOperationalAlertEmail({ to: input.to, subject, html });
}

/**
 * Sends a branded InboxHog password reset email pointing to our own
 * /auth/callback?token_hash=...&type=recovery endpoint instead of Supabase's default mailer.
 */
export async function sendPasswordResetEmail(input: {
  to: string;
  resetUrl: string;
}): Promise<{ sent: boolean; skipped?: boolean; error?: string }> {
  const safeUrl = escapeHtml(input.resetUrl);
  const subject = "Reset your InboxHog password";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #0B0D12; line-height: 1.6; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #E4E7EC; border-radius: 16px; background: #FFFFFF;">
      <p style="margin: 0 0 12px; font-size: 13px; font-weight: 600; color: #1D4ED8;">InboxHog Account Security</p>
      <h1 style="margin: 0 0 12px; font-size: 22px; line-height: 1.3; color: #0B0D12;">Reset your InboxHog password</h1>
      <p style="margin: 0 0 20px; font-size: 14px; color: #475467;">
        We received a request to reset the password for your InboxHog account. Click the button below to choose a new password.
      </p>
      <p style="margin: 0 0 22px;">
        <a href="${safeUrl}" style="display: inline-block; background: #1D4ED8; color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; padding: 11px 22px; border-radius: 999px;">Reset password</a>
      </p>
      <p style="margin: 0 0 8px; font-size: 12px; color: #667085;">
        This link expires in 1 hour. If the button doesn&apos;t work, copy and paste this URL into your browser:
      </p>
      <p style="margin: 0 0 18px; font-size: 12px; color: #1D4ED8; word-break: break-all;">${safeUrl}</p>
      <p style="margin: 0 0 10px; font-size: 12px; color: #98A2B3;">If you didn&apos;t request a password reset, you can safely ignore this email — your password won&apos;t change.</p>
      <p style="margin: 0; font-size: 12px; color: #667085; border-top: 1px solid #F2F4F7; padding-top: 12px;">InboxHog &middot; Buildkar Media &middot; <a href="mailto:support@inboxhog.com" style="color: #1D4ED8; text-decoration: none;">support@inboxhog.com</a></p>
    </div>
  `.trim();

  return sendOperationalAlertEmail({ to: input.to, subject, html });
}
