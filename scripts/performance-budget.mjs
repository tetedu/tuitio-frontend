// Performance budget gate (#123): checks the built client bundle alongside
// First Contentful Paint (FCP) and Time to Interactive (TTI) metrics collected
// by `pnpm perf:measure` (e2e/performance.spec.ts).
//
// Run locally after building:
//   pnpm build && pnpm perf:measure && pnpm perf:check -- --require-metrics
import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.cwd();
export const DEFAULT_CONFIG_PATH = path.join(ROOT, "performance-budget.json");
export const DEFAULT_METRICS_PATH = path.join(ROOT, "perf-results", "metrics.json");

/** Validate the static budget definition. Returns a list of problems. */
export function validatePerformanceBudget(config) {
  const errors = [];
  if (!config || typeof config !== "object") {
    return ["performance budget config must be a JSON object"];
  }

  for (const key of ["js", "css"]) {
    const limit = config.bundle?.[key]?.limitBytes;
    if (!Number.isFinite(limit) || limit <= 0) {
      errors.push(`bundle.${key}.limitBytes must be a positive number`);
    }
  }

  for (const key of ["fcp", "tti"]) {
    const limit = config.webVitals?.[key]?.limitMs;
    if (!Number.isFinite(limit) || limit <= 0) {
      errors.push(`webVitals.${key}.limitMs must be a positive number`);
    }
  }

  if (
    !Array.isArray(config.routes) ||
    config.routes.length === 0 ||
    config.routes.some((route) => typeof route !== "string" || !route.startsWith("/"))
  ) {
    errors.push("routes must be a non-empty array of paths starting with /");
  }

  return errors;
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

/**
 * Compare measured bundle size and web-vitals metrics against the configured
 * budgets. Pure function so the thresholds can be unit-tested without a build.
 *
 * `metrics` shape:
 *   { bundle: { jsBytes, cssBytes }, routes: { "/": { fcpMs, ttiMs } } }
 */
export function evaluatePerformanceBudget(config, metrics) {
  const rows = [];
  const failures = [];

  const bundleChecks = [
    { key: "js", label: "Client JavaScript", metric: "jsBytes", format: formatBytes },
    { key: "css", label: "Client CSS", metric: "cssBytes", format: formatBytes },
  ];
  for (const check of bundleChecks) {
    const limit = config.bundle?.[check.key]?.limitBytes;
    const actual = metrics?.bundle?.[check.metric];
    if (!Number.isFinite(actual) || actual < 0) {
      const message = `${check.label}: missing measurement`;
      failures.push(message);
      rows.push({ label: check.label, actual: null, limit, unit: "bytes", passed: false });
      continue;
    }
    const passed = actual <= limit;
    if (!passed) {
      failures.push(
        `${check.label}: ${check.format(actual)} exceeds budget ${check.format(limit)}`,
      );
    }
    rows.push({
      label: check.label,
      actual,
      limit,
      unit: "bytes",
      passed,
    });
  }

  for (const route of config.routes ?? []) {
    const routeMetrics = metrics?.routes?.[route];
    for (const check of [
      { key: "fcp", label: "First Contentful Paint (FCP)", metric: "fcpMs" },
      { key: "tti", label: "Time to Interactive (TTI)", metric: "ttiMs" },
    ]) {
      const label = `${check.label} on ${route}`;
      const limit = config.webVitals?.[check.key]?.limitMs;
      const actual = routeMetrics?.[check.metric];
      if (!Number.isFinite(actual) || actual < 0) {
        failures.push(`${label}: missing measurement`);
        rows.push({ label, actual: null, limit, unit: "ms", passed: false });
        continue;
      }
      const passed = actual <= limit;
      if (!passed) {
        failures.push(`${label}: ${Math.round(actual)}ms exceeds budget ${limit}ms`);
      }
      rows.push({ label, actual, limit, unit: "ms", passed });
    }
  }

  return { rows, failures, passed: failures.length === 0 };
}

export function formatBudgetReport(report) {
  const lines = ["<!-- performance-budget-report -->", "## Performance budget report", ""];
  lines.push("| Metric | Measured | Budget | Status |", "|---|---:|---:|---|");
  for (const row of report.rows) {
    const measured =
      row.actual === null
        ? "missing"
        : row.unit === "bytes"
          ? formatBytes(row.actual)
          : `${Math.round(row.actual)} ms`;
    const limit = row.unit === "bytes" ? formatBytes(row.limit) : `${Math.round(row.limit)} ms`;
    lines.push(`| ${row.label} | ${measured} | ${limit} | ${row.passed ? "✅ pass" : "❌ fail"} |`);
  }
  lines.push("");
  if (report.failures.length > 0) {
    lines.push("### Failed budgets", "");
    for (const failure of report.failures) lines.push(`- ${failure}`);
  } else {
    lines.push("All performance budgets passed.");
  }
  lines.push("");
  return `${lines.join("\n")}\n`;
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
  for (const file of files) bytes += (await readFile(file)).byteLength;
  return bytes;
}

export async function measureBundle(root = ROOT) {
  const nextStatic = path.join(root, ".next", "static");
  const nextChunks = path.join(nextStatic, "chunks");
  if (!existsSync(nextStatic)) {
    throw new Error(
      ".next/static not found. Run `pnpm build` before checking performance budgets.",
    );
  }
  const jsFiles = await walk(nextChunks, (file) => file.endsWith(".js"));
  const cssFiles = await walk(nextStatic, (file) => file.endsWith(".css"));
  return {
    jsBytes: await sumFiles(jsFiles),
    cssBytes: await sumFiles(cssFiles),
  };
}

function parseArgs(argv) {
  const options = {
    config: DEFAULT_CONFIG_PATH,
    metrics: DEFAULT_METRICS_PATH,
    report: null,
    requireMetrics: false,
    noFail: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--config") options.config = path.resolve(argv[++i] ?? "");
    else if (arg === "--metrics") options.metrics = path.resolve(argv[++i] ?? "");
    else if (arg === "--report") options.report = path.resolve(argv[++i] ?? "");
    else if (arg === "--require-metrics") options.requireMetrics = true;
    else if (arg === "--no-fail") options.noFail = true;
  }
  return options;
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const config = JSON.parse(await readFile(options.config, "utf8"));
  const configErrors = validatePerformanceBudget(config);
  if (configErrors.length > 0) {
    throw new Error(`Invalid performance budget config:\n- ${configErrors.join("\n- ")}`);
  }

  const bundle = await measureBundle();
  let collected = null;
  if (existsSync(options.metrics)) {
    collected = JSON.parse(await readFile(options.metrics, "utf8"));
  } else if (options.requireMetrics) {
    throw new Error(
      `Performance metrics not found at ${path.relative(ROOT, options.metrics) || options.metrics}. Run \`pnpm perf:measure\` after \`pnpm build\`.`,
    );
  } else {
    console.warn(
      `Performance metrics not found at ${path.relative(ROOT, options.metrics) || options.metrics}; checking bundle budgets only. Run \`pnpm perf:measure\` to include FCP/TTI.`,
    );
  }

  const metrics = {
    bundle,
    routes: collected?.routes ?? {},
  };
  const report = evaluatePerformanceBudget(config, metrics);
  const markdown = formatBudgetReport(report);
  console.log(markdown);

  if (options.report) {
    await mkdir(path.dirname(options.report), { recursive: true });
    await writeFile(options.report, markdown);
  }

  if (!options.noFail && !report.passed) {
    for (const failure of report.failures) {
      console.error(`Performance budget failed: ${failure}`);
    }
    process.exit(1);
  }
}

const isCliEntry =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isCliEntry) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
