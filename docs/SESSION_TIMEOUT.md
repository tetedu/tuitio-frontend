# Session timeout and stale wallet handling (#134)

`lib/session.ts` tracks one in-memory wallet session: the connected address and
the last user activity timestamp. The default inactivity timeout is 15 minutes
and can be overridden with `NEXT_PUBLIC_SESSION_TIMEOUT_MS`.

## Behavior

- `WalletProvider` starts a session when an address connects or restores and
  refreshes activity on mouse, keyboard, touch, scroll, and click events.
- A timer checks `isSessionActive()`. When the timeout expires, the provider
  clears the address, ends the session, clears sensitive browser storage, and
  shows the reconnection banner (`components/SessionBanner.tsx`).
- `freighterSigner` checks `isSessionActive(address)` before every signing
  request, so an in-flight handler that captured an old address cannot sign a
  stale transaction after timeout or disconnect.
- Connecting again starts a fresh session and hides the banner.
- Disconnecting clears the address, ends the session, and calls
  `clearSensitiveStorage()`.

No session state is persisted, so a reload starts a new session and requires
wallet access again only if Freighter has not already authorized the site.
