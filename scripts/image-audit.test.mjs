import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();

async function walk(dir, files = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) await walk(fullPath, files);
    else if (/\.(tsx?|jsx?)$/.test(entry.name)) files.push(fullPath);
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
    const layout = await readFile(path.join(ROOT, "app", "layout.tsx"), "utf8");
    expect(layout).toContain('from "next/image"');
    expect(layout).toContain("<Image");
  });
});
