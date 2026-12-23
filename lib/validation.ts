// Shared input sanitization and validation helpers for every form field that
// can reach the backend API or a Soroban contract.
//
// Rules:
// - Text fields strip ASCII/Unicode control characters before state or submit.
// - Address fields are checked against the Stellar ed25519 public key format
//   (StrKey: `G` + 55 base32 characters, uppercase A-Z and 2-7).
// - Numeric fields only ever contain digits and, where allowed, one decimal
//   point; values are re-validated on submit instead of trusting the DOM.

/// C0 control characters, DEL, and C1 control characters.
const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/g;

/// Stellar ed25519 public key: 56 characters, `G` followed by base32.
const STELLAR_PUBLIC_KEY = /^G[A-Z2-7]{55}$/;

/// Stellar contract / C-address (Soroban): 56 characters, `C` + base32.
const STELLAR_CONTRACT_ID = /^C[A-Z2-7]{55}$/;

/// Removes control characters from any free-text input.
export function stripControlChars(value: string): string {
  return value.replace(CONTROL_CHARS, "");
}

/// Strips control characters and caps the length so a single field cannot
/// grow without bound. Trimming is left to the caller when a submit happens.
export function sanitizeText(value: string, maxLength = 256): string {
  const clean = stripControlChars(value);
  return maxLength > 0 ? clean.slice(0, maxLength) : clean;
}

/// True when `value` is a syntactically valid Stellar public key.
export function isValidStellarAddress(value: string): boolean {
  return STELLAR_PUBLIC_KEY.test(value.trim());
}

/// True when `value` is a syntactically valid Soroban contract ID.
export function isValidStellarContractId(value: string): boolean {
  return STELLAR_CONTRACT_ID.test(value.trim());
}

/// Normalizes an address field to the exact form accepted by the contracts.
export function normalizeStellarAddress(value: string): string {
  return stripControlChars(value).trim();
}

/// Keeps only digits and at most one decimal point. Amount inputs pass their
/// token's precision so extra fractional digits are rejected as they are
/// typed instead of being rounded later.
export function sanitizeDecimalInput(value: string, maxDecimals = 18): string {
  const stripped = stripControlChars(value).replace(/[^\d.]/g, "");
  const dot = stripped.indexOf(".");
  if (dot === -1) return stripped;

  const whole = stripped.slice(0, dot);
  const fraction = stripped.slice(dot + 1).replace(/\./g, "");
  const cappedFraction =
    maxDecimals > 0 ? fraction.slice(0, maxDecimals) : "";
  if (maxDecimals <= 0) return whole;
  return `${whole}.${cappedFraction}`;
}

/// Keeps only digits, capped to `maxLength` characters.
export function sanitizeIntegerInput(value: string, maxLength = 3): string {
  return stripControlChars(value)
    .replace(/\D/g, "")
    .slice(0, maxLength);
}

/// Parses a positive decimal amount string. Returns null for empty, zero,
/// negative, non-numeric, or out-of-range values.
export function parsePositiveAmount(value: string): number | null {
  const trimmed = stripControlChars(value).trim();
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

/// Number of digits after the decimal point in a validated decimal string.
export function decimalPlaces(value: string): number {
  const dot = value.indexOf(".");
  return dot === -1 ? 0 : value.length - dot - 1;
}

/// Parses an integer string only when it is fully inside `[min, max]`.
export function parseIntegerInRange(
  value: string,
  min: number,
  max: number,
): number | null {
  const trimmed = stripControlChars(value).trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) return null;
  return parsed;
}
