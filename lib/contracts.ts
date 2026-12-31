"use client";

// Contract bindings for the two deployed Tuitio contracts, using the
// stellar-sdk contract Client with the connected wallet as the signer.

import type { contract } from "@stellar/stellar-sdk";
import { env } from "./env";

export interface TuitioEscrow {
  create_grant: (args: {
    sponsor: string;
    beneficiary: string;
    institution: string;
    token_id: string;
    term_amount: bigint;
    terms_total: number;
    /// Per-grant dispute window in seconds; `undefined` (None) uses the
    /// escrow's. The key must be present: the SDK rejects a missing Option arg.
    dispute_window: bigint | undefined;
  }) => Promise<contract.AssembledTransaction<number>>;
  attest_term: (args: {
    grant_id: number;
    term_index: number;
    /// Hash of the off-chain enrolment evidence, recorded in the TermAttested
    /// event; `undefined` is None. The key must be present, as above.
    evidence_hash: string | undefined;
  }) => Promise<contract.AssembledTransaction<void>>;
  release_term: (args: {
    grant_id: number;
    term_index: number;
  }) => Promise<contract.AssembledTransaction<void>>;
  dispute_term: (args: {
    grant_id: number;
    term_index: number;
  }) => Promise<contract.AssembledTransaction<void>>;
  resolve_dispute: (args: {
    grant_id: number;
    term_index: number;
    release: boolean;
  }) => Promise<contract.AssembledTransaction<void>>;
  cancel_grant: (args: { grant_id: number }) => Promise<contract.AssembledTransaction<void>>;
  /// Permissionless batch settlement for up to 20 grants whose current term is
  /// attested and past its dispute window. Entries that cannot settle are
  /// skipped on-chain; resolves to the number of terms released.
  sweep: (args: {
    grant_ids: Array<number | bigint>;
  }) => Promise<contract.AssembledTransaction<contract.Result<number> | number>>;
  /// Read-only: the escrow's configuration, including the admin who resolves
  /// disputes. Simulated rather than submitted, so it costs nothing.
  get_config: () => Promise<
    contract.AssembledTransaction<{
      admin: string;
      registry: string;
      dispute_window: bigint;
    }>
  >;
}

export interface TuitioRegistry {
  register: (args: {
    caller: string;
    payout: string;
    name: string;
    country: string;
  }) => Promise<contract.AssembledTransaction<void>>;
  /// Admin only: promote a pending (or suspended) institution to verified.
  verify: (args: { institution: string }) => Promise<contract.AssembledTransaction<void>>;
  /// Admin only: suspend a verified institution, blocking new grants.
  suspend: (args: { institution: string }) => Promise<contract.AssembledTransaction<void>>;
  /// Read-only: the address the registry names as its admin, simulated from
  /// the contract rather than read from configuration.
  admin: () => Promise<contract.AssembledTransaction<contract.Result<string> | string>>;
  update_payout: (args: {
    institution: string;
    new_payout: string;
  }) => Promise<contract.AssembledTransaction<void>>;
}

/// Unwraps a stellar-sdk `contract.Result` when a contract call returns one,
/// or passes the value through unchanged when it is already the success type.
export function unwrapContractValue<T>(value: T | contract.Result<T>): T {
  if (
    typeof value === "object" &&
    value !== null &&
    "unwrap" in value &&
    typeof (value as { unwrap?: unknown }).unwrap === "function"
  ) {
    return (value as { unwrap: () => T }).unwrap();
  }
  return value as T;
}

type SignFn = (
  xdr: string,
  opts?: { networkPassphrase?: string; address?: string },
) => Promise<{ signedTxXdr: string; signerAddress: string; error?: unknown }>;

// stellar-sdk is by far the heaviest dependency, so it is fetched when the
// first contract client is built, not when a page that might need one loads.
async function loadContractSdk() {
  return (await import("@stellar/stellar-sdk")).contract;
}

export async function escrowClient(publicKey: string, signTransaction: SignFn) {
  const { Client } = await loadContractSdk();
  return Client.from<TuitioEscrow>({
    contractId: env.escrowContract,
    rpcUrl: env.rpcUrl,
    networkPassphrase: env.networkPassphrase,
    publicKey,
    signTransaction: signTransaction as never,
  });
}

export async function registryClient(publicKey: string, signTransaction: SignFn) {
  const { Client } = await loadContractSdk();
  return Client.from<TuitioRegistry>({
    contractId: env.registryContract,
    rpcUrl: env.rpcUrl,
    networkPassphrase: env.networkPassphrase,
    publicKey,
    signTransaction: signTransaction as never,
  });
}
