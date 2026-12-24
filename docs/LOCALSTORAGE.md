# Browser storage audit (#133)

## What is stored today

The Tuitio frontend stores **nothing** in `localStorage` or `sessionStorage`.

- The connected wallet address lives only in React state in
  `components/WalletProvider.tsx`.
- No wallet keys, secret seeds, auth tokens, session IDs, or API credentials are
  persisted.
- No user preferences or cached API responses are persisted.
- Token metadata is cached in memory per page load (`lib/token.ts`).

## Why nothing is persisted

The app connects to Freighter on demand and restores an authorized address
through `isConnected()` / `getAddress()` on each load. Keeping everything in
memory avoids stale sessions and ensures a browser storage dump cannot expose
wallet or session data.

## Cleanup utility

`lib/storage.ts` exports `clearSensitiveStorage()` and
`isSensitiveStorageKey()`. The utility:

- removes keys matching sensitive name patterns (wallet, secret, seed, mnemonic,
  private, token, session, auth, freighter, address, key) from both
  `localStorage` and `sessionStorage`;
- ignores storage access errors (private mode or disabled storage);
- runs on wallet disconnect and on session timeout, and also guards against
  stale entries left by older builds or dependencies.

## Rules for future changes

1. Do not persist wallet addresses, signatures, session tokens, or any key
   material.
2. If non-sensitive UI preferences must be stored, use a key that does not
   match `SENSITIVE_KEY_PATTERNS` and document it here.
3. Call `clearSensitiveStorage()` in any new disconnect or logout path.
