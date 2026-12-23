"use client";

import { useWallet } from "./WalletProvider";
import { shortAddress } from "@/lib/format";
import { CopyButton } from "./CopyButton";

export function WalletButton() {
  const { address, connecting, error, sessionExpired, connect, disconnect } =
    useWallet();

  if (address) {
    return (
      <span className="inline-flex items-center gap-2 rounded-md bg-emerald-500/15 px-3 py-1.5 font-mono text-xs text-emerald-300">
        {shortAddress(address, 6)}
        <CopyButton value={address} label="Copy wallet address" />
        <button
          type="button"
          onClick={disconnect}
          className="rounded border border-emerald-500/30 px-1.5 py-0.5 font-sans text-[10px] text-emerald-200 hover:bg-emerald-500/20"
          aria-label="Disconnect wallet"
        >
          Disconnect
        </button>
      </span>
    );
  }
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={connect}
        disabled={connecting}
        className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50"
      >
        {connecting ? "Connecting…" : sessionExpired ? "Reconnect Freighter" : "Connect Freighter"}
      </button>
      {error && <span className="text-[10px] text-red-400">{error}</span>}
    </div>
  );
}
