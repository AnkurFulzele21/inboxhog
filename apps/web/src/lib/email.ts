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
