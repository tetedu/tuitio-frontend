import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { findExternalAssets, sriHash } from "./sri-core.mjs";

const ROOT = process.cwd();
const SCAN_DIRECTORIES = ["app", "components", "lib", "pages"];
const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".html"]);
const CONFIG_PATH = path.join(ROOT, "sri.config.json");
const MANIFEST_PATH = path.join(ROOT, "lib", "sri-manifest.json");
const INTEGRITY_PATTERN = /^sha(256|384|512)-[A-Za-z0-9+/]+=*$/;

/**
 * @param {string} startDir
 * @param {string[]} files
 * @returns {Promise<string[]>}
 */
async function walk(startDir, files = []) {
  let entries;
  try {
    entries = await readdir(startDir, { withFileTypes: true });
  } catch {
    return files;
  }
  for (const entry of entries) {
    const fullPath = path.join(startDir, entry.name);
    if (entry.isDirectory()) {
      await walk(fullPath, files);
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

/**
 * @param {string} configPath
 * @returns {Promise<{ url?: string; integrity?: string }[]>}
 */
async function readConfig(configPath) {
  let raw;
  try {
    raw = await readFile(configPath, "utf8");
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === "ENOENT") {
      return [];
    }
    throw error;
  }
  const parsed = JSON.parse(raw);
  if (!parsed || !Array.isArray(parsed.assets)) {
    throw new Error("sri.config.json must contain an \"assets\" array");
  }
  return parsed.assets.map((entry) => {
    if (typeof entry === "string") return { url: entry };
    if (entry && typeof entry === "object") return entry;
    throw new Error("sri.config.json assets must be URL strings or objects");
  });
}

async function main() {
  const discovered = [];
  for (const dir of SCAN_DIRECTORIES) {
    const files = await walk(path.join(ROOT, dir));
    for (const file of files) {
      const source = await readFile(file, "utf8");
      for (const asset of findExternalAssets(source)) {
        discovered.push({
          ...asset,
          file: path.relative(ROOT, file),
        });
      }
    }
  }

  const configured = await readConfig(CONFIG_PATH);
  const urls = new Map();
  for (const asset of discovered) urls.set(asset.url, undefined);
  for (const entry of configured) {
    if (!entry.url || typeof entry.url !== "string") {
      throw new Error("sri.config.json asset is missing a URL");
    }
    urls.set(entry.url, entry.integrity);
  }

  const manifest = {};
  for (const [url, pinned] of urls) {
    if (pinned) {
      if (!INTEGRITY_PATTERN.test(pinned)) {
        throw new Error(`Invalid SRI hash for ${url}: ${pinned}`);
      }
      manifest[url] = pinned;
      continue;
    }

    let response;
    try {
      response = await fetch(url);
    } catch (error) {
      throw new Error(`Failed to fetch ${url} for SRI hashing: ${error}`);
    }
    if (!response.ok) {
      throw new Error(
        `Failed to fetch ${url} for SRI hashing: HTTP ${response.status}`,
      );
    }
    const content = new Uint8Array(await response.arrayBuffer());
    manifest[url] = sriHash(content);
  }

  const sorted = Object.fromEntries(
    Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)),
  );
  await writeFile(MANIFEST_PATH, `${JSON.stringify(sorted, null, 2)}\n`);

  const missingIntegrity = discovered.filter((asset) => !asset.hasIntegrity);
  if (missingIntegrity.length > 0) {
    for (const asset of missingIntegrity) {
      console.error(
        `External ${asset.kind} without integrity in ${asset.file}: ${asset.url}`,
      );
    }
    console.error(
      "Add integrity={sriFor(url)} from @/lib/sri (or an explicit integrity attribute) before building.",
    );
    process.exit(1);
  }

  const count = Object.keys(sorted).length;
  console.log(
    count === 0
      ? "SRI check passed: no external scripts or stylesheets found."
      : `SRI check passed: wrote ${count} hash(es) to lib/sri-manifest.json.`,
  );
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
