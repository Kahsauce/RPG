import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { AnyRecord, Contribution, Item, Kind, SearchRange, Settings, Watch, Withdrawal } from './types';
import { getSyncConfig, notifyChanged, pullAll, pushRecords, subscribe, uploadPhoto, type SyncConfig } from './sync';
import { dataUrlToBlob, isLocalPhoto } from './photos';

const KEY = 'revente-duo:data';
const DIRTY_KEY = 'revente-duo:dirty';

export const defaultSettings = (): Settings => ({
  kind: 'settings',
  id: 'settings',
  updatedAt: 0,
  names: { a: 'Moi', b: 'Associé' },
  profitSplit: 'prorata',
  currency: 'CHF',
  rangeMemoryDays: 7,
});

export const uid = () =>
  (crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2));
export const today = () => new Date().toISOString().slice(0, 10);

type Map = Record<string, AnyRecord>;

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Fusion "la dernière modification gagne". */
function mergeRecords(local: Map, incoming: AnyRecord[]): Map {
  let changed = false;
  const out = { ...local };
  for (const r of incoming) {
    const cur = out[r.id];
    if (!cur || r.updatedAt > cur.updatedAt) {
      out[r.id] = r;
      changed = true;
    }
  }
  return changed ? out : local;
}

async function uploadLocalPhotos(cfg: SyncConfig, r: AnyRecord): Promise<AnyRecord> {
  if (!('photos' in r) || !r.photos?.some(isLocalPhoto)) return r;
  const photos = await Promise.all(
    r.photos.map(async (src) =>
      isLocalPhoto(src) ? uploadPhoto(cfg, `${r.id}-${uid()}.jpg`, await dataUrlToBlob(src)) : src,
    ),
  );
  return { ...r, photos } as AnyRecord;
}

export type SyncStatus = 'local' | 'syncing' | 'ok' | 'error';

interface Store {
  settings: Settings;
  contributions: Contribution[];
  withdrawals: Withdrawal[];
  items: Item[];
  ranges: SearchRange[];
  watches: Watch[];
  save: <T extends AnyRecord>(r: Omit<T, 'updatedAt'> & { updatedAt?: number }) => void;
  remove: (id: string) => void;
  sync: { status: SyncStatus; error?: string; config: SyncConfig | null; refresh: () => void; reconfigure: () => void };
  exportJson: () => string;
  importJson: (json: string) => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<Map>(() => load<Map>(KEY, {}));
  const dirty = useRef<Set<string>>(new Set(load<string[]>(DIRTY_KEY, [])));
  const dataRef = useRef(data);
  dataRef.current = data;
  const [config, setConfig] = useState<SyncConfig | null>(() => getSyncConfig());
  const [status, setStatus] = useState<SyncStatus>(config ? 'syncing' : 'local');
  const [error, setError] = useState<string>();
  const pushTimer = useRef<number>(undefined);

  const quotaWarned = useRef(false);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      if (!quotaWarned.current) {
        quotaWarned.current = true;
        alert("Mémoire du téléphone pleine pour l'app : activez la synchro (les photos partent en ligne) ou supprimez des photos.");
      }
    }
  }, [data]);

  const persistDirty = () => localStorage.setItem(DIRTY_KEY, JSON.stringify([...dirty.current]));

  const doSync = useCallback(async () => {
    if (!config) return;
    setStatus('syncing');
    try {
      const ids = [...dirty.current];
      const toPush = await Promise.all(
        ids.map((id) => dataRef.current[id]).filter(Boolean).map((r) => uploadLocalPhotos(config, r)),
      );
      // remplace localement les images en attente par leur URL en ligne
      setData((d) => {
        const out = { ...d };
        for (const r of toPush) if (out[r.id]?.updatedAt === r.updatedAt) out[r.id] = r;
        return out;
      });
      if (toPush.length) {
        await pushRecords(config, toPush);
        notifyChanged();
      }
      // ne retire de la file que ce qui n'a pas été re-modifié pendant l'envoi
      for (const r of toPush) if (dataRef.current[r.id]?.updatedAt === r.updatedAt) dirty.current.delete(r.id);
      persistDirty();
      const remote = await pullAll(config);
      setData((d) => mergeRecords(d, remote));
      setStatus('ok');
      setError(undefined);
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [config]);

  // synchro au démarrage, au retour sur l'app, et en temps réel
  useEffect(() => {
    if (!config) {
      setStatus('local');
      return;
    }
    doSync();
    const onVisible = () => document.visibilityState === 'visible' && doSync();
    document.addEventListener('visibilitychange', onVisible);
    const unsub = subscribe(config, () => doSync());
    const poll = window.setInterval(doSync, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(poll);
      unsub();
    };
  }, [config, doSync]);

  const touch = useCallback(
    (r: AnyRecord) => {
      setData((d) => ({ ...d, [r.id]: r }));
      dirty.current.add(r.id);
      persistDirty();
      if (config) {
        window.clearTimeout(pushTimer.current);
        pushTimer.current = window.setTimeout(doSync, 400);
      }
    },
    [config, doSync],
  );

  const save: Store['save'] = useCallback(
    (r) => touch({ ...r, updatedAt: Math.max(Date.now(), (dataRef.current[r.id]?.updatedAt ?? 0) + 1) } as unknown as AnyRecord),
    [touch],
  );

  const remove = useCallback(
    (id: string) => {
      const cur = dataRef.current[id];
      if (cur) touch({ ...cur, deleted: true, updatedAt: Math.max(Date.now(), cur.updatedAt + 1) });
    },
    [touch],
  );

  const value = useMemo<Store>(() => {
    const live = Object.values(data).filter((r) => !r.deleted);
    const of = <K extends Kind>(k: K) => live.filter((r) => r.kind === k) as Extract<AnyRecord, { kind: K }>[];
    const byDateDesc = <T extends { date: string }>(a: T, b: T) => b.date.localeCompare(a.date);
    const s = data.settings as Settings | undefined;
    return {
      settings: s && !s.deleted ? { ...defaultSettings(), ...s } : defaultSettings(),
      contributions: of('contribution').sort(byDateDesc),
      withdrawals: of('withdrawal').sort(byDateDesc),
      items: of('item').sort((a, b) => (b.saleDate ?? b.buyDate).localeCompare(a.saleDate ?? a.buyDate)),
      ranges: of('range').sort(byDateDesc),
      watches: of('watch').sort((a, b) => b.expectedSale - b.maxBuy - (a.expectedSale - a.maxBuy)),
      save,
      remove,
      sync: { status, error, config, refresh: doSync, reconfigure: () => setConfig(getSyncConfig()) },
      exportJson: () => JSON.stringify(Object.values(data), null, 2),
      importJson: (json: string) => {
        const list = JSON.parse(json) as AnyRecord[];
        if (!Array.isArray(list)) throw new Error('Fichier invalide');
        setData((d) => mergeRecords(d, list));
        list.forEach((r) => dirty.current.add(r.id));
        persistDirty();
        if (config) window.setTimeout(doSync, 100);
      },
    };
  }, [data, save, remove, status, error, config, doSync]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider manquant');
  return s;
}
