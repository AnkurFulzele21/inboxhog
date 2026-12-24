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
          `Disconnect @${handle}? This permanently deletes its encrypted token, linked automations, scheduled posts, and conversation history.`
        );
        if (!ok) {
          e.preventDefault();
        }
      }}
    >
      <input type="hidden" name="accountId" value={accountId} />
      <button
        type="submit"
        className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:border-red-300 hover:bg-red-50 hover:text-red-700"
      >
        Disconnect
      </button>
    </form>
  );
}
