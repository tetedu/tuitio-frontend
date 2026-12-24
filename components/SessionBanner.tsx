"use client";

// Clear reconnection prompt shown after the wallet session times out from
// inactivity (#134). The cached address has already been cleared, so no
// transaction can be signed until the user reconnects.

import { useWallet } from "./WalletProvider";

export function SessionBanner() {
  const { sessionExpired, connecting, connect } = useWallet();
  if (!sessionExpired) return null;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-center gap-3 border-b border-amber-500/30 bg-amber-500/10 px-6 py-2 text-xs text-amber-200"
    >
      <span>
        Your wallet session timed out after inactivity. Reconnect to continue.
      </span>
      <button
        type="button"
        onClick={connect}
        disabled={connecting}
        className="rounded-md bg-amber-400 px-3 py-1 font-medium text-black transition hover:bg-amber-300 disabled:opacity-50"
      >
        {connecting ? "Reconnecting…" : "Reconnect wallet"}
      </button>
    </div>
  );
}
