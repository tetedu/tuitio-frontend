import { CreateGrantForm } from "@/components/CreateGrantForm";
import Link from "next/link";
import { t } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export default function SponsorPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{t("sponsor.title")}</h1>
          <p className="mt-2 max-w-2xl text-sm text-neutral-400">{t("sponsor.intro")}</p>
        </div>
        <div>
          <Link
            href="/sponsor/calculator"
            className="rounded-md border border-neutral-700 bg-neutral-800 px-3 py-2 text-xs font-medium text-neutral-200 transition hover:bg-neutral-700"
          >
            Escrow Calculator →
          </Link>
        </div>
      </div>
      <div className="max-w-2xl rounded-lg border border-neutral-800 bg-neutral-900/50 p-6">
        <CreateGrantForm />
      </div>
    </div>
  );
}
