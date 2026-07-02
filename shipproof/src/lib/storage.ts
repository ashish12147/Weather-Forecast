import { buildDemoAudits } from "./demo-data";
import type { ShipProofData } from "./types";

/**
 * Persistence layer.
 *
 * ShipProof runs entirely client-side in demo mode, persisting to
 * localStorage. The adapter interface below is the seam for Supabase: keep
 * the method signatures, implement them against Postgres tables
 * (audits, prompt_packs, settings), and swap the adapter in the store
 * provider. See src/lib/integrations/supabase.ts for the schema sketch.
 */

export const STORAGE_KEY = "shipproof.v1";
export const DATA_VERSION = 1;

export interface StorageAdapter {
  load(): ShipProofData | null;
  save(data: ShipProofData): void;
  clear(): void;
}

export function defaultData(): ShipProofData {
  return {
    version: DATA_VERSION,
    audits: buildDemoAudits(),
    promptPacks: [],
    settings: { agencyName: "", reviewerName: "" },
  };
}

export const localStorageAdapter: StorageAdapter = {
  load() {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as ShipProofData;
      if (parsed.version !== DATA_VERSION) return null; // future: migrate
      return parsed;
    } catch {
      return null;
    }
  },
  save(data) {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Quota exceeded or private mode — demo persistence is best-effort.
    }
  },
  clear() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(STORAGE_KEY);
  },
};
