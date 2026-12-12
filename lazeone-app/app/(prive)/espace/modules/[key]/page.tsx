'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/Auth';
import { Icon, Modal, fdt, useUI } from '@/components/ui';
import type { Module, ModuleBackup } from '@/lib/types';

const TOOLS = ['clients', 'prospection', 'reservations', 'surmesure'];
type Status = { t: 'load' | 'ok' | 'saving' | 'err'; at?: string | null; by?: string | null; msg?: string };

/* L'outil tourne dans un cadre (même site). Il envoie ses données à cette page,
   qui les enregistre dans la base de l'entreprise (contrôle d'accès + version + sauvegardes côté serveur). */
export default function ModulePage() {
  const { key } = useParams<{ key: string }>();
  const { api, current, profile } = useAuth();
  const { toast, confirm } = useUI();
  const [mod, setMod] = useState<Module | null>(null);
  const [st, setSt] = useState<Status>({ t: 'load' });
  const [backups, setBackups] = useState<ModuleBackup[] | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const ver = useRef(0), pending = useRef<unknown>(null), busy = useRef(false), timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cid = current?.company.id || '';
  const allowed = !!current && current.status === 'active' && current.company.status !== 'suspended' && current.modules.includes(key);
  const isAdmin = current?.role === 'admin';

  useEffect(() => { api.modules().then(ms => setMod(ms.find(m => m.key === key) || null)).catch(() => {}); }, [api, key]);

  const post = (m: object) => frame.current?.contentWindow?.postMessage({ lz: 1, ...m }, location.origin);
  const load = useCallback(async (note?: string) => {
    if (!cid) return;
    try {
      const d = await api.moduleLoad(cid, key); ver.current = d.version;
      post({ type: 'load', tool: key, data: d.data, company: current?.company, user: { name: profile?.full_name || profile?.email } });
      setSt({ t: 'ok', at: d.updated_at, by: d.updated_by }); if (note) toast(note);
    } catch (e) { setSt({ t: 'err', msg: (e as Error).message }); }
  }, [api, cid, key, current?.company, profile, toast]);

  const flush = useCallback(async () => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (busy.current || pending.current === null) return;
    const data = pending.current; pending.current = null; busy.current = true; setSt(s => ({ ...s, t: 'saving' }));
    try { ver.current = await api.moduleSave(cid, key, data, ver.current); setSt({ t: 'ok', at: new Date().toISOString(), by: profile?.full_name || profile?.email }); }
    catch (e) {
      if ((e as Error).message === 'conflit') { pending.current = null; busy.current = false; await load('Un collègue a modifié cet outil en même temps : la dernière version a été rechargée. Vérifiez votre dernière saisie.'); return; }
      pending.current = pending.current ?? data; setSt({ t: 'err', msg: (e as Error).message }); toast('Enregistrement impossible : ' + (e as Error).message, true);
    } finally { busy.current = false; }
    if (pending.current !== null) flush();
  }, [api, cid, key, load, profile, toast]);

  useEffect(() => {
    if (!allowed) return;
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      const m = e.data as { lz?: number; tool?: string; type?: string; data?: unknown; first?: boolean };
      if (!m?.lz || m.tool !== key) return; // un ancien outil encore en cours de fermeture ne doit jamais écrire ici
      if (m.type === 'ready') load();
      else if (m.type === 'save') { pending.current = m.data; setSt(s => ({ ...s, t: 'saving' })); if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(flush, m.first ? 0 : 700); }
      else if (m.type === 'flush') flush();
    };
    const onLeave = (e: BeforeUnloadEvent) => { if (pending.current !== null || busy.current) { flush(); e.preventDefault(); } };
    const onFocus = async () => { // un collègue a peut-être travaillé entre-temps
      if (pending.current !== null || busy.current || document.visibilityState !== 'visible') return;
      try { const d = await api.moduleLoad(cid, key); if (d.version > ver.current) load('Mise à jour : des modifications d’un collègue ont été chargées.'); } catch { /* hors ligne */ }
    };
    window.addEventListener('message', onMsg); window.addEventListener('beforeunload', onLeave); document.addEventListener('visibilitychange', onFocus);
    return () => { window.removeEventListener('message', onMsg); window.removeEventListener('beforeunload', onLeave); document.removeEventListener('visibilitychange', onFocus); flush(); };
  }, [allowed, api, cid, key, load, flush]);

  async function openBackups() { try { setBackups(await api.moduleBackups(cid, key)); } catch (e) { toast((e as Error).message, true); } }
  async function restore(b: ModuleBackup) {
    if (!(await confirm({ title: 'Restaurer cette sauvegarde ?', text: <>L’outil reviendra à son état du <b>{fdt(b.created_at)}</b>. L’état actuel est lui-même sauvegardé avant, vous pourrez donc revenir en arrière.</>, ok: 'Restaurer' }))) return;
    try { await flush(); await api.restoreBackup(cid, key, b.id); setBackups(null); await load('Sauvegarde restaurée'); } catch (e) { toast((e as Error).message, true); }
  }

  if (!current) return null;
  if (!allowed) return <div className="ui-card"><h2>Module non disponible</h2><p style={{ margin: 0 }}>Ce module n’est pas activé pour {current.company.name}.</p><p><Link className="ui-btn" href="/espace">Retour à l’accueil</Link></p></div>;
  if (!TOOLS.includes(key)) return <div className="ui-card"><h2>{mod?.name || key}</h2><div className="ui-empty">Ce module est en cours de développement pour votre entreprise.</div></div>;
  const label = st.t === 'load' ? 'Chargement…' : st.t === 'saving' ? 'Enregistrement…' : st.t === 'err' ? 'Non enregistré' : st.at ? `Enregistré · ${fdt(st.at)}${st.by ? ' · ' + st.by : ''}` : 'Prêt';
  return <>
    <div className="ui-head"><h1>{mod?.name || key}</h1>
      <span className={`ui-save ${st.t}`} role="status"><i />{label}</span>
      {isAdmin ? <button className="ui-btn sm" type="button" onClick={openBackups}><Icon name="history" size={15} />Sauvegardes</button> : null}
    </div>
    {st.t === 'err' ? <p className="ui-alert bad" style={{ margin: 0 }}>{st.msg} <button className="ui-link" type="button" onClick={() => flush()}>Réessayer</button></p> : null}
    <iframe ref={frame} title={mod?.name || key} src={`/modules/${key}.html`} className="ui-tool" />
    {backups ? <Modal title="Sauvegardes automatiques" onClose={() => setBackups(null)}><div className="ui-stack">
      <p className="ui-note" style={{ margin: 0 }}>Une sauvegarde est faite au plus une fois par heure pendant que l’outil est utilisé (72 conservées).</p>
      {backups.length ? <table className="ui-table"><tbody>{backups.map(b => <tr key={b.id}><td>{fdt(b.created_at)}</td><td className="r"><button className="ui-btn sm" type="button" onClick={() => restore(b)}>Restaurer</button></td></tr>)}</tbody></table> : <div className="ui-empty">Pas encore de sauvegarde : la première sera faite lors d’une prochaine modification.</div>}
    </div></Modal> : null}
  </>;
}
