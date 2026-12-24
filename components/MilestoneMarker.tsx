"use client";

// The dot for one term on the milestone timeline. Colors cross-fade through CSS;
// this component exists to notice a status change and play a single ring, so a
// marker does not animate just because the page loaded.

import { useState } from "react";
import { TERM_STATUS_MARKER } from "@/lib/format";

export function MilestoneMarker({ status }: { status: string }) {
  const [seen, setSeen] = useState({ status, changes: 0 });
  if (seen.status !== status) {
    setSeen({ status, changes: seen.changes + 1 });
  }

  const marker = TERM_STATUS_MARKER[status] ?? { ...TERM_STATUS_MARKER.pending, glyph: "?" };

  return (
    <span
      aria-hidden="true"
      data-status={status}
      className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors duration-700 motion-reduce:transition-none ${marker.style}`}
    >
      {seen.changes > 0 && (
        <span
          key={seen.changes}
          data-testid="milestone-ring"
          className="absolute inset-0 animate-milestone rounded-full border-2 border-current motion-reduce:hidden"
        />
      )}
      {marker.glyph}
    </span>
  );
}
