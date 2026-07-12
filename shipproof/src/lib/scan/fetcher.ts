/**
 * Safe, bounded HTTP client for the scanner.
 *
 * Every outbound request the scanner makes goes through here so the same
 * limits apply everywhere: a real timeout, a response-size cap (so a huge
 * asset can't exhaust memory), a descriptive User-Agent, and passive methods
 * only (GET/HEAD). Corporate-proxy and custom-CA setups work automatically
 * via the standard HTTPS_PROXY / NODE_EXTRA_CA_CERTS environment variables
 * that Node's fetch already honors when configured on the server process.
 */

export const USER_AGENT =
  "ShipProof-LaunchAudit/1.0 (+https://shipproof.app; defensive QA scanner; respects robots)";

export interface FetchOptions {
  method?: "GET" | "HEAD";
  timeoutMs?: number;
  maxBytes?: number;
  headers?: Record<string, string>;
  redirect?: "follow" | "manual";
}

export interface FetchResult {
  ok: boolean;
  status: number;
  finalUrl: string;
  redirected: boolean;
  headers: Headers;
  body: string;
  bytes: number;
  truncated: boolean;
  contentType: string;
  error?: string;
  elapsedMs: number;
}

const DEFAULT_TIMEOUT = 12000;
const DEFAULT_MAX_BYTES = 3_000_000; // 3 MB is plenty for HTML/JS inspection

export async function safeFetch(
  url: string,
  opts: FetchOptions = {}
): Promise<FetchResult> {
  const {
    method = "GET",
    timeoutMs = DEFAULT_TIMEOUT,
    maxBytes = DEFAULT_MAX_BYTES,
    headers = {},
    redirect = "follow",
  } = opts;

  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const empty = (error: string): FetchResult => ({
    ok: false,
    status: 0,
    finalUrl: url,
    redirected: false,
    headers: new Headers(),
    body: "",
    bytes: 0,
    truncated: false,
    contentType: "",
    error,
    elapsedMs: Date.now() - started,
  });

  try {
    const res = await fetch(url, {
      method,
      redirect,
      signal: controller.signal,
      headers: { "user-agent": USER_AGENT, accept: "*/*", ...headers },
    });

    let body = "";
    let bytes = 0;
    let truncated = false;

    if (method === "GET" && res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const chunks: string[] = [];
      // Read up to maxBytes, then stop and mark truncated.
      // eslint-disable-next-line no-constant-condition
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > maxBytes) {
          truncated = true;
          try {
            await reader.cancel();
          } catch {
            /* ignore */
          }
          break;
        }
        chunks.push(decoder.decode(value, { stream: true }));
      }
      body = chunks.join("");
    }

    return {
      ok: res.ok,
      status: res.status,
      finalUrl: res.url || url,
      redirected: res.redirected,
      headers: res.headers,
      body,
      bytes,
      truncated,
      contentType: res.headers.get("content-type") ?? "",
      elapsedMs: Date.now() - started,
    };
  } catch (err) {
    const e = err as Error;
    if (e.name === "AbortError")
      return empty(`Request timed out after ${timeoutMs}ms.`);
    return empty(e.message || "Network request failed.");
  } finally {
    clearTimeout(timer);
  }
}

/** Resolve a possibly-relative href against a base, returning null if invalid. */
export function resolveUrl(href: string, base: string): string | null {
  try {
    return new URL(href, base).toString();
  } catch {
    return null;
  }
}
