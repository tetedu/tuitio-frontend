// @vitest-environment jsdom
// Automated WCAG scan of every page with axe-core (#122). Pages render inside
// the real root layout, so the header, wallet button and quick actions toolbar
// are scanned too. Critical violations fail the test, and with it the build.
import { readdirSync } from "node:fs";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import { resolveAsync } from "@/test/resolveAsync";
import { scanForCriticalViolations } from "@/test/axe";

const { ME, wallet } = vi.hoisted(() => ({
  ME: "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7",
  wallet: { connected: false },
}));

vi.mock("next/font/google", () => ({
  Geist: () => ({ variable: "geist" }),
  Geist_Mono: () => ({ variable: "geist-mono" }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  usePathname: () => "/",
  // Both keys are returned together: each client page below reads only the
  // segment its own route declares.
  useParams: () => ({ address: ME, grantId: "7" }),
  notFound: () => {
    throw new Error("notFound");
  },
}));
vi.mock("@stellar/freighter-api", () => ({
  isConnected: async () => ({ isConnected: wallet.connected }),
  getAddress: async () => ({ address: ME }),
}));
vi.mock("@/lib/contracts", () => ({
  escrowClient: async () => ({ get_config: async () => ({ result: { admin: ME } }) }),
}));
vi.mock("@/lib/health", () => ({ probeBackend: async () => false }));
vi.mock("@/components/useActivityStream", () => ({
  useActivityStream: (activity: unknown) => ({ activity, status: "live" }),
}));
vi.mock("@/lib/token", async (importOriginal) => {
  const metadata = async () => ({ symbol: "XLM", decimals: 7, name: "Stellar Lumens" });
  return {
    ...(await importOriginal<typeof import("@/lib/token")>()),
    getTokenMetadata: metadata,
    resolveTokenMetadata: metadata,
  };
});
vi.mock("@/lib/api", async (importOriginal) => {
  const NOW = 1_760_000_000;
  // The connected wallet holds every role, so each page shows its full UI.
  const grant = {
    grant_id: 7,
    sponsor: ME,
    beneficiary: "GSTUDENT",
    institution: ME,
    token: "CTOKEN",
    term_amount: 10_000_000,
    terms_total: 3,
    next_term: 0,
    status: "active",
    created_at: NOW,
    locked_amount: 30_000_000,
  };
  const term = (term_index: number, status: string) => ({
    grant_id: 7,
    term_index,
    status,
    attested_at: status === "pending" ? 0 : NOW,
    release_after: status === "pending" ? 0 : NOW + 3_600,
  });
  const institution = {
    address: ME,
    payout: "GPAYOUT",
    name: "Example University",
    country: "NG",
    status: "verified",
    registered_at: NOW,
  };
  return {
    ...(await importOriginal<typeof import("@/lib/api")>()),
    api: {
      stats: async () => ({ institutions_live: 1, grants_total: 1, terms_released: 1 }),
      institutions: async () => [institution],
      institution: async () => institution,
      grants: async () => [grant],
      grant: async () => grant,
      terms: async () => [term(0, "pending"), term(1, "attested"), term(2, "disputed")],
      activity: async () => [
        {
          ledger: 1,
          tx_hash: "abc123",
          contract: "CESCROW",
          event: "term_released",
          payload: { grant_id: 7, term_index: 0 },
          seen_at: "2026-01-15T12:00:00Z",
        },
      ],
      dueGrants: async () => [
        {
          grant_id: 7,
          term_index: 0,
          release_after: NOW,
          institution: ME,
          term_amount: 10_000_000,
          token: "CTOKEN",
        },
      ],
    },
  };
});

import RootLayout, { metadata as rootMetadata } from "./layout";
import Dashboard from "./(dashboard)/page";
import AdminPage from "./admin/page";
import GrantDetail from "./grants/[id]/page";
import InstitutionPage from "./institution/page";
import Institutions from "./institutions/page";
import PortfolioPage from "./portfolio/page";
import SponsorPage from "./sponsor/page";
import CalculatorPage from "./sponsor/calculator/page";
import TermDetail from "./grants/[id]/terms/[index]/page";
import AnalyticsPage from "./analytics/page";
import HelpPage from "./help/page";
import InstitutionGuide from "./help/institutions/page";
import SponsorGuide from "./help/sponsors/page";
import InstitutionOnboard from "./institution/onboard/page";
import InstitutionProfile from "./institutions/[address]/page";
import InstitutionProfileEdit from "./institution/profile/[address]/page";
import AmendmentPage from "./sponsor/amendment/[grantId]/page";
import SettlePage from "./settle/page";
import OfflinePage from "./offline/page";
import NotFound from "./not-found";
import RouteError from "./error";
import GlobalError from "./global-error";

interface Scan {
  page: () => ReactNode | Promise<ReactNode>;
  /// Text that shows the page has finished loading, without and with a wallet.
  ready: { disconnected: string; connected: string };
}

const always = (text: string) => ({ disconnected: text, connected: text });

// Keyed by path under app/. A new page.tsx must be added here.
const PAGES: Record<string, Scan> = {
  "(dashboard)/page.tsx": { page: Dashboard, ready: always("Ready to settle") },
  "analytics/page.tsx": { page: AnalyticsPage, ready: always("Analytics") },
  "help/page.tsx": { page: HelpPage, ready: always("Help centre") },
  "help/institutions/page.tsx": { page: InstitutionGuide, ready: always("Institution guide") },
  "help/sponsors/page.tsx": { page: SponsorGuide, ready: always("Sponsor guide") },
  "institution/onboard/page.tsx": {
    page: InstitutionOnboard,
    ready: always("Register your institution"),
  },
  "institutions/[address]/page.tsx": {
    page: () => InstitutionProfile({ params: Promise.resolve({ address: ME }) }),
    ready: always("Example University"),
  },
  "settle/page.tsx": {
    page: () => SettlePage({ searchParams: Promise.resolve({}) }),
    ready: always("Ready to settle"),
  },
  // Both are client components, so they are rendered as elements rather than
  // called: invoking one directly runs its hooks outside a render.
  "institution/profile/[address]/page.tsx": {
    page: () => <InstitutionProfileEdit />,
    ready: always("Example University"),
  },
  "sponsor/amendment/[grantId]/page.tsx": {
    page: () => <AmendmentPage />,
    ready: always("Grant #7"),
  },
  "sponsor/calculator/page.tsx": {
    page: CalculatorPage,
    ready: always("Escrow Calculator & Estimator"),
  },
  "grants/[id]/terms/[index]/page.tsx": {
    page: () => TermDetail({ params: Promise.resolve({ id: "7", index: "0" }) }),
    ready: always("Grant #7"),
  },
  "admin/page.tsx": {
    page: AdminPage,
    ready: { disconnected: "Connect the escrow admin", connected: "Pay the institution" },
  },
  "grants/[id]/page.tsx": {
    page: () => GrantDetail({ params: Promise.resolve({ id: "7" }) }),
    ready: { disconnected: "Connect the sponsor", connected: "Cancel and refund" },
  },
  "institution/page.tsx": {
    page: InstitutionPage,
    ready: { disconnected: "To interact with Tuitio", connected: "Awaiting your attestation" },
  },
  "institutions/page.tsx": { page: Institutions, ready: always("Example University") },
  "portfolio/page.tsx": {
    page: PortfolioPage,
    ready: { disconnected: "Connect your wallet", connected: "needs your attention" },
  },
  "sponsor/page.tsx": {
    page: SponsorPage,
    ready: {
      disconnected: "Connect a Stellar wallet to fund a grant",
      connected: "Example University",
    },
  },
  "offline/page.tsx": { page: OfflinePage, ready: always("Offline — cached grants") },
  "not-found.tsx": { page: NotFound, ready: always("Page not found") },
  "error.tsx": {
    page: () => <RouteError error={new Error("boom")} retry={() => {}} />,
    ready: always("Something went wrong"),
  },
};

function renderDocument(ui: ReactNode) {
  render(ui, { container: document });
}

afterEach(() => {
  cleanup();
});

describe("accessibility scan", () => {
  it("covers every page in app/", () => {
    const routes = readdirSync(import.meta.dirname, {
      recursive: true,
      encoding: "utf8",
    })
      // readdirSync reports backslash-separated paths on Windows, where this
      // filter would then match nothing and the scan would silently cover no
      // pages at all. Normalise before matching so a page added without an
      // entry below fails here rather than only in CI.
      .map((f) => f.replaceAll("\\", "/"))
      .filter((f) => /(^|\/)page\.tsx$/.test(f));
    expect(Object.keys(PAGES)).toEqual(expect.arrayContaining(routes));
  });

  describe.each(["disconnected", "connected"] as const)("wallet %s", (state) => {
    it.each(Object.keys(PAGES))("%s has no critical violations", async (file) => {
      wallet.connected = state === "connected";
      const { page, ready } = PAGES[file];
      const { node } = await resolveAsync(await page());
      renderDocument(<RootLayout>{node}</RootLayout>);
      // Next.js renders the metadata export; RootLayout itself does not.
      document.title = String(rootMetadata.title);
      await waitFor(() => {
        expect(document.body.textContent).toContain(ready[state]);
        expect(document.body.textContent).toContain("Sweep due terms");
        if (state === "connected") {
          expect(document.body.textContent).toContain("View disputes");
        }
      });
      expect(await scanForCriticalViolations(`${file}, ${state}`)).toEqual([]);
    });
  });

  it("global-error.tsx has no critical violations", async () => {
    renderDocument(<GlobalError error={new Error("boom")} retry={() => {}} />);
    expect(await scanForCriticalViolations("global-error.tsx")).toEqual([]);
  });

  it("reports a critical violation when there is one", async () => {
    renderDocument(
      <html lang="en">
        <body>
          <select />
        </body>
      </html>,
    );
    const critical = await scanForCriticalViolations("fixture");
    expect(critical).toHaveLength(1);
    expect(critical[0]).toContain("select-name");
  });
});
