import { createHash } from "node:crypto";

/**
 * Compute a Subresource Integrity hash for the given content.
 *
 * @param {string | Uint8Array} content
 * @param {"sha256" | "sha384" | "sha512"} [algorithm]
 * @returns {string}
 */
export function sriHash(content, algorithm = "sha384") {
  const digest = createHash(algorithm).update(content).digest("base64");
  return `${algorithm}-${digest}`;
}

/**
 * @param {string} value
 * @returns {string}
 */
function decodeEntities(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}

/**
 * @param {string} tag
 * @returns {Record<string, string>}
 */
function parseAttributes(tag) {
  const attrs = {};
  const body = tag.replace(/^<\s*[a-zA-Z][\w:-]*/, "").replace(/\/?\s*>$/, "");
  const pattern =
    /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  for (const match of body.matchAll(pattern)) {
    attrs[match[1].toLowerCase()] = decodeEntities(
      match[2] ?? match[3] ?? match[4] ?? "",
    );
  }
  return attrs;
}

/**
 * @param {string} url
 * @returns {boolean}
 */
export function isExternalUrl(url) {
  return /^(https?:)?\/\//i.test(url.trim());
}

/**
 * Find externally loaded scripts and stylesheets in a source file or HTML
 * string. Each result records whether the tag already carries an `integrity`
 * attribute, including JSX expressions such as `integrity={sriFor(url)}`.
 *
 * @param {string} source
 * @returns {{ kind: "script" | "stylesheet"; url: string; tag: string; hasIntegrity: boolean }[]}
 */
export function findExternalAssets(source) {
  const assets = [];
  const tagPattern = /<(script|link)\b[^>]*>/gi;

  for (const match of source.matchAll(tagPattern)) {
    const tag = match[0];
    const name = match[1].toLowerCase();
    const attrs = parseAttributes(tag);
    const hasIntegrity = /\bintegrity\s*=/i.test(tag);

    if (name === "script") {
      const src = attrs.src;
      if (src && isExternalUrl(src)) {
        assets.push({ kind: "script", url: src, tag, hasIntegrity });
      }
      continue;
    }

    const rel = (attrs.rel ?? "").toLowerCase().split(/\s+/);
    const href = attrs.href;
    if (rel.includes("stylesheet") && href && isExternalUrl(href)) {
      assets.push({ kind: "stylesheet", url: href, tag, hasIntegrity });
    }
  }

  return assets;
}
