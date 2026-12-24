import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

async function walk(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(fullPath, files);
    // Audit shipped source only — test files legitimately embed raw <img>
    // strings as XSS fixtures and are never served to users.
    else if (
      /\.(tsx?|jsx?)$/.test(entry.name) &&
      !/\.(test|snapshot)\./.test(entry.name)
    )
      files.push(fullPath);
  }
  return files;
}

describe("image audit", () => {
  it("uses next/image instead of raw img tags", async () => {
    const files = [
      ...(await walk(path.join(ROOT, "app"))),
      ...(await walk(path.join(ROOT, "components"))),
    ];
    const offenders = [];
    for (const file of files) {
      const source = await readFile(file, "utf8");
      if (/<img\b/i.test(source)) offenders.push(path.relative(ROOT, file));
    }
    expect(offenders).toEqual([]);
  });

  it("ships the shared logo through next/image", async () => {
    // The header (and its logo) live in the SiteNav component that the
    // layout renders.
    const nav = await readFile(
      path.join(ROOT, "components", "SiteNav.tsx"),
      "utf8",
    );
    expect(nav).toContain('from "next/image"');
    expect(nav).toContain("<Image");
  });
});
