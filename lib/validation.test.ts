import { describe, expect, it } from "vitest";
import {
  decimalPlaces,
  isValidStellarAddress,
  isValidStellarContractId,
  normalizeStellarAddress,
  parseIntegerInRange,
  parsePositiveAmount,
  sanitizeDecimalInput,
  sanitizeIntegerInput,
  sanitizeText,
  stripControlChars,
} from "./validation";

const VALID_ADDRESS = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const VALID_CONTRACT = "CDPGTHO2O7LTURTJF7L7ZZZTZCXPNABAPGVRDMBYIJ737R6O3DOPWJ34";

describe("text sanitization", () => {
  it("strips C0, DEL, and C1 control characters", () => {
    expect(stripControlChars("he\u0000llo\u001F\n\t\u007F\u0085")).toBe("hello");
  });

  it("sanitizes text and applies a length cap", () => {
    expect(sanitizeText("ab\u0007cd", 3)).toBe("abc");
    expect(sanitizeText("  keep spaces  ")).toBe("  keep spaces  ");
  });
});

describe("Stellar address validation", () => {
  it("accepts a valid public key and trims surrounding whitespace", () => {
    expect(isValidStellarAddress(VALID_ADDRESS)).toBe(true);
    expect(isValidStellarAddress(`  ${VALID_ADDRESS}  `)).toBe(true);
    expect(normalizeStellarAddress(` ${VALID_ADDRESS}\u0000 `)).toBe(VALID_ADDRESS);
  });

  it("rejects malformed, wrong-prefix, lowercase, and short keys", () => {
    expect(isValidStellarAddress("")).toBe(false);
    expect(isValidStellarAddress("S" + VALID_ADDRESS.slice(1))).toBe(false);
    expect(isValidStellarAddress(VALID_ADDRESS.toLowerCase())).toBe(false);
    expect(isValidStellarAddress(VALID_ADDRESS.slice(0, 55))).toBe(false);
    expect(isValidStellarAddress(VALID_ADDRESS + "A")).toBe(false);
    expect(isValidStellarAddress(VALID_ADDRESS.replace("A", "1"))).toBe(false);
  });

  it("validates contract IDs separately", () => {
    expect(isValidStellarContractId(VALID_CONTRACT)).toBe(true);
    expect(isValidStellarContractId(VALID_ADDRESS)).toBe(false);
  });
});

describe("numeric sanitization", () => {
  it("keeps digits and one decimal point, capping token precision", () => {
    expect(sanitizeDecimalInput("12a.3b4", 2)).toBe("12.34");
    expect(sanitizeDecimalInput("..5.6", 7)).toBe(".56");
    expect(sanitizeDecimalInput("-1e3", 7)).toBe("13");
    expect(sanitizeDecimalInput("7.123", 0)).toBe("7");
  });

  it("keeps only digits for integer fields and caps length", () => {
    expect(sanitizeIntegerInput("1a2b3", 2)).toBe("12");
    expect(sanitizeIntegerInput("\u00001.5", 3)).toBe("15");
  });

  it("parses only positive amounts inside the accepted format", () => {
    expect(parsePositiveAmount("50")).toBe(50);
    expect(parsePositiveAmount("12.5")).toBe(12.5);
    expect(parsePositiveAmount("0")).toBeNull();
    expect(parsePositiveAmount("-3")).toBeNull();
    expect(parsePositiveAmount("1e3")).toBeNull();
    expect(parsePositiveAmount("abc")).toBeNull();
    expect(parsePositiveAmount("")).toBeNull();
  });

  it("counts decimal places for submit-time precision checks", () => {
    expect(decimalPlaces("50")).toBe(0);
    expect(decimalPlaces("12.345")).toBe(3);
  });

  it("parses integer terms only inside the allowed range", () => {
    expect(parseIntegerInRange("1", 1, 12)).toBe(1);
    expect(parseIntegerInRange("12", 1, 12)).toBe(12);
    expect(parseIntegerInRange("0", 1, 12)).toBeNull();
    expect(parseIntegerInRange("13", 1, 12)).toBeNull();
    expect(parseIntegerInRange("1.5", 1, 12)).toBeNull();
    expect(parseIntegerInRange("abc", 1, 12)).toBeNull();
  });
});
