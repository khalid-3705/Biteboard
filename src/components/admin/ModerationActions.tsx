"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/format";
import type { ReviewStatus } from "@/lib/types";
import { CheckIcon, FlagIcon, TrashIcon } from "../Icons";
import { useToast } from "../ToastProvider";

type ModerationAction = "remove" | "restore" | "dismiss_reports";

const SUCCESS_MESSAGE: Record<ModerationAction, string> = {
  remove: "Review removed. The restaurant's rating was recalculated.",
  restore: "Review restored and the rating recalculated.",
  dismiss_reports: "Reports dismissed. The review stays live.",
};

const BUSY_LABEL: Record<ModerationAction, string> = {
  remove: "Removing…",
  restore: "Restoring…",
  dismiss_reports: "Dismissing…",
};

export function ModerationActions({
  reviewId,
  status,
  hasOpenReports,
}: {
  reviewId: number;
  status: ReviewStatus;
  hasOpenReports: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<ModerationAction | null>(null);

  async function run(action: ModerationAction) {
    if (busy) return;
    setBusy(action);
    try {
      const res = await fetch(`/api/admin/reviews/${reviewId}/moderate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        toast(data?.error ?? "We couldn't apply that moderation action. Please try again.", "error");
        setBusy(null);
        return;
      }
      toast(SUCCESS_MESSAGE[action], "success");
      router.refresh();
      window.setTimeout(() => setBusy(null), 1500);
    } catch {
      toast("We couldn't reach BiteBoard. Check your connection and try again.", "error");
      setBusy(null);
    }
  }

  if (status === "removed") {
    return (
      <button
        type="button"
        onClick={() => run("restore")}
        disabled={busy !== null}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-basil px-5 text-sm font-bold text-white transition-colors hover:bg-[#166544] disabled:opacity-60"
      >
        {busy === "restore" ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
        ) : (
          <CheckIcon size={16} />
        )}
        {busy === "restore" ? BUSY_LABEL.restore : "Restore review"}
      </button>
    );
  }

  return (
    <div className="flex flex-wrap gap-2.5">
      {hasOpenReports && (
        <button
          type="button"
          onClick={() => run("dismiss_reports")}
          disabled={busy !== null}
          className={cn(
            "inline-flex h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-semibold text-ink-soft transition-colors hover:border-ink/40 hover:text-ink disabled:opacity-60"
          )}
        >
          {busy === "dismiss_reports" ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-line-dark border-t-ink" />
          ) : (
            <FlagIcon size={16} />
          )}
          {busy === "dismiss_reports" ? BUSY_LABEL.dismiss_reports : "Dismiss reports"}
        </button>
      )}
      <button
        type="button"
        onClick={() => run("remove")}
        disabled={busy !== null}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-danger px-5 text-sm font-bold text-white transition-colors hover:bg-[#a82525] disabled:opacity-60"
      >
        {busy === "remove" ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
        ) : (
          <TrashIcon size={16} />
        )}
        {busy === "remove" ? BUSY_LABEL.remove : "Remove review"}
      </button>
    </div>
  );
}
