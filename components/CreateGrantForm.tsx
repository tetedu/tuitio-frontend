"use client";

// Sponsor flow: a guided wizard to fund a grant — select institution, define
// terms, set funding, then review & submit. The draft lives here, above the
// steps, so moving back and forth never loses what was entered. The full
// commitment (per-term amount x terms) transfers into escrow on submission.

import { useEffect, useState } from "react";
import { useWallet, walletSigner } from "./WalletProvider";
import { TxResult } from "./TxResult";
import { useTokenMetadata } from "./useTokenMetadata";
import { Stepper } from "./Stepper";
import { TokenAmount } from "./TokenAmount";
import { escrowClient } from "@/lib/contracts";
import { api, type Institution } from "@/lib/api";
import { env } from "@/lib/env";
import { shortAddress } from "@/lib/format";
import { tokenInputStep, toSmallestUnit } from "@/lib/token";
import {
  EMPTY_DRAFT,
  MAX_TERMS,
  WIZARD_STEPS,
  furthestReachableStep,
  validateStep,
  type GrantDraft,
  type StepErrors,
} from "@/lib/grantWizard";

const input =
  "w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-500 aria-[invalid=true]:border-red-500/70";
const label = "mb-1 block text-xs text-neutral-400";
const help = "mt-1 text-[11px] text-neutral-500";

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1 text-xs text-red-400">
      {message}
    </p>
  );
}

export function CreateGrantForm() {
  const { address, connecting, connect } = useWallet();
  const token = useTokenMetadata(env.tokenContract);
  const [institutions, setInstitutions] = useState<Institution[] | null>(null);
  const [draft, setDraft] = useState<GrantDraft>(EMPTY_DRAFT);
  const [step, setStep] = useState(0);
  // Errors appear only once the user has tried to leave a step.
  const [shownErrors, setShownErrors] = useState<StepErrors>({});
  const [pending, setPending] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  useEffect(() => {
    api
      .institutions()
      .then((list) => {
        const live = list.filter((i) => i.status === "verified");
        setInstitutions(live);
        setDraft((d) =>
          d.institution || live.length === 0 ? d : { ...d, institution: live[0].address },
        );
      })
      .catch(() => {
        setInstitutions([]);
        setLoadError("Could not load institutions from the API");
      });
  }, []);

  if (!address) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-neutral-400">
          Connect a Stellar wallet to fund a grant. The wallet must hold the tuition token (
          {token.name} — {token.symbol}).
        </p>
        <button
          onClick={connect}
          disabled={connecting}
          className="rounded-md bg-white px-3 py-1.5 text-xs font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50"
        >
          {connecting ? "Connecting…" : "Connect wallet"}
        </button>
      </div>
    );
  }

  const verified = institutions ?? [];
  const ctx = {
    verifiedInstitutions: verified.map((i) => i.address),
    sponsor: address,
    decimals: token.decimals,
  };
  const stepId = WIZARD_STEPS[step].id;
  const reachable = furthestReachableStep(draft, ctx);
  const chosen = verified.find((i) => i.address === draft.institution);
  const perTermSmallest = toSmallestUnit(draft.termAmount || "0", token);
  const terms = Math.max(0, Math.floor(Number(draft.termsTotal) || 0));
  const totalSmallest = Number(perTermSmallest) * terms;

  function update<K extends keyof GrantDraft>(key: K, value: GrantDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    // Clear a field's error as soon as the user edits it.
    setShownErrors((e) => ({ ...e, [key]: undefined }));
  }

  function goTo(index: number) {
    setShownErrors({});
    setSubmitError(null);
    setStep(index);
  }

  function next() {
    const errors = validateStep(stepId, draft, ctx);
    if (Object.keys(errors).length > 0) {
      setShownErrors(errors);
      return;
    }
    goTo(Math.min(step + 1, WIZARD_STEPS.length - 1));
  }

  async function submit() {
    const errors = validateStep("review", draft, ctx);
    if (Object.keys(errors).length > 0 || !address) {
      setShownErrors(errors);
      setSubmitError("Some details need fixing before you can submit — use Back to correct them.");
      return;
    }
    setPending(true);
    setSubmitError(null);
    setSuccess(null);
    try {
      const client = await escrowClient(address, walletSigner(env.networkPassphrase, address));
      const tx = await client.create_grant({
        sponsor: address,
        beneficiary: draft.beneficiary.trim(),
        institution: draft.institution,
        token_id: env.tokenContract,
        term_amount: toSmallestUnit(draft.termAmount, token),
        terms_total: Number(draft.termsTotal),
        // None: the grant uses the escrow's configured dispute window.
        dispute_window: undefined,
      });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) {
        setTxHash(hash);
      } else {
        setSuccess("Grant submitted.");
      }
    } catch (e) {
      setSubmitError(
        e instanceof Error
          ? e.message
          : "Transaction failed. Do you have enough of the tuition token?",
      );
    } finally {
      setPending(false);
    }
  }

  function reset() {
    setDraft({ ...EMPTY_DRAFT, institution: verified[0]?.address ?? "" });
    setTxHash(null);
    setSuccess(null);
    goTo(0);
  }

  if (txHash || success) {
    return (
      <div className="space-y-4">
        <h2 className="text-lg font-medium">Grant submitted</h2>
        <p className="text-sm text-neutral-400">
          <TokenAmount amount={totalSmallest} metadata={token} /> is moving into escrow for{" "}
          {chosen?.name ?? "the institution"}. It will appear in{" "}
          <a href="/portfolio" className="text-emerald-300 hover:underline">
            My grants
          </a>{" "}
          once indexed.
        </p>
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
        <button
          type="button"
          onClick={reset}
          className="rounded-md border border-neutral-700 px-3 py-1.5 text-xs hover:border-neutral-500"
        >
          Fund another grant
        </button>
      </div>
    );
  }

  return (
    <form
      className="space-y-6"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (stepId === "review") void submit();
        else next();
      }}
    >
      <Stepper
        steps={WIZARD_STEPS}
        current={step}
        reachable={reachable}
        onSelect={goTo}
        label="Grant creation progress"
      />

      {stepId === "institution" && (
        <fieldset className="space-y-3">
          <legend className="text-lg font-medium">Which institution receives the tuition?</legend>
          <p className="text-sm text-neutral-400">
            Only institutions verified by the registry admin can be named. Funds only ever pay out
            to the institution&apos;s registered payout address.
          </p>
          {institutions === null ? (
            <p className="text-sm text-neutral-400">Loading institutions…</p>
          ) : verified.length === 0 ? (
            <p className="text-sm text-amber-300">
              {loadError ?? "There are no verified institutions yet."}
            </p>
          ) : (
            <div className="space-y-2" role="radiogroup" aria-label="Verified institutions">
              {verified.map((i) => (
                <label
                  key={i.address}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-md border px-3 py-2.5 text-sm ${
                    draft.institution === i.address
                      ? "border-emerald-500/60 bg-emerald-500/5"
                      : "border-neutral-800 hover:border-neutral-700"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="institution"
                      value={i.address}
                      checked={draft.institution === i.address}
                      onChange={() => update("institution", i.address)}
                      className="accent-emerald-500"
                    />
                    <span>
                      <span className="font-medium">{i.name}</span>{" "}
                      <span className="text-neutral-400">({i.country})</span>
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-neutral-500">
                    {shortAddress(i.address)}
                  </span>
                </label>
              ))}
            </div>
          )}
          <FieldError id="institution-error" message={shownErrors.institution} />
        </fieldset>
      )}

      {stepId === "terms" && (
        <fieldset className="space-y-4">
          <legend className="text-lg font-medium">Who is the student, and for how long?</legend>
          <div>
            <label htmlFor="beneficiary" className={label}>
              Student address (beneficiary)
            </label>
            <input
              id="beneficiary"
              value={draft.beneficiary}
              onChange={(e) => update("beneficiary", e.target.value)}
              placeholder="G…"
              className={`${input} font-mono`}
              aria-invalid={Boolean(shownErrors.beneficiary)}
              aria-describedby="beneficiary-help beneficiary-error"
              autoFocus
            />
            <p id="beneficiary-help" className={help}>
              The student can never withdraw the funds — the address only records who the grant is
              for.
            </p>
            <FieldError id="beneficiary-error" message={shownErrors.beneficiary} />
          </div>
          <div>
            <label htmlFor="termsTotal" className={label}>
              Number of terms
            </label>
            <input
              id="termsTotal"
              type="number"
              min="1"
              max={MAX_TERMS}
              value={draft.termsTotal}
              onChange={(e) => update("termsTotal", e.target.value)}
              className={input}
              aria-invalid={Boolean(shownErrors.termsTotal)}
              aria-describedby="terms-help termsTotal-error"
            />
            <p id="terms-help" className={help}>
              Each term releases separately: the institution attests the term is complete, then you
              get a dispute window before the money moves.
            </p>
            <FieldError id="termsTotal-error" message={shownErrors.termsTotal} />
          </div>
        </fieldset>
      )}

      {stepId === "funding" && (
        <fieldset className="space-y-4">
          <legend className="text-lg font-medium">How much does each term cost?</legend>
          <div>
            <label htmlFor="termAmount" className={label}>
              Amount per term ({token.symbol})
            </label>
            <input
              id="termAmount"
              type="number"
              min="0"
              step={tokenInputStep(token)}
              value={draft.termAmount}
              onChange={(e) => update("termAmount", e.target.value)}
              className={input}
              aria-invalid={Boolean(shownErrors.termAmount)}
              aria-describedby="termAmount-error"
              autoFocus
            />
            <FieldError id="termAmount-error" message={shownErrors.termAmount} />
          </div>
          <div className="rounded-md bg-neutral-900/70 p-3 text-sm">
            Total commitment:{" "}
            <span className="font-mono">
              <TokenAmount amount={totalSmallest} metadata={token} />
            </span>{" "}
            ({terms} × <TokenAmount amount={Number(perTermSmallest)} metadata={token} />)
            <p className={help}>
              The whole amount transfers into escrow when you submit. Unspent terms come back to you
              if you cancel the grant.
            </p>
          </div>
        </fieldset>
      )}

      {stepId === "review" && (
        <section className="space-y-3">
          <h2 className="text-lg font-medium">Review &amp; submit</h2>
          <dl className="divide-y divide-neutral-800 rounded-md border border-neutral-800 text-sm">
            <ReviewRow label="Institution" onEdit={() => goTo(0)}>
              {chosen ? `${chosen.name} (${chosen.country})` : "—"}
            </ReviewRow>
            <ReviewRow label="Student" onEdit={() => goTo(1)}>
              <span className="break-all font-mono text-xs">{draft.beneficiary.trim() || "—"}</span>
            </ReviewRow>
            <ReviewRow label="Terms" onEdit={() => goTo(1)}>
              {draft.termsTotal}
            </ReviewRow>
            <ReviewRow label="Per term" onEdit={() => goTo(2)}>
              <TokenAmount amount={Number(perTermSmallest)} metadata={token} />
            </ReviewRow>
            <ReviewRow label="Total into escrow">
              <span className="font-mono font-medium">
                <TokenAmount amount={totalSmallest} metadata={token} />
              </span>
            </ReviewRow>
          </dl>
          <p className="text-xs text-neutral-500">
            Your wallet will ask you to sign one transaction that creates the grant and moves the
            total into the escrow contract.
          </p>
        </section>
      )}

      {submitError && (
        <p role="alert" className="text-sm text-red-400">
          {submitError}
        </p>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-neutral-800 pt-4">
        <button
          type="button"
          onClick={() => goTo(step - 1)}
          disabled={step === 0 || pending}
          className="rounded-md border border-neutral-700 px-4 py-2 text-sm transition hover:border-neutral-500 disabled:invisible"
        >
          Back
        </button>
        {stepId === "review" ? (
          <button
            type="submit"
            disabled={pending || connecting}
            className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-800 disabled:opacity-50"
          >
            {pending ? "Confirm in your wallet…" : "Fund grant"}
          </button>
        ) : (
          <button
            type="submit"
            disabled={stepId === "institution" && verified.length === 0}
            className="rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50"
          >
            Continue
          </button>
        )}
      </div>
    </form>
  );
}

function ReviewRow({
  label,
  children,
  onEdit,
}: {
  label: string;
  children: React.ReactNode;
  onEdit?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-3 py-2.5">
      <dt className="text-neutral-400">{label}</dt>
      <dd className="flex min-w-0 items-center gap-3 text-right">
        <span className="min-w-0">{children}</span>
        {onEdit && (
          <button
            type="button"
            onClick={onEdit}
            className="shrink-0 text-xs text-emerald-300 hover:underline"
          >
            Edit
          </button>
        )}
      </dd>
    </div>
  );
}
