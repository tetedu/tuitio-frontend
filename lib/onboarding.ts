// Pure state and validation for the institution onboarding flow.

import { StrKey } from "@stellar/stellar-sdk";

export const ONBOARDING_STEPS = [
  { id: "wallet", label: "Connect wallet" },
  { id: "details", label: "Registration details" },
  { id: "role", label: "Your role in escrow" },
  { id: "verify", label: "Verification" },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]["id"];

export interface RegistrationDraft {
  name: string;
  country: string;
  payout: string;
}

export const NAME_MAX = 64;

export type RegistrationErrors = Partial<Record<keyof RegistrationDraft, string>>;

/// Normalises a draft into the exact values sent to the registry contract.
export function normalizeRegistration(draft: RegistrationDraft): RegistrationDraft {
  return {
    name: draft.name.trim().replace(/\s+/g, " "),
    country: draft.country.trim().toUpperCase(),
    payout: draft.payout.trim(),
  };
}

export function validateRegistration(draft: RegistrationDraft): RegistrationErrors {
  const { name, country, payout } = normalizeRegistration(draft);
  const errors: RegistrationErrors = {};

  if (name.length < 2) {
    errors.name = "Enter your institution's official name.";
  } else if (name.length > NAME_MAX) {
    errors.name = `Keep the name to ${NAME_MAX} characters or fewer.`;
  }

  if (!/^[A-Z]{2}$/.test(country)) {
    errors.country = "Use the two-letter ISO country code, e.g. NG, KE or GB.";
  }

  if (!payout) {
    errors.payout = "Enter the address that should receive tuition.";
  } else if (!StrKey.isValidEd25519PublicKey(payout)) {
    errors.payout = "The payout address must be a Stellar account address (G…).";
  }

  return errors;
}

/// The step a returning user should land on, given what is already true.
export function initialOnboardingStep(state: { connected: boolean; registered: boolean }): number {
  if (!state.connected) return 0;
  if (!state.registered) return 1;
  return 2;
}

/// The stages of a grant from an institution's point of view, in order. Used
/// by the "your role" step and kept here so the copy is tested for order.
export const ESCROW_LIFECYCLE = [
  {
    title: "Register & get verified",
    who: "You, then the registry admin",
    body: "You register this wallet and a payout address. The registry admin checks the institution is real and marks it verified. Only verified institutions can be named in new grants.",
  },
  {
    title: "A sponsor funds a grant",
    who: "Sponsor",
    body: "A sponsor commits every term of a student's tuition into the escrow contract up front. The money is locked — neither the sponsor nor the student can take it out on a whim.",
  },
  {
    title: "You attest each term",
    who: "You",
    body: "When the student completes a term, you sign an attestation from this wallet. That is your main job on Tuitio, and it is the only thing that starts a release.",
  },
  {
    title: "Dispute window",
    who: "Sponsor",
    body: "The sponsor gets a fixed window to object. If they dispute, the escrow admin reviews and decides whether the term releases or refunds.",
  },
  {
    title: "Funds release to your payout address",
    who: "Anyone can trigger",
    body: "Once the window closes the term releases to your registered payout address — never to the student. Then the next term begins.",
  },
] as const;
