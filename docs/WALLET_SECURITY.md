# Wallet connection and signing threat model

This document covers the browser wallet flow in the Tuitio frontend (#135).
The app uses the Freighter extension on Stellar testnet through
`@stellar/freighter-api`. Contract writes use the `stellar-sdk` `contract.Client`
with `freighterSigner` from `components/WalletProvider.tsx`.

## Assets to protect

- The user's Stellar secret key and recovery phrase.
- Funds held by the user's wallet and by the escrow contract.
- The integrity of the parameters shown in the UI versus the parameters signed
  in Freighter.
- The connected session/address used for role-gated actions.

## Trust boundaries

- **Freighter extension**: owns the secret key and shows the final signing
  prompt. The app can only request access and signatures.
- **Tuitio frontend**: constructs contract calls and displays grant data from
  the backend and the chain. It is treated as untrusted for key material.
- **Tuitio backend/indexer**: read-only source of list data. It never receives
  keys or signatures.
- **Soroban RPC / Stellar network**: validates and executes signed
  transactions.

## Threats and mitigations

| Threat                                                       | Mitigation                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App asks for or stores a secret key                          | The app only calls `isConnected`, `getAddress`, `requestAccess`, `getNetworkDetails`, and `signTransaction`. It never imports or persists key material.                                                                                                                                |
| Wrong network signs a transaction                            | `freighterSigner` calls `getNetworkDetails()` before every signature request. `assertNetworkMatches` rejects any passphrase other than `NEXT_PUBLIC_NETWORK_PASSPHRASE`.                                                                                                               |
| UI says one action, wallet signs another                     | Contract calls are built with the exact values shown on screen. Before the prompt opens, `assertSigningRequest` decodes the XDR, checks the transaction source equals the connected address, and allows only `invokeHostFunction` calls to the configured escrow or registry contract. |
| Compromised page or dependency injects another contract call | The signer allowlist rejects any operation that targets an unknown contract or uses a non-contract operation type.                                                                                                                                                                     |
| Freighter returns a signature from a different account       | `assertSignerResult` rejects a response whose `signerAddress` differs from the connected address, or whose `signedTxXdr` is missing.                                                                                                                                                   |
| Stale session signs after timeout or disconnect              | `freighterSigner` calls `isSessionActive(address)` on every request. Session timeout/disconnect clears the in-memory address and sensitive storage. See `docs/SESSION_TIMEOUT.md`.                                                                                                     |
| Network request leaks wallet data                            | Wallet calls stay inside the extension API; no key or signature is sent to the backend.                                                                                                                                                                                                |
| Role-gated UI shows an action the contract will reject       | Admin is read from the contract via `get_config()`; role checks only hide buttons, while the contract remains the authority.                                                                                                                                                           |

## Explicit non-goals

- Protecting a user whose browser or Freighter extension is compromised.
- Auditing the `@stellar/freighter-api` or Freighter extension implementation.
- Replacing the user's review of the Freighter confirmation popup. The app
  checks the request before opening it, and the user should still confirm the
  destination and amount shown by Freighter.
- Preventing a malicious backend from returning false read data. Reads are
  display-only; writes always go through the contract and Freighter prompt.

## Review checklist for new wallet code

1. Never call a Freighter method that returns a secret key or recovery phrase.
2. Never write keys, tokens, or session state to `localStorage` or
   `sessionStorage`.
3. Read the network passphrase from `env` and pass it to every signature
   request.
4. Build displayed parameters and signed parameters from the same values.
5. Route new contract writes through `freighterSigner` so the network,
   source, and contract allowlist checks run.
