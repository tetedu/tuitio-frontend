// Grant creation drafts (#118). A sponsor can park a half-filled form in the
// browser and resume it later. Drafts hold form fields only: never a signature,
// key or transaction. Every storage access is guarded, because localStorage is
// missing or throws in private windows and when site data is blocked.

export interface GrantDraftFields {
  institution: string;
  beneficiary: string;
  termAmount: string;
  termsTotal: string;
}

export interface GrantDraft extends GrantDraftFields {
  id: string;
  savedAt: number;
}

export const GRANT_DRAFTS_KEY = "tuitio:grant-drafts:v1";
export const MAX_GRANT_DRAFTS = 10;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isDraft(value: unknown): value is GrantDraft {
  if (!value || typeof value !== "object") return false;
  const d = value as Record<string, unknown>;
  return (
    typeof d.id === "string" &&
    typeof d.savedAt === "number" &&
    typeof d.institution === "string" &&
    typeof d.beneficiary === "string" &&
    typeof d.termAmount === "string" &&
    typeof d.termsTotal === "string"
  );
}

/** Saved drafts, newest first. Corrupt or foreign data reads as no drafts. */
export function loadDrafts(storage: StorageLike | null = defaultStorage()): GrantDraft[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(GRANT_DRAFTS_KEY) ?? "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isDraft).sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

function persist(drafts: GrantDraft[], storage: StorageLike | null): boolean {
  if (!storage) return false;
  try {
    storage.setItem(GRANT_DRAFTS_KEY, JSON.stringify(drafts));
    return true;
  } catch {
    return false;
  }
}

/** True when the form has nothing worth keeping (only the untouched defaults). */
export function isBlankDraft(fields: GrantDraftFields): boolean {
  return !fields.beneficiary.trim();
}

/**
 * Saves a draft and returns the new list. The oldest drafts beyond
 * MAX_GRANT_DRAFTS are dropped. Returns null when storage is unavailable or
 * full, so the caller can say the draft was not saved instead of pretending.
 */
export function saveDraft(
  fields: GrantDraftFields,
  now: number = Date.now(),
  storage: StorageLike | null = defaultStorage(),
): GrantDraft[] | null {
  const draft: GrantDraft = {
    ...fields,
    id: `${now}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: now,
  };
  const next = [draft, ...loadDrafts(storage)].slice(0, MAX_GRANT_DRAFTS);
  return persist(next, storage) ? next : null;
}

export function deleteDraft(
  id: string,
  storage: StorageLike | null = defaultStorage(),
): GrantDraft[] {
  const next = loadDrafts(storage).filter((d) => d.id !== id);
  persist(next, storage);
  return next;
}
