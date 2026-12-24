"use client";

// React context holding the connected Freighter address. All contract writes
// flow through here.

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { loadFreighter } from "@/lib/freighter";
import { classifyWalletError, walletErrorMessage } from "@/lib/walletErrors";
import { env } from "@/lib/env";
import { isValidStellarAddress } from "@/lib/validation";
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
  connecting: boolean;
  error: string | null;
  /// Whether the in-memory session expired through inactivity.
  sessionExpired: boolean;
  connect: () => Promise<void>;
  /// Forgets the address in this app. Freighter has no revoke call, so an
  /// authorized wallet is restored again on the next full page load.
  disconnect: () => void;
  /// Network passphrase Freighter reports, or null when disconnected or
  /// Freighter has not answered.
  network: string | null;
  /// Whether Freighter is on a network other than the one this app expects,
  /// or null when disconnected or Freighter has not answered.
  wrongNetwork: boolean | null;
  /// Whether the Freighter extension is detected in this browser.
  isFreighterInstalled: boolean;
}

const WalletContext = createContext<WalletState>({
  address: null,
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

/**
 * React context that holds the connected Freighter address.
 *
 * @param props.children - App subtree that can call {@link useWallet}.
 * @remarks Restores an already-authorised address on mount; nothing is stored in localStorage.
 */
export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [network, setNetwork] = useState<string | null>(null);
  const [wrongNetwork, setWrongNetwork] = useState<boolean | null>(null);
  const [isFreighterInstalled, setIsFreighterInstalled] = useState(false);

  // Read the network passphrase Freighter reports and derive both the raw
  // passphrase and whether it differs from the one this app expects.
  const refreshNetwork = useCallback(async () => {
    try {
      const freighterApi = await loadFreighter();
      const details = await freighterApi.getNetworkDetails();
      // Failures arrive in an `error` field as often as they are thrown.
      const passphrase = details.error ? null : details.networkPassphrase || null;
      setNetwork(passphrase);
      if (!passphrase) {
        setWrongNetwork(null);
        return;
      }
      const expectedPassphrase =
        process.env.NEXT_PUBLIC_NETWORK_PASSPHRASE?.trim() ||
        "Test SDF Network ; September 2015";
      setWrongNetwork(passphrase !== expectedPassphrase);
    } catch {
      setNetwork(null);
      setWrongNetwork(null);
    }
  }, []);

  // Restore an already-authorized wallet on mount. Only the public address is
  // kept, in memory; no wallet or session data is written to storage.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const freighterApi = await loadFreighter();
        const connected = await freighterApi.isConnected();
        // The call resolving at all means the extension is present.
        if (!cancelled) setIsFreighterInstalled(true);
        if (!connected.isConnected || cancelled) return;
        const { address: restored, error: addressError } =
          await freighterApi.getAddress();
        if (addressError) return;
        if (restored && isValidStellarAddress(restored) && !cancelled) {
          setAddress(restored);
          await refreshNetwork();
        }
      } catch {
        // Freighter not installed; the connect button surfaces it.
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
    const intervalMs = Math.max(
      500,
      Math.min(getSessionTimeoutMs() / 2, 15_000),
    );
    const timer = setInterval(() => {
      if (!isSessionActive(address)) {
        endSession();
        setAddress(null);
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

  // Re-read the network when the tab comes back: the user switches it in the
  // extension, which leaves this tab in the background.
  useEffect(() => {
    if (!address) return;
    const recheck = () => {
      if (document.visibilityState === "visible") void refreshNetwork();
    };
    window.addEventListener("focus", recheck);
    document.addEventListener("visibilitychange", recheck);
    return () => {
      window.removeEventListener("focus", recheck);
      document.removeEventListener("visibilitychange", recheck);
    };
  }, [address, refreshNetwork]);

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
      const freighterApi = await loadFreighter();
      setIsFreighterInstalled(true);
      const { address: granted, error: accessError } =
        await freighterApi.requestAccess();
      if (accessError) {
        throw new Error(accessError.message ?? "Wallet connection was declined");
      }
      if (!granted) throw new Error("no address returned");
      if (!isValidStellarAddress(granted)) {
        throw new Error("The wallet returned an invalid Stellar address");
      }
      setSessionExpired(false);
      setAddress(granted);
      await refreshNetwork();
    } catch (e) {
      setError(walletErrorMessage(e, "Could not connect. Is Freighter installed?"));
    } finally {
      setConnecting(false);
    }
  }, [refreshNetwork]);

  const disconnect = useCallback(() => {
    endSession();
    clearSensitiveStorage();
    setAddress(null);
    setNetwork(null);
    setWrongNetwork(null);
    setError(null);
    setSessionExpired(false);
  }, []);

  return (
    <WalletContext.Provider
      value={{
        address,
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
    </WalletContext.Provider>
  );
}

/**
 * Reads the wallet context.
 *
 * @returns `{ address, connecting, error, connect }`.
 */
export function useWallet() {
  return useContext(WalletContext);
}

// Signs plain text (SEP-53) and returns the signature as base64. Older Freighter
// releases answer with raw bytes, newer ones with a base64 string.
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

// The raw Freighter signer, shaped for the stellar-sdk contract Client.
//
// Every signing request is checked against the connected session, the
// configured network, and the known Tuitio contracts before Freighter opens.
// Freighter is never asked for a secret key.
export function freighterSigner(networkPassphrase: string, address: string | null) {
  return async (xdr: string) => {
    if (!address || !isValidStellarAddress(address)) {
      throw new WalletSecurityError("Connect a valid Stellar wallet before signing.");
    }
    if (!isSessionActive(address)) {
      throw new WalletSecurityError(
        "Wallet session expired or disconnected. Reconnect your wallet to continue.",
      );
    }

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

    assertSigningRequest(xdr, networkPassphrase, address, [
      env.escrowContract,
      env.registryContract,
    ]);

    let result;
    try {
      result = await freighterApi.signTransaction(xdr, {
        networkPassphrase,
        address,
      });
    } catch (e) {
      // A thrown failure (locked, rejected, …) gets an actionable message.
      const info = classifyWalletError(e);
      if (info.kind !== "unknown") throw new Error(info.message);
      throw e instanceof Error ? e : new Error(info.message);
    }
    assertSignerResult(result, address);
    return result;
  };
}
