# Performance budgets

CI enforces three budgets on every pull request (see
`performance-budget.json` and the `Lint and build` job in
`.github/workflows/ci.yml`):

| Budget                       | Where it applies                                          | Current limit |
| ---------------------------- | --------------------------------------------------------- | ------------- |
| Client JavaScript            | all built `.next/static/chunks/**/*.js` files (raw bytes) | 2.1 MB        |
| Client CSS                   | all built `.next/static/**/*.css` files (raw bytes)       | 60 kB         |
| First Contentful Paint (FCP) | `/` and `/help`, production build                         | 2500 ms       |
| Time to Interactive (TTI)    | `/` and `/help`, production build                         | 5000 ms       |

Bundle size is enforced twice:

- `pnpm size` (`size-limit`) checks the absolute limits in `.size-limit.json`.
- `pnpm bundle:check` (`scripts/bundle-size.mjs`) checks `bundle-budget.json`
  and compares against the `bundle-size-history` baseline for relative
  regressions (5% / 51.2 kB for JS, 10% / 8.19 kB CSS).

FCP and TTI are measured by `e2e/performance.spec.ts` against the production
build with no network or CPU throttling, so results are stable on the standard
GitHub-hosted Ubuntu runner. FCP comes from the browser Paint Timing API. TTI is
approximated as the later of `loadEventEnd` and the end of the last main-thread
long task (>50 ms) observed during a 500 ms settle window after load. The
thresholds are deliberately generous enough to absorb runner variance while
still catching regressions such as a large client bundle or blocking work added
to initial render.

A PR fails when any metric in `performance-budget.json` is exceeded. The
step-by-step budget report is printed to the job log (and can be written to a
file with `--report`).

## Running locally

```bash
pnpm build
pnpm size                 # size-limit absolute bundle budget
pnpm bundle:check         # bundle-size history regression gate
pnpm perf:measure         # Playwright collects FCP/TTI into perf-results/metrics.json
pnpm perf:check -- --require-metrics
```

`pnpm perf:measure` starts the production server with `next start` on port 3100
(override with `PERF_BASE_URL` if you already have a build running) and installs
Chromium on first use with `pnpm exec playwright install chromium`.

To update the limits, edit `performance-budget.json`, `.size-limit.json`, and
`bundle-budget.json` together — `lib/performanceBudget.test.ts` asserts the
bundle limits stay in sync.
