// Stellar wallet adapters. Each browser wallet exposes a different API, so
// every adapter normalises it to the same four operations: detect the
// extension, ask for the account, (optionally) restore it silently, and sign a
// transaction envelope. Nothing here touches React; the WalletProvider picks an
// adapter and the contract clients sign through `walletSigner`.

import * as freighterApi from "@stellar/freighter-api";
import { Networks } from "@stellar/stellar-sdk";

export type WalletId = "freighter" | "xbull" | "lobstr" | "rabet";

export interface SignOptions {
  networkPassphrase: string;
  address: string | null;
}

export interface WalletAdapter {
  id: WalletId;
  name: string;
  /// Where to get the extension when it is not detected.
  installUrl: string;
  /// True when the browser extension is present (not necessarily authorised).
  isAvailable: () => Promise<boolean>;
  /// Prompts the user to share an account; resolves to its G… address.
  connect: () => Promise<string>;
  /// Resolves an already-authorised account without prompting. `null` means
  /// the wallet says no account is authorised; `undefined` means the wallet
  /// cannot tell without prompting, so the provider falls back to the address
  /// it remembered from the last session.
  restore: () => Promise<string | null | undefined>;
  /// Signs a base64 transaction envelope and resolves to the signed envelope.
  signTransaction: (xdr: string, opts: SignOptions) => Promise<string>;
}

// ---- injected globals ------------------------------------------------------

interface XBullSdk {
  connect: (perms: { canRequestPublicKey: boolean; canRequestSign: boolean }) => Promise<unknown>;
  getPublicKey: () => Promise<string>;
  signXDR: (xdr: string, opts?: { network?: string; publicKey?: string }) => Promise<string>;
}

interface RabetApi {
  connect: () => Promise<{ publicKey: string; error?: string }>;
  sign: (xdr: string, network: string) => Promise<{ xdr: string; error?: string }>;
}

type WalletWindow = { xBullSDK?: XBullSdk; rabet?: RabetApi };

function injected(): WalletWindow {
  return typeof window === "undefined" ? {} : (window as unknown as WalletWindow);
}

// ---- helpers ----------------------------------------------------------------

function requireAddress(address: string | null | undefined, wallet: string): string {
  if (!address) throw new Error(`${wallet} did not return an account`);
  return address;
}

/// Rabet names networks rather than taking a passphrase.
export function rabetNetwork(networkPassphrase: string): "mainnet" | "testnet" {
  if (networkPassphrase === Networks.PUBLIC) return "mainnet";
  if (networkPassphrase === Networks.TESTNET) return "testnet";
  throw new Error("Rabet only signs for the Stellar public network or testnet");
}

// ---- adapters ---------------------------------------------------------------

const freighter: WalletAdapter = {
  id: "freighter",
  name: "Freighter",
  installUrl: "https://www.freighter.app/",
  isAvailable: async () => {
    try {
      return (await freighterApi.isConnected()).isConnected;
    } catch {
      return false;
    }
  },
  connect: async () => {
    const res = await freighterApi.requestAccess();
    if (res.error) throw new Error(String(res.error));
    return requireAddress(res.address, "Freighter");
  },
  restore: async () => {
    const connected = await freighterApi.isConnected();
    if (!connected.isConnected) return null;
    const { address } = await freighterApi.getAddress();
    return address || null;
  },
  signTransaction: async (xdr, { networkPassphrase, address }) => {
    const result = await freighterApi.signTransaction(xdr, {
      networkPassphrase,
      address: address ?? undefined,
    });
    if (result.error || !result.signedTxXdr) {
      throw new Error("Freighter declined to sign the transaction");
    }
    return result.signedTxXdr;
  },
};

const xbull: WalletAdapter = {
  id: "xbull",
  name: "xBull",
  installUrl: "https://xbull.app/",
  isAvailable: async () => Boolean(injected().xBullSDK),
  connect: async () => {
    const sdk = injected().xBullSDK;
    if (!sdk) throw new Error("xBull is not installed");
    await sdk.connect({ canRequestPublicKey: true, canRequestSign: true });
    return requireAddress(await sdk.getPublicKey(), "xBull");
  },
  restore: async () => undefined,
  signTransaction: async (xdr, { networkPassphrase, address }) => {
    const sdk = injected().xBullSDK;
    if (!sdk) throw new Error("xBull is not installed");
    const signed = await sdk.signXDR(xdr, {
      network: networkPassphrase,
      publicKey: address ?? undefined,
    });
    if (!signed) throw new Error("xBull declined to sign the transaction");
    return signed;
  },
};

const lobstr: WalletAdapter = {
  id: "lobstr",
  name: "LOBSTR",
  installUrl: "https://lobstr.co/signer-extension/",
  // Loaded lazily so the extension bridge never runs during a server render.
  isAvailable: async () => {
    try {
      const api = await import("@lobstrco/signer-extension-api");
      return await api.isConnected();
    } catch {
      return false;
    }
  },
  connect: async () => {
    const api = await import("@lobstrco/signer-extension-api");
    if (!(await api.isConnected())) throw new Error("LOBSTR extension is not installed");
    return requireAddress(await api.getPublicKey(), "LOBSTR");
  },
  restore: async () => undefined,
  signTransaction: async (xdr) => {
    const api = await import("@lobstrco/signer-extension-api");
    const signed = await api.signTransaction(xdr);
    if (!signed) throw new Error("LOBSTR declined to sign the transaction");
    return signed;
  },
};

const rabet: WalletAdapter = {
  id: "rabet",
  name: "Rabet",
  installUrl: "https://rabet.io/",
  isAvailable: async () => Boolean(injected().rabet),
  connect: async () => {
    const api = injected().rabet;
    if (!api) throw new Error("Rabet is not installed");
    const res = await api.connect();
    if (res.error) throw new Error(res.error);
    return requireAddress(res.publicKey, "Rabet");
  },
  restore: async () => undefined,
  signTransaction: async (xdr, { networkPassphrase }) => {
    const api = injected().rabet;
    if (!api) throw new Error("Rabet is not installed");
    const res = await api.sign(xdr, rabetNetwork(networkPassphrase));
    if (res.error || !res.xdr)
      throw new Error(res.error || "Rabet declined to sign the transaction");
    return res.xdr;
  },
};

/// Every supported wallet, in the order the picker lists them.
export const WALLETS: readonly WalletAdapter[] = [freighter, xbull, lobstr, rabet];

export function isWalletId(value: unknown): value is WalletId {
  return typeof value === "string" && WALLETS.some((w) => w.id === value);
}

export function getWallet(id: WalletId): WalletAdapter {
  const wallet = WALLETS.find((w) => w.id === id);
  if (!wallet) throw new Error(`Unknown wallet: ${id}`);
  return wallet;
}

/// Which wallets are installed right now. Extensions inject after page load,
/// so callers re-run this each time the picker opens.
export async function detectWallets(
  wallets: readonly WalletAdapter[] = WALLETS,
): Promise<Record<WalletId, boolean>> {
  const entries = await Promise.all(
    wallets.map(async (w) => [w.id, await w.isAvailable().catch(() => false)] as const),
  );
  return Object.fromEntries(entries) as Record<WalletId, boolean>;
}

// ---- the active wallet ----------------------------------------------------

// The provider records which wallet the user connected so contract writes made
// anywhere in the app sign with it. One wallet is connected at a time.
let activeWalletId: WalletId = "freighter";

export function setActiveWallet(id: WalletId): void {
  activeWalletId = id;
}

export function getActiveWallet(): WalletAdapter {
  return getWallet(activeWalletId);
}

/// A signer shaped for the stellar-sdk contract Client, backed by whichever
/// wallet is connected.
export function walletSigner(networkPassphrase: string, address: string | null) {
  return async (xdr: string) => {
    const wallet = getActiveWallet();
    const signedTxXdr = await wallet.signTransaction(xdr, { networkPassphrase, address });
    return { signedTxXdr, signerAddress: address ?? "" };
  };
}

// ---- remembered session -----------------------------------------------------

const STORAGE_KEY = "tuitio.wallet";

export interface StoredWallet {
  walletId: WalletId;
  address: string;
}

export function loadStoredWallet(
  storage: Pick<Storage, "getItem"> | undefined,
): StoredWallet | null {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredWallet>;
    if (!isWalletId(parsed.walletId) || typeof parsed.address !== "string" || !parsed.address) {
      return null;
    }
    return { walletId: parsed.walletId, address: parsed.address };
  } catch {
    return null;
  }
}

export function saveStoredWallet(
  storage: Pick<Storage, "setItem" | "removeItem"> | undefined,
  value: StoredWallet | null,
): void {
  try {
    if (!storage) return;
    if (value) storage.setItem(STORAGE_KEY, JSON.stringify(value));
    else storage.removeItem(STORAGE_KEY);
  } catch {
    // Private mode or storage disabled: the session simply is not remembered.
  }
}
