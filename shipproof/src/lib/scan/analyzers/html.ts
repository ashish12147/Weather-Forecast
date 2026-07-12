import * as cheerio from "cheerio";
import type { Collector } from "../collector";
import { resolveUrl } from "../fetcher";

export interface HtmlExtract {
  title: string;
  scriptSrcs: string[];
  inlineScripts: string[];
  sameOriginLinks: string[];
  ogImage?: string;
  hasViewport: boolean;
}

const TEMPLATE_DEFAULTS = [
  "create next app",
  "create-next-app",
  "vite + react",
  "vite app",
  "react app",
  "my app",
  "document title",
  "untitled",
  "webflow html website template",
  "framer",
];

const PLACEHOLDER_TEXT = [
  "lorem ipsum",
  "dolor sit amet",
  "your text here",
  "placeholder text",
  "coming soon",
  "under construction",
  "todo",
  "tbd",
  "insert text",
  "sample text",
  "replace this",
];

const DEMO_DATA_HINTS = [
  "john doe",
  "jane doe",
  "test@test.com",
  "test@example.com",
  "example@example.com",
  "acme corp",
  "acme inc",
  "lorem company",
];

/**
 * Parses the live HTML and emits SEO, accessibility, mobile, and
 * AI-code-pattern findings from what's actually in the markup.
 */
export function analyzeHtml(
  html: string,
  baseUrl: string,
  collector: Collector
): HtmlExtract {
  const $ = cheerio.load(html);
  const origin = new URL(baseUrl).origin;
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const bodyLower = bodyText.toLowerCase();

  // ── SEO: title, description, canonical ──────────────────────────────
  const title = ($("title").first().text() || "").trim();
  const description = ($('meta[name="description"]').attr("content") || "").trim();
  const canonical = ($('link[rel="canonical"]').attr("href") || "").trim();
  const metaRobots = ($('meta[name="robots"]').attr("content") || "").toLowerCase();

  const titleBad =
    !title || TEMPLATE_DEFAULTS.some((t) => title.toLowerCase().includes(t));
  const canonicalBad =
    canonical && /localhost|127\.0\.0\.1|:3000|\.vercel\.app|\.netlify\.app/i.test(canonical);
  if (titleBad || !description || canonicalBad) {
    const parts: string[] = [];
    if (!title) parts.push("no <title>");
    else if (titleBad) parts.push(`template-default title "${title}"`);
    if (!description) parts.push("no meta description");
    if (canonicalBad) parts.push(`canonical points at a non-production URL (${canonical})`);
    collector.confirm(
      "broken-metadata",
      "html",
      "Page metadata",
      `Metadata problems: ${parts.join("; ")}.`
    );
  } else {
    collector.clear(
      "broken-metadata",
      "html",
      "Page metadata",
      `Title "${title}" and a meta description are set${canonical ? " with a canonical URL" : ""}.`
    );
  }

  // ── SEO: social cards ───────────────────────────────────────────────
  const ogTitle = $('meta[property="og:title"]').attr("content");
  const ogImage = $('meta[property="og:image"]').attr("content");
  const twitterCard = $('meta[name="twitter:card"]').attr("content");
  if (!ogTitle || !ogImage) {
    const miss = [!ogTitle && "og:title", !ogImage && "og:image", !twitterCard && "twitter:card"]
      .filter(Boolean)
      .join(", ");
    collector.confirm(
      "missing-social-cards",
      "html",
      "Social share cards",
      `Open Graph / Twitter card tags are incomplete (missing ${miss}), so shared links render without a preview.`
    );
  } else {
    collector.clear(
      "missing-social-cards",
      "html",
      "Social share cards",
      "Open Graph title and image are present."
    );
  }

  // ── Mobile: viewport meta ───────────────────────────────────────────
  const viewport = $('meta[name="viewport"]').attr("content");
  const hasViewport = !!viewport && /width\s*=\s*device-width/i.test(viewport);
  if (!hasViewport) {
    collector.confirm(
      "no-viewport-meta",
      "html",
      "Mobile viewport",
      viewport
        ? `The viewport meta tag doesn't set width=device-width ("${viewport}"), so the layout won't adapt to phones.`
        : "No responsive viewport meta tag, so mobile browsers render the page at desktop width and zoom out."
    );
  } else {
    collector.clear(
      "no-viewport-meta",
      "html",
      "Mobile viewport",
      "A responsive viewport meta tag is present."
    );
  }

  // ── Accessibility: html lang ────────────────────────────────────────
  const lang = $("html").attr("lang");
  if (!lang) {
    collector.confirm(
      "missing-html-lang",
      "html",
      "Document language",
      "The <html> element has no lang attribute, so screen readers can't pick the right pronunciation rules."
    );
  } else {
    collector.clear("missing-html-lang", "html", "Document language", `Document language is "${lang}".`);
  }

  // ── Accessibility: image alt text ───────────────────────────────────
  const imgs = $("img").toArray();
  const contentImgs = imgs.filter((el) => {
    const $el = $(el);
    return !$el.attr("role") && $el.attr("aria-hidden") !== "true";
  });
  const noAlt = contentImgs.filter((el) => $(el).attr("alt") === undefined);
  if (contentImgs.length > 0 && noAlt.length > 0) {
    collector.confirm(
      "images-missing-alt",
      "html",
      "Image alt text",
      `${noAlt.length} of ${contentImgs.length} content image${contentImgs.length === 1 ? "" : "s"} have no alt attribute, so they're invisible to screen readers.`
    );
  } else if (contentImgs.length > 0) {
    collector.clear("images-missing-alt", "html", "Image alt text", "All content images have alt attributes.");
  }

  // ── Accessibility / forms: input labels ─────────────────────────────
  const inputs = $("input, textarea, select")
    .toArray()
    .filter((el) => {
      const type = ($(el).attr("type") || "").toLowerCase();
      return !["hidden", "submit", "button", "reset", "image"].includes(type);
    });
  if (inputs.length > 0) {
    const unlabeled = inputs.filter((el) => {
      const $el = $(el);
      const id = $el.attr("id");
      const hasFor = id ? $(`label[for="${id}"]`).length > 0 : false;
      const wrapped = $el.closest("label").length > 0;
      const aria = $el.attr("aria-label") || $el.attr("aria-labelledby") || $el.attr("title");
      return !hasFor && !wrapped && !aria;
    });
    if (unlabeled.length > 0) {
      collector.confirm(
        "missing-form-labels",
        "html",
        "Form labels",
        `${unlabeled.length} of ${inputs.length} form field${inputs.length === 1 ? "" : "s"} have no associated <label>, aria-label, or title — placeholder-only fields are invisible to assistive tech.`
      );
    } else {
      collector.clear("missing-form-labels", "html", "Form labels", "All form fields have accessible labels.");
    }
  }

  // ── AI-code patterns: placeholder / demo content in production ───────
  const foundPlaceholder = PLACEHOLDER_TEXT.filter((p) => bodyLower.includes(p));
  if (foundPlaceholder.length > 0) {
    collector.confirm(
      "placeholder-logic",
      "html",
      "Placeholder content",
      `Placeholder text is still rendered on the live page: "${foundPlaceholder.slice(0, 3).join('", "')}".`
    );
  }
  const foundDemo = DEMO_DATA_HINTS.filter((d) => bodyLower.includes(d));
  if (foundDemo.length > 0) {
    collector.confirm(
      "demo-data-in-production",
      "html",
      "Demo data",
      `The live page shows sample/demo data: "${foundDemo.slice(0, 3).join('", "')}".`
    );
  }

  // ── Collect assets and links for downstream analyzers ───────────────
  const scriptSrcs: string[] = [];
  $("script[src]").each((_, el) => {
    const src = resolveUrl($(el).attr("src") || "", baseUrl);
    if (src) scriptSrcs.push(src);
  });
  const inlineScripts: string[] = [];
  $("script:not([src])").each((_, el) => {
    const code = $(el).html();
    if (code && code.trim()) inlineScripts.push(code);
  });

  const sameOriginLinks = new Set<string>();
  $("a[href]").each((_, el) => {
    const abs = resolveUrl($(el).attr("href") || "", baseUrl);
    if (!abs) return;
    try {
      const u = new URL(abs);
      if (u.origin === origin && !u.hash) {
        u.hash = "";
        sameOriginLinks.add(u.toString());
      }
    } catch {
      /* ignore */
    }
  });

  return {
    title,
    scriptSrcs,
    inlineScripts,
    sameOriginLinks: [...sameOriginLinks],
    ogImage: ogImage ? resolveUrl(ogImage, baseUrl) ?? undefined : undefined,
    hasViewport,
  };
}
