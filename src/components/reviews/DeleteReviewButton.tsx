"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/format";
import { TrashIcon } from "../Icons";
import { useToast } from "../ToastProvider";
import { ConfirmDialog } from "../ui/ConfirmDialog";

/** Deletes the viewer's own review after an explicit confirmation. */
export function DeleteReviewButton({
  reviewId,
  restaurantName,
  redirectTo,
  variant = "text",
  className,
}: {
  reviewId: number;
  restaurantName: string;
  redirectTo?: string;
  variant?: "text" | "button";
  className?: string;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    setBusy(true);
    try {
      const res = await fetch(`/api/reviews/${reviewId}`, { method: "DELETE" });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        toast(data?.error ?? "We couldn't delete your review right now. Please try again.", "error");
        setBusy(false);
        setOpen(false);
        return;
      }
      toast("Your review was deleted.", "success");
      setBusy(false);
      setOpen(false);
      if (redirectTo) {
        router.push(redirectTo);
      }
      router.refresh();
    } catch {
      toast("We couldn't reach BiteBoard. Check your connection and try again.", "error");
      setBusy(false);
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          variant === "button"
            ? "inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-xs font-semibold text-danger transition-colors hover:border-danger/40 hover:bg-danger-soft"
            : "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-muted transition-colors hover:bg-danger-soft hover:text-danger",
          className
        )}
      >
        <TrashIcon size={14} />
        Delete
      </button>

      <ConfirmDialog
        open={open}
        title="Delete this review?"
        description={`Your review and its photos will be permanently removed from ${restaurantName}, and the restaurant's rating will be recalculated. This can't be undone.`}
        confirmLabel="Delete review"
        cancelLabel="Keep review"
        danger
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setOpen(false)}
      />
    </>
  );
}
