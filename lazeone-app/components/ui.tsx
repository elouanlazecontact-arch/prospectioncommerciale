'use client';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

/* ---------- icônes ---------- */
const P: Record<string, string> = {
  home: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z',
  team: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  building: 'M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M9 17h1M14 17h1',
  modules: 'M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  plus: 'M12 5v14M5 12h14', x: 'M18 6 6 18M6 6l12 12', mail: 'M4 4h16v16H4zM22 6l-10 7L2 6',
  euro: 'M17 6a7 7 0 1 0 0 12M4 10h9M4 14h9', check: 'M20 6 9 17l-5-5', log: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  clients: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  prospection: 'M3 3h4v18H3zM10 3h4v12h-4zM17 3h4v7h-4z',
  reservations: 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  surmesure: 'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.8-3.8a6 6 0 0 1-7.9 7.9l-6.9 6.9a2.1 2.1 0 0 1-3-3l6.9-6.9a6 6 0 0 1 7.9-7.9z',
  history: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2', download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3', logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9', ext: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3',
};
export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[name] || P.modules} /></svg>;
}

/* ---------- avatar ---------- */
const AV = ['#FDEDEA:#A92E1A', '#E0F2FE:#075985', '#DCFCE7:#166534', '#FEF3C7:#92400E', '#EDE9FE:#5B21B6', '#FCE7F3:#9D174D', '#E2E8F0:#1E293B'];
export const initials = (s: string) => (s || '?').split(/[\s@._-]+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  let h = 0; for (const c of name || '?') h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const [bg, fg] = AV[h % AV.length].split(':');
  return <span className="ui-av" style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.round(size * 0.38) }} aria-hidden="true">{initials(name)}</span>;
}
export function Who({ name, sub, size = 34 }: { name: string; sub?: string; size?: number }) {
  return <span className="ui-who"><Avatar name={name} size={size} /><span><b>{name}</b>{sub ? <small>{sub}</small> : null}</span></span>;
}
export function Badge({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'blue' | 'grey' | 'coral'; children: ReactNode }) {
  return <span className={`ui-badge b-${tone}`}>{children}</span>;
}
export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return <label className="ui-switch" title={label}><input type="checkbox" role="switch" aria-label={label} checked={checked} disabled={disabled} onChange={e => onChange(e.target.checked)} /><span /></label>;
}
export function Seg<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: [T, string, number?][]; label: string }) {
  return <div className="ui-seg" role="group" aria-label={label}>{options.map(([v, l, n]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}{n != null ? <b>{n}</b> : null}</button>)}</div>;
}
export function Search({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return <div className="ui-search"><Icon name="search" size={16} /><input className="ui-input" type="search" value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} /></div>;
}
export function Kpi({ icon, label, value, sub, hot }: { icon: string; label: string; value: ReactNode; sub?: ReactNode; hot?: boolean }) {
  return <div className={`ui-kpi${hot ? ' hot' : ''}`}><span className="ico"><Icon name={icon} /></span><small>{label}</small><strong>{value}</strong>{sub ? <em>{sub}</em> : null}</div>;
}

/* ---------- fenêtre ---------- */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k);
    ref.current?.querySelector<HTMLElement>('input,select,textarea,button')?.focus();
    return () => document.removeEventListener('keydown', k);
  }, [onClose]);
  return <div className="ui-ovl" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}><div className="ui-modal" role="dialog" aria-modal="true" aria-label={title} ref={ref} style={wide ? { width: 'min(820px,100%)' } : undefined}><header><h3>{title}</h3><button className="ui-btn ghost sm" type="button" onClick={onClose} aria-label="Fermer"><Icon name="x" /></button></header><div className="body">{children}</div></div></div>;
}

/* ---------- confirmation + notifications ---------- */
type Toast = { text: string; bad?: boolean } | null;
const Ctx = createContext<{ toast: (t: string, bad?: boolean) => void; confirm: (o: { title: string; text: ReactNode; ok: string; danger?: boolean; typeToConfirm?: string }) => Promise<boolean> }>({ toast: () => {}, confirm: async () => false });
export const useUI = () => useContext(Ctx);
export function UIProvider({ children }: { children: ReactNode }) {
  const [t, setT] = useState<Toast>(null);
  const [c, setC] = useState<null | { title: string; text: ReactNode; ok: string; danger?: boolean; typeToConfirm?: string; resolve: (v: boolean) => void }>(null);
  const [typed, setTyped] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((text: string, bad?: boolean) => { setT({ text, bad }); clearTimeout(timer.current); timer.current = setTimeout(() => setT(null), 3200); }, []);
  const confirm = useCallback((o: { title: string; text: ReactNode; ok: string; danger?: boolean; typeToConfirm?: string }) => new Promise<boolean>(resolve => { setTyped(''); setC({ ...o, resolve }); }), []);
  const close = (v: boolean) => { c?.resolve(v); setC(null); };
  return <Ctx.Provider value={{ toast, confirm }}>{children}
    {c ? <Modal title={c.title} onClose={() => close(false)}><div className="ui-stack"><div style={{ fontSize: 15 }}>{c.text}</div>{c.typeToConfirm ? <label className="ui-field">Tapez « {c.typeToConfirm} » pour confirmer<input value={typed} onChange={e => setTyped(e.target.value)} /></label> : null}<div className="ui-row end"><button className="ui-btn" type="button" onClick={() => close(false)}>Annuler</button><button className={`ui-btn ${c.danger ? 'danger' : 'pri'}`} type="button" disabled={!!c.typeToConfirm && typed.trim() !== c.typeToConfirm} onClick={() => close(true)}>{c.ok}</button></div></div></Modal> : null}
    {t ? <div className={`ui-toast${t.bad ? ' bad' : ''}`} role="status">{t.text}</div> : null}
  </Ctx.Provider>;
}

/* ---------- tri ---------- */
export function useSort<T>(rows: T[], init: { key: string; dir: 1 | -1 }, get: (r: T, k: string) => string | number) {
  const [s, setS] = useState(init);
  const sorted = [...rows].sort((a, b) => { const x = get(a, s.key), y = get(b, s.key); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'fr', { numeric: true, sensitivity: 'base' })) * s.dir; });
  const th = (key: string, label: string, right?: boolean) => <th className={right ? 'r' : ''} aria-sort={s.key === key ? (s.dir > 0 ? 'ascending' : 'descending') : 'none'}><button type="button" className={s.key === key ? 'on' : ''} onClick={() => setS(p => ({ key, dir: p.key === key ? (p.dir === 1 ? -1 : 1) : 1 }))}>{label}<i>{s.key === key ? (s.dir > 0 ? '▲' : '▼') : '↕'}</i></button></th>;
  return { sorted, th };
}
export const norm = (s: string) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export const fd = (iso?: string | null) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';
export const fdt = (iso?: string | null) => iso ? new Date(iso).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';
export const eur = (n: number) => (n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' €';

/** Export CSV compatible Excel (séparateur « ; », UTF-8 avec BOM), protégé contre l'injection de formules. */
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const cell = (v: string | number) => { let t = String(v ?? ''); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
