import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SITE_URL,
  buildGrantMetadata,
  buildInstitutionMetadata,
  buildRootMetadata,
  grantUrlPath,
  siteUrl,
} from "./metadata";
import type { Grant, Institution } from "./api";

const grant = (over: Partial<Grant> = {}): Grant => ({
  grant_id: 42,
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CTOKEN",
  term_amount: 10_000_000,
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_760_000_000,
  locked_amount: 30_000_000,
  ...over,
});

const institution = (over: Partial<Institution> = {}): Institution => ({
  address: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  payout: "GPAYOUT",
  name: "Example University",
  country: "NG",
  status: "verified",
  registered_at: 1_760_000_000,
  ...over,
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("siteUrl", () => {
  it("defaults to the public demo origin", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(siteUrl().toString()).toBe(`${DEFAULT_SITE_URL}/`);
  });

  it("honours an explicit origin and ignores invalid values", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tuitio.example");
    expect(siteUrl().origin).toBe("https://tuitio.example");

    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "not a url");
    expect(siteUrl().toString()).toBe(`${DEFAULT_SITE_URL}/`);
  });
});

describe("buildGrantMetadata (#49)", () => {
  it("includes the grant id, institution name and status in OG and Twitter tags", () => {
    const meta = buildGrantMetadata(grant(), institution());
    const title = "Grant #42 · Example University (NG) — Tuitio";
    const description =
      "Active tuition grant #42 for Example University (NG): 1/4 terms settled.";

    expect(meta.title).toBe(title);
    expect(meta.description).toBe(description);
    expect(meta.alternates?.canonical).toBe("/grants/42");
    expect(meta.openGraph).toMatchObject({
      type: "website",
      siteName: "Tuitio",
      title,
      description,
      url: "/grants/42",
    });
    expect(meta.twitter).toMatchObject({
      card: "summary",
      title,
      description,
    });
  });

  it("falls back to the short institution address and raw status label", () => {
    const meta = buildGrantMetadata(
      grant({ grant_id: 7, status: "mystery", institution: "GSCHOOLADDRESS" }),
      null,
    );
    expect(meta.title).toContain("Grant #7");
    expect(meta.title).toContain("GSCH…RESS");
    expect(meta.description).toContain("mystery");
    expect(meta.openGraph).toMatchObject({ url: "/grants/7" });
  });

  it("builds grant paths consistently", () => {
    expect(grantUrlPath(12)).toBe("/grants/12");
  });
});

describe("buildRootMetadata", () => {
  it("declares a metadata base and default social cards", () => {
    const meta = buildRootMetadata();
    expect(meta.metadataBase).toBeInstanceOf(URL);
    expect(meta.openGraph).toMatchObject({
      type: "website",
      siteName: "Tuitio",
      url: "/",
    });
    expect(meta.twitter).toMatchObject({ card: "summary" });
  });
});

describe("buildInstitutionMetadata", () => {
  it("includes institution name, country and status", () => {
    const meta = buildInstitutionMetadata(institution());
    expect(meta.title).toContain("Example University");
    expect(meta.title).toContain("verified");
    expect(meta.description).toContain("Example University (NG)");
    expect(meta.openGraph).toMatchObject({
      url: "/institutions/GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
    });
  });
});
