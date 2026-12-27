export const REPORT_REASONS = [
  "Spam or promotional",
  "Offensive language",
  "Fake or irrelevant",
  "Harassment",
  "Other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const ORDER_STATUS_LABELS: Record<string, string> = {
  placed: "Order placed",
  preparing: "Being prepared",
  out_for_delivery: "Out for delivery",
  completed: "Delivered",
  cancelled: "Cancelled",
};

export const PRICE_FOR_TWO_OPTIONS = [
  { value: "", label: "Any price" },
  { value: "low", label: "₹ Under 400" },
  { value: "mid", label: "₹400 – ₹650" },
  { value: "high", label: "₹650+" },
] as const;
