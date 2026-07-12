import { promises as dns } from "node:dns";
import net from "node:net";

/**
 * URL validation and SSRF protection.
 *
 * ShipProof only audits apps the user owns or has permission to test, and it
 * only performs passive requests. This guard is the safety boundary: it
 * rejects non-HTTP(S) schemes and, unless explicitly allowed, refuses to
 * resolve to private, loopback, link-local, or cloud-metadata addresses —
 * the classic SSRF targets — so the scanner can never be pointed at internal
 * infrastructure.
 *
 * `SHIPPROOF_ALLOW_PRIVATE=1` re-enables loopback/private ranges for the
 * legitimate local-dev case (auditing http://localhost:3000). Cloud metadata
 * IPs (169.254.169.254 and the like) are blocked regardless.
 */

export interface GuardResult {
  ok: boolean;
  url?: URL;
  reason?: string;
  ip?: string;
}

const METADATA_IPS = new Set([
  "169.254.169.254", // AWS/GCP/Azure/DO metadata
  "100.100.100.200", // Alibaba metadata
  "fd00:ec2::254",
]);

function ipIsPrivate(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    if (a === 10) return true;
    if (a === 127) return true; // loopback
    if (a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    return false;
  }
  const lower = ip.toLowerCase();
  if (lower === "::1" || lower === "::") return true; // loopback
  if (lower.startsWith("fc") || lower.startsWith("fd")) return true; // ULA
  if (lower.startsWith("fe80")) return true; // link-local
  if (lower.startsWith("::ffff:")) return ipIsPrivate(lower.slice(7)); // v4-mapped
  return false;
}

export async function guardUrl(raw: string): Promise<GuardResult> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, reason: "That doesn't look like a valid URL." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return { ok: false, reason: `Only http and https URLs can be scanned (got ${url.protocol}).` };
  }

  const allowPrivate = process.env.SHIPPROOF_ALLOW_PRIVATE === "1";
  const host = url.hostname;

  // Resolve the host to guard against DNS-rebinding to internal ranges.
  let ip = host;
  if (!net.isIP(host)) {
    try {
      const { address } = await dns.lookup(host);
      ip = address;
    } catch {
      return { ok: false, reason: `Could not resolve host "${host}".` };
    }
  }

  if (METADATA_IPS.has(ip.toLowerCase())) {
    return { ok: false, reason: "Refusing to scan a cloud metadata endpoint." };
  }

  if (ipIsPrivate(ip) && !allowPrivate) {
    return {
      ok: false,
      reason:
        `"${host}" resolves to a private/loopback address (${ip}). ` +
        "For safety, ShipProof won't scan internal hosts by default. To audit a " +
        "local dev server, set SHIPPROOF_ALLOW_PRIVATE=1.",
      ip,
    };
  }

  return { ok: true, url, ip };
}
