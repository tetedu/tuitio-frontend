<p align="center">
  <img src="public/banner.svg" alt="Tuitio" width="480">
</p>

# Tuitio · Frontend

[![CI](https://github.com/tetedu/tuitio-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/tetedu/tuitio-frontend/actions/workflows/ci.yml)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](package.json)

**Live demo:** <https://tuitio-frontend.vercel.app> (Stellar testnet, Freighter wallet)

**Next.js web app for the Tuitio protocol.** Sponsors fund tuition grants,
institutions attest completed terms, and every state change lands on-chain
through the Soroban contracts via a Freighter wallet.

## Pages

- **Dashboard** — protocol stats, grants with escrowed amounts (filterable by
  sponsor, institution and status, searchable, and sortable by newest, most
  funded or most overdue), live activity feed from the indexer.
- **Grant detail** — color-coded milestone timeline (pending → attested →
  released / disputed → refunded) that animates when a term changes state, with
  role-gated actions: the institution attests, the sponsor disputes or cancels,
  and release is permissionless once the dispute window closes. The sponsor and
  institution can also message each other about the grant or one of its terms;
  see [Grant messages](#grant-messages).
- **My grants** — a sponsor's own portfolio: total committed, what is still
  in escrow, open claims, and a live countdown on every attested term, since
  objecting before that expires is the sponsor's only check on a false
  attestation.
- **Institution dashboard** — role-aware view for a registered school: what it
  is owed, which terms it can attest right now, and one-click attestation.
  Tells an unregistered wallet plainly that it is not in the registry.
- **Dispute resolution and registry admin** — for whoever the escrow contract
  names as admin: every disputed term with the context to judge it, and a
  confirmation step before paying the institution or refunding the sponsor.
  The same `/admin` page also carries the registry admin panel (visible only
  to the wallet the registry contract names as admin) to verify pending
  institutions and suspend verified ones. Both admin addresses are read from
  their contracts, so the UI cannot disagree with what the contract will
  accept.
- **Institutions** — registered schools with verification status and an
  institution profile page listing its grants.
- **Help / FAQ** (`/help`) — plain-language explanation of escrow,
  attestation, dispute windows and the sponsor, institution and admin roles.
- **Fund a grant** — the sponsor flow: pick a verified institution, name the
  student, set per-term amount and term count; the full commitment transfers
  into escrow on submission.
- **Navigation & sharing** — breadcrumbs on grant/term/institution detail pages,
  a Cmd/Ctrl+K command palette for fuzzy navigation, skeleton loading states
  while data streams in, and Open Graph/Twitter card metadata on grant links.

The header navigation follows the connected wallet: **My grants** appears for a
sponsor, **Institution** for a registered school and **Disputes** for the escrow
admin. With no wallet connected every link is shown. On small screens the links
collapse into a menu button. A sponsor with a term ready to release sees a
notice on the dashboard and on **My grants**.

A floating **quick actions** toolbar on every page links to what the connected
wallet can do: create a grant (sponsors), attest a term (institutions), view
disputes (the escrow admin) and sweep due terms (anyone). On small screens it
collapses behind a single button.

Writes go through the stellar-sdk contract `Client` with Freighter as the
signer; reads come from the [`tuitio-backend`](https://github.com/tetedu/tuitio-backend) REST API.

## Component library (Storybook)

Components can be developed and reviewed in isolation with Storybook. Stories
live next to their components (`components/*.stories.tsx`) and cover key states
such as empty lists, pending and disputed terms, transaction confirmation, and
the backend-waking notice. The toolbar **Theme** menu switches the canvas
between dark and light.

```bash
pnpm storybook          # local Storybook at http://localhost:6006
pnpm build-storybook    # static build, checked in CI
```

## Checks

CI runs these checks on every pull request:

```bash
pnpm format:check       # Prettier
pnpm lint               # ESLint (with Prettier conflicts disabled)
pnpm typecheck          # tsc --noEmit
pnpm test               # Vitest
pnpm build              # Next.js production build
pnpm build-storybook    # Storybook static build
pnpm lighthouse         # Lighthouse CI budgets for performance and accessibility
```

By default `pnpm lighthouse` starts the local production build (`pnpm start`)
and checks `/` and `/institutions`. To run it against a preview deploy, set
`LHCI_URL=https://your-preview-url` first.

## Verify in 3 minutes

1. Open the **live demo**: <https://tuitio-frontend.vercel.app>. The dashboard
   loads protocol stats, grants with escrowed amounts, and a live activity feed
   from the indexer.
2. If the demo backend is waking from idle, the app shows a calm "backend
   waking up" notice and refreshes itself when the service returns — no error
   page, no hung request. Reads are bounded by a timeout, so a cold backend
   degrades to an empty state instead of a 504.
3. To act on-chain, install [Freighter](https://freighter.app), switch it to
   **Stellar testnet**, and connect. Role-gated actions (fund, attest, dispute,
   resolve) appear according to your address, and a wrong network is flagged
   before you can sign.

For a fully local demo without the hosted backend, see [Quick start](#quick-start).

## Quick start

```bash
pnpm install
cp .env.example .env.local   # point NEXT_PUBLIC_API_URL at the backend
pnpm dev
```

For an instant local demo without provisioning anything, run the backend's
devstack first (`go run ./cmd/devstack` in tuitio-backend), then this app with
`NEXT_PUBLIC_API_URL=http://localhost:8080`.

To work on the frontend without the backend, enable the local MSW fixtures:

```bash
NEXT_PUBLIC_API_MOCKS=true pnpm dev
```

They provide sample grants, terms, institutions, activity, stats, indexer
health, due terms, grant messages and the activity stream. The same handlers
are exercised by Vitest. Mocking runs in the Next.js Node server so it covers
server-rendered fetches and requests forwarded by the app's API proxy without
replacing the existing offline service worker. It is disabled outside local
development; omit the flag to use the configured backend.

Wallet actions need the [Freighter](https://freighter.app) extension on
Stellar testnet. The wallet must hold the tuition token (wrapped XLM via the
SAC on testnet).

## Grant messages

Messages are stored off-chain by the backend. The UI expects these endpoints
and shows "Messaging is not available on this backend yet" when they answer
404, 405 or 501:

| Request                          | Answer                                                                                                                                                      |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/grants/{id}/messages`  | `{ "items": [...] }`, holding the most recent messages, each with `id`, `grant_id`, `sender`, `term_index` (or `null`), `body` and `sent_at` (unix seconds) |
| `POST /api/grants/{id}/messages` | any 2xx; the body has the same fields without `id`, plus `signature`                                                                                        |

`signature` is a base64 [SEP-53](https://github.com/stellar/stellar-protocol/blob/master/ecosystem/sep-0053.md)
signature by `sender` over the text built by `messageSigningText` in
[`lib/messages.ts`](lib/messages.ts). Hiding the thread from other wallets is
only a UI convenience, so the backend must verify the signature, check that
`sender` is the grant's sponsor or institution, reject stale or repeated
`sent_at` values, and enforce the 2,000-character limit. Messages are not
encrypted, and `GET` carries no proof of identity.

## Transaction safety and accessibility

- **Single-flight writes.** Every sign-and-send action (fund, attest, dispute,
  release, cancel, resolve, sweep) takes a synchronous in-flight gate and
  disables its buttons with `aria-busy` while signing or sending. A double
  click cannot submit two transactions; the gate is released after success or
  failure.
- **Keyboard-operable confirmations.** Confirmation dialogs use
  `role="dialog"` with `aria-modal`, trap Tab/Shift+Tab focus, close on Escape
  unless a transaction is in flight, and return focus to the trigger.
- **Screen-reader announcements.** Transaction progress, results
  (`submitted` / `indexed` / `timeout`) and errors are announced through
  polite `aria-live` regions, and errors use `role="alert"`.
- **Metadata memoisation.** Resolved token metadata is cached per contract in
  memory and read synchronously on mount, so repeated renders and pages do not
  re-query the token contract or flash fallback metadata.

## Tests

```bash
pnpm test
```

Vitest covers the pure `lib/` helpers, form validation edge cases (grant
creation, institution registration and admin dispute actions), the CSP header
builder, XSS escaping and source-audit checks, the `SweepDueButton` multi-batch
flow (with a mocked escrow client), the `/api/[...path]` proxy route, the PWA
manifest, and markup snapshots for every page-level component in default,
loading, error and empty states. Update the page snapshots with
`pnpm test -- -u` after intended UI changes.

### Accessibility

```bash
pnpm test:a11y
```

Scans every page with [axe-core](https://github.com/dequelabs/axe-core) against
the WCAG 2.x A/AA rules, with and without a connected wallet. Critical
violations fail the build; milder ones are printed as warnings. A new
`page.tsx` must be added to `app/a11y.test.tsx` or the suite fails. The scan
runs in jsdom, which has no layout, so colour contrast still needs a manual
check.

The app ships a web manifest and icon set, so it can be installed as a
standalone app from a Chromium-based browser.

The dashboard also shows a small "figures may be out of date" banner when
`GET /api/indexer` reports the indexer behind by more than
`NEXT_PUBLIC_INDEXER_LAG_LEDGERS` ledgers (default 20), or a skipped history
gap that has not been reconciled. It renders nothing while healthy and hides
itself if the endpoint is unavailable.

### End-to-end smoke test

The Playwright suite in `e2e/` protects the demo flow against a local devstack
backend and the Next.js dev server: it checks the dashboard stats and both demo
grants, a grant detail with released and pending terms, and the verified demo
school on the institutions page.

```bash
# 1. In tuitio-backend, start the devstack backfilling from before the demo
#    grant events (0 starts at the chain tip and would miss them).
START_LEDGER=<ledger-before-demo-grants> go run ./cmd/devstack

# 2. In tuitio-frontend, install the browser once and run the suite.
pnpm exec playwright install chromium
E2E_API_URL=http://localhost:8080 pnpm test:e2e
```

`playwright.config.ts` starts the Next.js dev server itself; set
`E2E_BASE_URL` if you want to run against an already-running frontend. In CI,
the `e2e` job in `.github/workflows/ci.yml` runs headless on `workflow_dispatch`
or a PR labelled `e2e`, when the repository variable `E2E_START_LEDGER` is set.
It is informational and is not a required check for unrelated PRs.

## Documentation

- [DEPLOYMENT.md](DEPLOYMENT.md) — Vercel configuration, environment variables,
  preview vs. production, domains, rollback, troubleshooting, and self-hosting.
- [docs/ADMIN_OPERATIONS.md](docs/ADMIN_OPERATIONS.md) — admin roles, verifying
  and suspending institutions, resolving disputes, emergency procedures, and
  security implications.
- [docs/COMPONENTS.md](docs/COMPONENTS.md) — component and hook API reference
  (props, defaults, examples, accessibility notes).
- [docs/STATE_MANAGEMENT.md](docs/STATE_MANAGEMENT.md) — where state lives, the
  API-to-component data flow, and caching/revalidation.
- [docs/PERFORMANCE_BUDGETS.md](docs/PERFORMANCE_BUDGETS.md) — bundle size,
  FCP, and TTI budgets enforced in CI and how to run them locally.

## Deployment

See [DEPLOYMENT.md](DEPLOYMENT.md) for the Vercel + Render path the live
demo runs on, the full deployment guide, a single-machine tunnel alternative,
and self-hosting instructions. See [CACHING.md](docs/CACHING.md) for the CDN
cache policy and invalidation steps, and
[BUILD_PERFORMANCE.md](docs/BUILD_PERFORMANCE.md) for CI build caching.

## Configuration

Environment configuration is validated at build time (`pnpm check-env` runs
the same check) and fails fast with a list of missing or invalid variables.
See [.env.example](.env.example): backend API URL, request timeout and retry
settings, RPC URL, network passphrase, deployed contract addresses, and the
demo token contract/symbol.

For the component tree, the server/client boundary and how data flows through
the app, see [components/README.md](components/README.md).

- `.env.local` — local overrides (copy `.env.local.example`; ignored by git)
- `.env.staging` — staging and Vercel preview deployments
- `.env.production` — production builds

`APP_ENV` (or `VERCEL_ENV`) selects the environment file. Access values through
the type-safe `env` object in `lib/env.ts`.

## PR previews

Pull requests get an automatic Vercel preview deployment with the URL posted as
a PR comment. The preview is removed when the PR is merged or closed. Setup is
described in [DEPLOYMENT.md](DEPLOYMENT.md).

## Related repositories

- [`tuitio-contract`](https://github.com/tetedu/tuitio-contract) — the Soroban contracts (Rust)
- [`tuitio-backend`](https://github.com/tetedu/tuitio-backend) — Go indexer and REST API

## Maintainers

| Name                                                    | Role       | Contact              |
| ------------------------------------------------------- | ---------- | -------------------- |
| [temieehade-coder](https://github.com/temieehade-coder) | Maintainer | temieehade@gmail.com |

## Contributing

Issues labeled `Stellar Wave` are part of the [Drips Wave](https://www.drips.network/wave/stellar)
program and carry point values. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Apache-2.0. See [LICENSE](LICENSE).
