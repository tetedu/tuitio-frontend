import { describe, it, expect } from "vitest";
import {
  GRANT_DRAFTS_KEY,
  MAX_GRANT_DRAFTS,
  deleteDraft,
  isBlankDraft,
  loadDrafts,
  saveDraft,
} from "./grantDrafts";

function memoryStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(GRANT_DRAFTS_KEY, initial);
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

const fields = { institution: "GINST", beneficiary: "GSTUDENT", termAmount: "50", termsTotal: "3" };

describe("grant drafts", () => {
  it("saves and loads newest first", () => {
    const s = memoryStorage();
    saveDraft({ ...fields, beneficiary: "GA" }, 1, s);
    saveDraft({ ...fields, beneficiary: "GB" }, 2, s);
    expect(loadDrafts(s).map((d) => d.beneficiary)).toEqual(["GB", "GA"]);
  });

  it("deletes one draft by id", () => {
    const s = memoryStorage();
    saveDraft(fields, 1, s);
    const [keep, drop] = saveDraft(fields, 2, s)!;
    expect(deleteDraft(drop.id, s).map((d) => d.id)).toEqual([keep.id]);
    expect(loadDrafts(s)).toHaveLength(1);
  });

  it("keeps only the newest MAX_GRANT_DRAFTS", () => {
    const s = memoryStorage();
    for (let i = 0; i < MAX_GRANT_DRAFTS + 3; i++) saveDraft(fields, i, s);
    const drafts = loadDrafts(s);
    expect(drafts).toHaveLength(MAX_GRANT_DRAFTS);
    expect(drafts[0].savedAt).toBe(MAX_GRANT_DRAFTS + 2);
  });

  it("reads corrupt or foreign data as empty", () => {
    expect(loadDrafts(memoryStorage("{not json"))).toEqual([]);
    expect(loadDrafts(memoryStorage('{"a":1}'))).toEqual([]);
    expect(loadDrafts(memoryStorage('[{"id":1}]'))).toEqual([]);
  });

  it("reports failure instead of throwing when storage is missing or full", () => {
    expect(loadDrafts(null)).toEqual([]);
    expect(saveDraft(fields, 1, null)).toBeNull();
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(saveDraft(fields, 1, full)).toBeNull();
  });

  it("treats a form with no beneficiary as blank", () => {
    expect(isBlankDraft({ ...fields, beneficiary: "  " })).toBe(true);
    expect(isBlankDraft(fields)).toBe(false);
  });
});
