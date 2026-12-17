import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import HelpPage from "../app/help/page";
import { t, type MessageKey } from "./i18n";
import { en } from "./i18n/en";

// Compare as plain text, undoing the entities React escapes.
const text = renderToStaticMarkup(createElement(HelpPage))
  .replace(/<[^>]+>/g, "\n")
  .replace(/&#x27;/g, "'");

describe("help page", () => {
  it("renders every help message in the catalogue", () => {
    const keys = (Object.keys(en) as MessageKey[]).filter(
      (key) => key.startsWith("help.") && key !== "help.description",
    );
    expect(keys.length).toBeGreaterThan(0);
    for (const key of keys) expect(text, key).toContain(t(key));
  });

  it("explains escrow, dispute windows and each role", () => {
    for (const topic of ["escrow", "dispute window", "Sponsor", "Institution", "Registry admin", "Escrow admin"]) {
      expect(text).toContain(topic);
    }
  });
});
