# Security Policy

## Status: unaudited

The Tuitio contracts are **not audited**. They hold real funds on mainnet at
your own risk; everything deployed today is on Stellar **testnet**. Treat the
escrow as experimental.

## Reporting a vulnerability

Email **temieehade@gmail.com** with details and a reproduction if possible.
Please do not open public issues for vulnerabilities. You will get an
acknowledgement within 72 hours and a status update within 7 days.

## Scope

- The Soroban contracts in this repository (storage handling, authorization,
  arithmetic, cross-contract calls).
- Build and deployment scripts.

Out of scope: issues in dependencies themselves (report upstream), and
compromises of keys held by deployers or users.

## Frontend security documentation

- `docs/WALLET_SECURITY.md` — wallet connection and signing threat model.
- `docs/SESSION_TIMEOUT.md` — inactivity timeout and stale wallet handling.
- `docs/LOCALSTORAGE.md` — browser storage audit and cleanup utility.
- `docs/INPUT_SANITIZATION.md` — form input sanitization audit.

## Disclosure

Once a fix ships we will credit the reporter unless they prefer to remain
anonymous.
