// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CopyButton } from "./CopyButton";

const ADDRESS = "GSPONSORAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CopyButton (#42)", () => {
  it("copies the full value to the clipboard and confirms", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    render(<CopyButton value={ADDRESS} label="Copy sponsor address" />);
    fireEvent.click(screen.getByRole("button", { name: "Copy sponsor address" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ADDRESS));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Copied" }).textContent).toBe("Copied"),
    );
  });
});
