// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, refresh: vi.fn() }),
}));

import { KeyboardShortcuts } from "./KeyboardShortcuts";

beforeEach(() => {
  pushMock.mockReset();
});

afterEach(() => {
  cleanup();
});

function pressChord(...keys: string[]) {
  for (const key of keys) fireEvent.keyDown(window, { key });
}

describe("KeyboardShortcuts (#120)", () => {
  it("navigates with the G+D, G+L, and G+N chords", () => {
    render(<KeyboardShortcuts />);

    pressChord("g", "d");
    expect(pushMock).toHaveBeenLastCalledWith("/");

    pressChord("g", "l");
    expect(pushMock).toHaveBeenLastCalledWith("/#grants");

    pressChord("g", "n");
    expect(pushMock).toHaveBeenLastCalledWith("/sponsor");
    expect(pushMock).toHaveBeenCalledTimes(3);
  });

  it("ignores chords while typing in inputs, textareas, selects, or contenteditable", () => {
    render(
      <>
        <KeyboardShortcuts />
        <input aria-label="Name" />
        <textarea aria-label="Notes" />
        <select aria-label="Status">
          <option value="active">{"Active"}</option>
        </select>
        <div contentEditable aria-label="Editor" suppressContentEditableWarning />
      </>,
    );

    const editableElements = [
      screen.getByLabelText("Name"),
      screen.getByLabelText("Notes"),
      screen.getByLabelText("Status"),
      screen.getByLabelText("Editor"),
    ];

    for (const element of editableElements) {
      fireEvent.keyDown(element, { key: "g" });
      fireEvent.keyDown(element, { key: "d" });
      fireEvent.keyDown(element, { key: "?", shiftKey: true });
    }

    expect(pushMock).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();

    // Once focus leaves the editable control, chords work again.
    pressChord("g", "d");
    expect(pushMock).toHaveBeenCalledWith("/");
  });

  it("does not fire chords when unexpected modifiers are held", () => {
    render(<KeyboardShortcuts />);

    fireEvent.keyDown(window, { key: "g", metaKey: true });
    fireEvent.keyDown(window, { key: "d" });
    expect(pushMock).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "g" });
    fireEvent.keyDown(window, { key: "d", ctrlKey: true });
    fireEvent.keyDown(window, { key: "d", altKey: true });
    fireEvent.keyDown(window, { key: "d", shiftKey: true });
    expect(pushMock).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "?", ctrlKey: true });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens the help overlay with ? and closes it with Escape", () => {
    render(<KeyboardShortcuts />);
    expect(screen.queryByRole("dialog")).toBeNull();

    fireEvent.keyDown(window, { key: "?", shiftKey: true });
    const dialog = screen.getByRole("dialog", { name: "Keyboard shortcuts" });
    expect(dialog).toBeTruthy();
    expect(screen.getByText("Go to dashboard")).toBeTruthy();
    expect(screen.getByText("Go to grants list")).toBeTruthy();
    expect(screen.getByText("Create a grant")).toBeTruthy();
    expect(screen.getByText("Open command palette")).toBeTruthy();
    expect(screen.getByText("Show keyboard shortcuts")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("toggles the help overlay from the accessible header button and restores focus", () => {
    render(<KeyboardShortcuts />);
    const trigger = screen.getByRole("button", { name: "Keyboard shortcuts" });

    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Close" })).toBe(document.activeElement);

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
