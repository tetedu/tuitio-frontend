import { useParams } from "next/navigation";
import { notFound } from "next/navigation";
import Link from "next/link";
import { useState, useEffect } from "react";
import { api } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import { Grant, Institution } from "@/lib/api";
import { Breadcrumbs } from "@/components/Breadcrumbs";
import { t, tCode } from "@/lib/i18n";
import { CopyButton } from "@/components/CopyButton";
import { TokenAmount } from "@/components/TokenAmount";
import { fallbackTokenMetadata } from "@/lib/token";

"use client";

export const dynamic = "force-dynamic";

export default function InstitutionProfileEdit() {
  const { address } = useParams<{ address: string }>();

  const [institution, setInstitution] = useState<Institution | null>(null);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!address) return;
      const inst = await api.institution(address).catch(() => null);
      if (!cancelled) setInstitution(inst);
      const gr = await api.grants({ institution: address }).catch(() => []);
      if (!cancelled) setGrants(gr);
      if (!cancelled) setLoading(false);
    }
    load();
    return () => { cancelled = true };
  }, [address]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="text-neutral-400">Loading institution profile…</span>
      </div>
    );
  }

  if (!institution) notFound();

  return (
    <div className="space-y-8">
      <Breadcrumbs
        items={[
          { label: "Dashboard", href: "/" },
          { label: "Institutions", href: "/institutions" },
          { label: institution.name },
        ]}
      />

      <h1 className="text-2xl font-semibold tracking-tight">
        {t("institution.profileEditTitle", { name: institution.name })}
      </h1>

      <p className="text-neutral-400">
        {t("institution.profileEditSubtitle", { country: institution.country })}
      </p>

      {/* Profile cards section */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Display Name Card */}
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <h2 className="font-medium text-sm text-neutral-400 mb-3">
            {t("institution.profileDisplayName")}
          </h2>
          <dl className="grid grid-cols-2 gap-2 text-sm text-neutral-400">
            <div>
              <dt>{t("institution.profileName")}</dt>
              <dd className="font-mono break-all">{institution.name}</dd>
            </div>
            <div>
              <dt>{t("institution.profileCountry")}</dt>
              <dd className="font-mono break-all">{institution.country}</dd>
            </div>
          </dl>

          {/* Edit display name form */}
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target as HTMLFormElement);
              const newName = formData.get("newName") as string;
              if (newName && newName.trim().length > 0) {
                // TODO: call registry contract to update display name
                alert(`Display name updated to: ${newName} (placeholder)`);
              }
            }}
          >
            <input
              type="text"
              name="newName"
              value={institution.name}
              onChange={(e) => {
                // no state management needed for placeholder
              }}
              placeholder="New display name"
              className="w-full rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              maxLength={60}
              aria-label="New display name"
            />
            <button
              type="submit"
              className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 transition"
            >
              {t("institution.profileSave")}
            </button>
          </form>
        </div>

        {/* Payout Address Card */}
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <h2 className="font-medium text-sm text-neutral-400 mb-3">
            {t("institution.profilePayout")}
          </h2>
          <dl className="grid grid-cols-2 gap-2 text-sm text-neutral-400">
            <div>
              <dt>{t("institution.profilePayoutAddress")}</dt>
              <dd className="font-mono break-all text-primary">
                {institution.payout}
                <CopyButton value={institution.payout} label="Copy payout address" />
              </dd>
            </div>
            <div>
              <dt>{t("institution.profileVerifiedStatus")}</dt>
              <dd>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    institution.status === "verified"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : institution.status === "suspended"
                        ? "bg-red-500/15 text-red-300"
                        : "bg-amber-500/15 text-amber-300"
                      }`}
                >
                  {tCode("institutionStatus", institution.status)}
                </span>
              </dd>
            </div>
          </dl>

          {/* Edit payout address form */}
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target as HTMLFormElement);
              const newPayout = formData.get("newPayout") as string;
              if (newPayout && /^G[A-Za-z0-9]{56}$/.test(newPayout)) {
                // TODO: call registry contract to update payout address
                alert(`Payout address updated to: ${newPayout} (placeholder)`);
              } else {
                alert("Invalid G-address format.");
              }
            }}
          >
            <div className="flex gap-3">
              <input
                type="text"
                name="newPayout"
                placeholder="G…"
                required
                className="flex-1 rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm font-mono outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
                aria-label="New payout address"
              />
              <button
                type="submit"
                className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 transition"
              >
                {t("institution.profileSave")}
              </button>
            </div>
            <p className="mt-2 text-xs text-neutral-500">
              {t("institution.profilePayoutHint")}
            </p>
          </form>
        </div>

        {/* Accreditation Details Card */}
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
          <h2 className="font-medium text-sm text-neutral-400 mb-3">
            {t("institution.profileAccreditation")}
          </h2>
          <p className="text-sm text-neutral-400">
            {t("institution.profileAccreditationHint")}
          </p>
          <dl className="grid grid-cols-2 gap-2 text-sm text-neutral-400">
            <div>
              <dt>{t("institution.profileAccreditationBody")}</dt>
              <dd>{institution.registration_body || "—"}</dd>
            </div>
            <div>
              <dt>{t("institution.profileRegisteredAt")}</dt>
              <dd>{formatTimestamp(institution.registered_at)}</dd>
            </div>
          </dl>

          {/* Edit accreditation form */}
          <form
            className="mt-4 space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.target as HTMLFormElement);
              const newAccreditation = formData.get("newAccreditation") as string;
              if (newAccreditation.trim().length > 0) {
                // TODO: call registry contract to update accreditation
                alert(`Accreditation updated to: ${newAccreditation} (placeholder)`);
              }
            }}
          >
            <input
              type="text"
              name="newAccreditation"
              placeholder="Accreditation body / designation"
              value={institution.registration_body || ""}
              onChange={(e) => {
                // no-op for placeholder
              }}
              className="w-full rounded-md border border-neutral-700 bg-neutral-900 p-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              aria-label="Accreditation body"
            />
            <button
              type="submit"
              className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800 transition"
            >
              {t("institution.profileSave")}
            </button>
          </form>
        </div>
      </section>

      {/* Grants naming this institution section */}
      <section className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
        <h2 className="text-lg font-medium mb-3">
          {t("institution.grantsNamingYou")}
        </h2>
        {grants.length === 0 ? (
          <p className="text-sm text-neutral-400">
            {t("institution.noGrantsNamingYou")}
          </p>
        ) : (
          <div className="space-y-3">
            {grants.map((grant) => {
              const token = fallbackTokenMetadata();
              return (
                <div
                  key={grant.grant_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-neutral-800 bg-neutral-900/50 p-3"
                >
                  <div className="text-sm">
                    <div className="font-medium">Grant #{grant.grant_id}</div>
                    <div className="text-xs text-neutral-400">
                      {grant.terms_total} terms · {token.symbol} ·
                      {grant.status}
                    </div>
                  </div>
                  <span className="text-xs text-neutral-500">Active</span>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}