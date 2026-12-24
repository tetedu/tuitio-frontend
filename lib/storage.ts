// Browser storage hygiene (#133).
//
// The app does not persist wallet keys, auth tokens, or session state in
// localStorage/sessionStorage. This module is the single cleanup utility used
// on wallet disconnect and session timeout to remove any sensitive entry a
// dependency, an older build, or a future change might have left behind.

/// Substrings that mark a storage key as sensitive. Matching is
/// case-insensitive and intentionally broad.
export const SENSITIVE_KEY_PATTERNS: RegExp[] = [
  /wallet/i,
  /secret/i,
  /seed/i,
  /mnemonic/i,
  /private/i,
  /token/i,
  /session/i,
  /auth/i,
  /freighter/i,
  /address/i,
  /key/i,
];

export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  removeItem(key: string): void;
}

/// True when a storage key may contain wallet, auth, token, or session data.
export function isSensitiveStorageKey(key: string): boolean {
  return SENSITIVE_KEY_PATTERNS.some((pattern) => pattern.test(key));
}

/// Removes every sensitive entry from the given storages (defaults to the
/// browser's localStorage and sessionStorage). Returns the removed keys.
/// Access errors (e.g. disabled storage) are ignored.
export function clearSensitiveStorage(options?: {
  localStorage?: StorageLike | null;
  sessionStorage?: StorageLike | null;
}): string[] {
  const storages: Array<StorageLike | null | undefined> = options
    ? [options.localStorage, options.sessionStorage]
    : typeof window !== "undefined"
      ? [window.localStorage, window.sessionStorage]
      : [];

  const removed: string[] = [];
  for (const storage of storages) {
    if (!storage) continue;
    try {
      const keys: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && isSensitiveStorageKey(key)) keys.push(key);
      }
      for (const key of keys) {
        storage.removeItem(key);
        removed.push(key);
      }
    } catch {
      // Storage can throw in private mode or when disabled; nothing to clear.
    }
  }
  return removed;
}
