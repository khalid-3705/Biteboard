import { cn, formatDateTime } from "@/lib/format";
import type { OrderStatus } from "@/lib/types";
import { AlertIcon, CheckIcon } from "../Icons";

const STEPS: Array<{
  key: "placed" | "preparing" | "out_for_delivery" | "completed";
  label: string;
  description: string;
}> = [
  { key: "placed", label: "Order placed", description: "We've received your order." },
  { key: "preparing", label: "Being prepared", description: "The kitchen is cooking your food." },
  { key: "out_for_delivery", label: "Out for delivery", description: "Your rider is on the way." },
  { key: "completed", label: "Delivered", description: "Enjoy your meal!" },
];

function currentIndex(status: OrderStatus): number {
  switch (status) {
    case "placed":
      return 0;
    case "preparing":
      return 1;
    case "out_for_delivery":
      return 2;
    case "completed":
      return 3;
    default:
      return -1;
  }
}

/** Horizontal progress steps for active orders; cancelled orders get a notice. */
export function OrderStatusTimeline({
  status,
  createdAt,
  completedAt,
}: {
  status: OrderStatus;
  createdAt: string;
  completedAt: string | null;
}) {
  if (status === "cancelled") {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-danger/25 bg-danger-soft px-4 py-3.5 text-sm text-danger">
        <AlertIcon size={19} className="mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          <strong className="font-bold">This order was cancelled.</strong> You weren&apos;t charged
          for it. Feel free to order again whenever you&apos;re hungry.
        </p>
      </div>
    );
  }

  const index = currentIndex(status);

  return (
    <ol className="grid gap-4 sm:grid-cols-4 sm:gap-0" aria-label="Order progress">
      {STEPS.map((step, i) => {
        const done = i < index;
        const active = i === index;
        const reached = i <= index;
        const isLast = index === 3;
        return (
          <li key={step.key} className="relative flex gap-3 sm:flex-col sm:gap-0">
            {/* Connector (desktop) */}
            {i < STEPS.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-[17px] top-9 hidden h-0.5 w-[calc(100%-36px)] sm:block",
                  i < index ? "bg-basil" : "bg-line-dark"
                )}
              />
            )}
            <div className="relative z-10 flex items-center gap-3 sm:flex-col sm:items-start">
              <span
                className={cn(
                  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-xs font-extrabold transition-colors",
                  done && "border-basil bg-basil text-white",
                  active && isLast && "border-basil bg-basil text-white",
                  active && !isLast && "border-flame bg-flame text-white shadow-[0_0_0_5px_rgba(232,69,31,0.14)]",
                  !reached && "border-line-dark bg-white text-muted"
                )}
                aria-current={active ? "step" : undefined}
              >
                {done || (active && isLast) ? <CheckIcon size={16} /> : i + 1}
              </span>
              <div className="sm:mt-3 sm:pr-4">
                <p
                  className={cn(
                    "text-sm font-bold",
                    reached ? "text-ink" : "text-muted"
                  )}
                >
                  {step.label}
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  {active && status === "placed"
                    ? `Placed ${formatDateTime(createdAt)}`
                    : active && status === "completed" && completedAt
                      ? `Delivered ${formatDateTime(completedAt)}`
                      : step.description}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
