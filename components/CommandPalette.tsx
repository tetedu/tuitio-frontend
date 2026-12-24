"use client";

// Cmd/Ctrl+K command palette (#161): fuzzy-search grants and institutions,
// jump between pages, and run quick actions without leaving the keyboard.

import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import { api, type Grant, type Institution } from "@/lib/api";

import {
  ACTION_COMMANDS,
  PAGE_COMMANDS,
  filterCommands,
  grantCommand,
  institutionCommand,
  type CommandEntry,
} from "@/lib/commandPalette";
import { useWallet } from "./WalletProvider";

export function CommandPalette() {
  const router = useRouter();
  const { address, connect } = useWallet();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const loadStarted = useRef(false);
  const mountedRef = useRef(true);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) {
          setOpen(false);
        } else {
          setQuery("");
          setActive(0);
          setOpen(true);
        }
      } else if (event.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open || loaded || loadStarted.current) return;
    loadStarted.current = true;
    setLoading(true);
    Promise.all([
      api.grants().catch(() => [] as Grant[]),
      api.institutions().catch(() => [] as Institution[]),
    ])
      .then(([nextGrants, nextInstitutions]) => {
        if (!mountedRef.current) return;
        setGrants(nextGrants);
        setInstitutions(nextInstitutions);
        setLoaded(true);
      })
      .finally(() => {
        if (mountedRef.current) setLoading(false);
      });
  }, [open, loaded]);

  const entries = useMemo(
    () => [
      ...PAGE_COMMANDS,
      ...ACTION_COMMANDS,
      ...grants.map(grantCommand),
      ...institutions.map(institutionCommand),
    ],
    [grants, institutions],
  );
  const results = useMemo(() => filterCommands(entries, query), [entries, query]);
  const activeIndex = results.length === 0 ? 0 : Math.min(active, results.length - 1);

  useEffect(() => {
    if (!open) return;
    const el = resultRef.current?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    el?.scrollIntoView?.({ block: "nearest" });
  }, [activeIndex, open]);

  async function execute(entry: CommandEntry) {
    setOpen(false);
    setQuery("");
    setActive(0);
    if (entry.href) {
      router.push(entry.href);
      return;
    }
    switch (entry.actionId) {
      case "connect-wallet":
        if (!address) await connect();
        router.refresh();
        break;
      case "copy-link":
        try {
          await navigator.clipboard?.writeText(window.location.href);
        } catch {
          // Clipboard may be unavailable in a non-secure context; ignore.
        }
        break;
      case "refresh":
        router.refresh();
        break;
    }
  }

  function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (results.length > 0) setActive((activeIndex + 1) % results.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (results.length > 0) {
        setActive((activeIndex - 1 + results.length) % results.length);
      }
    } else if (event.key === "Enter") {
      event.preventDefault();
      const selected = results[activeIndex];
      if (selected) void execute(selected);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setQuery("");
          setActive(0);
          setOpen(true);
        }}
        aria-label="Open command palette"
        aria-keyshortcuts="Meta+K Control+K"
        className="inline-flex items-center gap-2 rounded-md border border-neutral-800 bg-neutral-900/70 px-2.5 py-1.5 text-xs text-neutral-400 transition hover:border-neutral-600 hover:text-neutral-200"
      >
        <span>Search</span>
        <kbd className="rounded border border-neutral-700 px-1 py-0.5 font-mono text-[10px] text-neutral-500">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 px-4 pt-[12vh]"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            className="w-full max-w-xl overflow-hidden rounded-xl border border-neutral-700 bg-neutral-950 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-neutral-800 px-4 py-3">
              <span className="text-neutral-500" aria-hidden="true">
                ⌕
              </span>
              <input
                ref={inputRef}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setActive(0);
                }}
                onKeyDown={onInputKeyDown}
                placeholder="Search grants, institutions, pages, actions…"
                aria-label="Search commands"
                aria-controls="command-palette-results"
                aria-expanded="true"
                aria-activedescendant={
                  results[activeIndex] ? `command-option-${activeIndex}` : undefined
                }
                role="combobox"
                className="w-full bg-transparent text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none"
              />
              <kbd className="rounded border border-neutral-700 px-1 py-0.5 font-mono text-[10px] text-neutral-500">
                esc
              </kbd>
            </div>

            <div
              ref={resultRef}
              id="command-palette-results"
              role="listbox"
              aria-label="Command results"
              className="max-h-[60vh] overflow-y-auto p-2"
            >
              {loading && (
                <p className="px-2 py-1 text-xs text-neutral-500">
                  Loading grants and institutions…
                </p>
              )}
              {results.length === 0 ? (
                <p className="px-2 py-6 text-center text-sm text-neutral-500">
                  {loading ? "Loading…" : `No commands match “${query.trim()}”.`}
                </p>
              ) : (
                results.map((entry, index) => {
                  const previous = results[index - 1];
                  const showGroup = !previous || previous.group !== entry.group;
                  const selected = index === activeIndex;
                  return (
                    <Fragment key={entry.id}>
                      {showGroup && (
                        <div
                          role="presentation"
                          className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-neutral-500"
                        >
                          {entry.group}
                        </div>
                      )}
                      <button
                        type="button"
                        id={`command-option-${index}`}
                        role="option"
                        aria-selected={selected}
                        data-index={index}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => void execute(entry)}
                        className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-2 text-left text-sm transition ${
                          selected
                            ? "bg-neutral-800 text-neutral-100"
                            : "text-neutral-300 hover:bg-neutral-900"
                        }`}
                      >
                        <span className="font-medium">{entry.label}</span>
                        {entry.description && (
                          <span className="truncate text-xs text-neutral-500">
                            {entry.description}
                          </span>
                        )}
                      </button>
                    </Fragment>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
