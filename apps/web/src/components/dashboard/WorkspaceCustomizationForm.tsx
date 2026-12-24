"use client";

import { useState } from "react";
import { CheckCircle, PaperPlaneRight, WarningCircle } from "@phosphor-icons/react";
import type { ByoLlmProvider, WorkspaceCustomization } from "@/lib/workspace-settings";

export function WorkspaceCustomizationForm({
  initial,
  isAdmin,
}: {
  initial: WorkspaceCustomization;
  isAdmin: boolean;
}) {
  const [workspaceName, setWorkspaceName] = useState(initial.workspaceName);
  const [provider, setProvider] = useState<ByoLlmProvider>(initial.byoLlmProvider);
  const [apiKey, setApiKey] = useState("");
  const [hasKey, setHasKey] = useState(initial.hasByoLlmKey);
  const [webhookUrl, setWebhookUrl] = useState(initial.webhookUrl);
  const [savedWebhookUrl, setSavedWebhookUrl] = useState(initial.webhookUrl);
  const [webhookSecret, setWebhookSecret] = useState("");
  const [hasSecret, setHasSecret] = useState(initial.hasWebhookSecret);

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/settings/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workspaceName: workspaceName.trim(),
          byoLlmProvider: provider,
          ...(apiKey.trim() ? { byoLlmKey: apiKey.trim() } : {}),
          webhookUrl: webhookUrl.trim(),
          ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        settings?: WorkspaceCustomization;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        throw new Error(data.error || "Failed to save workspace settings.");
      }
      setWorkspaceName(data.settings.workspaceName);
      setProvider(data.settings.byoLlmProvider);
      setHasKey(data.settings.hasByoLlmKey);
      setWebhookUrl(data.settings.webhookUrl);
      setSavedWebhookUrl(data.settings.webhookUrl);
      setHasSecret(data.settings.hasWebhookSecret);
      setApiKey("");
      setWebhookSecret("");
      setNotice("Workspace settings saved securely.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleClearKey = async (kind: "llm" | "webhook") => {
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/settings/workspace", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          kind === "llm" ? { clearByoLlmKey: true } : { clearWebhookSecret: true }
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        settings?: WorkspaceCustomization;
        error?: string;
      };
      if (!res.ok || !data.settings) {
        throw new Error(data.error || "Failed to clear secret.");
      }
      setProvider(data.settings.byoLlmProvider);
      setHasKey(data.settings.hasByoLlmKey);
      setHasSecret(data.settings.hasWebhookSecret);
      setNotice(
        kind === "llm" ? "Removed BYO AI key." : "Removed webhook signing secret."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setSaving(false);
    }
  };

  const handleTestWebhook = async () => {
    setError(null);
    setNotice(null);
    setTesting(true);
    try {
      const res = await fetch("/api/settings/workspace/test-webhook", {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Test webhook delivery failed.");
      }
      setNotice("Test webhook delivered (HTTP 2xx)!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Test webhook failed.");
    } finally {
      setTesting(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="space-y-6 rounded-2xl border border-[#E4E7EC] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.03)]"
    >
      <div>
        <h2 className="font-display text-lg font-semibold text-[#0B0D12]">
          Workspace, AI Key &amp; n8n Webhook
        </h2>
        <p className="mt-1 text-xs text-[#525866]">
          Customize your workspace name, bring your own AI provider key (encrypted with AES-256-GCM), and route captured leads to n8n, Zapier, or Make.
        </p>
      </div>

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#1E40AF]"
        >
          <CheckCircle className="h-4 w-4 shrink-0 text-[#1D4ED8]" weight="fill" />
          {notice}
        </div>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
        >
          <WarningCircle className="h-4 w-4 shrink-0 text-red-600" weight="fill" />
          {error}
        </div>
      ) : null}

      <div className="space-y-4">
        <div>
          <label htmlFor="ws-name" className="block text-xs font-medium text-[#344054]">
            Workspace Name
          </label>
          <input
            id="ws-name"
            type="text"
            disabled={!isAdmin}
            value={workspaceName}
            onChange={(e) => setWorkspaceName(e.target.value)}
            className="mt-1 w-full max-w-md rounded-lg border border-[#D0D5DD] bg-[#F8F9FB] px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none disabled:opacity-60 sm:text-sm"
          />
        </div>

        {/* BYO AI Key */}
        <div className="space-y-3 border-t border-[#E4E7EC] pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0B0D12]">
              BYO AI Closer Provider (optional)
            </p>
            {hasKey ? (
              <span className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-[0.65rem] font-semibold text-[#1D4ED8]">
                Custom key saved
              </span>
            ) : (
              <span className="text-[0.68rem] text-[#667085]">Using platform default</span>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              aria-label="BYO AI provider"
              disabled={!isAdmin}
              value={provider ?? ""}
              onChange={(e) =>
                setProvider((e.target.value || null) as ByoLlmProvider)
              }
              className="rounded-lg border border-[#D0D5DD] bg-[#F8F9FB] px-3 py-2 text-base text-[#0B0D12] disabled:opacity-60 sm:text-sm"
            >
              <option value="">Platform default</option>
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic Claude</option>
            </select>
            <div className="flex gap-2">
              <input
                type="password"
                aria-label="BYO AI API key"
                autoComplete="off"
                disabled={!isAdmin}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder={hasKey ? "Enter new key to replace…" : "Paste API key (encrypted)"}
                className="min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-[#F8F9FB] px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none disabled:opacity-60 sm:text-sm"
              />
              {isAdmin && hasKey ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleClearKey("llm")}
                  className="rounded-lg border border-[#D0D5DD] px-2.5 text-xs font-medium text-[#667085] hover:bg-red-50 hover:text-red-700"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
        </div>

        {/* Outgoing Webhook (n8n / Zapier / Make) */}
        <div className="space-y-3 border-t border-[#E4E7EC] pt-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[#0B0D12]">
              Outgoing Webhook (n8n / Zapier / Make)
            </p>
            {hasSecret ? (
              <span className="rounded-full border border-[#DBEAFE] bg-[#EFF6FF] px-2 py-0.5 text-[0.65rem] font-semibold text-[#1D4ED8]">
                HMAC secret saved
              </span>
            ) : null}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="url"
              aria-label="Outgoing webhook URL"
              disabled={!isAdmin}
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://n8n.yourdomain.com/webhook/inboxhog"
              className="rounded-lg border border-[#D0D5DD] bg-[#F8F9FB] px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none disabled:opacity-60 sm:text-sm"
            />
            <div className="flex gap-2">
              <input
                type="password"
                aria-label="Outgoing webhook signing secret"
                autoComplete="off"
                disabled={!isAdmin}
                value={webhookSecret}
                onChange={(e) => setWebhookSecret(e.target.value)}
                placeholder={hasSecret ? "Replace signing secret…" : "Optional HMAC signing secret"}
                className="min-w-0 flex-1 rounded-lg border border-[#D0D5DD] bg-[#F8F9FB] px-3 py-2 text-base text-[#0B0D12] focus:border-[#1D4ED8] focus:bg-white focus:outline-none disabled:opacity-60 sm:text-sm"
              />
              {isAdmin && hasSecret ? (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleClearKey("webhook")}
                  className="rounded-lg border border-[#D0D5DD] px-2.5 text-xs font-medium text-[#667085] hover:bg-red-50 hover:text-red-700"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>
          <p className="text-[0.7rem] text-[#667085]">
            Dispatches signed <code className="font-mono">lead.captured</code> and{" "}
            <code className="font-mono">lead.hot</code> events via DNS-pinned HTTPS.
          </p>
        </div>
      </div>

      {isAdmin ? (
        <div className="flex flex-wrap items-center gap-2.5 border-t border-[#E4E7EC] pt-4">
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-[#1D4ED8] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save Settings"}
          </button>
          <button
            type="button"
            disabled={
              testing ||
              !savedWebhookUrl.trim() ||
              webhookUrl.trim() !== savedWebhookUrl.trim()
            }
            onClick={handleTestWebhook}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D0D5DD] bg-white px-4 py-2 text-sm font-medium text-[#344054] hover:bg-[#F2F4F7] disabled:opacity-50"
          >
            <PaperPlaneRight className="h-4 w-4" />
            {testing ? "Sending…" : "Send Test Event"}
          </button>
          {webhookUrl.trim() && webhookUrl.trim() !== savedWebhookUrl.trim() ? (
            <span className="text-[0.7rem] text-[#667085]">
              Save URL first to test
            </span>
          ) : null}
        </div>
      ) : (
        <p className="text-xs text-[#667085]">
          Only workspace owners or admins can modify these settings.
        </p>
      )}
    </form>
  );
}
