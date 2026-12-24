import { describe, expect, it } from "vitest";
import { findExternalAssets, isExternalUrl, sriHash } from "./sri-core.mjs";

describe("SRI core", () => {
  it("computes sha384 SRI hashes", () => {
    expect(sriHash('console.log("hello");')).toBe(
      "sha384-ym/3cF/gAcW1/eerNQGFaOSOuU2LHI6RYvChaVur/G+PkVozZ5Zo8Uu5R2S2zm7C",
    );
  });

  it("identifies external URLs", () => {
    expect(isExternalUrl("https://cdn.example.com/lib.js")).toBe(true);
    expect(isExternalUrl("//cdn.example.com/lib.js")).toBe(true);
    expect(isExternalUrl("/local.js")).toBe(false);
    expect(isExternalUrl("./local.js")).toBe(false);
  });

  it("finds external scripts and stylesheets with their integrity state", () => {
    const source = `
      <script src="https://cdn.example.com/lib.js"></script>
      <script src="https://cdn.example.com/pinned.js" integrity="sha384-abc"></script>
      <script src="/local.js"></script>
      <link rel="stylesheet" href="https://cdn.example.com/app.css" />
      <link rel="stylesheet" href="https://cdn.example.com/ok.css" integrity={sriFor("https://cdn.example.com/ok.css")} />
      <link rel="icon" href="https://cdn.example.com/favicon.ico" />
    `;
    const assets = findExternalAssets(source);

    expect(assets.map((asset) => [asset.kind, asset.url, asset.hasIntegrity])).toEqual([
      ["script", "https://cdn.example.com/lib.js", false],
      ["script", "https://cdn.example.com/pinned.js", true],
      ["stylesheet", "https://cdn.example.com/app.css", false],
      ["stylesheet", "https://cdn.example.com/ok.css", true],
    ]);
  });
});
