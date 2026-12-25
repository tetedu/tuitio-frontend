import { afterEach, describe, expect, it, vi } from "vitest";
import { Networks } from "@stellar/stellar-sdk";

vi.mock("@stellar/freighter-api", () => ({
  isConnected: vi.fn(),
  requestAccess: vi.fn(),
  getAddress: vi.fn(),
  signTransaction: vi.fn(),
}));
vi.mock("@lobstrco/signer-extension-api", () => ({
  isConnected: vi.fn().mockResolvedValue(false),
  getPublicKey: vi.fn(),
  signTransaction: vi.fn(),
}));

import * as freighterApi from "@stellar/freighter-api";
import {
  WALLETS,
  detectWallets,
  getWallet,
  isWalletId,
  loadStoredWallet,
  rabetNetwork,
  saveStoredWallet,
  setActiveWallet,
  walletSigner,
} from "./wallets";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  setActiveWallet("freighter");
});

describe("wallet registry", () => {
  it("lists Freighter, xBull, LOBSTR and Rabet", () => {
    expect(WALLETS.map((w) => w.id)).toEqual(["freighter", "xbull", "lobstr", "rabet"]);
  });

  it("recognises wallet ids", () => {
    expect(isWalletId("xbull")).toBe(true);
    expect(isWalletId("albedo")).toBe(false);
    expect(isWalletId({})).toBe(false);
  });
});

describe("detectWallets", () => {
  it("reports which extensions are injected", async () => {
    vi.mocked(freighterApi.isConnected).mockResolvedValue({ isConnected: true });
    vi.stubGlobal("window", { xBullSDK: {} });
    expect(await detectWallets()).toEqual({
      freighter: true,
      xbull: true,
      lobstr: false,
      rabet: false,
    });
  });

  it("treats a throwing detector as not installed", async () => {
    vi.mocked(freighterApi.isConnected).mockRejectedValue(new Error("boom"));
    vi.stubGlobal("window", {});
    expect((await detectWallets()).freighter).toBe(false);
  });
});

describe("rabetNetwork", () => {
  it("maps passphrases to Rabet network names", () => {
    expect(rabetNetwork(Networks.PUBLIC)).toBe("mainnet");
    expect(rabetNetwork(Networks.TESTNET)).toBe("testnet");
    expect(() => rabetNetwork(Networks.FUTURENET)).toThrow(/Rabet/);
  });
});

describe("adapters", () => {
  it("connects and signs with xBull", async () => {
    const sdk = {
      connect: vi.fn().mockResolvedValue(undefined),
      getPublicKey: vi.fn().mockResolvedValue("GXBULL"),
      signXDR: vi.fn().mockResolvedValue("signed-xdr"),
    };
    vi.stubGlobal("window", { xBullSDK: sdk });
    const xbull = getWallet("xbull");
    expect(await xbull.connect()).toBe("GXBULL");
    expect(sdk.connect).toHaveBeenCalledWith({ canRequestPublicKey: true, canRequestSign: true });
    expect(
      await xbull.signTransaction("xdr", {
        networkPassphrase: Networks.TESTNET,
        address: "GXBULL",
      }),
    ).toBe("signed-xdr");
    expect(sdk.signXDR).toHaveBeenCalledWith("xdr", {
      network: Networks.TESTNET,
      publicKey: "GXBULL",
    });
  });

  it("surfaces Rabet errors", async () => {
    vi.stubGlobal("window", {
      rabet: {
        connect: vi.fn().mockResolvedValue({ publicKey: "", error: "User rejected" }),
        sign: vi.fn(),
      },
    });
    await expect(getWallet("rabet").connect()).rejects.toThrow("User rejected");
  });

  it("signs with Rabet on the mapped network", async () => {
    const sign = vi.fn().mockResolvedValue({ xdr: "rabet-signed" });
    vi.stubGlobal("window", { rabet: { connect: vi.fn(), sign } });
    expect(
      await getWallet("rabet").signTransaction("xdr", {
        networkPassphrase: Networks.TESTNET,
        address: null,
      }),
    ).toBe("rabet-signed");
    expect(sign).toHaveBeenCalledWith("xdr", "testnet");
  });

  it("only restores silently where the wallet can tell", async () => {
    vi.mocked(freighterApi.isConnected).mockResolvedValue({ isConnected: true });
    vi.mocked(freighterApi.getAddress).mockResolvedValue({ address: "" });
    expect(await getWallet("freighter").restore()).toBeNull();
    expect(await getWallet("xbull").restore()).toBeUndefined();
  });

  it("rejects a Freighter signature that came back empty", async () => {
    vi.mocked(freighterApi.signTransaction).mockResolvedValue({
      signedTxXdr: "",
      signerAddress: "",
    });
    await expect(
      getWallet("freighter").signTransaction("xdr", {
        networkPassphrase: Networks.TESTNET,
        address: "G1",
      }),
    ).rejects.toThrow("Freighter declined");
  });
});

describe("walletSigner", () => {
  it("signs with the active wallet in the shape the contract client expects", async () => {
    const sdk = {
      connect: vi.fn(),
      getPublicKey: vi.fn(),
      signXDR: vi.fn().mockResolvedValue("via-xbull"),
    };
    vi.stubGlobal("window", { xBullSDK: sdk });
    setActiveWallet("xbull");
    const sign = walletSigner(Networks.TESTNET, "GME");
    expect(await sign("xdr")).toEqual({ signedTxXdr: "via-xbull", signerAddress: "GME" });
    expect(freighterApi.signTransaction).not.toHaveBeenCalled();
  });
});

describe("stored wallet", () => {
  function memoryStorage() {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
    };
  }

  it("round-trips the chosen wallet", () => {
    const storage = memoryStorage();
    saveStoredWallet(storage, { walletId: "rabet", address: "GABC" });
    expect(loadStoredWallet(storage)).toEqual({ walletId: "rabet", address: "GABC" });
    saveStoredWallet(storage, null);
    expect(loadStoredWallet(storage)).toBeNull();
  });

  it("ignores corrupt or unknown entries", () => {
    const storage = memoryStorage();
    storage.setItem("tuitio.wallet", "{not json");
    expect(loadStoredWallet(storage)).toBeNull();
    storage.setItem("tuitio.wallet", JSON.stringify({ walletId: "other", address: "G" }));
    expect(loadStoredWallet(storage)).toBeNull();
    expect(loadStoredWallet(undefined)).toBeNull();
  });
});
