"use client";

// Global keyboard shortcuts for power users (#120):
// - G then D/L/N navigates to the dashboard, grants list, or create-grant form.
// - ? opens the shortcut help overlay (accessible button in the header too).
// Chords and single-key help are ignored while typing in editable controls or
// when unexpected modifiers are held.

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Modal } from "./Modal";
import { KEYBOARD_SHORTCUTS, chordDestination, isEditableTarget } from "@/lib/keyboardShortcuts";

const CHORD_TIMEOUT_MS = 1000;

export function KeyboardShortcuts() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const pendingChord = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function clearPending() {
      if (pendingChord.current !== null) {
        clearTimeout(pendingChord.current);
        pendingChord.current = null;
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (open) return;
      if (event.isComposing) return;
      if (isEditableTarget(event.target)) {
        clearPending();
        return;
      }

      const unexpectedModifier = event.metaKey || event.ctrlKey || event.altKey;

      if (pendingChord.current !== null) {
        clearPending();
        if (!unexpectedModifier && !event.shiftKey) {
          const destination = chordDestination(event.key);
          if (destination) {
            event.preventDefault();
            router.push(destination);
          }
        }
        return;
      }

      if (!unexpectedModifier && !event.shiftKey && event.key.toLowerCase() === "g") {
        pendingChord.current = setTimeout(() => {
          pendingChord.current = null;
        }, CHORD_TIMEOUT_MS);
        return;
      }

      if (!unexpectedModifier && event.key === "?") {
        event.preventDefault();
        setOpen(true);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      clearPending();
    };
  }, [open, router]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Keyboard shortcuts"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-keyshortcuts="?"
        title="Keyboard shortcuts (?)"
        className="inline-flex items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-900/70 px-2.5 py-1.5 text-xs text-neutral-400 transition hover:border-neutral-600 hover:text-neutral-200"
      >
        <span className="hidden sm:inline">{"Shortcuts"}</span>
        <kbd className="rounded border border-neutral-700 px-1 py-0.5 font-mono text-[10px] text-neutral-500">
          {"?"}
        </kbd>
      </button>

      {open && (
        <Modal title="Keyboard shortcuts" onClose={() => setOpen(false)}>
          <ul className="space-y-3">
            {KEYBOARD_SHORTCUTS.map((shortcut) => (
              <li key={shortcut.id} className="flex items-start justify-between gap-4">
                <div>
                  <div className="font-medium text-neutral-100">{shortcut.label}</div>
                  <div className="text-xs text-neutral-400">{shortcut.description}</div>
                </div>
                <span className="flex shrink-0 items-center gap-1">
                  {shortcut.keys.map((key, index) => (
                    <span key={`${shortcut.id}-${key}`} className="inline-flex items-center gap-1">
                      {index > 0 && (
                        <span aria-hidden="true" className="text-neutral-600">
                          {"+"}
                        </span>
                      )}
                      <kbd className="rounded border border-neutral-700 bg-neutral-950 px-1.5 py-0.5 font-mono text-[10px] text-neutral-300">
                        {key}
                      </kbd>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md border border-neutral-700 px-3 py-1.5 text-xs font-medium text-neutral-200 transition hover:bg-neutral-800"
            >
              {"Close"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
