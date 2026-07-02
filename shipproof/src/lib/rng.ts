/**
 * Deterministic seeded RNG used by the simulated detector.
 *
 * ShipProof's demo engine has no code access, so "detection" of AI-code risk
 * patterns is simulated: given the same audit inputs it must always produce
 * the same findings. A string seed derived from the inputs feeds mulberry32.
 * When real scanners are wired in (Playwright, Semgrep, Lighthouse — see
 * src/lib/integrations) this module goes away.
 */

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed: string): () => number {
  let a = hashString(seed);
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
