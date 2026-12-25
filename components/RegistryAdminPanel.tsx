"use client";

// Registry administration for whoever the registry contract names as admin (#13).
//
// Institutions register themselves and start Pending; promoting one to Verified
// or suspending it used to require the Stellar CLI. This panel reads the admin
// address from the contract (not from config), renders only when the connected
// wallet equals that admin, and keeps its own visual language so it stays
// distinct from the escrow dispute panel — they are different roles.

import { useCallback, useEffect, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { TxResult } from "./TxResult";
import { registryClient, unwrapContractValue } from "@/lib/contracts";
import { api, type Institution } from "@/lib/api";
import { env } from "@/lib/env";
import { shortAddress } from "@/lib/format";
import { CopyButton } from "./CopyButton";

interface TxTarget {
  address: string;
  expectedStatus: "verified" | "suspended";
  name: string;
}

export function RegistryAdminPanel() {
  const { address } = useWallet();
  const [registryAdmin, setRegistryAdmin] = useState<string | null>(null);
  const [institutions, setInstitutions] = useState<Institution[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [target, setTarget] = useState<TxTarget | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const isAdmin = address !== null && registryAdmin !== null && registryAdmin === address;

  // The contract is the only authority on who may verify or suspend.
  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    (async () => {
      try {
        const client = await registryClient(
          address,
          freighterSigner(env.networkPassphrase, address),
        );
        const tx = await client.admin();
        const admin = unwrapContractValue(tx.result);
        if (!cancelled) setRegistryAdmin(admin);
      } catch {
        // Cannot read the admin: keep the panel hidden instead of guessing.
        if (!cancelled) setRegistryAdmin(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address]);

  const loadInstitutions = useCallback(async () => {
    try {
      setInstitutions(await api.institutions());
    } catch {
      setInstitutions([]);
    }
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    const id = setTimeout(() => {
      void loadInstitutions();
    }, 0);
    return () => clearTimeout(id);
  }, [isAdmin, loadInstitutions]);

  async function act(
    institution: Institution,
    action: "verify" | "suspend",
    expectedStatus: TxTarget["expectedStatus"],
  ) {
    if (!address) return;
    setPending(institution.address);
    setActionError(null);
    setTxHash(null);
    setTarget({ address: institution.address, expectedStatus, name: institution.name });
    try {
      const client = await registryClient(address, freighterSigner(env.networkPassphrase, address));
      const tx =
        action === "verify"
          ? await client.verify({ institution: institution.address })
          : await client.suspend({ institution: institution.address });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) setTxHash(hash);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Transaction failed or was declined.");
    } finally {
      setPending(null);
      setConfirming(null);
    }
  }

  // Until we know the connected wallet is the registry admin, render nothing.
  if (!isAdmin) return null;

  if (institutions === null) {
    return (
      <div className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-6">
        <p className="text-sm text-neutral-400">Loading institutions…</p>
      </div>
    );
  }

  const pendingRows = institutions.filter((i) => i.status === "pending");
  const verifiedRows = institutions.filter((i) => i.status === "verified");

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Registry administration</h2>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          Verify institutions so they can receive grants, or suspend a verified institution. This is
          the registry admin role — separate from the escrow admin who resolves disputes.
        </p>
      </div>

      <section className="space-y-3">
        <h3 className="text-lg font-medium">Pending institutions</h3>
        {pendingRows.length === 0 ? (
          <p className="text-sm text-neutral-400">No institutions are awaiting verification.</p>
        ) : (
          pendingRows.map((i) => (
            <div key={i.address} className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium">{i.name}</span>
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-300">
                  pending
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-1 text-xs text-neutral-400 sm:grid-cols-3">
                <div>
                  <dt className="inline">Address: </dt>
                  <dd className="inline-flex items-center gap-1 font-mono text-neutral-300">
                    {shortAddress(i.address, 8)}
                    <CopyButton value={i.address} label="Copy institution address" />
                  </dd>
                </div>
                <div>
                  <dt className="inline">Payout: </dt>
                  <dd className="inline-flex items-center gap-1 font-mono text-neutral-300">
                    {shortAddress(i.payout, 8)}
                    <CopyButton value={i.payout} label="Copy payout address" />
                  </dd>
                </div>
                <div>
                  <dt className="inline">Country: </dt>
                  <dd className="inline font-mono text-neutral-300">{i.country}</dd>
                </div>
              </dl>
              <div className="mt-4">
                <button
                  onClick={() => act(i, "verify", "verified")}
                  disabled={pending !== null}
                  className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-800 disabled:opacity-40"
                >
                  {pending === i.address ? "Confirm in Freighter…" : "Verify"}
                </button>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h3 className="text-lg font-medium">Verified institutions</h3>
        {verifiedRows.length === 0 ? (
          <p className="text-sm text-neutral-400">No verified institutions.</p>
        ) : (
          verifiedRows.map((i) => {
            const isConfirming = confirming === i.address;
            return (
              <div key={i.address} className="rounded-lg border border-sky-500/30 bg-sky-500/5 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{i.name}</span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-xs text-emerald-300">
                    verified
                  </span>
                </div>
                <p className="mt-2 inline-flex flex-wrap items-center gap-1 font-mono text-xs text-neutral-400">
                  {shortAddress(i.address, 8)}
                  <CopyButton value={i.address} label="Copy institution address" />
                </p>

                {isConfirming ? (
                  <div className="mt-4 rounded-md bg-neutral-900 p-3 text-xs">
                    <p className="text-neutral-200">
                      Suspend {i.name}? Suspension blocks new grants and stops tuition payouts to
                      this institution. It does not claw back grants already in escrow.
                    </p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() => act(i, "suspend", "suspended")}
                        disabled={pending !== null}
                        className="rounded-md bg-red-700 px-3 py-1.5 font-medium text-white transition hover:bg-red-800 disabled:opacity-40"
                      >
                        {pending === i.address ? "Confirm in Freighter…" : "Yes, suspend"}
                      </button>
                      <button
                        onClick={() => setConfirming(null)}
                        disabled={pending !== null}
                        className="rounded-md border border-neutral-700 px-3 py-1.5 text-neutral-300 disabled:opacity-40"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    <button
                      onClick={() => setConfirming(i.address)}
                      disabled={pending !== null}
                      className="rounded-md border border-red-500/50 px-3 py-1.5 text-xs font-medium text-red-300 transition hover:bg-red-500/10 disabled:opacity-40"
                    >
                      Suspend
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            if (!target) return true;
            try {
              const i = await api.institution(target.address);
              return i.status === target.expectedStatus;
            } catch {
              return false;
            }
          }}
          onIndexed={loadInstitutions}
        />
      )}
      {actionError && <p className="text-sm text-red-400">{actionError}</p>}
    </div>
  );
}
