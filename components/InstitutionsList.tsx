"use client";

// Client-side institutions list with a debounced search box (#62). The server
// fetches the full list once and hands it here; typing filters the already-
// loaded rows against name, country, address, payout and status, debounced so
// a burst of keystrokes resolves to a single filter pass.

import { useState } from "react";
import type { Institution } from "@/lib/api";
import { shortAddress } from "@/lib/format";
import { t, tCode } from "@/lib/i18n";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { filterInstitutions } from "@/lib/search";
import { SearchInput } from "./SearchInput";

const STATUS_STYLE: Record<string, string> = {
  verified: "bg-emerald-500/15 text-emerald-300",
  pending: "bg-amber-500/15 text-amber-300",
  suspended: "bg-red-500/15 text-red-300",
};

export function InstitutionsList({ institutions }: { institutions: Institution[] }) {
  const [query, setQuery] = useState("");
  const debounced = useDebouncedValue(query, 300);
  const filtered = filterInstitutions(institutions, debounced);

  if (institutions.length === 0) {
    return <p className="text-sm text-neutral-400">{t("institutions.empty")}</p>;
  }

  return (
    <div className="space-y-4">
      <SearchInput
        value={query}
        onChange={setQuery}
        placeholder={t("institutions.searchPlaceholder")}
        label={t("institutions.searchLabel")}
      />

      {filtered.length === 0 ? (
        <p className="text-sm text-neutral-400">
          {t("institutions.noMatch", { query: debounced.trim() })}
        </p>
      ) : (
        <div className="space-y-3">
          {filtered.map((i) => (
            <div
              key={i.address}
              className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{i.name}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[i.status] ?? "bg-neutral-800"}`}
                >
                  {tCode("institutionStatus", i.status)}
                </span>
              </div>
              <dl className="mt-3 grid grid-cols-1 gap-2 text-xs text-neutral-400 sm:grid-cols-3">
                <div>
                  <dt>{t("institutions.address")}</dt>
                  <dd className="font-mono text-neutral-200">{shortAddress(i.address, 8)}</dd>
                </div>
                <div>
                  <dt>{t("institutions.payout")}</dt>
                  <dd className="font-mono text-neutral-200">{shortAddress(i.payout, 8)}</dd>
                </div>
                <div>
                  <dt>{t("institutions.country")}</dt>
                  <dd className="font-mono text-neutral-200">{i.country}</dd>
                </div>
              </dl>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
