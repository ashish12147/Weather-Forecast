import type { Collector } from "../collector";
import { safeFetch } from "../fetcher";

const MAX_LINKS = 25;

/**
 * Same-origin dead-link check. Requests a bounded set of the internal links
 * found on the page and reports any that 404 or error — the "our own header
 * links to a page we never built" problem. Bounded and polite: at most 25
 * links, HEAD-with-GET-fallback, on the user's own origin only.
 */
export async function analyzeLinks(links: string[], collector: Collector) {
  const sample = links.slice(0, MAX_LINKS);
  if (sample.length === 0) return;

  const broken: { url: string; status: number }[] = [];
  await Promise.all(
    sample.map(async (url) => {
      let res = await safeFetch(url, { method: "HEAD", timeoutMs: 8000 });
      // Some servers don't implement HEAD; retry with GET on 405/501.
      if (res.status === 405 || res.status === 501 || res.status === 0) {
        res = await safeFetch(url, { method: "GET", timeoutMs: 8000, maxBytes: 100_000 });
      }
      if (res.status >= 400) broken.push({ url, status: res.status });
    })
  );

  if (broken.length > 0) {
    const list = broken
      .slice(0, 5)
      .map((b) => `${new URL(b.url).pathname} (${b.status})`)
      .join(", ");
    collector.confirm(
      "dead-routes",
      "links",
      "Internal links",
      `${broken.length} of ${sample.length} internal link(s) checked are broken: ${list}.`
    );
  } else {
    collector.clear(
      "dead-routes",
      "links",
      "Internal links",
      `All ${sample.length} internal link(s) checked resolve successfully.`
    );
  }
}
