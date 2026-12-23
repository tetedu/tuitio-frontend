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
import * as freighterApi from "@stellar/freighter-api";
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
  sessionExpired: boolean;
  connect: () => Promise<void>;
  disconnect: () => void;
}

const WalletContext = createContext<WalletState>({
  address: null,
  connecting: false,
  error: null,
  sessionExpired: false,
  connect: async () => {},
  disconnect: () => {},
});

const ACTIVITY_EVENTS = [
  "mousemove",
  "mousedown",
  "keydown",
  "touchstart",
  "scroll",
  "click",
] as const;

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState(false);

  // Restore an already-authorized wallet on mount. Only the public address is
  // kept, in memory; no wallet or session data is written to storage.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const connected = await freighterApi.isConnected();
        if (!connected.isConnected || cancelled) return;
        const { address: restored, error: addressError } =
          await freighterApi.getAddress();
        if (addressError) return;
        if (restored && isValidStellarAddress(restored) && !cancelled) {
          setAddress(restored);
        }
      } catch {
        // Freighter not installed; the connect button surfaces it.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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

  const connect = useCallback(async () => {
    setConnecting(true);
    setError(null);
    try {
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
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not connect. Is Freighter installed?",
      );
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(() => {
    endSession();
    clearSensitiveStorage();
    setAddress(null);
    setError(null);
    setSessionExpired(false);
  }, []);

  return (
    <WalletContext.Provider
      value={{ address, connecting, error, sessionExpired, connect, disconnect }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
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

    const result = await freighterApi.signTransaction(xdr, {
      networkPassphrase,
      address,
    });
    assertSignerResult(result, address);
    return result;
  };
}
