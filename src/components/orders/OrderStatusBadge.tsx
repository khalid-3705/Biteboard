import { ORDER_STATUS_LABELS } from "@/lib/constants";
import { cn } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";

const TONES: Record<OrderStatus, string> = {
  placed: "border-flame/25 bg-flame-soft text-flame-dark",
  preparing: "border-[#f0d190] bg-[#fff4d6] text-[#8a5600]",
  out_for_delivery: "border-plum/20 bg-plum-soft text-plum",
  completed: "border-basil/20 bg-basil-soft text-basil",
  cancelled: "border-danger/20 bg-danger-soft text-danger",
};

const DOTS: Record<OrderStatus, string> = {
  placed: "bg-flame",
  preparing: "bg-gold",
  out_for_delivery: "bg-plum",
  completed: "bg-basil",
  cancelled: "bg-danger",
};

export function OrderStatusBadge({
  status,
  size = "md",
}: {
  status: OrderStatus;
  size?: "sm" | "md";
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border font-bold",
        TONES[status] ?? TONES.placed,
        size === "sm" ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
      )}
    >
      <span
        aria-hidden
        className={cn("h-1.5 w-1.5 rounded-full", DOTS[status] ?? DOTS.placed)}
      />
      {ORDER_STATUS_LABELS[status] ?? status}
    </span>
  );
}
