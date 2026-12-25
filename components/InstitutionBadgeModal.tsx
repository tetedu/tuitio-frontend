"use client";

import { useState } from "react";

export interface InstitutionInfo {
  name: string;
  address: string;
  status: "verified" | "suspended" | "pending";
  tier: string;
  verifier: string;
  verifiedDate: string;
  registryContractId: string;
}

export function InstitutionBadgeModal({ info }: { info: InstitutionInfo }) {
  const [open, setOpen] = useState(false);

  const isVerified = info.status === "verified";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium transition ${
          isVerified
            ? "bg-emerald-950/60 text-emerald-400 hover:bg-emerald-900/60 border border-emerald-800/50"
            : "bg-amber-950/60 text-amber-400 hover:bg-amber-900/60 border border-amber-800/50"
        }`}
      >
        <span>{isVerified ? "✓ Verified Institution" : "⚠ Suspended / Pending"}</span>
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-lg border border-neutral-800 bg-neutral-900 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-semibold text-white">{info.name}</h3>
                <p className="text-xs font-mono text-neutral-400 mt-0.5">{info.address}</p>
              </div>
              <button
                onClick={() => setOpen(false)}
                className="text-neutral-400 hover:text-white text-sm font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-sm border-t border-neutral-800 pt-3">
              <div className="flex justify-between">
                <span className="text-neutral-400">Status:</span>
                <span
                  className={`capitalize font-medium ${isVerified ? "text-emerald-400" : "text-amber-400"}`}
                >
                  {info.status}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Tier:</span>
                <span className="font-medium text-white">{info.tier}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Verifier:</span>
                <span className="font-mono text-xs text-neutral-300">{info.verifier}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-400">Verification Date:</span>
                <span className="text-neutral-300">{info.verifiedDate}</span>
              </div>
            </div>

            <div className="border-t border-neutral-800 pt-3">
              <a
                href={`https://stellar.expert/explorer/testnet/contract/${info.registryContractId}`}
                target="_blank"
                rel="noreferrer"
                className="block w-full text-center rounded bg-neutral-800 hover:bg-neutral-700 py-2 text-xs font-medium text-neutral-200 transition"
              >
                View Registry Contract on Explorer ↗
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
