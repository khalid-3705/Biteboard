"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CheckIcon } from "../Icons";
import { useToast } from "../ToastProvider";

/**
 * Demo control that marks an order as delivered. BiteBoard's MVP has no
 * restaurant or rider app, so this is how a customer confirms receipt — and
 * what unlocks the review flow.
 */
export function CompleteOrderButton({
  orderId,
  orderCode,
}: {
  orderId: number;
  orderCode: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);

  async function complete() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${orderId}/complete`, { method: "POST" });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        toast(data?.error ?? "We couldn't update your order right now. Please try again.", "error");
        setBusy(false);
        return;
      }
      toast(`Order ${orderCode} marked as delivered. You can write a review now!`, "success");
      router.refresh();
    } catch {
      toast("We couldn't reach BiteBoard. Check your connection and try again.", "error");
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={complete}
      disabled={busy}
      className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-basil px-6 text-sm font-bold text-white shadow-[0_14px_30px_-14px_rgba(28,124,84,0.7)] transition-colors hover:bg-[#166544] disabled:opacity-70"
    >
      {busy ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
      ) : (
        <CheckIcon size={18} />
      )}
      {busy ? "Confirming…" : "Confirm delivery received"}
    </button>
  );
}
