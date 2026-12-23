import { describe, expect, it } from "vitest";
import {
  clearSensitiveStorage,
  isSensitiveStorageKey,
  type StorageLike,
} from "./storage";

function memoryStorage(entries: Record<string, string>): StorageLike {
  const data = new Map(Object.entries(entries));
  return {
    get length() {
      return data.size;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

describe("sensitive storage cleanup", () => {
  it("classifies wallet, token, and session keys as sensitive", () => {
    expect(isSensitiveStorageKey("tuitio.walletAddress")).toBe(true);
    expect(isSensitiveStorageKey("freighter-session")).toBe(true);
    expect(isSensitiveStorageKey("authToken")).toBe(true);
    expect(isSensitiveStorageKey("secretSeed")).toBe(true);
    expect(isSensitiveStorageKey("ui.theme")).toBe(false);
  });

  it("removes sensitive entries from both storages and keeps safe ones", () => {
    const local = memoryStorage({
      "tuitio.address": "GADDRESS",
      "auth_token": "abc",
      "ui.theme": "dark",
    });
    const session = memoryStorage({
      "freighter.session": "1",
      "secretKey": "S...",
      "preferred-layout": "grid",
    });

    const removed = clearSensitiveStorage({
      localStorage: local,
      sessionStorage: session,
    });

    expect(removed.sort()).toEqual(
      ["auth_token", "freighter.session", "secretKey", "tuitio.address"].sort(),
    );
    const remainingLocal: string[] = [];
    for (let i = 0; i < local.length; i += 1) {
      remainingLocal.push(local.key(i) ?? "");
    }
    const remainingSession: string[] = [];
    for (let i = 0; i < session.length; i += 1) {
      remainingSession.push(session.key(i) ?? "");
    }
    expect(remainingLocal).toEqual(["ui.theme"]);
    expect(remainingSession).toEqual(["preferred-layout"]);
  });

  it("ignores missing or failing storage", () => {
    expect(clearSensitiveStorage({ localStorage: null, sessionStorage: null })).toEqual([]);
    const failing: StorageLike = {
      get length(): number {
        throw new Error("blocked");
      },
      key() {
        throw new Error("blocked");
      },
      removeItem() {
        throw new Error("blocked");
      },
    };
    expect(clearSensitiveStorage({ localStorage: failing })).toEqual([]);
  });
});
