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
