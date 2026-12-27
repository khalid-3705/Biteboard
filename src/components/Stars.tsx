import { cn } from "@/lib/format";
import { StarIcon } from "./Icons";

/**
 * Accessible 5-star display that supports fractional fills (e.g. 4.43).
 * Renders a muted star row and overlays a clipped gold row.
 */
export function Stars({
  value,
  size = 16,
  className,
}: {
  value: number;
  size?: number;
  className?: string;
}) {
  const safe = Math.max(0, Math.min(5, Number.isFinite(value) ? value : 0));
  const pct = (safe / 5) * 100;
  return (
    <span
      role="img"
      aria-label={`${safe.toFixed(1)} out of 5 stars`}
      className={cn("relative inline-flex shrink-0 leading-none", className)}
    >
      <span className="flex text-line-dark">
        {[0, 1, 2, 3, 4].map((i) => (
          <StarIcon key={i} size={size} className="shrink-0" />
        ))}
      </span>
      <span
        className="absolute inset-y-0 left-0 flex overflow-hidden text-gold"
        style={{ width: `${pct}%` }}
        aria-hidden
      >
        {[0, 1, 2, 3, 4].map((i) => (
          <StarIcon key={i} size={size} className="shrink-0" />
        ))}
      </span>
    </span>
  );
}
