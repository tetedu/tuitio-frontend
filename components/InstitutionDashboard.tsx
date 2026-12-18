"use client";

// Role-aware view for a registered institution: what it is owed, what it can
// attest right now, and what is waiting on the sponsor or the admin.

import { useEffect, useState } from "react";
import { useWallet } from "./WalletProvider";
import { GrantCard, useRoleGrants } from "./RoleGrants";
import { TxResult } from "./TxResult";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { escrowClient } from "@/lib/contracts";
import { api, type Institution } from "@/lib/api";
import { env } from "@/lib/env";
import {
  fallbackTokenMetadata,
  formatTokenAmount,
  formatTokenTotals,
} from "@/lib/token";

export function InstitutionDashboard() {
  const { address, connect, connecting, wrongNetwork } = useWallet();
  const { rows, error, reload } = useRoleGrants("institution", address);
  const metadataByToken = useTokenMetadataMap(
    (rows ?? []).map((r) => r.grant.token),
  );
  // null while unknown, false once we know the wallet is not registered.
  const [me, setMe] = useState<Institution | null>(null);
  const [registered, setRegistered] = useState<boolean | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;
    api
      .institution(address)
      .then((i) => {
        setMe(i);
        setRegistered(true);
      })
      .catch(() => {
        setMe(null);
        setRegistered(false);
      });
  }, [address]);

  if (!address) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <p className="text-sm text-neutral-400">
          Connect the wallet registered as your institution.
        </p>
        <button
          onClick={connect}
          disabled={connecting}
          className="mt-3 rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          {connecting ? "Connecting…" : "Connect Freighter"}
        </button>
      </div>
    );
  }

  if (wrongNetwork) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-6">
        <p className="text-amber-300 font-medium">
          Wrong network — please switch Freighter to "Test SDF Network"
        </p>
        <p className="mt-2 text-neutral-400">
          This app only works on the Stellar testnet. Open Freighter, go to
          Settings, and select "Test SDF Network". Write actions are disabled
          until you switch.
        </p>
      </div>
    );
  }

  if (registered === false) {
    return (
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-6 text-sm">
        <p className="text-amber-300">This wallet is not a registered institution.</p>
        <p className="mt-2 text-neutral-400">
          Registration is permissionless, but only a verified institution can be
          named in a grant. Register the address, then ask the registry admin to
          verify it.
        </p>
      </div>
    );
  }

  async function updatePayout(newPayout: string) {
    if (!address) return;
    setActionError(null);
    setTxHash(null);
    try {
      const client = await escrowClient(
        address,
        freighterSigner(env.networkPassphrase, address),
      );
      const tx = await client.update_payout({
        institution: address,
        new_payout: newPayout,
      });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) setTxHash(hash);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Transaction failed or was declined.",
      );
    } finally {
      setPending(null);
    }
  }

  async function attest(grantId: number, termIndex: number) {
    if (!address) return;
    const key = `${grantId}:${termIndex}`;
    setPending(key);
    setActionError(null);
    setTxHash(null);
    try {
      const client = await escrowClient(
        address,
        freighterSigner(env.networkPassphrase, address),
      );
      const tx = await client.attest_term({ grant_id: grantId, term_index: termIndex });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) setTxHash(hash);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Transaction failed or was declined.",
      );
    } finally {
      setPending(null);
    }
  }

  if (error) return <p className="text-sm text-red-400">{error}</p>;
  if (rows === null) return <p className="text-sm text-neutral-400">Loading…</p>;

  const attestable = rows.filter(
    (r) => r.grant.status === "active" && r.terms[r.grant.next_term]?.status === "pending",
  );
  const owedItems = rows.map((r) => ({
    token: r.grant.token,
    amount: r.grant.locked_amount,
  }));
  const fallbackToken = fallbackTokenMetadata();

  return (
    <div className="space-y-6">
      {me && (
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium">{me.name}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                me.status === "verified"
                  ? "bg-emerald-500/15 text-emerald-300"
                  : me.status === "suspended"
                    ? "bg-red-500/15 text-red-300"
                    : "bg-amber-500/15 text-amber-300"
              }`}
            >
              {me.status}
            </span>
          </div>
          <p className="mt-2 text-xs text-neutral-400">
            Tuition is paid to{" "}
            <span className="font-mono text-neutral-300">{me.payout}</span>
          </p>
          {me.status !== "verified" && (
            <p className="mt-2 text-xs text-amber-300">
              Only a verified institution can be named in new grants.
            </p>
          )}
        </div>
        {me.status === "verified" && (
          <div className="mt-4 p-4 rounded-lg border border-neutral-700 bg-neutral-900/50">
            <h3 className="font-medium text-sm mb-3">Update payout address</h3>
            <p className="text-xs text-neutral-400 mb-3">
              Future grants will pay out to this address. Enter a new G-address
              (starting with G) to update the institution's payout.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const input = e.target.elements.newPayout as HTMLInputElement;
                const newPayout = input.value.trim();
                if (newPayout && /^G[A-Za-z0-9]{56}$/.test(newPayout)) {
                  updatePayout(newPayout);
                  input.value = "";
                } else {
                  setActionError("Invalid G-address format.");
                }
              }}
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  name="newPayout"
                  placeholder="G-address..."
                  required
                  className="flex-1 rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm text-neutral-100 focus-visible:ring-2 focus-visible:ring-emerald-500 "
                  autoComplete="off"
                />
                <button
                  type="submit"
                  className="rounded-md bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-50"
                >
                  Update
                </button>
              </div>
              {actionError && (
                <p className="mt-2 text-sm text-red-400">{actionError}</p>
              )}
            </form>
          </div>
        )}
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Stat label="Grants naming you" value={String(rows.length)} />
        <Stat label="Terms you can attest" value={String(attestable.length)} />
        <Stat
          label="Still in escrow for you"
          value={formatTokenTotals(owedItems, metadataByToken, fallbackToken)}
        />
      </div>

      {attestable.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Awaiting your attestation</h2>
          {attestable.map((r) => {
            const term = r.terms[r.grant.next_term];
            const key = `${r.grant.grant_id}:${term.term_index}`;
            const grantToken = metadataByToken.get(r.grant.token) ?? fallbackToken;
            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/50 p-4"
              >
                <div className="text-sm">
                  <div className="font-medium">
                    Grant #{r.grant.grant_id}, term {term.term_index}
                  </div>
                  <div className="text-xs text-neutral-400">
                    Releases{" "}
                    {formatTokenAmount(r.grant.term_amount, grantToken)}{" "}
                    once the sponsor&apos;s window closes
                  </div>
                </div>
                <button
                  onClick={() => attest(r.grant.grant_id, term.term_index)}
                  disabled={pending !== null || me?.status !== "verified" || wrongNetwork}
                  className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-500 focus-visible:ring-2 focus-visible:ring-emerald-500 disabled:opacity-40"
                >
                  {pending === key ? "Confirm in Freighter…" : "Attest term"}
                </button>
              </div>
            );
          })}
        </section>
      )}

      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const refreshed = await api.grants({ institution: address });
            // Any grant advancing or its term leaving "pending" means the
            // attestation has been indexed.
            return refreshed.some((g) => {
              const before = rows.find((r) => r.grant.grant_id === g.grant_id);
              return before && g.next_term !== before.grant.next_term;
            }) || (await anyTermAttested(address));
          }}
          onIndexed={reload}
        />
      )}
      {actionError && <p className="text-sm text-red-400">{actionError}</p>}

      <section className="space-y-3">
        <h2 className="text-lg font-medium">All grants naming your institution</h2>
        {rows.length === 0 ? (
          <p className="text-sm text-neutral-400">
            No sponsor has funded a grant for your institution yet.
          </p>
        ) : (
          rows.map((row) => <GrantCard key={row.grant.grant_id} row={row} />)
        )}
      </section>
    </div>
  );
}

/// True once any term of this institution's grants is attested, which is how
/// the indexer reflects a fresh attestation.
async function anyTermAttested(address: string): Promise<boolean> {
  const grants = await api.grants({ institution: address });
  for (const g of grants) {
    const terms = await api.terms(g.grant_id).catch(() => []);
    if (terms.some((t) => t.status === "attested")) return true;
  }
  return false;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-3">
      <div className="font-mono text-sm">{value}</div>
      <div className="mt-1 text-xs text-neutral-400">{label}</div>
    </div>
  );
}
