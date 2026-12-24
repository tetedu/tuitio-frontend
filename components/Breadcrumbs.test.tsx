// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

vi.mock("next/link", async () => {
  const React = await import("react");
  return {
    default: function MockLink({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) {
      return React.createElement("a", { href, ...props }, children);
    },
  };
});

import { Breadcrumbs } from "./Breadcrumbs";

afterEach(() => {
  cleanup();
});

describe("Breadcrumbs (#162)", () => {
  it("renders clickable ancestor links and marks the current page", () => {
    render(
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/" },
          { label: "Grants", href: "/#grants" },
          { label: "Grant #42" },
        ]}
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(nav).toBeTruthy();
    expect(screen.getByRole("link", { name: "Dashboard" }).getAttribute("href")).toBe("/");
    expect(screen.getByRole("link", { name: "Grants" }).getAttribute("href")).toBe("/#grants");
    expect(screen.getByText("Grant #42").getAttribute("aria-current")).toBe("page");
    expect(screen.queryByRole("link", { name: "Grant #42" })).toBeNull();
  });

  it("renders nothing when there are no items", () => {
    const { container } = render(<Breadcrumbs items={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
