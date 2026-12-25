"use client";

import { useWallet } from "./WalletProvider";
import { shortAddress } from "@/lib/format";
import { t } from "@/lib/i18n";
import { CopyButton } from "./CopyButton";

/**
 * Shows a "Connect Freighter" button or the shortened connected address.
 *
 * @remarks Native button with disabled state while connecting; address has a labelled copy button.
 */
export function WalletButton() {
  const { address, walletName, connecting, error, sessionExpired, connect, disconnect } =
    useWallet();

  if (address) {
    return (
      <span className="inline-flex items-center gap-2 rounded-md bg-emerald-500/15 px-3 py-1.5 font-mono text-xs text-emerald-300">
        {walletName && (
          <span className="font-sans text-[10px] uppercase tracking-wide text-emerald-400/70">
            {walletName}
          </span>
        )}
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
        {connecting
          ? t("wallet.connecting")
          : sessionExpired
            ? t("wallet.reconnect")
            : t("wallet.connect")}
      </button>
      {error && <span className="text-[10px] text-red-400">{error}</span>}
    </div>
  );
}
