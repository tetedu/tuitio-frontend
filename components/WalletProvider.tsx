"use client";

// React context holding the connected wallet and its address. All contract
// writes sign through the active wallet (see `walletSigner` in lib/wallets),
// but every signature is first checked against the in-memory session, the
// configured network and the known Tuitio contracts (the security layer added
// for #134/#135), so multi-wallet support never bypasses those guards.

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  getActiveWallet,
  getWallet,
  isWalletId,
  loadStoredWallet,
  saveStoredWallet,
  setActiveWallet,
  walletSigner as rawWalletSigner,
  type WalletId,
} from "@/lib/wallets";
import { WalletPicker } from "./WalletPicker";
import { loadFreighter } from "@/lib/freighter";
import { env } from "@/lib/env";
import { isValidStellarAddress } from "@/lib/validation";
import { walletErrorMessage } from "@/lib/walletErrors";
import { clearSensitiveStorage } from "@/lib/storage";
import {
  endSession,
  getSessionTimeoutMs,
  isSessionActive,
  startSession,
  touchSession,
} from "@/lib/session";
import {
  assertNetworkMatches,
  assertSignerResult,
  assertSigningRequest,
  WalletSecurityError,
} from "@/lib/walletSecurity";

interface WalletState {
  address: string | null;
  walletId: WalletId | null;
  walletName: string | null;
  connecting: boolean;
  error: string | null;
  /// Whether the in-memory session expired through inactivity.
  sessionExpired: boolean;
  /// With a wallet id, connects that wallet. Without one (or when used
  /// directly as an onClick handler) it opens the wallet picker.
  connect: (walletId?: unknown) => Promise<void>;
  /// Forgets the address in this app. Extensions have no revoke call, so an
  /// authorized wallet is restored again on the next full page load.
  disconnect: () => void;
  /// Network passphrase the active wallet reports, or null when disconnected,
  /// not on Freighter, or the wallet has not answered.
  network: string | null;
  /// Whether the wallet is on a network other than the one this app expects,
  /// or null when it cannot be determined.
  wrongNetwork: boolean | null;
  /// Whether at least one supported wallet extension is detected.
  isFreighterInstalled: boolean;
}

const WalletContext = createContext<WalletState>({
  address: null,
  walletId: null,
  walletName: null,
  connecting: false,
  error: null,
  sessionExpired: false,
  connect: async () => {},
  disconnect: () => {},
  network: null,
  wrongNetwork: null,
  isFreighterInstalled: false,
});

const ACTIVITY_EVENTS = [
  "mousemove",
  "mousedown",
  "keydown",
  "touchstart",
  "scroll",
  "click",
] as const;

function browserStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * React context that holds the connected wallet and address.
 *
 * @param props.children - App subtree that can call {@link useWallet}.
 * @remarks Restores an already-authorised wallet on mount; only the public
 * address is kept, in memory. The inactivity session and the signing guards
 * apply to every wallet.
 */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [walletId, setWalletId] = useState<WalletId | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [network, setNetwork] = useState<string | null>(null);
  const [wrongNetwork, setWrongNetwork] = useState<boolean | null>(null);
  const [isFreighterInstalled, setIsFreighterInstalled] = useState(false);

  // Network detection is only available from Freighter; for other wallets we
  // cannot read the network, so it stays unknown (null).
  const refreshNetwork = useCallback(async (id: WalletId | null) => {
    if (id !== "freighter") {
      setNetwork(null);
      setWrongNetwork(null);
      return;
    }
    try {
      const freighterApi = await loadFreighter();
      const details = await freighterApi.getNetworkDetails();
      const passphrase = details.error ? null : details.networkPassphrase || null;
      setNetwork(passphrase);
      if (!passphrase) {
        setWrongNetwork(null);
        return;
      }
      const expectedPassphrase =
        process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE?.trim() || "Test SDF Network ; September 2015";
      setWrongNetwork(passphrase !== expectedPassphrase);
    } catch {
      setNetwork(null);
      setWrongNetwork(null);
    }
  }, []);

  // Restore the wallet used last time. Freighter can confirm the account
  // silently; the others are trusted from storage as long as the extension is
  // still installed, and confirm the account when they are asked to sign.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = loadStoredWallet(browserStorage());
      const id: WalletId = stored?.walletId ?? "freighter";
      try {
        const wallet = getWallet(id);
        const available = await wallet.isAvailable();
        // The detection call resolving means at least this extension is present.
        if (!cancelled && available) setIsFreighterInstalled(true);
        const silent = await wallet.restore();
        const restored =
          silent !== undefined ? silent : stored && available ? stored.address : null;
        if (restored && isValidStellarAddress(restored) && !cancelled) {
          setActiveWallet(id);
          setWalletId(id);
          setAddress(restored);
          await refreshNetwork(id);
        }
      } catch {
        // Wallet not installed; the connect button surfaces it.
        if (!cancelled) setIsFreighterInstalled(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshNetwork]);

  // Start an in-memory session when an address becomes active, track user
  // activity, and end the session after a period of inactivity (#134).
  useEffect(() => {
    if (!address) return;
    startSession(address);
    const onActivity = () => touchSession();
    for (const event of ACTIVITY_EVENTS) {
      window.addEventListener(event, onActivity, { passive: true });
    }
    const intervalMs = Math.max(500, Math.min(getSessionTimeoutMs() / 2, 15_000));
    const timer = setInterval(() => {
      if (!isSessionActive(address)) {
        endSession();
        setAddress(null);
        setWalletId(null);
        setActiveWallet("freighter");
        setSessionExpired(true);
        setNetwork(null);
        setWrongNetwork(null);
        clearSensitiveStorage();
      }
    }, intervalMs);
    return () => {
      for (const event of ACTIVITY_EVENTS) {
        window.removeEventListener(event, onActivity);
      }
      clearInterval(timer);
    };
  }, [address]);

  // Re-read the network when the tab comes back: the user may switch it in the
  // extension, which leaves this tab in the background. Freighter only.
  useEffect(() => {
    if (!address || walletId !== "freighter") return;
    const recheck = () => {
      if (document.visibilityState === "visible") void refreshNetwork("freighter");
    };
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [address, walletId, refreshNetwork]);

  const connectWallet = useCallback(
    async (id: WalletId) => {
      setConnecting(true);
      setError(null);
      try {
        const wallet = getWallet(id);
        if (!(await wallet.isAvailable())) {
          throw new Error(`${wallet.name} is not installed in this browser.`);
        }
        setIsFreighterInstalled(true);
        const next = await wallet.connect();
        if (!isValidStellarAddress(next)) {
          throw new Error("The wallet returned an invalid Stellar address");
        }
        setActiveWallet(id);
        setWalletId(id);
        setSessionExpired(false);
        setAddress(next);
        saveStoredWallet(browserStorage(), { walletId: id, address: next });
        setPickerOpen(false);
        await refreshNetwork(id);
      } catch (e) {
        setError(walletErrorMessage(e, "Could not connect. Is Freighter installed?"));
      } finally {
        setConnecting(false);
      }
    },
    [refreshNetwork],
  );

  const connect = useCallback(
    async (id?: unknown) => {
      if (isWalletId(id)) {
        await connectWallet(id);
      } else {
        setError(null);
        setPickerOpen(true);
      }
    },
    [connectWallet],
  );

  const disconnect = useCallback(() => {
    endSession();
    clearSensitiveStorage();
    setAddress(null);
    setWalletId(null);
    setActiveWallet("freighter");
    setNetwork(null);
    setWrongNetwork(null);
    setError(null);
    setSessionExpired(false);
    saveStoredWallet(browserStorage(), null);
  }, []);

  const walletName = walletId ? getWallet(walletId).name : null;

  return (
    <WalletContext.Provider
      value={{
        address,
        walletId,
        walletName,
        connecting,
        error,
        sessionExpired,
        connect,
        disconnect,
        network: address ? network : null,
        wrongNetwork: address ? wrongNetwork : null,
        isFreighterInstalled,
      }}
    >
      {children}
      {pickerOpen && (
        <WalletPicker
          connecting={connecting}
          error={error}
          onSelect={connectWallet}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </WalletContext.Provider>
  );
}

/**
 * Reads the wallet context.
 */
export function useWallet() {
  return useContext(WalletContext);
}

// Signs plain text (SEP-53) with Freighter and returns the signature as base64.
// Older Freighter releases answer with raw bytes, newer ones with a base64
// string. Message signing is only wired up for Freighter today.
export async function signTextWithFreighter(
  text: string,
  networkPassphrase: string,
  address: string,
): Promise<string> {
  const freighterApi = await loadFreighter();
  const result = await freighterApi.signMessage(text, { networkPassphrase, address });
  if (result.error || !result.signedMessage) {
    throw new Error("Freighter declined to sign the message");
  }
  if (result.signerAddress !== address) {
    throw new Error("Freighter signed with a different account. Reconnect your wallet.");
  }
  return typeof result.signedMessage === "string"
    ? result.signedMessage
    : btoa(String.fromCharCode(...new Uint8Array(result.signedMessage)));
}

/// A signer for the stellar-sdk contract Client, backed by whichever wallet is
/// connected. Every request is checked against the connected session, the
/// configured network (Freighter) and the known Tuitio contracts before the
/// wallet is asked to sign; the wallet is never asked for a secret key.
export function walletSigner(networkPassphrase: string, address: string | null) {
  const inner = rawWalletSigner(networkPassphrase, address);
  return async (xdr: string) => {
    if (!address || !isValidStellarAddress(address)) {
      throw new WalletSecurityError("Connect a valid Stellar wallet before signing.");
    }
    if (!isSessionActive(address)) {
      throw new WalletSecurityError(
        "Wallet session expired or disconnected. Reconnect your wallet to continue.",
      );
    }

    // Network match can only be verified for Freighter, which exposes the
    // connected network. Other wallets sign for the passphrase we hand them.
    if (getActiveWallet().id === "freighter") {
      const freighterApi = await loadFreighter();
      let details: Awaited<ReturnType<typeof freighterApi.getNetworkDetails>>;
      try {
        details = await freighterApi.getNetworkDetails();
      } catch {
        throw new WalletSecurityError(
          "Could not read the wallet network. Open Freighter and try again.",
        );
      }
      if (details.error) {
        throw new WalletSecurityError(
          details.error.message ?? "Could not read the wallet network.",
        );
      }
      assertNetworkMatches(details.networkPassphrase, networkPassphrase);
    }

    // Decode and vet the transaction before any wallet opens. This is the
    // wallet-agnostic anti-tampering guard: it refuses a source that is not the
    // connected address or an operation against an unknown contract.
    assertSigningRequest(xdr, networkPassphrase, address, [
      env.escrowContract,
      env.registryContract,
    ]);

    const result = await inner(xdr);
    assertSignerResult(result, address);
    return result;
  };
}

/// @deprecated Use {@link walletSigner}; kept so existing imports keep working.
/// It signs with whichever wallet is connected, not only Freighter, and applies
/// the same security checks.
export const freighterSigner = walletSigner;
