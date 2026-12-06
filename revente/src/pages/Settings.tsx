import { useState } from 'react';
import { useStore } from '../lib/store';
import { getSavedSyncFields, hasBuiltInServer, MIN_CODE_LENGTH, setSyncConfig } from '../lib/sync';
import type { Settings as S } from '../lib/types';
import { Field, num } from '../ui';
import { defaultHidden, PLATFORMS, REGIONS } from '../lib/links';

function generateCode() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const r = crypto.getRandomValues(new Uint8Array(16));
  const s = Array.from(r, (b) => chars[b % chars.length]).join('');
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}`;
}

export function Settings() {
  const { settings, save, sync, exportJson, importJson } = useStore();
  const [f, setF] = useState({
    a: settings.names.a,
    b: settings.names.b,
    prorata: settings.profitSplit === 'prorata',
    pctA: settings.profitSplit === 'prorata' ? '50' : String(settings.profitSplit),
    currency: settings.currency,
    memory: String(settings.rangeMemoryDays),
  });
  const [hidden, setHidden] = useState<string[]>(settings.hiddenPlatforms ?? defaultHidden());
  const toggle = (id: string) => setHidden(hidden.includes(id) ? hidden.filter((x) => x !== id) : [...hidden, id]);
  const saved = getSavedSyncFields();
  const builtIn = hasBuiltInServer();
  const [sf, setSf] = useState({ url: saved.url ?? '', key: saved.key ?? '', group: saved.group ?? '' });
  const [msg, setMsg] = useState('');

  const saveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    save<S>({
      ...settings,
      names: { a: f.a.trim() || 'A', b: f.b.trim() || 'B' },
      profitSplit: f.prorata ? 'prorata' : Math.min(100, Math.max(0, num(f.pctA))),
      currency: f.currency.trim() || 'CHF',
      rangeMemoryDays: num(f.memory),
      hiddenPlatforms: hidden,
    });
    setMsg('Réglages enregistrés');
  };

  const saveSync = (e: React.FormEvent) => {
    e.preventDefault();
    if (sf.group.trim().length < MIN_CODE_LENGTH) return alert(`Le code du duo doit faire au moins ${MIN_CODE_LENGTH} caractères.`);
    setSyncConfig({ url: sf.url.trim(), key: sf.key.trim(), group: sf.group.trim() });
    sync.reconfigure();
    setMsg('Synchro configurée');
  };

  const download = () => {
    const blob = new Blob([exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `revente-duo-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
  };

  const upload = async (file?: File) => {
    if (!file) return;
    try {
      importJson(await file.text());
      setMsg('Import terminé');
    } catch (e) {
      alert('Import impossible : ' + (e instanceof Error ? e.message : e));
    }
  };

  return (
    <div className="page">
      {msg && <p className="ok">{msg}</p>}
      <h3>Le duo</h3>
      <form className="card" onSubmit={saveSettings}>
        <div className="grid2">
          <Field label="Personne A (Android)"><input value={f.a} onChange={(e) => setF({ ...f, a: e.target.value })} /></Field>
          <Field label="Personne B (iPhone)"><input value={f.b} onChange={(e) => setF({ ...f, b: e.target.value })} /></Field>
        </div>
        <Field label="Partage des bénéfices / pertes">
          <div className="seg">
            <button type="button" className={f.prorata ? 'on' : ''} onClick={() => setF({ ...f, prorata: true })}>Selon les apports</button>
            <button type="button" className={!f.prorata ? 'on' : ''} onClick={() => setF({ ...f, prorata: false })}>% fixe</button>
          </div>
        </Field>
        {!f.prorata && (
          <Field label={`Part de ${f.a || 'A'} (%)`} hint={`${f.b || 'B'} : ${100 - num(f.pctA)} %`}>
            <input inputMode="decimal" value={f.pctA} onChange={(e) => setF({ ...f, pctA: e.target.value })} />
          </Field>
        )}
        <div className="grid2">
          <Field label="Monnaie"><input value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })} /></Field>
          <Field label="Mémoire des tranches">
            <select value={f.memory} onChange={(e) => setF({ ...f, memory: e.target.value })}>
              <option value="1">1 jour</option>
              <option value="3">3 jours</option>
              <option value="7">7 jours</option>
              <option value="30">30 jours</option>
              <option value="0">Toujours</option>
            </select>
          </Field>
        </div>
        <Field label="Sites d'annonces affichés dans la recherche">
          <div>
            {REGIONS.map((r) => (
              <div key={r}>
                <div className="region">{r}</div>
                <div className="toggles">
                  {PLATFORMS.filter((p) => p.region === r).map((p) => (
                    <button key={p.id} type="button" className={hidden.includes(p.id) ? 'chip' : 'chip on'} onClick={() => toggle(p.id)}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Field>
        <button className="primary" type="submit">Enregistrer</button>
      </form>

      <h3>Synchro entre les 2 téléphones</h3>
      <form className="card" onSubmit={saveSync}>
        <p className={`status status-${sync.status}`}>
          {{ local: 'Données uniquement sur ce téléphone', syncing: 'Synchronisation…', ok: 'Synchronisé', error: 'Erreur : ' + sync.error }[sync.status]}
        </p>
        {!builtIn && (
          <>
            <Field label="URL Supabase"><input value={sf.url} onChange={(e) => setSf({ ...sf, url: e.target.value })} placeholder="https://xxxx.supabase.co" /></Field>
            <Field label="Clé publishable Supabase" hint="Commence par sb_publishable_ (ou ancienne clé anon). Jamais la clé sb_secret_."><input value={sf.key} onChange={(e) => setSf({ ...sf, key: e.target.value })} /></Field>
          </>
        )}
        <Field label="Code du duo" hint="Pas de mot de passe : le même code sur les deux téléphones suffit. Choisissez-le long et difficile à deviner.">
          <input value={sf.group} onChange={(e) => setSf({ ...sf, group: e.target.value })} placeholder="ex. renard-bleu-8241-violon" />
        </Field>
        {!sf.group && (
          <button type="button" className="link" onClick={() => setSf({ ...sf, group: generateCode() })}>
            Générer un code (à recopier ensuite sur l'autre téléphone)
          </button>
        )}
        <div className="form-actions">
          {sync.config && <button type="button" onClick={sync.refresh}>Synchroniser</button>}
          <button className="primary" type="submit">Connecter</button>
        </div>
      </form>

      <h3>Sauvegarde</h3>
      <div className="card">
        <div className="form-actions">
          <button onClick={download}>Exporter (JSON)</button>
          <label className="button">
            Importer
            <input type="file" accept="application/json" hidden onChange={(e) => upload(e.target.files?.[0])} />
          </label>
        </div>
      </div>

      <h3>Installer sur le téléphone</h3>
      <div className="card help">
        <p><b>Android (Chrome)</b> : menu ⋮ → « Ajouter à l'écran d'accueil » / « Installer l'application ».</p>
        <p><b>iPhone (Safari)</b> : bouton Partager → « Sur l'écran d'accueil ».</p>
      </div>
    </div>
  );
}
