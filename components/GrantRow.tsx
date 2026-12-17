import Link from "next/link";
import type { Grant } from "@/lib/api";
import { GRANT_STATUS_LABEL, shortAddress } from "@/lib/format";
import { formatTokenAmount, getTokenMetadata } from "@/lib/token";
import { t } from "@/lib/i18n";

export async function GrantRow({ grant }: { grant: Grant }) {
  const token = await getTokenMetadata(grant.token);

  return (
    <Link
      href={`/grants/${grant.grant_id}`}
      className="block rounded-lg border border-neutral-800 bg-neutral-900/50 p-4 transition hover:border-neutral-600"
    >
      <div className="flex items-center justify-between">
        <span className="font-medium">{t("common.grantNumber", { grant: grant.grant_id })}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-xs ${
            grant.status === "active"
              ? "bg-emerald-500/15 text-emerald-300"
              : grant.status === "completed"
                ? "bg-sky-500/15 text-sky-300"
                : "bg-neutral-700 text-neutral-300"
          }`}
        >
          {GRANT_STATUS_LABEL[grant.status] ?? grant.status}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm text-neutral-400 sm:grid-cols-4">
        <div>
          <dt className="text-xs">{t("common.perTerm")}</dt>
          <dd className="font-mono text-neutral-200">
            {formatTokenAmount(grant.term_amount, token)}
          </dd>
        </div>
        <div>
          <dt className="text-xs">{t("grant.terms")}</dt>
          <dd className="font-mono text-neutral-200">
            {t("grant.settledCount", { settled: grant.next_term, total: grant.terms_total })}
          </dd>
        </div>
        <div>
          <dt className="text-xs">{t("common.sponsor")}</dt>
          <dd className="font-mono text-neutral-200">{shortAddress(grant.sponsor)}</dd>
        </div>
        <div>
          <dt className="text-xs">{t("common.inEscrow")}</dt>
          <dd className="font-mono text-neutral-200">
            {formatTokenAmount(grant.locked_amount, token)}
          </dd>
        </div>
      </dl>
    </Link>
  );
}
