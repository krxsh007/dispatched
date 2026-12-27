import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import {
  fetchGitHubActivityContext,
  fetchGitHubRepoContext,
  parseGitHubTargetUrl,
} from "@/lib/context/github";
import type { UrlContext } from "@/types/dispatched";

if (typeof window !== "undefined") {
  throw new Error("src/lib/context/url.ts must only be imported on the server.");
}

const FETCH_TIMEOUT_MS = 5_000;
const MAX_REDIRECTS = 3;
const MAX_HTML_BYTES = 512 * 1024; // 512 KB
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB
const USER_AGENT =
  "Mozilla/5.0 (compatible; DispatchedBot/1.0; +https://github.com/krxsh007/dispatched)";

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export class UrlContextError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "UrlContextError";
    this.status = status;
  }
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split(".").map((segment) => Number.parseInt(segment, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;

  if (a === 0) return true; // 0.0.0.0/8 (unspecified)
  if (a === 10) return true; // 10.0.0.0/8 (private)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (private)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (private)
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isBlockedIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split("%")[0];

  if (ip === "::" || ip === "::1") return true;

  // IPv4-mapped IPv6 addresses (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith("::ffff:")) {
    const mapped = ip.slice("::ffff:".length);
    if (isIP(mapped) === 4) {
      return isBlockedIpv4(mapped);
    }
    const hexMatch = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(mapped);
    if (hexMatch) {
      const hi = Number.parseInt(hexMatch[1], 16);
      const lo = Number.parseInt(hexMatch[2], 16);
      const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isBlockedIpv4(ipv4);
    }
  }

  // Unique local addresses fc00::/7
  if (ip.startsWith("fc") || ip.startsWith("fd")) return true;
  // Link-local addresses fe80::/10
  if (/^fe[89ab]/.test(ip)) return true;

  return false;
}

function isBlockedIp(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return isBlockedIpv4(address);
  if (family === 6) return isBlockedIpv6(address);
  return true;
}

function isBlockedHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (
    !normalized ||
    normalized === "localhost" ||
    normalized.endsWith(".localhost") ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized === "0.0.0.0"
  ) {
    return true;
  }
  return false;
}

async function assertSafePublicUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new UrlContextError(400, "Enter a valid website or app URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new UrlContextError(400, "Only http:// and https:// URLs are supported.");
  }

  if (parsed.username || parsed.password) {
    throw new UrlContextError(400, "URLs containing credentials are not allowed.");
  }

  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isBlockedHostname(hostname)) {
    throw new UrlContextError(
      400,
      "Local and private network URLs cannot be fetched."
    );
  }

  if (isIP(hostname) !== 0) {
    if (isBlockedIp(hostname)) {
      throw new UrlContextError(
        400,
        "Local and private IP addresses cannot be fetched."
      );
    }
    return parsed;
  }

  let resolved: Array<{ address: string }>;
  try {
    resolved = await lookup(hostname, { all: true });
  } catch {
    throw new UrlContextError(422, `Could not resolve hostname "${hostname}".`);
  }

  if (resolved.length === 0) {
    throw new UrlContextError(422, `Could not resolve hostname "${hostname}".`);
  }

  for (const entry of resolved) {
    if (isBlockedIp(entry.address)) {
      throw new UrlContextError(
        400,
        "URL resolves to a private or restricted IP address."
      );
    }
  }

  return parsed;
}

async function readBoundedBytes(response: Response, maxBytes: number): Promise<Uint8Array> {
  if (!response.body) {
    const buffer = new Uint8Array(await response.arrayBuffer());
    if (buffer.byteLength > maxBytes) {
      throw new UrlContextError(422, "Remote response exceeded the size limit.");
    }
    return buffer;
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new UrlContextError(422, "Remote response exceeded the size limit.");
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

async function safeFetch(
  initialUrl: string,
  accept: string
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const safeUrl = await assertSafePublicUrl(currentUrl);

    let response: Response;
    try {
      response = await fetch(safeUrl.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          Accept: accept,
          "User-Agent": USER_AGENT,
        },
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === "TimeoutError") {
        throw new UrlContextError(504, "The linked site took too long to respond.");
      }
      throw new UrlContextError(
        502,
        error instanceof Error
          ? `Could not fetch URL: ${error.message}`
          : "Could not fetch URL."
      );
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new UrlContextError(502, "Redirect response missing Location header.");
      }
      if (hop === MAX_REDIRECTS) {
        throw new UrlContextError(422, "URL redirected too many times.");
      }
      currentUrl = new URL(location, safeUrl).toString();
      continue;
    }

    return { response, finalUrl: safeUrl.toString() };
  }

  throw new UrlContextError(422, "URL redirected too many times.");
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isNaN(code) ? "" : String.fromCodePoint(code);
    });
}

function stripTagsAndNormalize(raw: string): string {
  return decodeHtmlEntities(raw.replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

function parseAttributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(tag)) !== null) {
    const key = match[1].toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? "";
    attrs[key] = decodeHtmlEntities(value).trim();
  }
  return attrs;
}

function collectJsonLdText(node: unknown, descriptions: string[], extras: string[]): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectJsonLdText(item, descriptions, extras);
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (typeof record.description === "string" && record.description.trim()) {
    descriptions.push(decodeHtmlEntities(record.description).trim());
  }
  if (typeof record.applicationCategory === "string" && record.applicationCategory.trim()) {
    extras.push(`Category: ${decodeHtmlEntities(record.applicationCategory).trim()}`);
  }
  if (typeof record.name === "string" && record.name.trim()) {
    extras.push(decodeHtmlEntities(record.name).trim());
  }
  if (Array.isArray(record["@graph"])) {
    collectJsonLdText(record["@graph"], descriptions, extras);
  }
}

function extractJsonLdFallback(html: string): { description: string; extra: string } {
  const descriptions: string[] = [];
  const extras: string[] = [];
  const jsonLdRegex =
    /<script\b[^>]*\btype\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = jsonLdRegex.exec(html)) !== null) {
    const raw = match[1]?.trim();
    if (!raw) continue;
    try {
      const parsed: unknown = JSON.parse(raw);
      collectJsonLdText(parsed, descriptions, extras);
    } catch {
      // Ignore malformed JSON-LD blocks.
    }
  }

  const uniqueDescriptions = Array.from(new Set(descriptions.filter((d) => d.length >= 10)));
  const uniqueExtras = Array.from(new Set(extras.filter((e) => e.length >= 2)));
  return {
    description: uniqueDescriptions[0] || "",
    extra: uniqueExtras.slice(0, 4).join(" · "),
  };
}

function stripNonContentBlocks(raw: string): string {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ")
    .replace(/<template\b[^>]*>[\s\S]*?<\/template>/gi, " ")
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, " ")
    .replace(/<header\b[^>]*>[\s\S]*?<\/header>/gi, " ");
}

function extractBodyExcerpt(html: string, jsonLdExtra: string): string {
  const cleaned = stripNonContentBlocks(html);

  const mainMatch = /<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(cleaned);
  const articleMatch = /<article\b[^>]*>([\s\S]*?)<\/article>/i.exec(cleaned);
  const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(cleaned);

  const mainText = mainMatch ? stripTagsAndNormalize(mainMatch[1]) : "";
  const articleText = articleMatch ? stripTagsAndNormalize(articleMatch[1]) : "";
  const bodyText = bodyMatch ? stripTagsAndNormalize(bodyMatch[1]) : "";

  let primary = "";
  if (mainText.length >= 80) {
    primary = mainText;
  } else if (articleText.length >= 80) {
    primary = articleText;
  } else {
    primary = bodyText || mainText || articleText;
  }

  const combined =
    primary.length >= 40
      ? primary
      : [primary, jsonLdExtra].filter(Boolean).join(" — ");

  return combined.slice(0, 1200).trim();
}

function extractMetadata(html: string, finalUrl: string) {
  const metaMap = new Map<string, string>();
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];

  for (const tag of metaTags) {
    const attrs = parseAttributes(tag);
    const key = (attrs.property || attrs.name || "").toLowerCase();
    const content = attrs.content;
    if (key && content && !metaMap.has(key)) {
      metaMap.set(key, content);
    }
  }

  const jsonLd = extractJsonLdFallback(html);

  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  const htmlTitle = titleMatch ? stripTagsAndNormalize(titleMatch[1]) : "";
  const hostnameFallback = new URL(finalUrl).hostname.replace(/^www\./, "");

  const title =
    metaMap.get("og:title") ||
    metaMap.get("twitter:title") ||
    htmlTitle ||
    hostnameFallback;

  const description =
    metaMap.get("og:description") ||
    metaMap.get("twitter:description") ||
    metaMap.get("description") ||
    jsonLd.description ||
    "";

  const imageCandidate =
    metaMap.get("og:image") ||
    metaMap.get("og:image:secure_url") ||
    metaMap.get("twitter:image") ||
    metaMap.get("twitter:image:src") ||
    "";

  // Extract up to 8 unique h1/h2/h3 snippets (ignoring script/style/svg blocks).
  const headingSource = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, " ");

  const headings: string[] = [];
  const seenHeadings = new Set<string>();
  const headingRegex = /<h[123]\b[^>]*>([\s\S]*?)<\/h[123]>/gi;
  let headingMatch: RegExpExecArray | null;

  while ((headingMatch = headingRegex.exec(headingSource)) !== null) {
    const text = stripTagsAndNormalize(headingMatch[1]);
    if (text.length < 3 || text.length > 140) continue;
    const key = text.toLowerCase();
    if (seenHeadings.has(key)) continue;
    seenHeadings.add(key);
    headings.push(text);
    if (headings.length >= 8) break;
  }

  const bodyExcerpt = extractBodyExcerpt(html, jsonLd.extra);
  const signalLength =
    description.trim().length +
    headings.join(" ").trim().length +
    bodyExcerpt.trim().length;

  const isSpaShell =
    /<div\b[^>]*\bid\s*=\s*["'](?:root|app|__next|__nuxt|svelte)["'][^>]*>\s*<\/div>/i.test(
      html
    );

  const limitedContext = signalLength < 120;
  const contextNotice = limitedContext
    ? isSpaShell
      ? "This site renders in JavaScript (client-side SPA), so only its page title could be read. Paste its public GitHub repo URL, record a quick voice note, or add 1–2 sentences in Cleaned Idea so drafts stay accurate."
      : "This page exposed almost no readable public text (only its title). Record a quick voice note, type 1–2 sentences in Cleaned Idea, or link its public GitHub repo so drafts stay accurate."
    : undefined;

  return {
    title: title.slice(0, 180),
    description: description.slice(0, 400),
    headings,
    bodyExcerpt,
    limitedContext,
    contextNotice,
    imageCandidate,
  };
}

async function fetchPreviewImageDataUrl(
  imageCandidate: string,
  baseUrl: string
): Promise<string | null> {
  if (!imageCandidate) return null;

  let resolvedImageUrl: string;
  try {
    resolvedImageUrl = new URL(imageCandidate, baseUrl).toString();
  } catch {
    return null;
  }

  try {
    const { response } = await safeFetch(
      resolvedImageUrl,
      "image/png,image/jpeg,image/webp,image/gif;q=0.9,*/*;q=0.5"
    );
    if (!response.ok) return null;

    const rawMime = (response.headers.get("content-type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    if (!ALLOWED_IMAGE_MIME_TYPES.has(rawMime)) {
      return null;
    }

    const contentLength = Number.parseInt(
      response.headers.get("content-length") || "",
      10
    );
    if (!Number.isNaN(contentLength) && contentLength > MAX_IMAGE_BYTES) {
      return null;
    }

    const bytes = await readBoundedBytes(response, MAX_IMAGE_BYTES);
    if (bytes.byteLength === 0) return null;

    const normalizedMime = rawMime === "image/jpg" ? "image/jpeg" : rawMime;
    const base64 = Buffer.from(bytes).toString("base64");
    return `data:${normalizedMime};base64,${base64}`;
  } catch {
    // Missing or unreachable preview images should not fail URL metadata extraction.
    return null;
  }
}

export function normalizeInputUrl(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new UrlContextError(400, "Please enter a website or app URL.");
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

const JINA_TIMEOUT_MS = 8_000;
const MAX_JINA_BYTES = 128 * 1024; // 128 KB
const LOGIN_PATH_REGEX = /\/(?:login|signin|sign-in|auth|register)\b/i;
const LOGIN_TERMS_REGEX = /\b(?:password|sign in|log in|welcome back|register)\b/i;

function markdownToPlainText(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`>#~]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchRenderedSpaFallback(
  targetUrl: string
): Promise<{
  bodyExcerpt?: string;
  limitedContext: boolean;
  contextNotice?: string;
} | null> {
  try {
    const response = await fetch(`https://r.jina.ai/${targetUrl}`, {
      method: "GET",
      headers: {
        Accept: "text/plain",
        "X-Return-Format": "markdown",
        "User-Agent": USER_AGENT,
      },
      signal: AbortSignal.timeout(JINA_TIMEOUT_MS),
    });

    if (!response.ok) return null;

    const bytes = await readBoundedBytes(response, MAX_JINA_BYTES);
    const raw = new TextDecoder("utf-8", { fatal: false }).decode(bytes);

    const finalUrlMatch = /^Final URL:\s*(.+)$/im.exec(raw);
    const finalUrlRaw = finalUrlMatch?.[1]?.trim() || targetUrl;
    let finalPath = "";
    try {
      finalPath = new URL(finalUrlRaw).pathname;
    } catch {
      finalPath = "";
    }

    const contentSplit = raw.split(/^Markdown Content:\s*/im);
    const markdownBody = contentSplit.length > 1 ? contentSplit.slice(1).join("\n") : raw;
    const renderedText = markdownToPlainText(markdownBody);

    const isLoginWall =
      LOGIN_PATH_REGEX.test(finalPath) ||
      (renderedText.length < 320 && LOGIN_TERMS_REGEX.test(renderedText));

    if (isLoginWall) {
      return {
        limitedContext: true,
        contextNotice:
          "This URL redirected to a login screen, so your app's features aren't publicly visible. Upload your README.md below, record a quick voice note, or type 1–2 sentences in Cleaned Idea so drafts stay accurate.",
      };
    }

    if (renderedText.length >= 140) {
      return {
        bodyExcerpt: renderedText.slice(0, 1200),
        limitedContext: false,
        contextNotice: undefined,
      };
    }

    return null;
  } catch {
    return null;
  }
}

export async function fetchUrlContext(rawInput: string): Promise<UrlContext> {
  const normalizedUrl = normalizeInputUrl(rawInput);

  // Use the public GitHub API for repo / PR / commit / issue URLs instead of HTML chrome.
  const githubTarget = parseGitHubTargetUrl(normalizedUrl);
  if (githubTarget) {
    const context =
      githubTarget.kind === "repo"
        ? await fetchGitHubRepoContext(
            githubTarget.owner,
            githubTarget.repo,
            fetchPreviewImageDataUrl
          )
        : await fetchGitHubActivityContext(githubTarget, fetchPreviewImageDataUrl);
    if (context) {
      return context;
    }
  }

  const { response, finalUrl } = await safeFetch(
    normalizedUrl,
    "text/html,application/xhtml+xml;q=0.9,*/*;q=0.1"
  );

  if (!response.ok) {
    throw new UrlContextError(
      422,
      `The site responded with HTTP ${response.status}. Double-check that the link is public.`
    );
  }

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new UrlContextError(
      422,
      "The linked URL did not return an HTML page."
    );
  }

  const htmlBytes = await readBoundedBytes(response, MAX_HTML_BYTES);
  const html = new TextDecoder("utf-8", { fatal: false }).decode(htmlBytes);
  const metadata = extractMetadata(html, finalUrl);
  const previewImageDataUrl = await fetchPreviewImageDataUrl(
    metadata.imageCandidate,
    finalUrl
  );

  let bodyExcerpt = metadata.bodyExcerpt || undefined;
  let limitedContext = metadata.limitedContext;
  let contextNotice = metadata.contextNotice;

  if (limitedContext) {
    const rendered = await fetchRenderedSpaFallback(finalUrl);
    if (rendered) {
      if (rendered.bodyExcerpt) {
        bodyExcerpt = rendered.bodyExcerpt;
      }
      limitedContext = rendered.limitedContext;
      contextNotice = rendered.contextNotice;
    }
  }

  return {
    url: finalUrl,
    title: metadata.title,
    description: metadata.description,
    headings: metadata.headings,
    bodyExcerpt,
    limitedContext,
    contextNotice,
    previewImageDataUrl,
  };
}
