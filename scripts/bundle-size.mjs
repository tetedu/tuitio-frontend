import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, "bundle-budget.json");
const DEFAULT_HISTORY_PATH = path.join(ROOT, "bundle-size", "history.json");
const NEXT_STATIC = path.join(ROOT, ".next", "static");
const NEXT_CHUNKS = path.join(NEXT_STATIC, "chunks");
const METRICS = [
  { key: "js", label: "Client JavaScript" },
  { key: "css", label: "Client CSS" },
];

function parseArgs(argv) {
  const options = {
    baseline: null,
    report: null,
    updateHistory: null,
    json: null,
    noFail: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--baseline") options.baseline = argv[++i] ?? "";
    else if (arg === "--report") options.report = argv[++i] ?? "";
    else if (arg === "--update-history") options.updateHistory = argv[++i] ?? "";
    else if (arg === "--json") options.json = argv[++i] ?? "";
    else if (arg === "--no-fail") options.noFail = true;
  }
  return options;
}

async function walk(dir, filter, files = []) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(fullPath, filter, files);
    else if (filter(fullPath)) files.push(fullPath);
  }
  return files;
}

async function sumFiles(files) {
  let bytes = 0;
  for (const file of files) {
    const stat = await readFile(file);
    bytes += stat.byteLength;
  }
  return bytes;
}

async function measureBundle() {
  if (!existsSync(NEXT_STATIC)) {
    throw new Error(".next/static not found. Run `pnpm build` first.");
  }
  const jsFiles = await walk(NEXT_CHUNKS, (file) => file.endsWith(".js"));
  const cssFiles = await walk(NEXT_STATIC, (file) => file.endsWith(".css"));
  const js = await sumFiles(jsFiles);
  const css = await sumFiles(cssFiles);
  return { js, css, total: js + css, files: { js: jsFiles.length, css: cssFiles.length } };
}

async function readJsonIfExists(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  return JSON.parse(await readFile(filePath, "utf8"));
}

function latestEntry(history) {
  if (!history) return null;
  if (Array.isArray(history.entries)) {
    return history.entries.length ? history.entries[history.entries.length - 1] : null;
  }
  if (typeof history.js === "number" && typeof history.css === "number") {
    return history;
  }
  return null;
}

function formatBytes(bytes) {
  if (Math.abs(bytes) < 1000) return `${bytes} B`;
  const units = ["kB", "MB", "GB"];
  let value = bytes / 1000;
  let unit = 0;
  while (Math.abs(value) >= 1000 && unit < units.length - 1) {
    value /= 1000;
    unit += 1;
  }
  return `${value.toFixed(2)} ${units[unit]}`;
}

function formatDelta(bytes) {
  if (bytes === 0) return "0 B";
  return `${bytes > 0 ? "+" : "-"}${formatBytes(Math.abs(bytes))}`;
}

function resolveCommit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "local";
  }
}

function evaluate(metrics, baseline, config) {
  const results = [];
  const failures = [];
  for (const metric of METRICS) {
    const current = metrics[metric.key];
    const base = baseline ? baseline[metric.key] : null;
    const delta = base === null ? null : current - base;
    const percent = base && base > 0 && delta !== null ? (delta / base) * 100 : null;
    const limit = config.limits?.[metric.key] ?? null;
    const regression = config.regression?.[metric.key] ?? null;

    const reasons = [];
    if (limit !== null && current > limit) {
      reasons.push(`exceeds absolute budget (${formatBytes(limit)})`);
    }
    if (regression && delta !== null) {
      if (delta > regression.maxIncreaseBytes) {
        reasons.push(
          `increase exceeds ${formatBytes(regression.maxIncreaseBytes)}`,
        );
      }
      if (percent !== null && percent > regression.maxIncreasePercent) {
        reasons.push(
          `increase exceeds ${regression.maxIncreasePercent}% vs baseline`,
        );
      }
    }

    const passed = reasons.length === 0;
    if (!passed) failures.push(`${metric.label}: ${reasons.join("; ")}`);
    results.push({
      key: metric.key,
      label: metric.label,
      current,
      base,
      delta,
      percent,
      limit,
      regression,
      passed,
      reasons,
    });
  }
  return { results, failures };
}

function buildMarkdown(report, baseline, metrics, config) {
  const lines = [
    "<!-- bundle-size-report -->",
    "## Bundle size report",
    "",
  ];
  if (baseline) {
    const commit = baseline.commit ? `\`${baseline.commit.slice(0, 12)}\`` : "unknown";
    const date = baseline.date ?? "unknown";
    lines.push(`Baseline: ${commit} (${date})`, "");
  } else {
    lines.push("Baseline: none recorded yet — first run establishes the baseline.", "");
  }
  lines.push(
    "| Metric | Baseline | Current | Delta | Absolute budget | Relative gate | Status |",
    "|---|---:|---:|---:|---:|---:|---|",
  );
  for (const result of report.results) {
    const base = result.base === null ? "—" : formatBytes(result.base);
    const delta =
      result.delta === null
        ? "—"
        : `${formatDelta(result.delta)}${result.percent === null ? "" : ` (${result.percent >= 0 ? "+" : ""}${result.percent.toFixed(1)}%)`}`;
    const budget = result.limit === null ? "—" : formatBytes(result.limit);
    const regression = result.regression
      ? `+${config.regression[result.key].maxIncreasePercent}% / +${formatBytes(config.regression[result.key].maxIncreaseBytes)}`
      : "—";
    const status = result.passed ? "✅ pass" : "❌ fail";
    lines.push(
      `| ${result.label} | ${base} | ${formatBytes(result.current)} | ${delta} | ${budget} | ${regression} | ${status} |`,
    );
  }
  lines.push("");
  if (report.failures.length > 0) {
    lines.push("### Failed thresholds", "");
    for (const failure of report.failures) lines.push(`- ${failure}`);
    lines.push("");
  } else {
    lines.push("All bundle size thresholds passed.", "");
  }
  lines.push(
    `Files measured: ${metrics.files.js} JS chunks, ${metrics.files.css} CSS files. ` +
      "Absolute budgets are also enforced by `pnpm size-limit`.",
    "",
  );
  return `${lines.join("\n")}\n`;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const config = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
  const metrics = await measureBundle();
  const baselinePath = options.baseline || DEFAULT_HISTORY_PATH;
  const baselineHistory = await readJsonIfExists(baselinePath);
  const baseline = latestEntry(baselineHistory);

  const report = evaluate(metrics, baseline, config);
  const markdown = buildMarkdown(report, baseline, metrics, config);

  if (options.json) {
    await mkdir(path.dirname(path.resolve(ROOT, options.json)), { recursive: true });
    await writeFile(
      path.resolve(ROOT, options.json),
      `${JSON.stringify({ metrics, baseline, report }, null, 2)}\n`,
    );
  }

  if (options.report) {
    const reportPath = path.resolve(ROOT, options.report);
    await mkdir(path.dirname(reportPath), { recursive: true });
    await writeFile(reportPath, markdown);
  }

  if (options.updateHistory) {
    const historyPath = path.resolve(ROOT, options.updateHistory);
    const history = (await readJsonIfExists(historyPath)) ?? { entries: [] };
    if (!Array.isArray(history.entries)) history.entries = [];
    history.entries.push({
      commit: resolveCommit(),
      date: new Date().toISOString(),
      js: metrics.js,
      css: metrics.css,
      total: metrics.total,
    });
    const maxEntries = config.history?.maxEntries ?? 120;
    if (history.entries.length > maxEntries) {
      history.entries = history.entries.slice(-maxEntries);
    }
    await mkdir(path.dirname(historyPath), { recursive: true });
    await writeFile(historyPath, `${JSON.stringify(history, null, 2)}\n`);
    console.log(`Recorded bundle size in ${path.relative(ROOT, historyPath) || historyPath}`);
  }

  console.log(markdown);

  if (!options.noFail && report.failures.length > 0) {
    for (const failure of report.failures) console.error(`Bundle size gate failed: ${failure}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
