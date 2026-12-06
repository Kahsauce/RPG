import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { AnyRecord } from './types';

/**
 * Synchro entre les deux téléphones via une table Supabase `records`.
 * Pas de mot de passe : le « code du duo » est envoyé dans l'en-tête x-duo-code
 * et les règles de la base (supabase.sql) ne donnent accès qu'aux lignes de ce code.
 */
export interface SyncConfig {
  url: string;
  key: string;
  group: string;
}

/** Projet Supabase du duo. La clé « publishable » est faite pour être dans l'app. */
const DEFAULT_URL = import.meta.env.VITE_SUPABASE_URL || 'https://yteqtizlxqbyfunbtznr.supabase.co';
const DEFAULT_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Uzcbvq1KUMLQ7kISK5moQQ_D6jIgO2D';

export const MIN_CODE_LENGTH = 8;
const CFG_KEY = 'revente-duo:sync';

export function getSyncConfig(): SyncConfig | null {
  const saved = getSavedSyncFields();
  const url = saved.url || DEFAULT_URL;
  const key = saved.key || DEFAULT_KEY;
  const group = saved.group?.trim();
  return url && key && group && group.length >= MIN_CODE_LENGTH ? { url, key, group } : null;
}

export function getSavedSyncFields(): Partial<SyncConfig> {
  try {
    return JSON.parse(localStorage.getItem(CFG_KEY) ?? '{}');
  } catch {
    return {};
  }
}

export function setSyncConfig(cfg: Partial<SyncConfig>) {
  localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
}

export const hasBuiltInServer = () => Boolean(DEFAULT_URL && DEFAULT_KEY);

const clients = new Map<string, SupabaseClient>();
function client(cfg: SyncConfig) {
  const k = [cfg.url, cfg.key, cfg.group].join('|');
  if (!clients.has(k))
    clients.set(
      k,
      createClient(cfg.url, cfg.key, {
        auth: { persistSession: false },
        global: { headers: { 'x-duo-code': cfg.group } },
      }),
    );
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

/** Envoie une photo dans le stockage Supabase (bucket « photos ») et renvoie son URL. */
export async function uploadPhoto(cfg: SyncConfig, path: string, blob: Blob): Promise<string> {
  const sb = client(cfg);
  const full = `${await channelId(cfg.group)}/${path}`;
  const { error } = await sb.storage.from('photos').upload(full, blob, { contentType: blob.type || 'image/jpeg' });
  if (error) throw new Error('Photo : ' + error.message);
  return sb.storage.from('photos').getPublicUrl(full).data.publicUrl;
}

/** Identifiant dérivé du code (le code lui-même n'apparaît jamais dans une URL). */
async function channelId(group: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('revente-duo:' + group));
  return Array.from(new Uint8Array(buf).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Temps réel : chaque téléphone prévient l'autre (« ça a changé ») après un envoi ;
 * l'autre recharge alors les données. Aucune donnée ne passe par ce canal.
 */
let liveChannel: RealtimeChannel | null = null;

export function subscribe(cfg: SyncConfig, onChange: () => void): () => void {
  const sb = client(cfg);
  let closed = false;
  let channel: RealtimeChannel | null = null;
  channelId(cfg.group).then((id) => {
    if (closed) return;
    channel = sb
      .channel('duo-' + id, { config: { broadcast: { self: false } } })
      .on('broadcast', { event: 'changed' }, () => onChange())
      .subscribe();
    liveChannel = channel;
  });
  return () => {
    closed = true;
    if (channel) sb.removeChannel(channel);
    if (liveChannel === channel) liveChannel = null;
  };
}

export function notifyChanged() {
  liveChannel?.send({ type: 'broadcast', event: 'changed', payload: {} });
}
