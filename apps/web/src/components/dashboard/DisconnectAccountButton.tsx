"use client";

export function DisconnectAccountButton({
  accountId,
  handle,
}: {
  accountId: string;
  handle: string;
}) {
  return (
    <form
      action="/api/auth/meta/disconnect"
      method="post"
      onSubmit={(e) => {
        const ok = window.confirm(
          `Disconnect @${handle}? This permanently deletes its encrypted token, linked Playbooks, scheduled posts, and conversation history.`
        );
        if (!ok) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="accountId" value={accountId} />
      <button
        type="submit"
        className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:border-red-400/50 hover:text-red-300"
      >
        Disconnect
      </button>
    </form>
  );
}
