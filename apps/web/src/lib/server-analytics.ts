export interface ServerRevenueEventInput {
  event: "trial_started" | "subscription_paid";
  workspaceId: string;
  plan?: string;
  provider?: string;
  currency?: string;
  amount?: number;
}

/**
 * Best-effort server-side revenue attribution event sender for PostHog and DataFast.
 * Always catches errors and times out fast so billing webhooks never fail or stall.
 */
export async function trackServerRevenueEvent(
  input: ServerRevenueEventInput
): Promise<void> {
  const tasks: Promise<unknown>[] = [];

  const posthogKey = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() ?? "";
  if (posthogKey) {
    const rawHost =
      process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";
    const host = rawHost.replace(/\/+$/, "");
    tasks.push(
      fetch(`${host}/capture/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          api_key: posthogKey,
          event: input.event,
          distinct_id: input.workspaceId,
          properties: {
            plan: input.plan ?? null,
            provider: input.provider ?? null,
            currency: input.currency ?? null,
            amount: input.amount ?? null,
            $process_person_profile: false,
          },
        }),
        signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined)
    );
  }

  const datafastKey = process.env.DATAFAST_API_KEY?.trim() ?? "";
  if (datafastKey) {
    tasks.push(
      fetch("https://datafa.st/api/v1/goals", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${datafastKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: input.event,
          metadata: {
            workspace_id: input.workspaceId,
            plan: input.plan ?? "",
            provider: input.provider ?? "",
            currency: input.currency ?? "",
            amount: input.amount !== undefined ? String(input.amount) : "",
          },
        }),
        signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined)
    );
  }

  if (tasks.length === 0) return;
  await Promise.allSettled(tasks);
}
