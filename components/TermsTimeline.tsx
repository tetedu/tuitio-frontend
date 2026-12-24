"use client";

import Link from "next/link";
import type { Term } from "@/lib/api";
import { TERM_STATUS_LABEL, TERM_STATUS_STYLE, formatTimestamp } from "@/lib/format";
import { MilestoneMarker } from "./MilestoneMarker";
import { DisputeWindow } from "./DisputeWindow";
import { t } from "@/lib/i18n";

// The line leaving a term is filled once that term is settled either way.
const CONNECTOR_STYLE: Record<string, string> = {
  released: "bg-emerald-500",
  refunded: "bg-sky-500",
};

/// A grant's terms as a milestone timeline: vertical on a phone, horizontal from
/// the `sm` breakpoint up, scrolling sideways when there are many terms.
export function TermsTimeline({
  terms,
  currentTerm,
}: {
  terms: Term[];
  /// The term the grant is waiting on; omitted once the grant is finished.
  currentTerm?: number;
}) {
  if (terms.length === 0) {
    return <p className="text-sm text-neutral-400">No terms to show yet.</p>;
  }
  const released = terms.filter((term) => term.status === "released").length;

  return (
    <div className="space-y-3">
      <p className="text-xs text-neutral-400">
        {released} of {terms.length} terms released
      </p>
      <ol
        aria-label="Grant milestones"
        tabIndex={0}
        className="flex flex-col overflow-x-auto rounded-lg border border-neutral-800 bg-neutral-900/50 p-5 sm:flex-row"
      >
        {terms.map((term, i) => {
          const isCurrent = term.term_index === currentTerm;
          const isLast = i === terms.length - 1;
          return (
            <li
              key={term.term_index}
              aria-current={isCurrent ? "step" : undefined}
              className={`relative flex gap-4 sm:min-w-44 sm:flex-1 sm:flex-col sm:gap-3 sm:pb-0 ${isLast ? "" : "pb-6"}`}
            >
              {!isLast && (
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-[15px] top-8 w-0.5 transition-colors duration-700 motion-reduce:transition-none sm:bottom-auto sm:left-8 sm:right-0 sm:top-[15px] sm:h-0.5 sm:w-auto ${CONNECTOR_STYLE[term.status] ?? "bg-neutral-700"}`}
                />
              )}
              <MilestoneMarker status={term.status} />
              <div className="space-y-1.5 sm:pr-4">
                <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <Link
                    href={`/grants/${term.grant_id}/terms/${term.term_index}`}
                    className="underline-offset-2 hover:underline"
                  >
                    {t("timeline.term", { term: term.term_index })}
                  </Link>
                  {isCurrent && (
                    <span className="text-xs font-normal text-neutral-400">Current</span>
                  )}
                </div>
                <span
                  className={`inline-block rounded-lg px-2 py-0.5 text-xs transition-colors duration-700 motion-reduce:transition-none ${TERM_STATUS_STYLE[term.status] ?? "bg-neutral-800 text-neutral-300"}`}
                >
                  {TERM_STATUS_LABEL[term.status] ?? term.status}
                </span>
                <div className="text-xs text-neutral-400">
                  {term.attested_at > 0 && (
                    <div>{t("timeline.attested", { time: formatTimestamp(term.attested_at) })}</div>
                  )}
                  {term.release_after > 0 && <DisputeWindow releaseAfter={term.release_after} />}
                </div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
