import { describe, expect, it } from "vitest";
import {
  Account,
  Networks,
  Operation,
  TransactionBuilder,
} from "@stellar/stellar-sdk";
import {
  WalletSecurityError,
  assertNetworkMatches,
  assertSignerResult,
  assertSigningRequest,
} from "./walletSecurity";

const ADDRESS = "GAAZI4TCR3TY5OJHCTJC2A4QSY6CJWJH5IAJTGKIN2ER7LBNVKOCCWN7";
const OTHER_ADDRESS = "GBRPYHIL2CI3FNQ4BXLFMNDLFJUNPU2HY3ZMFSHONUCEOASW7QC7OX2H";
const ESCROW = "CDPGTHO2O7LTURTJF7L7ZZZTZCXPNABAPGVRDMBYIJ737R6O3DOPWJ34";
const OTHER_CONTRACT = "CCTZVSPMIYEA4X2Z6UP5IPIO2HBIZWHLV37OUDBV32YUCP64JNIPBCPO";

function buildInvokeXdr(contract: string, source = ADDRESS): string {
  const account = new Account(source, "1");
  const op = Operation.invokeContractFunction({
    contract,
    function: "create_grant",
    args: [],
  });
  const tx = new TransactionBuilder(account, {
    fee: "100",
    networkPassphrase: Networks.TESTNET,
  })
    .addOperation(op)
    .setTimeout(30)
    .build();
  return tx.toXDR();
}

describe("network matching", () => {
  it("accepts the configured passphrase and rejects mismatches or missing data", () => {
    expect(() =>
      assertNetworkMatches(Networks.TESTNET, Networks.TESTNET),
    ).not.toThrow();
    expect(() =>
      assertNetworkMatches(Networks.PUBLIC, Networks.TESTNET),
    ).toThrow(/Network mismatch/);
    expect(() => assertNetworkMatches(undefined, Networks.TESTNET)).toThrow(
      WalletSecurityError,
    );
  });
});

describe("signing request inspection", () => {
  it("accepts an invoke transaction from the connected address to an allowed contract", () => {
    const xdr = buildInvokeXdr(ESCROW);
    expect(() =>
      assertSigningRequest(xdr, Networks.TESTNET, ADDRESS, [ESCROW]),
    ).not.toThrow();
  });

  it("rejects a transaction from another source account", () => {
    const xdr = buildInvokeXdr(ESCROW, OTHER_ADDRESS);
    expect(() =>
      assertSigningRequest(xdr, Networks.TESTNET, ADDRESS, [ESCROW]),
    ).toThrow(/source does not match/);
  });

  it("rejects a transaction targeting an unknown contract", () => {
    const xdr = buildInvokeXdr(OTHER_CONTRACT);
    expect(() =>
      assertSigningRequest(xdr, Networks.TESTNET, ADDRESS, [ESCROW]),
    ).toThrow(/unrecognised contract/);
  });

  it("rejects non-contract operations and invalid XDR", () => {
    const account = new Account(ADDRESS, "1");
    const tx = new TransactionBuilder(account, {
      fee: "100",
      networkPassphrase: Networks.TESTNET,
    })
      .addOperation(Operation.bumpSequence({ bumpTo: "2" }))
      .setTimeout(30)
      .build();
    expect(() =>
      assertSigningRequest(tx.toXDR(), Networks.TESTNET, ADDRESS, [ESCROW]),
    ).toThrow(/unexpected operation/);
    expect(() =>
      assertSigningRequest("not-an-xdr", Networks.TESTNET, ADDRESS, [ESCROW]),
    ).toThrow(/could not be decoded/);
  });
});

describe("signer response validation", () => {
  it("accepts a signed XDR from the connected signer", () => {
    expect(() =>
      assertSignerResult(
        { signedTxXdr: "AAAA", signerAddress: ADDRESS },
        ADDRESS,
      ),
    ).not.toThrow();
  });

  it("rejects missing signatures, errors, and a different signer", () => {
    expect(() =>
      assertSignerResult({ signedTxXdr: "", signerAddress: ADDRESS }, ADDRESS),
    ).toThrow(/declined/);
    expect(() =>
      assertSignerResult(
        { signedTxXdr: "AAAA", signerAddress: OTHER_ADDRESS },
        ADDRESS,
      ),
    ).toThrow(/does not match/);
    expect(() =>
      assertSignerResult(
        {
          signedTxXdr: "AAAA",
          signerAddress: ADDRESS,
          error: { message: "denied" },
        },
        ADDRESS,
      ),
    ).toThrow(/declined/);
  });
});
