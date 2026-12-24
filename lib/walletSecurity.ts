// Guardrails for the wallet signing boundary (#135).
//
// Every contract write goes through `freighterSigner` in WalletProvider. These
// pure checks run before Freighter is asked to sign and after it responds:
// - the Freighter network passphrase must match the app's configured network;
// - the decoded transaction must come from the connected address;
// - every top-level operation must invoke a known Tuitio contract;
// - the signer address returned by Freighter must match the connected address.
//
// Secret keys are never requested or handled by this app; Freighter keeps the
// key material and only returns a signed XDR.

import { Address, TransactionBuilder } from "@stellar/stellar-sdk";

export class WalletSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WalletSecurityError";
  }
}

/// Rejects a wallet network that differs from the passphrase the app signs for.
export function assertNetworkMatches(
  actualPassphrase: string | undefined,
  expectedPassphrase: string,
): void {
  if (!actualPassphrase) {
    throw new WalletSecurityError(
      "Could not read the wallet network. Open Freighter and try again.",
    );
  }
  if (actualPassphrase !== expectedPassphrase) {
    throw new WalletSecurityError(
      `Network mismatch: the wallet is on "${actualPassphrase}", but this app signs for "${expectedPassphrase}". Switch networks in Freighter and reconnect.`,
    );
  }
}

/// Decodes the XDR before it reaches Freighter and verifies that it is a
/// transaction from the connected address that invokes only allowed contracts.
export function assertSigningRequest(
  xdr: string,
  networkPassphrase: string,
  expectedAddress: string,
  allowedContractIds: readonly string[],
): void {
  let decoded: unknown;
  try {
    decoded = TransactionBuilder.fromXDR(xdr, networkPassphrase);
  } catch {
    throw new WalletSecurityError(
      "Refusing to sign: the transaction could not be decoded.",
    );
  }

  const tx = decoded as {
    source?: string;
    operations?: unknown[];
    innerTransaction?: { source?: string; operations?: unknown[] };
  };
  const inner = tx.innerTransaction ?? tx;

  if (inner.source !== expectedAddress) {
    throw new WalletSecurityError(
      "Refusing to sign: the transaction source does not match the connected wallet.",
    );
  }

  const operations = inner.operations ?? [];
  if (operations.length === 0) {
    throw new WalletSecurityError("Refusing to sign: the transaction has no operations.");
  }

  const allowed = new Set(allowedContractIds.filter(Boolean));
  for (const rawOp of operations) {
    const op = rawOp as {
      type?: string;
      func?: {
        type?: string;
        invokeContract?: {
          contractAddress?: unknown;
        };
      };
    };
    if (op.type !== "invokeHostFunction" || op.func?.type !== "hostFunctionTypeInvokeContract") {
      throw new WalletSecurityError(
        "Refusing to sign: the transaction contains an unexpected operation.",
      );
    }
    const contractAddress = op.func.invokeContract?.contractAddress;
    let contractId: string;
    try {
      contractId = Address.fromScAddress(
        contractAddress as Parameters<typeof Address.fromScAddress>[0],
      ).toString();
    } catch {
      throw new WalletSecurityError(
        "Refusing to sign: the contract target could not be read.",
      );
    }
    if (!allowed.has(contractId)) {
      throw new WalletSecurityError(
        "Refusing to sign: the transaction targets an unrecognised contract.",
      );
    }
  }
}

/// Verifies the signer response from Freighter matches the connected address.
export function assertSignerResult(
  result: { signedTxXdr?: string; signerAddress?: string; error?: unknown },
  expectedAddress: string,
): asserts result is { signedTxXdr: string; signerAddress: string } {
  if (result.error || !result.signedTxXdr) {
    throw new WalletSecurityError("Freighter declined to sign the transaction");
  }
  if (result.signerAddress && result.signerAddress !== expectedAddress) {
    throw new WalletSecurityError(
      "The wallet that signed does not match the connected address. Reconnect your wallet.",
    );
  }
}
