// Deterministic formatting helpers (safe to run on both server and client,
// no locale/ICU dependence, so React hydration never mismatches).

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toDate(value: string | number | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** Format a number as Indian Rupees, e.g. 1234.5 -> "₹1,234.50", 249 -> "₹249". */
export function formatINR(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(n)) return "₹0";
  const negative = n < 0;
  const rounded = Math.round(Math.abs(n) * 100) / 100;
  const isInt = Math.abs(rounded - Math.round(rounded)) < 0.005;
  const [intPart, decPart] = (isInt ? String(Math.round(rounded)) : rounded.toFixed(2)).split(".");
  let last3 = intPart.slice(-3);
  const rest = intPart.slice(0, -3);
  if (rest) last3 = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + last3;
  return `${negative ? "-" : ""}₹${last3}${decPart ? `.${decPart}` : ""}`;
}

/** 12 Dec 2026 (IST) */
export function formatDate(value: string | number | Date): string {
  const d = new Date(toDate(value).getTime() + IST_OFFSET_MS);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** 12 Dec 2026, 4:35 PM (IST) */
export function formatDateTime(value: string | number | Date): string {
  const d = new Date(toDate(value).getTime() + IST_OFFSET_MS);
  let hours = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hours}:${minutes} ${suffix}`;
}

/** Short day + month, e.g. "12 Dec" (IST) */
export function formatShortDate(value: string | number | Date): string {
  const d = new Date(toDate(value).getTime() + IST_OFFSET_MS);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

export function pluralize(count: number, singular: string, plural?: string): string {
  return count === 1 ? singular : plural ?? `${singular}s`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** Stable avatar colour index (0-5) derived from a name. */
export function avatarTone(name: string): number {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return hash % 6;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const TAX_RATE = 0.05;

/** Sanitise a post-login redirect target so it can only be a local path. */
export function safeNextPath(next: unknown, fallback = "/"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
