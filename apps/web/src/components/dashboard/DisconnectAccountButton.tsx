"use client";

import { useRef } from "react";
import { confirmAction } from "@/components/ui/confirm-dialog";

export function DisconnectAccountButton({
  accountId,
  handle,
}: {
  accountId: string;
  handle: string;
}) {
  const formRef = useRef<HTMLFormElement | null>(null);
  const confirmedRef = useRef(false);

  return (
    <form
      ref={formRef}
      action="/api/auth/meta/disconnect"
      method="post"
      onSubmit={(e) => {
        if (confirmedRef.current) {
          confirmedRef.current = false;
          return;
        }
        e.preventDefault();
        void confirmAction({
          title: `Disconnect @${handle}?`,
          description:
            "This permanently deletes its encrypted token, linked automations, scheduled posts, and conversation history.",
          confirmLabel: "Disconnect account",
          tone: "danger",
        }).then((ok) => {
          if (ok && formRef.current) {
            confirmedRef.current = true;
            formRef.current.requestSubmit();
          }
        });
      }}
    >
      <input type="hidden" name="accountId" value={accountId} />
      <button
        type="submit"
        className="rounded-lg border border-[#D0D5DD] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] transition-colors hover:border-red-300 hover:bg-red-50 hover:text-red-700"
      >
        Disconnect
      </button>
    </form>
  );
}
