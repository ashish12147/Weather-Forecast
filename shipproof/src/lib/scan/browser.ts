import fs from "node:fs";
import type { Browser } from "playwright-core";
import type { Collector } from "./collector";
import { USER_AGENT } from "./fetcher";

/**
 * Real-browser checks via Playwright + Chromium.
 *
 * These are the findings you can only get by actually rendering the page:
 * runtime console errors, failed network requests, horizontal overflow on a
 * phone viewport, tap targets that are too small, broken images, and
 * interactive elements built as non-focusable <div>s.
 *
 * Auto-skips cleanly when no Chromium binary is available (returns
 * available:false with a note) so the scan still completes without it.
 */

function resolveChromium(): string | undefined {
  const explicit =
    process.env.SHIPPROOF_CHROMIUM_PATH || process.env.PLAYWRIGHT_CHROMIUM_PATH;
  if (explicit && fs.existsSync(explicit)) return explicit;

  const candidates = [
    "/opt/pw-browsers/chromium/chrome-linux/chrome",
    "/opt/pw-browsers/chromium",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
  ];
  for (const c of candidates) {
    try {
      if (fs.existsSync(c)) {
        const stat = fs.statSync(c);
        if (stat.isFile()) return c;
        if (stat.isDirectory()) {
          const inner = `${c}/chrome-linux/chrome`;
          if (fs.existsSync(inner)) return inner;
        }
      }
    } catch {
      /* ignore */
    }
  }

  // Search PLAYWRIGHT_BROWSERS_PATH for a chromium build.
  const base = process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (base && fs.existsSync(base)) {
    try {
      for (const dir of fs.readdirSync(base)) {
        if (dir.startsWith("chromium")) {
          const p = `${base}/${dir}/chrome-linux/chrome`;
          if (fs.existsSync(p)) return p;
        }
      }
    } catch {
      /* ignore */
    }
  }
  return undefined;
}

export interface BrowserOutcome {
  available: boolean;
  note?: string;
}

export async function analyzeWithBrowser(
  url: string,
  collector: Collector
): Promise<BrowserOutcome> {
  const executablePath = resolveChromium();
  if (!executablePath) {
    return {
      available: false,
      note: "Browser checks skipped: no Chromium binary found. Install one with `npx playwright install chromium` or set SHIPPROOF_CHROMIUM_PATH.",
    };
  }

  let chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    return { available: false, note: "Browser checks skipped: playwright-core not available." };
  }

  let browser: Browser | undefined;
  try {
    browser = await chromium.launch({
      executablePath,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });
  } catch (e) {
    return {
      available: false,
      note: `Browser checks skipped: Chromium failed to launch (${(e as Error).message}).`,
    };
  }

  try {
    // ── Mobile render (375px): overflow, tap targets, console, requests ─
    const context = await browser.newContext({
      viewport: { width: 375, height: 812 },
      userAgent: USER_AGENT,
      deviceScaleFactor: 2,
      isMobile: true,
    });
    const page = await context.newPage();

    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const text = m.text();
      // Resource-load 404s and asset failures are network problems captured
      // by the failed-request and broken-image checks — not JS errors.
      if (/Failed to load resource|net::ERR_|favicon/i.test(text)) return;
      consoleErrors.push(text.slice(0, 200));
    });
    page.on("pageerror", (e) => consoleErrors.push(e.message.slice(0, 200)));
    page.on("requestfailed", (req) => {
      const f = req.failure();
      failedRequests.push(`${req.method()} ${req.url().slice(0, 120)} (${f?.errorText ?? "failed"})`);
    });
    page.on("response", (res) => {
      if (res.status() >= 500) failedRequests.push(`${res.status()} ${res.url().slice(0, 120)}`);
    });

    let loaded = true;
    try {
      await page.goto(url, { waitUntil: "networkidle", timeout: 20000 });
    } catch {
      try {
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });
      } catch {
        loaded = false;
      }
    }
    if (!loaded) {
      return { available: true, note: "Browser reached the page but it did not finish loading in time." };
    }
    await page.waitForTimeout(700);

    // Horizontal overflow
    const overflow = await page.evaluate(() => {
      const d = document.documentElement;
      return d.scrollWidth - d.clientWidth;
    });
    if (overflow > 4) {
      collector.confirm(
        "mobile-layout-overflow",
        "browser",
        "Mobile overflow",
        `The page overflows horizontally by ${overflow}px at 375px width, forcing sideways scrolling on phones.`
      );
    } else {
      collector.clear(
        "mobile-layout-overflow",
        "browser",
        "Mobile overflow",
        "No horizontal overflow at 375px width."
      );
    }

    // Small tap targets
    const tapInfo = await page.evaluate(() => {
      const interactive = Array.from(
        document.querySelectorAll('a, button, [role="button"], input, select, textarea')
      );
      let small = 0;
      let total = 0;
      for (const el of interactive) {
        const r = (el as HTMLElement).getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue; // hidden
        total++;
        if (r.width < 40 || r.height < 40) small++;
      }
      return { small, total };
    });
    if (tapInfo.total > 0 && tapInfo.small / tapInfo.total > 0.25 && tapInfo.small >= 3) {
      collector.confirm(
        "small-touch-targets",
        "browser",
        "Tap targets",
        `${tapInfo.small} of ${tapInfo.total} visible interactive elements are under 40px on mobile — hard to tap accurately.`
      );
    } else if (tapInfo.total > 0) {
      collector.clear(
        "small-touch-targets",
        "browser",
        "Tap targets",
        `Interactive elements meet touch-size guidance (${tapInfo.small}/${tapInfo.total} under 40px).`
      );
    }

    // Broken images
    const brokenImgs = await page.evaluate(() => {
      const imgs = Array.from(document.images);
      return imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).length;
    });
    if (brokenImgs > 0) {
      collector.confirm(
        "broken-images",
        "browser",
        "Broken images",
        `${brokenImgs} image(s) failed to load (natural size 0).`
      );
    }

    // Clickable non-semantic elements (keyboard trap risk)
    const clickableDivs = await page.evaluate(() => {
      const divs = Array.from(document.querySelectorAll("div[onclick], span[onclick]"));
      const withHandlerCursor = Array.from(document.querySelectorAll("div, span")).filter((el) => {
        const cs = getComputedStyle(el as HTMLElement);
        return cs.cursor === "pointer" && (el as HTMLElement).getAttribute("role") !== "button" && (el as HTMLElement).tabIndex < 0;
      });
      return divs.length + Math.min(withHandlerCursor.length, 20);
    });
    if (clickableDivs >= 3) {
      collector.confirm(
        "keyboard-navigation-gaps",
        "browser",
        "Keyboard access",
        `${clickableDivs} clickable <div>/<span> element(s) are not keyboard-focusable, so keyboard-only users can't reach them.`
      );
    }

    // Console errors / failed requests
    if (consoleErrors.length > 0) {
      collector.confirm(
        "hallucinated-references",
        "browser",
        "Console errors",
        `The page logs ${consoleErrors.length} runtime error(s) on load, e.g. "${consoleErrors[0]}".`
      );
    } else {
      collector.clear(
        "hallucinated-references",
        "browser",
        "Console errors",
        "No runtime console errors on load."
      );
    }
    if (failedRequests.length > 0) {
      collector.confirm(
        "missing-error-states",
        "browser",
        "Failed requests",
        `${failedRequests.length} network request(s) failed or 5xx'd on load, e.g. "${failedRequests[0]}". Verify these surface a user-facing error state.`
      );
    }

    await context.close();
    return { available: true };
  } catch (e) {
    return { available: true, note: `Browser checks partially failed: ${(e as Error).message}` };
  } finally {
    await browser.close().catch(() => {});
  }
}
