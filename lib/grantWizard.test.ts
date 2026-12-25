import { describe, expect, it } from "vitest";
import { Keypair } from "@stellar/stellar-sdk";
import {
  EMPTY_DRAFT,
  MAX_TERMS,
  furthestReachableStep,
  isStellarAddress,
  validateStep,
  type GrantDraft,
} from "./grantWizard";

const SCHOOL = Keypair.random().publicKey();
const STUDENT = Keypair.random().publicKey();
const SPONSOR = Keypair.random().publicKey();
const ctx = { verifiedInstitutions: [SCHOOL], sponsor: SPONSOR, decimals: 7 };
const valid: GrantDraft = {
  institution: SCHOOL,
  beneficiary: STUDENT,
  termsTotal: "3",
  termAmount: "50",
};

describe("isStellarAddress", () => {
  it("accepts account and contract addresses only", () => {
    expect(isStellarAddress(STUDENT)).toBe(true);
    expect(isStellarAddress(`  ${STUDENT} `)).toBe(true);
    expect(isStellarAddress("CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC")).toBe(true);
    expect(isStellarAddress("G123")).toBe(false);
    expect(isStellarAddress("")).toBe(false);
  });
});

describe("validateStep", () => {
  it("passes a complete draft on every step", () => {
    for (const step of ["institution", "terms", "funding", "review"] as const) {
      expect(validateStep(step, valid, ctx)).toEqual({});
    }
  });

  it("requires a verified institution", () => {
    expect(validateStep("institution", { ...valid, institution: "" }, ctx).institution).toMatch(
      /Choose/,
    );
    expect(
      validateStep("institution", { ...valid, institution: Keypair.random().publicKey() }, ctx)
        .institution,
    ).toMatch(/not verified/);
  });

  it("validates the beneficiary address", () => {
    expect(validateStep("terms", { ...valid, beneficiary: "" }, ctx).beneficiary).toMatch(/Enter/);
    expect(validateStep("terms", { ...valid, beneficiary: "GBAD" }, ctx).beneficiary).toMatch(
      /valid/,
    );
    expect(validateStep("terms", { ...valid, beneficiary: SCHOOL }, ctx).beneficiary).toMatch(
      /institution/,
    );
    expect(validateStep("terms", { ...valid, beneficiary: SPONSOR }, ctx).beneficiary).toMatch(
      /sponsoring/,
    );
  });

  it("bounds the number of terms", () => {
    for (const bad of ["", "0", "1.5", String(MAX_TERMS + 1), "abc"]) {
      expect(validateStep("terms", { ...valid, termsTotal: bad }, ctx).termsTotal).toBeDefined();
    }
    expect(validateStep("terms", { ...valid, termsTotal: String(MAX_TERMS) }, ctx)).toEqual({});
  });

  it("requires a positive amount within the token's precision", () => {
    expect(validateStep("funding", { ...valid, termAmount: "0" }, ctx).termAmount).toMatch(
      /greater/,
    );
    expect(validateStep("funding", { ...valid, termAmount: "-5" }, ctx).termAmount).toMatch(
      /greater/,
    );
    expect(validateStep("funding", { ...valid, termAmount: "1.12345678" }, ctx).termAmount).toMatch(
      /7 decimal/,
    );
    expect(validateStep("funding", { ...valid, termAmount: "1.1234567" }, ctx)).toEqual({});
  });

  it("only checks the fields that belong to a step", () => {
    const draft = { ...EMPTY_DRAFT, institution: SCHOOL };
    expect(validateStep("institution", draft, ctx)).toEqual({});
    expect(Object.keys(validateStep("review", draft, ctx))).toEqual(["beneficiary"]);
  });
});

describe("furthestReachableStep", () => {
  it("stops at the first invalid step", () => {
    expect(furthestReachableStep({ ...valid, institution: "" }, ctx)).toBe(0);
    expect(furthestReachableStep({ ...valid, beneficiary: "" }, ctx)).toBe(1);
    expect(furthestReachableStep({ ...valid, termAmount: "" }, ctx)).toBe(2);
    expect(furthestReachableStep(valid, ctx)).toBe(3);
  });
});
