"use client";

import * as React from "react";
import { defaultData, localStorageAdapter } from "@/lib/storage";
import type {
  AgencyInfo,
  AppSettings,
  Audit,
  PromptPack,
  ShipProofData,
} from "@/lib/types";

/**
 * Client-side store with localStorage persistence.
 *
 * All state mutations flow through this provider so swapping the persistence
 * adapter (localStorage → Supabase) touches exactly one file. Demo data is
 * seeded on first load and can be re-seeded from Settings.
 */

interface StoreContextValue {
  ready: boolean;
  audits: Audit[];
  promptPacks: PromptPack[];
  settings: AppSettings;
  addAudit: (audit: Audit) => void;
  updateAudit: (id: string, patch: (a: Audit) => Audit) => void;
  deleteAudit: (id: string) => void;
  addPromptPack: (pack: PromptPack) => void;
  deletePromptPack: (id: string) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  updateAgency: (auditId: string, agency: AgencyInfo) => void;
  setIssueVisibility: (auditId: string, issueId: string, visible: boolean) => void;
  resetDemoData: () => void;
}

const StoreContext = React.createContext<StoreContextValue | null>(null);

export function useStore() {
  const ctx = React.useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = React.useState<ShipProofData | null>(null);

  // Load once on the client; seed demo data on first run.
  React.useEffect(() => {
    const loaded = localStorageAdapter.load() ?? defaultData();
    setData(loaded);
  }, []);

  // Persist on every change after the initial load.
  React.useEffect(() => {
    if (data) localStorageAdapter.save(data);
  }, [data]);

  const mutate = React.useCallback(
    (fn: (d: ShipProofData) => ShipProofData) => {
      setData((prev) => (prev ? fn(prev) : prev));
    },
    []
  );

  const value = React.useMemo<StoreContextValue>(
    () => ({
      ready: data !== null,
      audits: data?.audits ?? [],
      promptPacks: data?.promptPacks ?? [],
      settings: data?.settings ?? { agencyName: "", reviewerName: "" },
      addAudit: (audit) =>
        mutate((d) => ({ ...d, audits: [audit, ...d.audits] })),
      updateAudit: (id, patch) =>
        mutate((d) => ({
          ...d,
          audits: d.audits.map((a) =>
            a.id === id
              ? { ...patch(a), updatedAt: new Date().toISOString() }
              : a
          ),
        })),
      deleteAudit: (id) =>
        mutate((d) => ({
          ...d,
          audits: d.audits.filter((a) => a.id !== id),
          promptPacks: d.promptPacks.filter((p) => p.auditId !== id),
        })),
      addPromptPack: (pack) =>
        mutate((d) => ({ ...d, promptPacks: [pack, ...d.promptPacks] })),
      deletePromptPack: (id) =>
        mutate((d) => ({
          ...d,
          promptPacks: d.promptPacks.filter((p) => p.id !== id),
        })),
      updateSettings: (patch) =>
        mutate((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      updateAgency: (auditId, agency) =>
        mutate((d) => ({
          ...d,
          audits: d.audits.map((a) =>
            a.id === auditId
              ? { ...a, agency, updatedAt: new Date().toISOString() }
              : a
          ),
        })),
      setIssueVisibility: (auditId, issueId, visible) =>
        mutate((d) => ({
          ...d,
          audits: d.audits.map((a) =>
            a.id === auditId
              ? {
                  ...a,
                  updatedAt: new Date().toISOString(),
                  result: {
                    ...a.result,
                    issues: a.result.issues.map((i) =>
                      i.id === issueId ? { ...i, clientVisible: visible } : i
                    ),
                  },
                }
              : a
          ),
        })),
      resetDemoData: () => {
        localStorageAdapter.clear();
        setData(defaultData());
      },
    }),
    [data, mutate]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
