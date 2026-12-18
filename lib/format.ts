// Formatting helpers shared across pages and components.

export function shortAddress(address: string, size = 4): string {
  if (address.length <= size * 2 + 3) return address;
  return `${address.slice(0, size)}…${address.slice(-size)}`;
}

// Contract amounts are integers in the token's smallest unit.
// Amounts arrive as strings from the backend (JSON string mode).
// Format without going through JavaScript `number` to avoid IEEE-754 precision
// loss for values above Number.MAX_SAFE_INTEGER (9,007,199,254,740,991).
// Accepts string, number, or bigint; always converts to string internally.
function stripTrailingZeros(s: string): string {
  const cleaned = s.replace(/0+$/, "");
  // Return empty string when all digits were zero (no fractional part).
  return cleaned.length > 0 ? cleaned : "";
}

/// Format a smallest-unit amount, without passing through JavaScript `number`
/// to avoid IEEE-754 precision loss for values above Number.MAX_SAFE_INTEGER.
export function formatAmount(
  amount: string | number | bigint,
  decimals: number,
  symbol: string,
): string {
  // Always convert to string to enable string-based formatting and avoid
  // precision loss from IEEE-754 Number for large values.
  const s = String(amount);

  // Fast path: if decimals is 0, just return the integer string.
  if (decimals === 0) {
    return `${s} ${symbol}`;
  }

  let wholePart: string;
  let fractionalPart: string;

  if (s.length <= decimals) {
    // The string is shorter than the decimal places count.
    // Pad with leading zeros to get the fractional part, whole is "0".
    fractionalPart = s.padStart(decimals, "0");
    wholePart = "0";
  } else {
    // The string is longer than or equal to the decimal places count.
    // Whole part is everything except the last `decimals` digits.
    // Fractional part is the last `decimals` digits.
    wholePart = s.slice(0, s.length - decimals) || "0";
    fractionalPart = s.slice(s.length - decimals);
  }

  // Strip trailing zeros from the fractional part.
  // If nothing remains, the value is a whole number — output just the whole part.
  const fractional = stripTrailingZeros(fractionalPart);
  if (fractional === "") {
    return `${wholePart} ${symbol}`;
  }

  // Otherwise output whole.fraction (trailing zeros have already been stripped).
  return `${wholePart}.${fractional} ${symbol}`;
}

export function formatTimestamp(seconds: number): string {
  if (!seconds) return "—";
  return new Date(seconds * 1000).toLocaleString();
}

export const GRANT_STATUS_LABEL: Record<string, string> = {
  active: "Active",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const TERM_STATUS_LABEL: Record<string, string> = {
  pending: "Awaiting attestation",
  attested: "Attested — dispute window open",
  disputed: "Disputed — awaiting resolution",
  released: "Released to institution",
  refunded: "Refunded to sponsor",
};

export const TERM_STATUS_STYLE: Record<string, string> = {
  pending: "bg-neutral-800 text-neutral-300",
  attested: "bg-amber-500/15 text-amber-300",
  disputed: "bg-red-500/15 text-red-300",
  released: "bg-emerald-500/15 text-emerald-300",
  refunded: "bg-sky-500/15 text-sky-300",
};

/// Renders the time left until a unix timestamp as a coarse countdown.
/// Returns null once the moment has passed, so callers can switch UI.
export function countdownTo(unixSeconds: number, nowMs: number): string | null {
  if (!unixSeconds) return null;
  const remaining = unixSeconds * 1000 - nowMs;
  if (remaining <= 0) return null;

  const minutes = Math.floor(remaining / 60_000);
  const days = Math.floor(minutes / (60 * 24));
  const hours = Math.floor((minutes % (60 * 24)) / 60);
  const mins = minutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m`;
  return "under a minute";
}