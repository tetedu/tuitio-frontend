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

interface WalletState {
  address: string | null;
  connecting: boolean;
  error: string | null;
  connect: () => Promise<void>;
  /// Forgets the address in this app. Freighter has no revoke call, so an
  /// authorized wallet is restored again on the next full page load.
  disconnect: () => void;
  /// Network passphrase Freighter reports, or null when disconnected or
  /// Freighter has not answered.
  network: string | null;
}

const WalletContext = createContext<WalletState>({
  address: null,
  connecting: false,
  error: null,
  connect: async () => {},
  disconnect: () => {},
  network: null,
});

export function WalletProvider({ children }: { children: ReactNode }) {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [network, setNetwork] = useState<string | null>(null);

  const refreshNetwork = useCallback(async () => {
    try {
      const freighterApi = await loadFreighter();
      const details = await freighterApi.getNetworkDetails();
      // Failures arrive in an `error` field as often as they are thrown.
      setNetwork(details.error ? null : details.networkPassphrase || null);
    } catch {
      setNetwork(null);
    }
  }, []);

  // Restore an already-authorized wallet on mount.
  useEffect(() => {
    (async () => {
      try {
        const freighterApi = await loadFreighter();
        const connected = await freighterApi.isConnected();
        if (connected.isConnected) {
          const { address } = await freighterApi.getAddress();
          if (address) {
            setAddress(address);
            await refreshNetwork();
          }
        }
      } catch {
        // Freighter not installed; the connect button surfaces it.
      }
    })();
  }, [refreshNetwork]);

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
      const { address } = await freighterApi.requestAccess();
      if (!address) throw new Error("no address returned");
      setAddress(address);
      await refreshNetwork();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not connect. Is Freighter installed?",
      );
    } finally {
      setConnecting(false);
    }
  }, [refreshNetwork]);

  const disconnect = useCallback(() => {
    setAddress(null);
    setNetwork(null);
    setError(null);
  }, []);

  return (
    <WalletContext.Provider
      value={{
        address,
        connecting,
        error,
        connect,
        disconnect,
        network: address ? network : null,
      }}
    >
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  return useContext(WalletContext);
}

// The raw Freighter signer, shaped for the stellar-sdk contract Client.
export function freighterSigner(networkPassphrase: string, address: string | null) {
  return async (xdr: string) => {
    const freighterApi = await loadFreighter();
    const result = await freighterApi.signTransaction(xdr, {
      networkPassphrase,
      address: address ?? undefined,
    });
    if (result.error || !result.signedTxXdr) {
      throw new Error("Freighter declined to sign the transaction");
    }
    return result;
  };
}
