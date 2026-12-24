import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  DashboardSkeleton,
  GrantListSkeleton,
  InstitutionListSkeleton,
  ListPageSkeleton,
} from "./Skeleton";

describe("skeleton loading states (#50)", () => {
  it("renders an accessible dashboard skeleton with pulsing blocks", () => {
    const html = renderToStaticMarkup(<DashboardSkeleton />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-label="Loading dashboard"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("animate-pulse");
    expect(html).toContain("Loading dashboard…");
  });

  it("renders the requested number of grant and institution placeholders", () => {
    const grants = renderToStaticMarkup(<GrantListSkeleton count={2} />);
    expect(grants.match(/rounded-lg border/g)).toHaveLength(2);

    const institutions = renderToStaticMarkup(<InstitutionListSkeleton count={5} />);
    expect(institutions.match(/rounded-lg border/g)).toHaveLength(5);
  });

  it("renders list page skeletons for institutions and grants", () => {
    const institutions = renderToStaticMarkup(
      <ListPageSkeleton label="Loading institutions" />,
    );
    expect(institutions).toContain('aria-label="Loading institutions"');
    expect(institutions).toContain("animate-pulse");

    const grants = renderToStaticMarkup(
      <ListPageSkeleton label="Loading grants" variant="grants" />,
    );
    expect(grants).toContain('aria-label="Loading grants"');
  });
});
