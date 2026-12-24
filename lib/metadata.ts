// Shared metadata builders for shareable links (#49). Kept separate from the
// route files so the preview text is pure and directly unit-testable.

import type { Metadata } from "next";
import type { Grant, Institution } from "./api";
import { GRANT_STATUS_LABEL, shortAddress } from "./format";

export const SITE_NAME = "Tuitio";
export const DEFAULT_SITE_URL = "https://tuitio-frontend.vercel.app";
export const ROOT_TITLE = "Tuitio — milestone-gated tuition escrow on Stellar";
export const ROOT_DESCRIPTION =
  "Sponsors fund school terms into escrow. Money releases only to verified institutions, one term at a time.";

/** Resolve the canonical public origin used for absolute share URLs. */
export function siteUrl(): URL {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  try {
    return new URL(configured || DEFAULT_SITE_URL);
  } catch {
    return new URL(DEFAULT_SITE_URL);
  }
}

export function grantUrlPath(grantId: number): string {
  return `/grants/${grantId}`;
}

/** Default site-wide metadata, including social card fallbacks. */
export function buildRootMetadata(): Metadata {
  return {
    metadataBase: siteUrl(),
    title: ROOT_TITLE,
    description: ROOT_DESCRIPTION,
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title: ROOT_TITLE,
      description: ROOT_DESCRIPTION,
      url: "/",
    },
    twitter: {
      card: "summary",
      title: ROOT_TITLE,
      description: ROOT_DESCRIPTION,
    },
  };
}

/**
 * Open Graph / Twitter card metadata for a single grant. The preview carries
 * the grant id, the named institution (or its short address when the registry
 * lookup is unavailable) and the grant's current status.
 */
export function buildGrantMetadata(
  grant: Grant,
  institution?: Pick<Institution, "name" | "country"> | null,
): Metadata {
  const status = GRANT_STATUS_LABEL[grant.status] ?? grant.status;
  const institutionName = institution?.name?.trim();
  const institutionLabel = institutionName
    ? institution?.country
      ? `${institutionName} (${institution.country})`
      : institutionName
    : `institution ${shortAddress(grant.institution)}`;
  const title = `Grant #${grant.grant_id} · ${institutionLabel} — ${SITE_NAME}`;
  const description =
    `${status} tuition grant #${grant.grant_id} for ${institutionLabel}: ` +
    `${grant.next_term}/${grant.terms_total} terms settled.`;
  const path = grantUrlPath(grant.grant_id);

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

/** Open Graph / Twitter card metadata for an institution profile. */
export function buildInstitutionMetadata(
  institution: Pick<Institution, "address" | "name" | "country" | "status">,
): Metadata {
  const title = `${institution.name} · ${institution.status} institution — ${SITE_NAME}`;
  const description =
    `${institution.name} (${institution.country}) is a ${institution.status} ` +
    `institution on Tuitio. Grants naming it release escrow term by term.`;
  const path = `/institutions/${institution.address}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}
