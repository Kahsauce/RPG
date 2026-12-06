import { useEffect, type ReactNode } from 'react';
import { useStore } from './lib/store';
import type { PartnerId } from './lib/types';

export function useMoney() {
  const { settings } = useStore();
  return (n: number, sign = false) => {
    const s = new Intl.NumberFormat('fr-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(n));
    const pre = n < 0 ? '−' : sign && n > 0 ? '+' : '';
    return `${pre}${s} ${settings.currency}`;
  };
}

export const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon" onClick={onClose} aria-label="Fermer">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function PartnerPicker({ value, onChange }: { value: PartnerId; onChange: (p: PartnerId) => void }) {
  const { settings } = useStore();
  return (
    <div className="seg">
      {(['a', 'b'] as const).map((p) => (
        <button key={p} type="button" className={value === p ? 'on' : ''} onClick={() => onChange(p)}>
          {settings.names[p]}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export const fmtDate = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('fr-CH', { day: 'numeric', month: 'short' });
