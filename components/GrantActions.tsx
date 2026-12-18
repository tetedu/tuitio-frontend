"use client";

// Role-gated contract actions for a grant. Each button appears only for the
// wallet that is allowed to call it: the institution attests, the sponsor
// disputes or cancels, release is permissionless once the window closes, and
// dispute resolution is admin-only.

import { useState } from "react";
import Link from "next/link";
import { useWallet, freighterSigner } from "./WalletProvider";
import { TxResult } from "./TxResult";
import { DisputeWindow } from "./DisputeWindow";
import { ConfirmModal } from "./ConfirmModal";
import { escrowClient } from "@/lib/contracts";
import { env } from "@/lib/env";
import { api, type Grant, type Term } from "@/lib/api";

type Pending = string | null;

export function GrantActions({ grant, terms }: { grant: Grant; terms: Term[] }) {
  const { address } = useWallet();
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  if (grant.status !== "active") {
    return (
      <p className="text-sm text-neutral-400">
        This grant is {grant.status}; no further actions are possible.
      </p>
    );
  }

  const currentTerm = terms[grant.next_term];
  if (!currentTerm) return null;

  const isSponsor = address === grant.sponsor;
  const isInstitution = address === grant.institution;

  const canAttest = isInstitution && currentTerm.status === "pending";
  const canDispute = isSponsor && currentTerm.status === "attested";
  // Checking the wall clock is intentionally impure: the button must reflect
  // whether the dispute window has closed at render time.
  // eslint-disable-next-line react-hooks/purity
  const nowSec = Date.now() / 1000;
  const canRelease = currentTerm.status === "attested" && nowSec >= currentTerm.release_after;
  const canCancel = isSponsor && currentTerm.status === "pending";

  const button =
    "rounded-md px-3 py-1.5 text-xs font-medium transition disabled:opacity-40";

  const attestArgs = {
    grant_id: grant.grant_id,
    term_index: currentTerm.term_index,
  };
  const disputeArgs = {
    grant_id: grant.grant_id,
    term_index: currentTerm.term_index,
  };
  const releaseArgs = {
    grant_id: grant.grant_id,
    term_index: currentTerm.term_index,
  };
  const cancelArgs = {
    grant_id: grant.grant_id,
  };

  async function handleAttest() {
    if (!address) return;
    setPending("attest");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Attest term",
        text: `Attest term ${currentTerm.term_index} for grant #${grant.grant_id}? This will mark the term as attested and release funds to the institution after the dispute window closes.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.attest_term(attestArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  async function handleDispute() {
    if (!address) return;
    setPending("dispute");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Dispute term",
        text: `Dispute term ${currentTerm.term_index} for grant #${grant.grant_id}? This will freeze the funds and open a dispute resolution window.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.dispute_term(disputeArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  async function handleRelease() {
    if (!address) return;
    setPending("release");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Release term",
        text: `Release term ${currentTerm.term_index} for grant #${grant.grant_id}? The dispute window has closed and funds are owed to the institution.`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.release_term(releaseArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  async function handleCancel() {
    if (!address) return;
    setPending("cancel");
    setError(null);
    setTxHash(null);
    try {
      await ConfirmModal({
        title: "Cancel and refund",
        text: `Cancel grant #${grant.grant_id} and refund all escrowed funds to the sponsor?`,
        onConfirm: async () => {
          const client = await escrowClient(
            address,
            freighterSigner(env.networkPassphrase, address),
          );
          const tx = await client.cancel_grant(cancelArgs);
          const sent = await tx.signAndSend();
          const hash = sent.sendTransactionResponse?.hash;
          if (hash) setTxHash(hash);
        },
        onCancel: () => {
          // User cancelled
        },
        disabled: pending !== null,
      });
      setPending(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Transaction failed");
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      {currentTerm.status === "attested" && (
        <DisputeWindow releaseAfter={currentTerm.release_after} />
      )}

      <div className="flex flex-wrap gap-2">
        {canAttest && (
          <button
            className={`${button} bg-emerald-600 text-white hover:bg-emerald-500`}
            disabled={pending !== null}
            onClick={handleAttest}
          >
            {pending === "attest" ? "Signing…" : `Attest term ${currentTerm.term_index}`}
          </button>
        )}
        {canDispute && (
          <button
            className={`${button} bg-red-600 text-white hover:bg-red-500`}
            disabled={pending !== null}
            onClick={handleDispute}
          >
            {pending === "dispute" ? "Signing…" : "Dispute this term"}
          </button>
        )}
        {canRelease && (
          <button
            className={`${button} bg-sky-600 text-white hover:bg-sky-500`}
            disabled={pending !== null}
            onClick={handleRelease}
          >
            {pending === "release" ? "Sending…" : `Release term ${currentTerm.term_index}`}
          </button>
        )}
        {canCancel && (
          <button
            className={`${button} border border-neutral-700 text-neutral-300 hover:bg-neutral-800`}
            disabled={pending !== null}
            onClick={handleCancel}
          >
            {pending === "cancel" ? "Signing…" : "Cancel and refund"}
          </button>
        )}
      </div>

      {!address && (
        <p className="text-xs text-neutral-500">
          Connect the sponsor or institution wallet to act on this grant.
        </p>
      )}
      {currentTerm.status === "disputed" && (
        <p className="text-xs text-neutral-500">
          This term is disputed and its funds are frozen until the escrow admin
          decides. If that is you, resolve it on the{" "}
          <Link href="/admin" className="text-sky-400 underline decoration-dotted">
            dispute resolution
          </Link>{" "}
          page.
        </p>
      )}
      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const fresh = await api.terms(grant.grant_id);
            const before = terms[currentTerm.term_index];
            const after = fresh[currentTerm.term_index];
            return Boolean(after && before && after.status !== before.status);
          }}
        />
      )}
      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}