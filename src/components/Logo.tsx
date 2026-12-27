import Link from "next/link";
import { cn } from "@/lib/format";

export function LogoMark({ size = 36, className }: { size?: number; className?: string }) {
  const id = `bb-logo-${size}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#F4642F" />
          <stop offset="1" stopColor="#D23610" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${id})`} />
      <circle cx="31.5" cy="8.5" r="2.6" fill="#FFF8F1" opacity="0.92" />
      <text
        x="18.5"
        y="29"
        textAnchor="middle"
        fontFamily="Georgia, 'Times New Roman', serif"
        fontWeight="700"
        fontSize="25"
        fill="#ffffff"
      >
        b
      </text>
    </svg>
  );
}

export function Logo({
  className,
  markSize = 34,
  href = "/",
  onClick,
}: {
  className?: string;
  markSize?: number;
  href?: string;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-label="BiteBoard home"
      className={cn("inline-flex shrink-0 items-center gap-2.5 rounded-full", className)}
    >
      <LogoMark size={markSize} />
      <span className="font-display text-[23px] font-black leading-none tracking-tight text-ink">
        Bite<span className="text-flame">Board</span>
      </span>
    </Link>
  );
}
