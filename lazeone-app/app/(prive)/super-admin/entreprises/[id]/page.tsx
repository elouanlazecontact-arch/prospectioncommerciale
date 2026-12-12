'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/Auth';
import { TeamManager } from '@/components/Team';
import { Avatar, Badge, Icon, Seg, Switch, eur, fd, useUI } from '@/components/ui';
import type { Company, CompanyStatus, Module } from '@/lib/types';
import { STATUS } from '@/lib/labels';

export default function Entreprise() {
  const { id } = useParams<{ id: string }>();
  const { api } = useAuth();
  const { toast, confirm } = useUI();
  const router = useRouter();
  const [c, setC] = useState<Company | null | undefined>(undefined);
  const [mods, setMods] = useState<Module[]>([]);
  const [on, setOn] = useState<string[]>([]);
  const [tab, setTab] = useState<'modules' | 'equipe' | 'infos'>('modules');
  const load = useCallback(async () => { try { const [x, m, k] = await Promise.all([api.company(id), api.modules(), api.companyModules(id)]); setC(x); setMods(m); setOn(k); } catch (e) { toast((e as Error).message, true); setC(null); } }, [api, id, toast]);
  useEffect(() => { load(); }, [load]);
  if (c === undefined) return <div className="ui-empty">Chargement…</div>;
  if (c === null) return <div className="ui-card"><h2>Entreprise introuvable</h2><Link className="ui-btn" href="/super-admin">Retour</Link></div>;
  const monthly = c.status === 'active' ? on.reduce((s, k) => s + (mods.find(m => m.key === k)?.price_monthly || 0), 0) : 0;
  async function toggle(key: string, v: boolean) { try { await api.setCompanyModule(id, key, v); setOn(p => v ? [...p, key] : p.filter(x => x !== key)); toast(`${mods.find(m => m.key === key)?.name} ${v ? 'activé' : 'désactivé'}`); } catch (e) { toast((e as Error).message, true); } }
  async function setStatus(s: CompanyStatus) {
    if (s === 'suspended' && !(await confirm({ title: `Suspendre ${c!.name} ?`, text: 'Tous les utilisateurs de cette entreprise perdent l’accès à leur espace jusqu’à la réactivation. Les données sont conservées.', ok: 'Suspendre', danger: true }))) return;
    try { await api.updateCompany(id, { status: s }); toast(`Statut : ${STATUS[s][0]}`); load(); } catch (e) { toast((e as Error).message, true); }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try { await api.updateCompany(id, { name: v.name.trim(), siret: v.siret.trim(), contact_email: v.contact_email.trim(), address: v.address.trim(), postal_code: v.postal_code.trim(), city: v.city.trim(), phone: v.phone.trim(), sector: v.sector.trim(), seats: Math.max(1, Number(v.seats) || 1), notes: v.notes }); toast('Informations enregistrées'); load(); } catch (er) { toast((er as Error).message, true); }
  }
  async function del() {
    if (!(await confirm({ title: 'Supprimer définitivement ?', text: <>L’entreprise <b>{c!.name}</b>, ses modules, ses accès et ses invitations seront supprimés. Cette action est irréversible.</>, ok: 'Supprimer', danger: true, typeToConfirm: c!.name }))) return;
    try { await api.deleteCompany(id); toast('Entreprise supprimée'); router.push('/super-admin'); } catch (e) { toast((e as Error).message, true); }
  }
  return <>
    <div className="ui-crumb"><Link href="/super-admin">Entreprises</Link> › {c.name}</div>
    <div className="ui-card" style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <Avatar name={c.name} size={56} />
      <div style={{ flex: 1, minWidth: 220 }}><h1 className="ui-h" style={{ margin: 0, fontSize: 26 }}>{c.name}</h1><p className="ui-note" style={{ fontSize: 14 }}>{[c.city, c.sector, c.siret && `SIRET ${c.siret}`].filter(Boolean).join(' · ') || 'Aucune information complémentaire'} · créée le {fd(c.created_at)}</p></div>
      <Badge tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Badge>
      <div className="ui-row">
        {c.status !== 'active' ? <button className="ui-btn pri" type="button" onClick={() => setStatus('active')}><Icon name="check" size={16} />Passer en actif</button> : null}
        {c.status !== 'trial' && c.status !== 'suspended' ? <button className="ui-btn" type="button" onClick={() => setStatus('trial')}>Repasser en essai</button> : null}
        {c.status !== 'suspended' ? <button className="ui-btn danger" type="button" onClick={() => setStatus('suspended')}>Suspendre</button> : null}
      </div>
    </div>
    <div className="ui-kpis">
      <div className="ui-kpi"><small>Modules activés</small><strong>{on.length}</strong><em>sur {mods.filter(m => m.is_active).length} disponibles</em></div>
      <div className="ui-kpi"><small>Revenu mensuel</small><strong>{eur(monthly)}</strong><em>{c.status === 'active' ? 'hors taxes' : 'compté quand le statut est « Actif »'}</em></div>
      <div className="ui-kpi"><small>Places</small><strong>{c.seats}</strong><em>utilisateurs maximum</em></div>
    </div>
    <Seg label="Sections" value={tab} onChange={setTab} options={[['modules', 'Modules'], ['equipe', 'Équipe et accès'], ['infos', 'Informations']]} />
    {tab === 'modules' ? <section className="ui-card"><h2>Modules de {c.name} <small>activez ou coupez un module à tout moment</small></h2>
      {mods.map(m => <div key={m.key} className="ui-modrow"><span className="ui-mod" style={{ padding: 0, border: 0, background: 'none' }}><span className="mi"><Icon name={m.key} size={22} /></span></span><div><b>{m.name}{!m.is_active ? <> <Badge tone="grey">retiré du catalogue</Badge></> : null}</b><small>{m.description} · {eur(m.price_monthly)}/mois</small></div><Switch label={`Activer ${m.name}`} checked={on.includes(m.key)} disabled={!m.is_active && !on.includes(m.key)} onChange={v => toggle(m.key, v)} /></div>)}
    </section> : null}
    {tab === 'equipe' ? <TeamManager cid={c.id} seats={c.seats} companyName={c.name} /> : null}
    {tab === 'infos' ? <>
      <form className="ui-card ui-stack" onSubmit={save}><h2>Informations <small>reprises sur les factures, devis et documents de l’entreprise</small></h2><div className="ui-fgrid">
        <label className="ui-field">Nom<input name="name" defaultValue={c.name} required /></label>
        <label className="ui-field">SIRET<input name="siret" defaultValue={c.siret} /></label>
        <label className="ui-field">E-mail de contact<input name="contact_email" type="email" defaultValue={c.contact_email} /></label>
        <label className="ui-field">Adresse<input name="address" defaultValue={c.address} maxLength={200} /></label>
        <label className="ui-field">Code postal<input name="postal_code" defaultValue={c.postal_code} maxLength={10} /></label>
        <label className="ui-field">Ville<input name="city" defaultValue={c.city} /></label>
        <label className="ui-field">Téléphone<input name="phone" type="tel" defaultValue={c.phone} maxLength={30} /></label>
        <label className="ui-field">Secteur<input name="sector" defaultValue={c.sector} /></label>
        <label className="ui-field">Places (utilisateurs)<input name="seats" type="number" min={1} max={500} defaultValue={c.seats} /></label>
      </div><label className="ui-field">Notes internes <small>visibles seulement par LazeOne</small><textarea name="notes" rows={3} defaultValue={c.notes} /></label><div className="ui-row"><button className="ui-btn pri" type="submit">Enregistrer</button></div></form>
      <section className="ui-card" style={{ borderColor: '#FECACA' }}><h2>Zone sensible</h2><p className="ui-note" style={{ marginBottom: 12 }}>Supprimer l’entreprise efface ses modules, ses accès et ses invitations. Pour une pause, préférez « Suspendre ».</p><button className="ui-btn danger" type="button" onClick={del}>Supprimer l’entreprise</button></section>
    </> : null}
  </>;
}
