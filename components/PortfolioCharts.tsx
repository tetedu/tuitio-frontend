"use client";

// Mini-charts for the sponsor dashboard: where the committed money is now
// (released / in escrow / refunded) and how funding has accumulated over time.
// Colours are the first three dark-mode categorical slots, validated against
// the app's dark surface for colour-vision deficiency and contrast.

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { FundingPoint, PortfolioAnalytics } from "@/lib/portfolio";
import type { TokenMetadata } from "@/lib/token";
import { formatTokenAmount } from "@/lib/token";

const SERIES = {
  released: { label: "Released to institutions", color: "#338ced" },
  escrowed: { label: "Still in escrow", color: "#e76624" },
  refunded: { label: "Returned to you", color: "#00a888" },
} as const;

type SegmentKey = keyof typeof SERIES;

function Card({
  title,
  caption,
  children,
}: {
  title: string;
  caption?: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="rounded-lg border border-neutral-800 bg-neutral-900/50 p-4">
      <figcaption className="mb-3">
        <div className="text-sm font-medium">{title}</div>
        {caption && <div className="text-[11px] text-neutral-500">{caption}</div>}
      </figcaption>
      {children}
    </figure>
  );
}

function pct(part: number, whole: number): string {
  if (whole <= 0) return "0%";
  const p = (part / whole) * 100;
  return p > 0 && p < 1 ? "<1%" : `${Math.round(p)}%`;
}

export function FundsBreakdownChart({
  breakdown,
  token,
}: {
  breakdown: PortfolioAnalytics["primaryBreakdown"];
  token: Pick<TokenMetadata, "decimals" | "symbol">;
}) {
  const [hover, setHover] = useState<SegmentKey | null>(null);
  const keys: SegmentKey[] = ["released", "escrowed", "refunded"];
  const whole = breakdown.funded;
  const visible = keys.filter((k) => breakdown[k] > 0);

  return (
    <Card
      title="Where your funding is"
      caption={`Share of the ${formatTokenAmount(whole, token)} committed`}
    >
      <div className="relative">
        {/* 2px surface gap between fills; rounded only at the outer ends. */}
        <div
          className="flex h-3 w-full gap-[2px] overflow-hidden rounded"
          role="img"
          aria-label={keys.map((k) => `${SERIES[k].label}: ${pct(breakdown[k], whole)}`).join(", ")}
        >
          {whole <= 0 || visible.length === 0 ? (
            <div className="h-full w-full bg-neutral-800" />
          ) : (
            visible.map((k) => (
              <div
                key={k}
                tabIndex={0}
                aria-label={`${SERIES[k].label}: ${formatTokenAmount(breakdown[k], token)}`}
                onPointerEnter={() => setHover(k)}
                onPointerLeave={() => setHover(null)}
                onFocus={() => setHover(k)}
                onBlur={() => setHover(null)}
                className="h-full outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-white"
                style={{
                  width: `${(breakdown[k] / whole) * 100}%`,
                  minWidth: 4,
                  background: SERIES[k].color,
                  opacity: hover && hover !== k ? 0.45 : 1,
                }}
              />
            ))
          )}
        </div>
        {hover && (
          <div
            role="tooltip"
            className="pointer-events-none absolute left-1/2 top-5 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs shadow"
          >
            <span
              className="mr-1.5 inline-block h-2 w-2 rounded-full"
              style={{ background: SERIES[hover].color }}
            />
            {SERIES[hover].label}:{" "}
            <span className="font-mono">{formatTokenAmount(breakdown[hover], token)}</span>{" "}
            <span className="text-neutral-400">({pct(breakdown[hover], whole)})</span>
          </div>
        )}
      </div>
      {/* Legend with values doubles as the table view. */}
      <table className="mt-4 w-full text-xs">
        <tbody>
          {keys.map((k) => (
            <tr key={k}>
              <th scope="row" className="py-0.5 text-left font-normal text-neutral-400">
                <span
                  className="mr-2 inline-block h-2 w-2 rounded-full align-middle"
                  style={{ background: SERIES[k].color }}
                />
                {SERIES[k].label}
              </th>
              <td className="py-0.5 text-right font-mono text-neutral-200">
                {formatTokenAmount(breakdown[k], token)}
              </td>
              <td className="w-12 py-0.5 text-right tabular-nums text-neutral-400">
                {pct(breakdown[k], whole)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

const W = 300;
const H = 80;
const PAD = 4;

function formatDate(seconds: number): string {
  return new Date(seconds * 1000).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function FundingTimelineChart({
  points,
  token,
}: {
  points: FundingPoint[];
  token: Pick<TokenMetadata, "decimals" | "symbol">;
}) {
  const [active, setActive] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  if (points.length === 0) {
    return (
      <Card title="Funding over time">
        <p className="text-xs text-neutral-500">No grants to chart yet.</p>
      </Card>
    );
  }

  const first = points[0].at;
  const last = points[points.length - 1].at;
  const span = Math.max(1, last - first);
  const max = Math.max(1, points[points.length - 1].cumulative);
  const x = (at: number) =>
    points.length === 1 ? W / 2 : PAD + ((at - first) / span) * (W - PAD * 2);
  const y = (v: number) => H - PAD - (v / max) * (H - PAD * 2);

  // A cumulative total only jumps when a grant is funded, so draw it as steps.
  let d = `M ${PAD} ${y(0)} H ${x(points[0].at)}`;
  for (const p of points) d += ` V ${y(p.cumulative)} H ${x(p.at)}`;
  d += ` H ${W - PAD}`;
  const area = `${d} V ${H - PAD} H ${PAD} Z`;

  function nearest(clientX: number) {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const sx = ((clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(points[i].at) - sx) < Math.abs(x(points[best].at) - sx)) best = i;
    }
    setActive(best);
  }

  function onKey(e: KeyboardEvent<SVGSVGElement>) {
    if (e.key === "ArrowRight") setActive((a) => Math.min(points.length - 1, (a ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? points.length) - 1));
    else return;
    e.preventDefault();
  }

  const current = active !== null ? points[active] : null;
  const total = points[points.length - 1].cumulative;

  return (
    <Card
      title="Funding over time"
      caption={`Cumulative commitment · ${formatTokenAmount(total, token)} across ${points.length} grant${points.length === 1 ? "" : "s"}`}
    >
      <div className="relative">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-20 w-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-white/50"
          tabIndex={0}
          role="img"
          aria-label={`Cumulative funding rose to ${formatTokenAmount(total, token)} between ${formatDate(first)} and ${formatDate(last)}. Use the arrow keys to step through grants.`}
          onPointerMove={(e: PointerEvent<SVGSVGElement>) => nearest(e.clientX)}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKey}
        >
          <line
            x1={PAD}
            x2={W - PAD}
            y1={H - PAD}
            y2={H - PAD}
            stroke="#404040"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          <path d={area} fill="#338ced" opacity={0.12} />
          <path
            d={d}
            fill="none"
            stroke="#338ced"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          {current && (
            <line
              x1={x(current.at)}
              x2={x(current.at)}
              y1={PAD}
              y2={H - PAD}
              stroke="#a3a3a3"
              strokeWidth={1}
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        {current && (
          <>
            {/* HTML marker keeps a round 8px dot despite the stretched viewBox. */}
            <span
              className="pointer-events-none absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-neutral-950 bg-[#338ced]"
              style={{
                left: `${(x(current.at) / W) * 100}%`,
                top: `${(y(current.cumulative) / H) * 100}%`,
              }}
            />
            <div
              role="tooltip"
              className="pointer-events-none absolute -top-2 z-10 whitespace-nowrap rounded-md border border-neutral-700 bg-neutral-950 px-2 py-1 text-xs shadow"
              style={{
                left: `${(x(current.at) / W) * 100}%`,
                transform: `translate(${x(current.at) > W * 0.66 ? "-100%" : x(current.at) < W * 0.33 ? "0" : "-50%"}, -100%)`,
              }}
            >
              <div className="text-neutral-400">
                {formatDate(current.at)} · Grant #{current.grantId}
              </div>
              <div className="font-mono">{formatTokenAmount(current.cumulative, token)} total</div>
            </div>
          </>
        )}
      </div>
      <div className="mt-1 flex justify-between text-[10px] text-neutral-500">
        <span>{formatDate(first)}</span>
        {points.length > 1 && <span>{formatDate(last)}</span>}
      </div>
      <details className="mt-2 text-xs">
        <summary className="cursor-pointer text-neutral-400 hover:text-neutral-200">
          Show as table
        </summary>
        <table className="mt-2 w-full">
          <thead>
            <tr className="text-neutral-500">
              <th className="text-left font-normal">Date</th>
              <th className="text-left font-normal">Grant</th>
              <th className="text-right font-normal">Cumulative</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.grantId}>
                <td className="py-0.5 text-neutral-400">{formatDate(p.at)}</td>
                <td className="py-0.5 text-neutral-400">#{p.grantId}</td>
                <td className="py-0.5 text-right font-mono">
                  {formatTokenAmount(p.cumulative, token)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Card>
  );
}
