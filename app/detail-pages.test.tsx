import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Grant, Institution, Term } from "@/lib/api";

const { grantMock, termsMock, institutionMock, grantsMock, getTokenMetadataMock } = vi.hoisted(
  () => ({
    grantMock: vi.fn(),
    termsMock: vi.fn(),
    institutionMock: vi.fn(),
    grantsMock: vi.fn(),
    getTokenMetadataMock: vi.fn(),
  }),
);

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    api: {
      grant: grantMock,
      terms: termsMock,
      institution: institutionMock,
      grants: grantsMock,
    },
  };
});

vi.mock("@/lib/token", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/token")>();
  return {
    ...actual,
    getTokenMetadata: getTokenMetadataMock,
  };
});

import { generateMetadata as grantMetadata } from "./grants/[id]/page";
import TermDetail from "./grants/[id]/terms/[index]/page";
import InstitutionProfile, {
  generateMetadata as institutionMetadata,
} from "./institutions/[address]/page";

const grant: Grant = {
  grant_id: 7,
  sponsor: "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  beneficiary: "GSTUDENTAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  institution: "GSCHOOLAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA",
  token: "CTOKEN",
  term_amount: "10000000",
  terms_total: 4,
  next_term: 1,
  status: "active",
  created_at: 1_760_000_000,
  locked_amount: "30000000",
};

const institution: Institution = {
  address: grant.institution,
  payout: "GPAYOUT",
  name: "Example University",
  country: "NG",
  status: "verified",
  registered_at: 1_760_000_000,
};

const terms: Term[] = [
  {
    grant_id: 7,
    term_index: 0,
    status: "released",
    attested_at: 1_760_000_000,
    release_after: 1_760_100_000,
  },
  {
    grant_id: 7,
    term_index: 1,
    status: "attested",
    attested_at: 1_760_200_000,
    release_after: 1_760_300_000,
  },
];

beforeEach(() => {
  grantMock.mockReset().mockResolvedValue(grant);
  termsMock.mockReset().mockResolvedValue(terms);
  institutionMock.mockReset().mockResolvedValue(institution);
  grantsMock.mockReset().mockResolvedValue([]);
  getTokenMetadataMock.mockReset().mockResolvedValue({
    symbol: "XLM",
    decimals: 7,
    name: "Stellar Lumens",
  });
});

describe("detail page metadata and breadcrumbs", () => {
  it("generates per-grant Open Graph and Twitter metadata (#49)", async () => {
    const meta = await grantMetadata({ params: Promise.resolve({ id: "7" }) });
    expect(meta.title).toContain("Grant #7");
    expect(meta.title).toContain("Example University");
    expect(meta.description).toContain("Active");
    expect(meta.openGraph).toMatchObject({ url: "/grants/7" });
    expect(meta.twitter).toMatchObject({ card: "summary" });
  });

  it("renders breadcrumbs on the term detail page with links to parent records (#162)", async () => {
    const html = renderToStaticMarkup(
      await TermDetail({ params: Promise.resolve({ id: "7", index: "1" }) }),
    );
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/#grants"');
    expect(html).toContain('href="/grants/7"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Term 1");
    expect(html).toContain("Grant #7");
  });

  it("renders breadcrumbs on the institution profile page (#162)", async () => {
    const html = renderToStaticMarkup(
      await InstitutionProfile({
        params: Promise.resolve({ address: institution.address }),
      }),
    );
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="/institutions"');
    expect(html).toContain("Example University");
    expect(html).toContain('aria-current="page"');
    expect(grantsMock).toHaveBeenCalledWith({ institution: institution.address });
  });

  it("builds institution share metadata and rejects unknown terms", async () => {
    const meta = await institutionMetadata({
      params: Promise.resolve({ address: institution.address }),
    });
    expect(meta.title).toContain("Example University");
    expect(meta.openGraph).toMatchObject({
      url: `/institutions/${institution.address}`,
    });

    await expect(TermDetail({ params: Promise.resolve({ id: "7", index: "99" }) })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});
