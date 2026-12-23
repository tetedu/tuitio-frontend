"use client";

// Sponsor flow: fund a grant for one term of tuition. The full commitment
// (per-term amount x terms) transfers into escrow on submission.

import { useEffect, useState } from "react";
import { useWallet, freighterSigner } from "./WalletProvider";
import { TxResult } from "./TxResult";
import { useTokenMetadata } from "./useTokenMetadata";
import { escrowClient } from "@/lib/contracts";
import { api, type Institution } from "@/lib/api";
import { env } from "@/lib/env";
import { tokenInputStep, toSmallestUnit } from "@/lib/token";
import { validateGrantForm } from "@/lib/validation";
import { TokenAmount } from "./TokenAmount";
import {
  deleteDraft,
  isBlankDraft,
  loadDrafts,
  saveDraft,
  type GrantDraft,
} from "@/lib/grantDrafts";
import { shortAddress } from "@/lib/format";
import { useOnlineStatus } from "@/lib/useOnlineStatus";

export function CreateGrantForm() {
  const { address, connecting } = useWallet();
  const online = useOnlineStatus();
  const token = useTokenMetadata(env.tokenContract);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [institution, setInstitution] = useState("");
  const [beneficiary, setBeneficiary] = useState("");
  const [termAmount, setTermAmount] = useState("50");
  const [termsTotal, setTermsTotal] = useState("3");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<GrantDraft[]>([]);
  const [draftNote, setDraftNote] = useState<string | null>(null);

  // localStorage only exists in the browser, so drafts load after mount.
  useEffect(() => {
    const id = setTimeout(() => setDrafts(loadDrafts()), 0);
    return () => clearTimeout(id);
  }, []);

  function saveCurrentDraft() {
    const fields = { institution, beneficiary, termAmount, termsTotal };
    if (isBlankDraft(fields)) {
      setDraftNote("Enter a student address before saving a draft.");
      return;
    }
    const next = saveDraft(fields);
    if (next) {
      setDrafts(next);
      setDraftNote("Draft saved in this browser.");
    } else {
      setDraftNote("Could not save the draft: browser storage is unavailable.");
    }
  }

  function resumeDraft(d: GrantDraft) {
    // Keep the current institution if the draft's is no longer a verified option.
    if (institutions.some((i) => i.address === d.institution)) setInstitution(d.institution);
    setBeneficiary(d.beneficiary);
    setTermAmount(d.termAmount);
    setTermsTotal(d.termsTotal);
    setDraftNote("Draft loaded.");
  }

  useEffect(() => {
    api
      .institutions()
      .then((list) => {
        const live = list.filter((i) => i.status === "verified");
        setInstitutions(live);
        if (live.length > 0) setInstitution(live[0].address);
      })
      .catch(() => setError("Could not load institutions from the API"));
  }, []);

  const perTermSmallest = toSmallestUnit(termAmount || "0", token);
  const totalSmallest =
    Number(perTermSmallest) * Math.max(0, Number(termsTotal) || 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!address) return;
    const check = validateGrantForm({
      institution,
      beneficiary,
      termAmount,
      termsTotal,
      decimals: token.decimals,
    });
    if (!check.valid) {
      setSuccess(null);
      setError(
        Object.values(check.errors)[0] ?? "Check the form values and try again.",
      );
      return;
    }
    setPending(true);
    setError(null);
    setSuccess(null);
    try {
      const client = await escrowClient(
        address,
        freighterSigner(env.networkPassphrase, address),
      );
      const tx = await client.create_grant({
        sponsor: address,
        beneficiary: beneficiary.trim(),
        institution: institution.trim(),
        token_id: env.tokenContract,
        term_amount: check.termAmountSmallest,
        terms_total: check.termsTotal,
      });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) {
        setTxHash(hash);
      } else {
        setSuccess("Grant submitted.");
      }
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Transaction failed. Do you have enough of the tuition token?",
      );
    } finally {
      setPending(false);
    }
  }

  if (!address) {
    return (
      <p className="text-sm text-neutral-400">
        Connect a Freighter wallet to fund a grant. The wallet must hold the
        tuition token ({token.name} — {token.symbol}).
      </p>
    );
  }

  const input =
    "w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-500";

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <label className="mb-1 block text-xs text-neutral-400">Institution (verified)</label>
        <select value={institution} onChange={(e) => setInstitution(e.target.value)} className={input} required>
          {institutions.length === 0 && <option value="">No verified institutions</option>}
          {institutions.map((i) => (
            <option key={i.address} value={i.address}>
              {i.name} ({i.country})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="mb-1 block text-xs text-neutral-400">Student address (beneficiary)</label>
        <input
          value={beneficiary}
          onChange={(e) => setBeneficiary(e.target.value)}
          placeholder="G…"
          className={`${input} font-mono`}
          required
        />
        <p className="mt-1 text-[11px] text-neutral-500">
          The student can never withdraw the funds — only the institution&apos;s
          registered payout address receives tuition.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="mb-1 block text-xs text-neutral-400">
            Amount per term ({token.symbol})
          </label>
          <input
            type="number"
            min="0"
            step={tokenInputStep(token)}
            value={termAmount}
            onChange={(e) => setTermAmount(e.target.value)}
            className={input}
            required
          />
        </div>
        <div>
          <label className="mb-1 block text-xs text-neutral-400">Number of terms</label>
          <input
            type="number"
            min="1"
            max="12"
            value={termsTotal}
            onChange={(e) => setTermsTotal(e.target.value)}
            className={input}
            required
          />
        </div>
      </div>
      <div className="rounded-md bg-neutral-900/70 p-3 text-sm">
        Total commitment:{" "}
        <span className="font-mono">
          <TokenAmount amount={totalSmallest} metadata={token} />
        </span>{" "}
        transfers into escrow now.
        <div className="text-[11px] text-neutral-500">
          Per term: <TokenAmount amount={Number(perTermSmallest)} metadata={token} />
        </div>
      </div>
      <button
        type="submit"
        disabled={pending || connecting || institutions.length === 0 || !online}
        className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 disabled:opacity-50"
      >
        {pending ? "Confirm in Freighter…" : "Fund grant"}
      </button>
      <button
        type="button"
        onClick={saveCurrentDraft}
        className="ml-3 rounded-md border border-neutral-700 px-4 py-2 text-sm text-neutral-200 transition hover:border-neutral-500"
      >
        Save draft
      </button>
      {!online && (
        <p className="text-xs text-amber-300">
          You are offline — funding is disabled until connectivity returns.
        </p>
      )}
      {draftNote && (
        <p role="status" className="text-xs text-neutral-400">
          {draftNote}
        </p>
      )}
      {drafts.length > 0 && (
        <section aria-label="Saved drafts" className="space-y-2 border-t border-neutral-800 pt-4">
          <h2 className="text-sm font-medium">Saved drafts</h2>
          <ul className="space-y-2">
            {drafts.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 rounded-md bg-neutral-900/70 p-3 text-xs">
                <span>
                  <span className="font-mono">{shortAddress(d.beneficiary)}</span>
                  {" · "}
                  {d.termAmount} × {d.termsTotal} terms
                  <span className="block text-neutral-500">{new Date(d.savedAt).toLocaleString()}</span>
                </span>
                <span className="flex gap-2">
                  <button type="button" onClick={() => resumeDraft(d)} className="underline">
                    Resume
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrafts(deleteDraft(d.id))}
                    aria-label={`Delete draft for ${shortAddress(d.beneficiary)}`}
                    className="text-red-400 underline"
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {txHash && (
        <TxResult
          hash={txHash}
          confirm={async () => {
            const grants = await api.grants({ sponsor: address ?? undefined });
            return grants.length > 0;
          }}
        />
      )}
      {success && <p className="text-sm text-emerald-400">{success}</p>}
      {error && <p className="text-sm text-red-400">{error}</p>}
    </form>
  );
}
