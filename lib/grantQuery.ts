// Pure helpers for the grants list controls (#38, #39). The UI controls map to
// the backend's grant query params, so the filtering and ordering happen in the
// indexer rather than over a single page of rows.

import type { GrantFilters } from "./api";

export type GrantSortOrder = "newest" | "most-funded" | "most-overdue";

export const DEFAULT_GRANT_SORT: GrantSortOrder = "newest";

/** Order options offered on the grants list, backed by the API `order` param. */
export const GRANT_SORT_OPTIONS: ReadonlyArray<{
  value: GrantSortOrder;
  label: string;
}> = [
  { value: "newest", label: "Newest first" },
  { value: "most-funded", label: "Most funded" },
  { value: "most-overdue", label: "Most overdue" },
];

/** Status options offered on the grants list, backed by the API `status` param. */
export const GRANT_STATUS_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
  { value: "", label: "All statuses" },
  { value: "active", label: "Active" },
  { value: "completed", label: "Completed" },
  { value: "cancelled", label: "Cancelled" },
];

export interface GrantListControls {
  search: string;
  sponsor: string;
  institution: string;
  status: string;
  order: GrantSortOrder;
}

export const DEFAULT_GRANT_CONTROLS: GrantListControls = {
  search: "",
  sponsor: "",
  institution: "",
  status: "",
  order: DEFAULT_GRANT_SORT,
};

/**
 * Builds the API filter object from the UI controls. Text values are trimmed
 * and empty values are omitted so they never reach the backend as `key=`.
 */
export function buildGrantFilters(controls: GrantListControls): GrantFilters {
  const filters: GrantFilters = { order: controls.order };
  const sponsor = controls.sponsor.trim();
  const institution = controls.institution.trim();
  const status = controls.status.trim();
  if (sponsor) filters.sponsor = sponsor;
  if (institution) filters.institution = institution;
  if (status) filters.status = status;
  return filters;
}
