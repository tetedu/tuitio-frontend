import { api, load } from "@/lib/api";
import { StatCard } from "@/components/StatCard";
import { GrantRow } from "@/components/GrantRow";
import { LiveActivityFeed } from "@/components/LiveActivityFeed";
import { SettlementQueue } from "@/components/SettlementQueue";
import { RetryNotice } from "@/components/RetryNotice";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  // The dashboard degrades gracefully if the indexer is still starting. The
  // settlement queue comes straight from the backend, which decides what is due
  // as of now — one request, instead of fetching every grant's terms to work it
  // out on the client.
  const [statsResult, grants, activity, due] = await Promise.all([
    load(() => api.stats()),
    api.grants().catch(() => []),
    api.activity(15).catch(() => []),
    api.dueGrants().catch(() => []),
  ]);

  const stats = statsResult.ok ? statsResult.data : null;
  // A 502 means the proxy could not reach the backend, which is not the same as
  // "no stats yet". Surface a retryable notice rather than silently hiding the
  // stats row and leaving the page looking merely empty.
  const statsUnavailable = !statsResult.ok && statsResult.unavailable;

  return (
    <div className="space-y-10">
      <section>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-2 max-w-2xl text-sm text-neutral-400">
          Every grant below is fully funded on-chain. Money leaves escrow only
          when a verified institution attests a completed term and the
          sponsor&apos;s dispute window closes without objection.
        </p>
      </section>

      {statsUnavailable && (
        <RetryNotice
          title="Live stats unavailable"
          message="The backend proxy returned a 502, so the headline numbers couldn’t load. The rest of the dashboard still reflects the last reachable data — try again once the backend is warm."
        />
      )}

      {stats && (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <StatCard label="Verified institutions" value={stats.institutions_live} />
          <StatCard label="Grants" value={stats.grants_total} />
          <StatCard label="Terms released" value={stats.terms_released} />
          <StatCard label="Ready to settle" value={due.length} />
        </section>
      )}

      <SettlementQueue due={due} />

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Grants</h2>
        {grants.length === 0 ? (
          <p className="text-sm text-neutral-400">No grants indexed yet.</p>
        ) : (
          <div className="space-y-3">
            {grants.map((g) => (
              <GrantRow key={g.grant_id} grant={g} />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-medium">Recent activity</h2>
        <div className="rounded-lg border border-neutral-800 bg-neutral-900/50 px-4">
          <LiveActivityFeed initialActivity={activity} />
        </div>
      </section>
    </div>
  );
}
