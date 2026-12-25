import { describe, expect, it } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import {
  ESCROW_LIFECYCLE,
  NAME_MAX,
  initialOnboardingStep,
  normalizeRegistration,
  validateRegistration,
} from "./onboarding";

const PAYOUT = Keypair.random().publicKey();

describe("normalizeRegistration", () => {
  it("trims, collapses spaces and upper-cases the country", () => {
    expect(
      normalizeRegistration({
        name: "  Example   University ",
        country: " ng ",
        payout: ` ${PAYOUT} `,
      }),
    ).toEqual({ name: "Example University", country: "NG", payout: PAYOUT });
  });
});

describe("validateRegistration", () => {
  const ok = { name: "Example University", country: "NG", payout: PAYOUT };

  it("accepts a complete registration", () => {
    expect(validateRegistration(ok)).toEqual({});
    expect(validateRegistration({ ...ok, country: "ke" })).toEqual({});
  });

  it("checks the name length", () => {
    expect(validateRegistration({ ...ok, name: " A " }).name).toBeDefined();
    expect(validateRegistration({ ...ok, name: "x".repeat(NAME_MAX + 1) }).name).toMatch(/64/);
  });

  it("requires a two-letter country code", () => {
    for (const bad of ["", "N", "NGA", "N1"]) {
      expect(validateRegistration({ ...ok, country: bad }).country).toBeDefined();
    }
  });

  it("requires a Stellar account as the payout address", () => {
    expect(validateRegistration({ ...ok, payout: "" }).payout).toMatch(/Enter/);
    expect(validateRegistration({ ...ok, payout: "GNOPE" }).payout).toMatch(/G…/);
    expect(
      validateRegistration({
        ...ok,
        payout: "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
      }).payout,
    ).toBeDefined();
  });
});

describe("initialOnboardingStep", () => {
  it("skips the steps a returning institution has done", () => {
    expect(initialOnboardingStep({ connected: false, registered: false })).toBe(0);
    expect(initialOnboardingStep({ connected: true, registered: false })).toBe(1);
    expect(initialOnboardingStep({ connected: true, registered: true })).toBe(2);
  });
});

describe("ESCROW_LIFECYCLE", () => {
  it("walks from registration to release in order", () => {
    expect(ESCROW_LIFECYCLE[0].title).toMatch(/Register/);
    expect(ESCROW_LIFECYCLE.at(-1)?.title).toMatch(/release/i);
    expect(ESCROW_LIFECYCLE.some((s) => /attest/i.test(s.title))).toBe(true);
  });
});
