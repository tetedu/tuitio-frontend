"use client";

// Batch attestation UI for institutions: shows a checklist of pending
// attestable terms across all grants, with select-all and batch-sign capability.

import { useCallback, useState, useRef } from "react";
import Link from "next/link";
import { useWallet, walletSigner, freighterSigner } from "./WalletProvider";
import { useOnlineStatus } from "@/lib/useOnlineStatus";
import { escrowClient } from "@/lib/contracts";
import { env } from "@/lib/env";
import { t } from "@/lib/i18n";
import { createTxGate, type TxGate } from "@/lib/txGuard";
import { api, type Grant, type Term } from "@/lib/api";
import { useTokenMetadataMap } from "./useTokenMetadata";
import { formatTimestamp } from "@/lib/format";
import { TxResult } from "./TxResult";
import { TxStatusLive } from "./TxStatusLive";

export interface BatchAttestationProps {
  /** Grant rows from useRoleGrants, each with its terms already loaded. */
  rows: Array<{ grant: Grant; terms: Term[] }>;
  /** Called when the batch transaction is submitted/indexed. */
  onBatchComplete?: (successful: number, total: number) => void;
}

/**
 * Renders a checklist of pending attestable terms across all grants,
 * with a select-all toggle and a batch-attest button.
 */
export function BatchAttestation({ rows, onBatchComplete }: BatchAttestationProps) {
  const { address } = useWallet();
  const online = useOnlineStatus();
  const [selected, setSelected] = useState<Set<number>>(
    // seed with all currently pending next terms
    new Set(
      rows.flatMap((r) => {
        const current = r.terms[r.grant.next_term];
        return current && current.status === "pending" ? [current.term_index] : [];
      }),
    ),
  );
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const gate = useRef(createTxGate());

  // Recompute selection when rows change
  useCallback(() => {
    setSelected(
      new Set(
        rows.flatMap((r) => {
          const current = r.terms[r.grant.next_term];
          return current && current.status === "pending" ? [current.term_index] : [];
        }),
      ),
    );
  }, [rows]);

  // Collect all term indices that are currently pending (next term of an active grant)
  const pendingTermIndices = useCallback(() => {
    const indices = new Set<number>();
    for (const r of rows) {
      const current = r.terms[r.grant.next_term];
      if (current && current.status === "pending") {
        indices.add(current.term_index);
      }
    }
    return indices;
  }, [rows]);

  const countSelected = useCallback(() => selected.size, [selected]);
  const canBatch = useCallback(
    (): boolean => countSelected() > 0 && online && address !== null,
    [selected, online, address],
  );

  // Handle select-all toggle
  const handleSelectAll = useCallback(
    (select: boolean) => {
      const all = pendingTermIndices();
      setSelected(select ? new Set([...all]) : new Set());
    },
    [pendingTermIndices],
  );

  // Handle individual term toggle
  const handleTermToggle = useCallback((termIndex: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(termIndex)) {
        next.delete(termIndex);
      } else {
        next.add(termIndex);
      }
      return next;
    });
  }, []);

  // Batch attest handler
  async function handleBatchAttest() {
    if (!address || selected.size === 0) return;
    if (!gate.current.tryAcquire()) return;

    const termIndices = Array.from(selected);
    setPending("batchAttest");
    setError(null);
    setTxHash(null);

    try {
      const client = await escrowClient(address, freighterSigner(env.networkPassphrase, address));

      // Submit each attestation sequentially, collecting outcomes
      const outcomes: { termIndex: number; success: boolean; hash?: string }[] = [];

      for (let i = 0; i < termIndices.length; i++) {
        const termIndex = termIndices[i];
        const grantId = rows.find((r) => {
          const current = r.terms[r.grant.next_term];
          return current && current.term_index === termIndex;
        })?.grant?.grant_id;

        if (grantId === undefined) continue;

        try {
          const tx = await client.attest_term({
            grant_id: grantId,
            term_index: termIndex,
            evidence_hash: undefined,
          });
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          outcomes.push({ termIndex, success: true, hash });
        } catch (e) {
          outcomes.push({ termIndex, success: false, hash: undefined });
        }
      }

      const successful = outcomes.filter((o) => o.success).length;
      setTxHash(outcomes[0]?.hash ?? null); // store first hash for display
      setPending(null);

      onBatchComplete?.(successful, termIndices.length);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Batch attestation failed");
      setPending(null);
    } finally {
      gate.current.release();
    }
  }

  // Compute the set of all currently pending term indices across all grants
  const allPending = pendingTermIndices();

  if (!address) {
    return null;
  }

  if (!online) {
    return (
      <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
        Offline — batch attestation is disabled until connectivity returns.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">
            {t("institution.batchAttest", { count: allPending.size })}
          </h2>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={selected.size === allPending.size && allPending.size > 0}
              onChange={() => handleSelectAll(selected.size < allPending.size)}
              className="rounded-md accent-color-emerald-600"
              aria-label={t("institution.selectAllTerms")}
            />
            {t("institution.selectAll")}
          </label>
        </div>

        <p className="mt-2 text-xs text-neutral-400">
          {t("institution.attestableTerms", {
            count: allPending.size,
          })}
        </p>

        {/* Term checklist */}
        <div className="space-y-1 max-h-80 overflow-y-auto">
          {allPending.size === 0 ? (
            <p className="text-xs text-neutral-500">No terms are currently pending attestation.</p>
          ) : (
            <div className="space-y-1">
              {Array.from(allPending).map((termIndex) => {
                const termRef = rows
                  .flatMap((r) => r.terms)
                  .find((t) => t.term_index === termIndex);
                const grantRef = rows.find((r) => r.terms.some((t) => t.term_index === termIndex));
                if (!termRef || !grantRef) return null;

                const isSelected = selected.has(termIndex);
                const current = termRef;
                const grant = grantRef.grant;

                return (
                  <label key={termIndex} className="flex items-center gap-3 select-none">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => handleTermToggle(termIndex)}
                      className="rounded-md accent-color-emerald-600"
                      aria-label={t("institution.toggleTerm", { term: termIndex })}
                    />
                    <span
                      className={isSelected ? "font-medium text-emerald-400" : "text-neutral-300"}
                    >
                      {t("grant.term", { grant: grant.grant_id, term: termIndex })}{" "}
                      {t("timeline.attested", {
                        time: formatTimestamp(current.attested_at > 0 ? current.attested_at : 0),
                      })}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="mt-4 flex flex-col sm:flex-row gap-3">
          <button
            disabled={!canBatch || pending !== null}
            onClick={handleBatchAttest}
            className={`rounded-md px-4 py-2 text-sm font-medium transition ${pending !== null ? "opacity-40" : ""} ${Boolean(canBatch) ? "bg-emerald-700 text-white hover:bg-emerald-800" : "bg-neutral-500 text-neutral-300"}`}
            aria-busy={pending === "batchAttest"}
          >
            {pending === "batchAttest"
              ? t("tx.signing")
              : t("institution.batchAttestCta", { count: selected.size })}
          </button>
          {selected.size > 0 && (
            <button
              onClick={() => handleSelectAll(false)}
              disabled={pending !== null}
              className="rounded-md px-3 py-2 text-sm text-neutral-400 transition hover:bg-neutral-800 disabled:opacity-50"
            >
              {t("institution.deselectAll")}
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="mt-2 text-sm text-red-400">
            {error}
          </p>
        )}
        {txHash && <TxResult hash={txHash} confirm={() => Promise.resolve(true)} />}
        <TxStatusLive
          message={
            pending !== null
              ? "Transaction in progress. Confirm in Freighter."
              : error
                ? `Batch attestation failed: ${error}`
                : null
          }
        />
      </div>
    </div>
  );
}

/* ---------- i18n keys (add to your default namespace) ----------
t("institution.batchAttest", { count: number })     - "Batch attest ({count} terms)"
t("institution.attestableTerms", { count: number }) - "{count} terms awaiting attestation"
t("institution.selectAll")                           - "Select all"
t("institution.toggleTerm", { term: number })       - "Toggle term {term}"
t("institution.attestableTerms", { count: number }) - "{count} terms awaiting attestation"
t("institution.batchAttestCta", { count: number })   - "Attest {count} terms"
t("institution.deselectAll")                       - "Deselect all"
-----------------------------------------------------------------*/
