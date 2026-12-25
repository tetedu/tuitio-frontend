"use client";

// Guided onboarding for a new institution: connect a wallet, submit the
// registry registration, learn the institution's role in the escrow
// lifecycle, then track verification. Each step carries contextual help.

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useWallet, walletSigner } from "./WalletProvider";
import { Stepper } from "./Stepper";
import { TxResult } from "./TxResult";
import { CopyButton } from "./CopyButton";
import { registryClient } from "@/lib/contracts";
import { api, type Institution } from "@/lib/api";
import { env } from "@/lib/env";
import {
  ESCROW_LIFECYCLE,
  NAME_MAX,
  ONBOARDING_STEPS,
  initialOnboardingStep,
  normalizeRegistration,
  validateRegistration,
  type RegistrationDraft,
  type RegistrationErrors,
} from "@/lib/onboarding";

const input =
  "w-full rounded-md border border-neutral-700 bg-neutral-900 px-3 py-2 text-sm outline-none focus:border-neutral-500 aria-[invalid=true]:border-red-500/70";
const primary =
  "rounded-md bg-white px-4 py-2 text-sm font-medium text-black transition hover:bg-neutral-200 disabled:opacity-50";
const secondary =
  "rounded-md border border-neutral-700 px-4 py-2 text-sm transition hover:border-neutral-500 disabled:opacity-50";

const HELP: Record<(typeof ONBOARDING_STEPS)[number]["id"], { title: string; points: string[] }> = {
  wallet: {
    title: "Which wallet should I use?",
    points: [
      "This wallet becomes your institution's identity on Tuitio. It signs every term attestation.",
      "Use a wallet the institution controls (for example a bursar's office account), not someone's personal wallet.",
      "Freighter, xBull, LOBSTR and Rabet are supported.",
    ],
  },
  details: {
    title: "What happens when I register?",
    points: [
      "Registration writes your name, country and payout address to the on-chain registry. It costs a small network fee.",
      "The payout address is where released tuition goes. It can be the same as this wallet or a separate treasury account.",
      "Registration is permissionless; being named in grants requires verification by the registry admin.",
    ],
  },
  role: {
    title: "Why does attestation matter?",
    points: [
      "Money only moves after you attest a term, so attest only once the student has genuinely completed it.",
      "Sponsors can dispute an attestation during the dispute window; the escrow admin then decides.",
      "You never handle refunds — unspent terms return to the sponsor automatically if a grant is cancelled.",
    ],
  },
  verify: {
    title: "How long does verification take?",
    points: [
      "The registry admin verifies institutions manually. Have proof of accreditation ready if they contact you.",
      "Until you are verified, sponsors cannot name you in new grants.",
      "A verified institution can be suspended; existing grants then stop releasing until it is reinstated.",
    ],
  },
};

export function InstitutionOnboarding() {
  const { address, walletName, connect, connecting } = useWallet();
  // The step the user navigated to; until they do, it follows what we know.
  const [chosenStep, setChosenStep] = useState<number | null>(null);
  const [visited, setVisited] = useState(0);
  // undefined while unknown, null once we know the wallet is not registered.
  const [me, setMe] = useState<Institution | null | undefined>(undefined);
  const [draft, setDraft] = useState<RegistrationDraft>({ name: "", country: "", payout: "" });
  // The payout address follows the connected wallet until the user edits it.
  const [payoutEdited, setPayoutEdited] = useState(false);
  const [errors, setErrors] = useState<RegistrationErrors>({});
  const [pending, setPending] = useState(false);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Look the wallet up in the registry so a returning institution skips ahead.
  useEffect(() => {
    if (!address) return;
    let live = true;
    api
      .institution(address)
      .then((i) => live && setMe(i))
      .catch(() => live && setMe(null));
    return () => {
      live = false;
    };
  }, [address]);

  // Land on the right step once the wallet and registry state are known; a
  // returning institution skips what it has already done.
  const known = address !== null && me !== undefined;
  const start = known ? initialOnboardingStep({ connected: true, registered: me !== null }) : 0;
  const step = address ? (chosenStep ?? start) : 0;
  const reachable = address
    ? Math.max(visited, start, me ? ONBOARDING_STEPS.length - 1 : 0, txHash ? 2 : 0)
    : 0;
  const form: RegistrationDraft = {
    ...draft,
    payout: payoutEdited ? draft.payout : (address ?? ""),
  };

  function goTo(index: number) {
    setChosenStep(index);
    setVisited((v) => Math.max(v, index));
  }

  function update(key: keyof RegistrationDraft, value: string) {
    if (key === "payout") setPayoutEdited(true);
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  }

  async function register() {
    const found = validateRegistration(form);
    setErrors(found);
    if (Object.keys(found).length > 0 || !address) return;
    const values = normalizeRegistration(form);
    setPending(true);
    setSubmitError(null);
    try {
      const client = await registryClient(address, walletSigner(env.networkPassphrase, address));
      const tx = await client.register({ caller: address, ...values });
      const sent = await tx.signAndSend();
      const hash = sent.sendTransactionResponse?.hash;
      if (hash) setTxHash(hash);
      else setMe(await api.institution(address).catch(() => null));
    } catch (e) {
      setSubmitError(
        e instanceof Error ? e.message : "Registration failed or was declined in your wallet.",
      );
    } finally {
      setPending(false);
    }
  }

  const stepId = ONBOARDING_STEPS[step].id;
  const registered = Boolean(me) || Boolean(txHash);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
      <div className="space-y-6 rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <Stepper
          steps={ONBOARDING_STEPS}
          current={step}
          reachable={reachable}
          onSelect={goTo}
          label="Onboarding progress"
        />

        {stepId === "wallet" && (
          <StepBody title="Connect your institution's wallet">
            {address ? (
              <div className="space-y-3">
                <p className="inline-flex flex-wrap items-center gap-2 text-sm text-neutral-300">
                  Connected{walletName ? ` with ${walletName}` : ""}:
                  <span className="break-all font-mono text-xs text-emerald-300">{address}</span>
                  <CopyButton value={address} label="Copy wallet address" />
                </p>
                {me === undefined && (
                  <p className="text-xs text-neutral-500">Checking the registry…</p>
                )}
                {me && (
                  <p className="text-sm text-emerald-300">
                    This wallet is already registered as {me.name}.
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-neutral-400">
                Start by connecting the Stellar wallet that will act for your institution.
              </p>
            )}
            <Nav>
              <span />
              {address ? (
                <button
                  onClick={() => goTo(me ? 2 : 1)}
                  className={primary}
                  disabled={me === undefined}
                >
                  Continue
                </button>
              ) : (
                <button onClick={connect} disabled={connecting} className={primary}>
                  {connecting ? "Connecting…" : "Connect wallet"}
                </button>
              )}
            </Nav>
          </StepBody>
        )}

        {stepId === "details" && (
          <StepBody title="Tell us about your institution">
            {me ? (
              <RegisteredSummary me={me} />
            ) : txHash ? (
              <div className="space-y-3">
                <p className="text-sm text-emerald-300">Registration submitted.</p>
                <TxResult
                  hash={txHash}
                  confirm={async () => {
                    const found = await api.institution(address!).catch(() => null);
                    if (found) setMe(found);
                    return Boolean(found);
                  }}
                />
              </div>
            ) : (
              <form
                noValidate
                className="space-y-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void register();
                }}
              >
                <Field
                  id="name"
                  label="Institution name"
                  error={errors.name}
                  hint="As it appears on your accreditation — sponsors see this name."
                >
                  <input
                    id="name"
                    value={form.name}
                    maxLength={NAME_MAX + 10}
                    onChange={(e) => update("name", e.target.value)}
                    className={input}
                    aria-invalid={Boolean(errors.name)}
                    aria-describedby="name-hint name-error"
                    placeholder="Example University"
                    autoFocus
                  />
                </Field>
                <Field
                  id="country"
                  label="Country code"
                  error={errors.country}
                  hint="Two-letter ISO 3166 code."
                >
                  <input
                    id="country"
                    value={form.country}
                    maxLength={2}
                    onChange={(e) => update("country", e.target.value.toUpperCase())}
                    className={`${input} w-24 uppercase`}
                    aria-invalid={Boolean(errors.country)}
                    aria-describedby="country-hint country-error"
                    placeholder="NG"
                  />
                </Field>
                <Field
                  id="payout"
                  label="Payout address"
                  error={errors.payout}
                  hint="Released tuition is sent here. Defaults to the connected wallet."
                >
                  <input
                    id="payout"
                    value={form.payout}
                    onChange={(e) => update("payout", e.target.value)}
                    className={`${input} font-mono`}
                    aria-invalid={Boolean(errors.payout)}
                    aria-describedby="payout-hint payout-error"
                    placeholder="G…"
                  />
                </Field>
                {submitError && (
                  <p role="alert" className="text-sm text-red-400">
                    {submitError}
                  </p>
                )}
                <Nav>
                  <button type="button" onClick={() => goTo(0)} className={secondary}>
                    Back
                  </button>
                  <button type="submit" disabled={pending} className={primary}>
                    {pending ? "Confirm in your wallet…" : "Register institution"}
                  </button>
                </Nav>
              </form>
            )}
            {registered && (
              <Nav>
                <button onClick={() => goTo(0)} className={secondary}>
                  Back
                </button>
                <button onClick={() => goTo(2)} className={primary}>
                  Continue
                </button>
              </Nav>
            )}
          </StepBody>
        )}

        {stepId === "role" && (
          <StepBody title="Your role in the escrow lifecycle">
            <p className="text-sm text-neutral-400">
              Tuitio holds a sponsor&apos;s money and releases it one term at a time. Here is where
              you come in.
            </p>
            <ol className="relative space-y-4 border-l border-neutral-800 pl-6">
              {ESCROW_LIFECYCLE.map((stage, i) => {
                const yours = stage.who.startsWith("You");
                return (
                  <li key={stage.title} className="relative">
                    <span
                      className={`absolute -left-[2.05rem] flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium ${
                        yours ? "bg-emerald-700 text-white" : "bg-neutral-800 text-neutral-300"
                      }`}
                      aria-hidden
                    >
                      {i + 1}
                    </span>
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-sm font-medium">{stage.title}</h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] ${
                          yours
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-neutral-800 text-neutral-400"
                        }`}
                      >
                        {stage.who}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-neutral-400">{stage.body}</p>
                  </li>
                );
              })}
            </ol>
            <Nav>
              <button onClick={() => goTo(1)} className={secondary}>
                Back
              </button>
              <button onClick={() => goTo(3)} className={primary}>
                I understand
              </button>
            </Nav>
          </StepBody>
        )}

        {stepId === "verify" && (
          <StepBody title="Verification & next steps">
            <VerificationStatus me={me} submitted={Boolean(txHash)} />
            <Nav>
              <button onClick={() => goTo(2)} className={secondary}>
                Back
              </button>
              <Link href="/institution" className={primary}>
                Go to institution dashboard
              </Link>
            </Nav>
          </StepBody>
        )}
      </div>

      <aside
        className="h-fit rounded-lg border border-sky-500/20 bg-sky-500/5 p-4 text-xs text-neutral-300"
        aria-label="Help for this step"
      >
        <h2 className="text-sm font-medium text-sky-200">{HELP[stepId].title}</h2>
        <ul className="mt-2 list-disc space-y-2 pl-4 leading-relaxed">
          {HELP[stepId].points.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </aside>
    </div>
  );
}

function StepBody({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-lg font-medium">{title}</h2>
      {children}
    </section>
  );
}

function Nav({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-t border-neutral-800 pt-4">
      {children}
    </div>
  );
}

function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs text-neutral-400">
        {label}
      </label>
      {children}
      <p id={`${id}-hint`} className="mt-1 text-[11px] text-neutral-500">
        {hint}
      </p>
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

function RegisteredSummary({ me }: { me: Institution }) {
  return (
    <dl className="grid grid-cols-[8rem_1fr] gap-y-2 rounded-md border border-neutral-800 p-3 text-sm">
      <dt className="text-neutral-400">Name</dt>
      <dd>{me.name}</dd>
      <dt className="text-neutral-400">Country</dt>
      <dd>{me.country}</dd>
      <dt className="text-neutral-400">Payout</dt>
      <dd className="break-all font-mono text-xs">{me.payout}</dd>
    </dl>
  );
}

function VerificationStatus({
  me,
  submitted,
}: {
  me: Institution | null | undefined;
  submitted: boolean;
}) {
  if (!me) {
    return (
      <p className="rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm text-amber-300">
        {submitted
          ? "Your registration is on its way to the indexer. Once it appears, the registry admin can verify it."
          : "This wallet is not registered yet — go back to Registration details to submit it."}
      </p>
    );
  }
  if (me.status === "verified") {
    return (
      <p className="rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm text-emerald-300">
        ✓ {me.name} is verified. Sponsors can now name you in grants, and you can attest terms from
        your dashboard.
      </p>
    );
  }
  if (me.status === "suspended") {
    return (
      <p className="rounded-md border border-red-500/30 bg-red-500/5 p-3 text-sm text-red-300">
        {me.name} is suspended. Contact the registry admin to be reinstated.
      </p>
    );
  }
  return (
    <div className="space-y-2 rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
      <p className="text-amber-300">{me.name} is registered and awaiting verification.</p>
      <p className="text-neutral-400">
        Contact the registry admin with proof of accreditation. Your dashboard will show the new
        status as soon as you are verified.
      </p>
    </div>
  );
}
