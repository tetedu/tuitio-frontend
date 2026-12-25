// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { TermsTimeline } from "./TermsTimeline";

const term = (term_index: number, status: string) => ({
  grant_id: 7,
  term_index,
  status,
  attested_at: 0,
  release_after: 0,
});

afterEach(cleanup);

describe("TermsTimeline (#113)", () => {
  it("labels and marks every status, and counts released terms", () => {
    render(
      <TermsTimeline
        terms={["released", "attested", "disputed", "pending", "refunded"].map((s, i) =>
          term(i, s),
        )}
        currentTerm={1}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.querySelector("[data-status]")?.textContent)).toEqual([
      "✓",
      "◷",
      "!",
      "○",
      "↩",
    ]);
    expect(within(items[2]).getByText("Disputed — awaiting resolution")).toBeTruthy();
    expect(items.map((li) => li.getAttribute("aria-current"))).toEqual([
      null,
      "step",
      null,
      null,
      null,
    ]);
    expect(screen.getByText("1 of 5 terms released")).toBeTruthy();
  });

  it("rings only the marker whose status changed", () => {
    const { rerender } = render(<TermsTimeline terms={[term(0, "pending"), term(1, "pending")]} />);
    expect(screen.queryByTestId("milestone-ring")).toBeNull();

    rerender(<TermsTimeline terms={[term(0, "attested"), term(1, "pending")]} />);
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first).getByTestId("milestone-ring")).toBeTruthy();
    expect(within(second).queryByTestId("milestone-ring")).toBeNull();
  });

  it("still renders a status it does not know", () => {
    render(<TermsTimeline terms={[term(0, "paused")]} />);
    expect(screen.getByText("paused")).toBeTruthy();
  });

  it("says so when there are no terms", () => {
    render(<TermsTimeline terms={[]} />);
    expect(screen.getByText("No terms to show yet.")).toBeTruthy();
  });
});
