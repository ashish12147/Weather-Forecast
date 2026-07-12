import type { StorageAdapter } from "../storage";

/**
 * Supabase persistence (placeholder).
 *
 * The app is architected for this swap: all reads/writes flow through
 * StorageAdapter (src/lib/storage.ts) and every domain object is plain JSON.
 *
 * Planned schema:
 *
 *   create table audits (
 *     id text primary key,
 *     user_id uuid references auth.users not null,
 *     created_at timestamptz not null default now(),
 *     updated_at timestamptz not null default now(),
 *     is_demo boolean not null default false,
 *     input jsonb not null,      -- AuditInput
 *     agency jsonb not null,     -- AgencyInfo
 *     result jsonb not null      -- AuditResult
 *   );
 *   create table prompt_packs (
 *     id text primary key,
 *     user_id uuid references auth.users not null,
 *     audit_id text references audits,
 *     created_at timestamptz not null default now(),
 *     data jsonb not null        -- PromptPack
 *   );
 *   create table settings (
 *     user_id uuid primary key references auth.users,
 *     data jsonb not null        -- AppSettings
 *   );
 *   -- Enable RLS on all three; policy: user_id = auth.uid().
 *
 * Implementation steps:
 *  1. `npm install @supabase/supabase-js`, set NEXT_PUBLIC_SUPABASE_URL and
 *     NEXT_PUBLIC_SUPABASE_ANON_KEY.
 *  2. Implement the adapter methods below with supabase-js queries (the
 *     interface is synchronous-shaped for localStorage; loosen it to async
 *     and update the store provider, which already isolates all callers).
 *  3. Swap `localStorageAdapter` for `supabaseAdapter` in
 *     src/components/store-provider.tsx.
 */
export const supabaseAdapter: StorageAdapter = {
  load() {
    throw new Error("Supabase adapter not implemented — see the notes in this file.");
  },
  save() {
    throw new Error("Supabase adapter not implemented — see the notes in this file.");
  },
  clear() {
    throw new Error("Supabase adapter not implemented — see the notes in this file.");
  },
};
