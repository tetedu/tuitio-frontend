"use client";

// Dispute resolution for whoever the escrow contract names as admin.
//
// Until now this was the one protocol action with no interface at all: a
// disputed term could only be resolved from the command line, which meant the
// frozen funds of a real dispute depended on someone with a terminal. The
// admin address is read from the contract itself rather than configured here,
// so the UI cannot disagree with what the contract will actually accept.

import { useCallback, useEffect, useRef, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { Modal } from "./Modal";
import { TxResult } from "./TxResult";
import { TxStatusLive } from "./TxStatusLive";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { escrowClient } from "@/lib/contracts";
import { api, type Grant, type Term } from "@/lib/api";
import { env } from "@/lib/env";
import { createTxGate } from "@/lib/txGuard";
import { formatTimestamp, shortAddress } from "@/lib/format";
import { fallbackTokenMetadata, formatTokenAmount } from "@/lib/token";

interface Disputed {
  grant: Grant;
  term: Term;
}

export function AdminPanel() {
  const { address, connect, connecting } = useWallet();
  const [admin, setAdmin] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [disputed, setDisputed] = useState<Disputed[] | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const gate = useRef(createTxGate());
  const metadataByToken = useTokenMetadataMap(
    (disputed ?? []).map((d) => d.grant.token),
  );
  const fallbackToken = fallbackTokenMetadata();

  // The contract is the authority on who may resolve a dispute.
  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    (async () => {
      try {
        const client = await escrowClient(
          address,
          freighterSigner(env.networkPassphrase, address),
        );
        const tx = await client.get_config();
        if (!cancelled) setAdmin(tx.result.admin);
      } catch {
        if (!cancelled) setAdminError("Could not read the escrow configuration.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [address]);

  const loadDisputed = useCallback(async () => {
    try {
      const grants = await api.grants({ status: "active" });
      const rows: Disputed[] = [];
      for (const grant of grants) {
        const terms = await api.terms(grant.grant_id).catch(() => [] as Term[]);
        for (const term of terms) {
          if (term.status === "disputed") rows.push({ grant, term });
        }
      }
      setDisputed(rows);
    } catch {
      setDisputed([]);
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadDisputed();
    }, 0);
    return () => clearTimeout(id);
  }, [loadDisputed]);

  async function resolve(grantId: number, termIndex: number, release: boolean) {
    if (!address) return;
    if (!gate.current.tryAcquire()) return;
    const key = `${grantId}:${termIndex}:${release}`;
    setPending(key);
    setActionError(null);
    setTxHash(null);
    try {
      const client = await escrowClient(
        address,
        freighterSigner(env.networkPassphrase, address),
      );
      const tx = await client.resolve_dispute({
        grant_id: grantId,
        term_index: termIndex,
        release,
      });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) setTxHash(hash);
    } catch (e) {
      setActionError(
        e instanceof Error ? e.message : "Transaction failed or was declined.",
      );
    } finally {
      gate.current.release();
      setPending(null);
      setConfirming(null);
    }
  }

  if (!address) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <p className="text-sm text-neutral-400">
          Connect the escrow admin wallet to resolve disputes.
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

  if (adminError) return <p className="text-sm text-red-400">{adminError}</p>;
  if (admin === null) return <p className="text-sm text-neutral-400">Checking permissions…</p>;

  if (admin !== address) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6 text-sm">
        <p className="text-neutral-300">This wallet cannot resolve disputes.</p>
        <p className="mt-2 text-xs text-neutral-500">
          The escrow names{" "}
          <span className="font-mono">{shortAddress(admin, 8)}</span> as its
          admin. Dispute resolution is deliberately a separate role from
          registry verification, so no single key both admits an institution
          and settles claims against it.
        </p>
      </div>
    );
  }

  if (disputed === null) return <p className="text-sm text-neutral-400">Loading disputes…</p>;

  if (disputed.length === 0) {
    return (
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <p className="text-sm text-neutral-400">No disputed terms. Nothing to decide.</p>
      </div>
    );
  }

  const confirmingEntry = confirming
    ? disputed.find(
        ({ grant, term }) => `${grant.grant_id}:${term.term_index}:true` === confirming,
      ) ??
      disputed.find(
        ({ grant, term }) => `${grant.grant_id}:${term.term_index}:false` === confirming,
      ) ??
      null
    : null;
  const confirmingRelease = confirming?.endsWith(":true") ?? false;
  const confirmingToken = confirmingEntry
    ? metadataByToken.get(confirmingEntry.grant.token) ?? fallbackToken
    : fallbackToken;
  const confirmingAmount = confirmingEntry
    ? formatTokenAmount(confirmingEntry.grant.term_amount, confirmingToken)
    : "";

  return (
    <div className="space-y-4">
      {disputed.map(({ grant, term }) => {
        const releaseKey = `${grant.grant_id}:${term.term_index}:true`;
        const refundKey = `${grant.grant_id}:${term.term_index}:false`;
        const busy = pending !== null;
        const grantToken = metadataByToken.get(grant.token) ?? fallbackToken;
        const formattedAmount = formatTokenAmount(grant.term_amount, grantToken);
        return (
          <div
            key={`${grant.grant_id}-${term.term_index}`}
            className="rounded-lg border border-red-500/30 bg-red-500/5 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">
                Grant #{grant.grant_id}, term {term.term_index}
              </span>
              <span className="font-mono text-sm">
                {formattedAmount}
              </span>
            </div>

            <dl className="mt-3 grid grid-cols-1 gap-1 text-xs text-neutral-400 sm:grid-cols-2">
              <div>
                <dt className="inline">Sponsor: </dt>
                <dd className="inline font-mono text-neutral-300">
                  {shortAddress(grant.sponsor, 6)}
                </dd>
              </div>
              <div>
                <dt className="inline">Institution: </dt>
                <dd className="inline font-mono text-neutral-300">
                  {shortAddress(grant.institution, 6)}
                </dd>
              </div>
              <div>
                <dt className="inline">Attested: </dt>
                <dd className="inline text-neutral-300">
                  {formatTimestamp(term.attested_at)}
                </dd>
              </div>
            </dl>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => setConfirming(releaseKey)}
                disabled={busy}
                aria-busy={pending === releaseKey}
                className="rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-emerald-500 disabled:opacity-40"
              >
                Pay the institution
              </button>
              <button
                onClick={() => setConfirming(refundKey)}
                disabled={busy}
                aria-busy={pending === refundKey}
                className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-sky-500 disabled:opacity-40"
              >
                Refund the sponsor
              </button>
            </div>
          </div>
        );
      })}

      {confirmingEntry && (
        <Modal
          title={
            confirmingRelease
              ? "Confirm payment to the institution"
              : "Confirm refund to the sponsor"
          }
          onClose={() => setConfirming(null)}
          busy={pending !== null}
        >
          <p className="text-xs text-neutral-200">
            {confirmingRelease
              ? `Pay ${confirmingAmount} to the institution? This is final.`
              : `Refund ${confirmingAmount} to the sponsor? This is final.`}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() =>
                resolve(
                  confirmingEntry.grant.grant_id,
                  confirmingEntry.term.term_index,
                  confirmingRelease,
                )
              }
              disabled={pending !== null}
              aria-busy={pending !== null}
              className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black disabled:opacity-40"
            >
              {pending !== null ? "Confirm in Freighter…" : "Yes, do it"}
            </button>
            <button
              onClick={() => setConfirming(null)}
              disabled={pending !== null}
              className="rounded-md border border-neutral-700 px-3 py-1.5 text-xs text-neutral-300 disabled:opacity-40"
            >
              Cancel
            </button>
          </div>
        </Modal>
      )}

      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const grants = await api.grants({ status: "active" });
            for (const g of grants) {
              const terms = await api.terms(g.grant_id).catch(() => []);
              if (terms.some((t) => t.status === "disputed")) return false;
            }
            return true;
          }}
          onIndexed={loadDisputed}
        />
      )}
      {actionError &&
        <p role="alert" className="text-sm text-red-400">{actionError}</p>}
      <TxStatusLive
        message={
          pending !== null
            ? "Transaction in progress. Confirm in Freighter."
            : actionError
              ? `Transaction failed: ${actionError}`
              : null
        }
      />
    </div>
  );
}
