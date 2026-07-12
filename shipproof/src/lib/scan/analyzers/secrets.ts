/**
 * Exposed-secret and client-side-AI detection.
 *
 * DEFENSIVE by construction: it reports that a secret-shaped value exists and
 * what class it is, but never echoes the full value (only a short, prefix-only
 * fingerprint) and never transmits it anywhere. It scans the page's own inline
 * scripts and a bounded sample of its same-origin JS bundles — code that is
 * already shipped to every visitor's browser.
 */

interface SecretPattern {
  name: string;
  re: RegExp;
  /** Firebase/Stripe-publishable style values are public by design. */
  benign?: boolean;
}

const PATTERNS: SecretPattern[] = [
  { name: "OpenAI API key", re: /sk-(?:proj-)?[A-Za-z0-9_-]{20,}/g },
  { name: "Anthropic API key", re: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  { name: "AWS access key id", re: /AKIA[0-9A-Z]{16}/g },
  { name: "Google API key", re: /AIza[0-9A-Za-z_-]{35}/g },
  { name: "Stripe secret key", re: /sk_live_[0-9a-zA-Z]{16,}/g },
  { name: "GitHub token", re: /gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,}/g },
  { name: "Slack token", re: /xox[baprs]-[A-Za-z0-9-]{10,}/g },
  { name: "Private key block", re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g },
  { name: "Twilio account SID", re: /AC[0-9a-fA-F]{32}/g },
  { name: "SendGrid API key", re: /SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}/g },
];

const PROVIDER_HOSTS = [
  "api.openai.com",
  "api.anthropic.com",
  "generativelanguage.googleapis.com",
  "api.cohere.ai",
  "api.mistral.ai",
];

export interface SecretHit {
  name: string;
  fingerprint: string; // redacted
  where: string;
}

function fingerprint(match: string): string {
  const head = match.slice(0, 7);
  return `${head}… (${match.length} chars)`;
}

/** Scan one blob of code; returns redacted hits. */
export function scanCodeForSecrets(code: string, where: string): SecretHit[] {
  const hits: SecretHit[] = [];
  for (const p of PATTERNS) {
    p.re.lastIndex = 0;
    const m = p.re.exec(code);
    if (m) hits.push({ name: p.name, fingerprint: fingerprint(m[0]), where });
  }
  return hits;
}

export function findProviderHosts(code: string): string[] {
  return PROVIDER_HOSTS.filter((host) => code.includes(host));
}
