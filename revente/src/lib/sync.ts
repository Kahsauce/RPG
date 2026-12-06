import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AnyRecord } from './types';

/**
 * Synchro optionnelle entre les deux téléphones via une table Supabase `records`.
 * Les deux personnes utilisent le même « code du duo » (group_id).
 */
export interface SyncConfig {
  url: string;
  key: string;
  group: string;
}

const CFG_KEY = 'revente-duo:sync';

export function getSyncConfig(): SyncConfig | null {
  const saved = JSON.parse(localStorage.getItem(CFG_KEY) ?? '{}') as Partial<SyncConfig>;
  const url = saved.url || import.meta.env.VITE_SUPABASE_URL;
  const key = saved.key || import.meta.env.VITE_SUPABASE_ANON_KEY;
  const group = saved.group?.trim();
  return url && key && group ? { url, key, group } : null;
}

export function getSavedSyncFields(): Partial<SyncConfig> {
  return JSON.parse(localStorage.getItem(CFG_KEY) ?? '{}');
}

export function setSyncConfig(cfg: Partial<SyncConfig>) {
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
}

export const hasBuiltInServer = () => Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);

const clients = new Map<string, SupabaseClient>();
function client(cfg: SyncConfig) {
  const k = cfg.url + cfg.key;
  if (!clients.has(k)) clients.set(k, createClient(cfg.url, cfg.key, { auth: { persistSession: false } }));
  return clients.get(k)!;
}

interface Row {
  group_id: string;
  id: string;
  kind: string;
  data: AnyRecord;
  updated_at: number;
}

export async function pushRecords(cfg: SyncConfig, records: AnyRecord[]) {
  const rows: Row[] = records.map((r) => ({ group_id: cfg.group, id: r.id, kind: r.kind, data: r, updated_at: r.updatedAt }));
  const { error } = await client(cfg).from('records').upsert(rows, { onConflict: 'group_id,id' });
  if (error) throw new Error(error.message);
}

export async function pullAll(cfg: SyncConfig): Promise<AnyRecord[]> {
  const out: AnyRecord[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await client(cfg)
      .from('records')
      .select('data')
      .eq('group_id', cfg.group)
      .range(from, from + page - 1);
    if (error) throw new Error(error.message);
    out.push(...(data as { data: AnyRecord }[]).map((r) => r.data));
    if (!data || data.length < page) return out;
  }
}

/** Envoie une photo dans le stockage Supabase (bucket public « photos ») et renvoie son URL. */
export async function uploadPhoto(cfg: SyncConfig, path: string, blob: Blob): Promise<string> {
  const sb = client(cfg);
  const { error } = await sb.storage.from('photos').upload(`${cfg.group}/${path}`, blob, {
    contentType: blob.type || 'image/jpeg',
    upsert: true,
  });
  if (error) throw new Error('Photo : ' + error.message);
  return sb.storage.from('photos').getPublicUrl(`${cfg.group}/${path}`).data.publicUrl;
}

export function subscribe(cfg: SyncConfig, onRecord: (r: AnyRecord) => void): () => void {
  const sb = client(cfg);
  const channel = sb
    .channel('records-' + cfg.group)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'records', filter: `group_id=eq.${cfg.group}` },
      (payload) => {
        const row = payload.new as Partial<Row>;
        if (row?.data) onRecord(row.data);
      },
    )
    .subscribe();
  return () => {
    sb.removeChannel(channel);
  };
}
