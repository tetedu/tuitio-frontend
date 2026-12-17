import type { Activity } from "@/lib/api";
import { shortAddress } from "@/lib/format";
import { t, tCode } from "@/lib/i18n";

function describe(a: Activity): string {
  const p = a.payload as Record<string, string | number>;
  switch (a.event) {
    case "grant_created":
      return t("activity.funded", { grant: p.grant_id, amount: p.total_funded });
    case "term_attested":
    case "term_released":
    case "term_disputed":
    case "dispute_resolved":
    case "term_refunded":
      return t("common.grantTerm", { grant: p.grant_id, term: p.term_index });
    case "institution_registered":
      return String(p.name ?? "");
    case "institution_verified":
    case "institution_suspended":
      return shortAddress(String(p.institution ?? ""), 6);
    default:
      return "";
  }
}

export function ActivityFeed({ activity }: { activity: Activity[] }) {
  if (activity.length === 0) {
    return <p className="text-sm text-neutral-400">{t("activity.empty")}</p>;
  }
  return (
    <ul className="divide-y divide-neutral-800">
      {activity.map((a, i) => (
        <li key={`${a.ledger}-${a.tx_hash}-${i}`} className="py-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm">{tCode("activity", a.event)}</span>
            <span className="font-mono text-xs text-neutral-500">{t("activity.ledger", { ledger: a.ledger })}</span>
          </div>
          <div className="text-xs text-neutral-400">{describe(a)}</div>
        </li>
      ))}
    </ul>
  );
}
