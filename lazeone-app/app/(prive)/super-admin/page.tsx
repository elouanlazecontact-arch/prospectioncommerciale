'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/Auth';
import { Badge, Icon, Kpi, Modal, Search, Seg, Who, eur, fd, norm, useSort, useUI } from '@/components/ui';
import type { CompanyRow, CompanyStatus, Module } from '@/lib/types';
import { STATUS, mrr } from '@/lib/labels';

export default function SuperAdmin() {
  const { api } = useAuth();
  const { toast } = useUI();
  const router = useRouter();
  const [rows, setRows] = useState<CompanyRow[] | null>(null);
  const [mods, setMods] = useState<Module[]>([]);
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | CompanyStatus>('all');
  const [creating, setCreating] = useState(false);
  const load = useCallback(async () => { try { const [r, m] = await Promise.all([api.companies(), api.modules()]); setRows(r); setMods(m); } catch (e) { toast((e as Error).message, true); setRows([]); } }, [api, toast]);
  useEffect(() => { load(); }, [load]);
  const list = (rows || []).filter(c => (f === 'all' || c.status === f) && norm(`${c.name} ${c.city} ${c.sector} ${c.siret} ${c.contact_email}`).includes(norm(q)));
  const { sorted, th } = useSort(list, { key: 'created', dir: -1 }, (c, k) => k === 'name' ? c.name : k === 'status' ? c.status : k === 'users' ? c.members : k === 'mrr' ? mrr(c, mods) : k === 'mods' ? c.modules.length : c.created_at);
  const all = rows || [];
  const total = all.reduce((s, c) => s + mrr(c, mods), 0);
  async function create(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd_ = new FormData(e.currentTarget); const v = Object.fromEntries(fd_) as Record<string, string>;
    try {
      const r = await api.createCompany({ name: v.name.trim(), siret: v.siret.trim(), contact_email: v.contact_email.trim(), address: v.address.trim(), postal_code: v.postal_code.trim(), city: v.city.trim(), phone: v.phone.trim(), sector: v.sector.trim(), status: v.status as CompanyStatus, seats: Math.max(1, Number(v.seats) || 5), notes: v.notes || '', modules: fd_.getAll('modules') as string[], admin_email: v.admin_email.trim().toLowerCase() });
      setCreating(false); toast(v.admin_email ? (r.emailSent ? `Entreprise créée · invitation envoyée à ${v.admin_email}` : 'Entreprise créée · invitation enregistrée (lien à envoyer depuis la fiche)') : 'Entreprise créée');
      router.push(`/super-admin/entreprises/${r.id}`);
    } catch (er) { toast((er as Error).message, true); }
  }
  return <>
    <div className="ui-head"><h1>Entreprises clientes</h1><button className="ui-btn pri" type="button" onClick={() => setCreating(true)}><Icon name="plus" size={16} />Nouvelle entreprise</button><p>Créez les espaces de vos clients, activez leurs modules et nommez leur administrateur.</p></div>
    <div className="ui-kpis">
      <Kpi icon="building" label="Entreprises" value={all.length} sub={`${all.filter(c => c.status === 'active').length} actives · ${all.filter(c => c.status === 'trial').length} en essai · ${all.filter(c => c.status === 'suspended').length} suspendues`} />
      <Kpi icon="team" label="Utilisateurs actifs" value={all.reduce((s, c) => s + c.members, 0)} sub={`${all.reduce((s, c) => s + c.pending, 0)} invitation(s) en attente`} />
      <Kpi icon="modules" label="Modules activés" value={all.reduce((s, c) => s + c.modules.length, 0)} sub={mods.map(m => `${m.name.split(' ')[0]} ${all.filter(c => c.modules.includes(m.key)).length}`).join(' · ')} />
      <Kpi icon="euro" label="Revenu mensuel estimé" value={eur(total)} sub="entreprises actives × prix des modules" hot={total > 0} />
    </div>
    {all.some(c => c.admins === 0) ? <p className="ui-alert warn" style={{ margin: 0 }}>{all.filter(c => c.admins === 0).length} entreprise(s) sans administrateur actif : ouvrez la fiche pour en inviter un.</p> : null}
    <section className="ui-card">
      <div className="ui-row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <Seg label="Filtrer par statut" value={f} onChange={setF} options={[['all', 'Toutes', all.length], ['active', 'Actives', all.filter(c => c.status === 'active').length], ['trial', 'Essai', all.filter(c => c.status === 'trial').length], ['suspended', 'Suspendues', all.filter(c => c.status === 'suspended').length]]} />
        <Search value={q} onChange={setQ} placeholder="Nom, ville, SIRET, e-mail…" />
      </div>
      {rows === null ? <div className="ui-empty">Chargement…</div> : sorted.length ? <div className="ui-tw"><table className="ui-table"><thead><tr>{th('name', 'Entreprise')}{th('status', 'Statut')}{th('mods', 'Modules')}{th('users', 'Utilisateurs')}{th('mrr', 'Mensuel', true)}{th('created', 'Créée le')}</tr></thead><tbody>
        {sorted.map(c => <tr key={c.id} className="clk" tabIndex={0} onClick={() => router.push(`/super-admin/entreprises/${c.id}`)} onKeyDown={e => { if (e.key === 'Enter') router.push(`/super-admin/entreprises/${c.id}`); }}>
          <td><Link href={`/super-admin/entreprises/${c.id}`} style={{ textDecoration: 'none' }} onClick={e => e.stopPropagation()}><Who name={c.name} sub={[c.city, c.sector].filter(Boolean).join(' · ')} /></Link></td>
          <td><Badge tone={STATUS[c.status][1]}>{STATUS[c.status][0]}</Badge></td>
          <td>{c.modules.length ? c.modules.map(k => <span key={k} className="ui-tag">{mods.find(m => m.key === k)?.name || k}</span>) : <span className="ui-note">aucun</span>}</td>
          <td>{c.members} / {c.seats}{c.admins === 0 ? <> <Badge tone="bad">sans admin</Badge></> : null}{c.pending ? <> <span className="ui-tag">+{c.pending} invité</span></> : null}</td>
          <td className="r"><b>{eur(mrr(c, mods))}</b></td>
          <td>{fd(c.created_at)}</td>
        </tr>)}
      </tbody></table></div> : <div className="ui-empty">{all.length ? 'Aucune entreprise ne correspond.' : 'Aucune entreprise : créez la première.'}</div>}
    </section>
    {creating ? <Modal title="Nouvelle entreprise" onClose={() => setCreating(false)} wide><form className="ui-stack" onSubmit={create}>
      <div className="ui-fgrid">
        <label className="ui-field">Nom de l’entreprise<input name="name" required maxLength={160} /></label>
        <label className="ui-field">SIRET <small>facultatif</small><input name="siret" maxLength={20} inputMode="numeric" /></label>
        <label className="ui-field">E-mail de contact<input name="contact_email" type="email" /></label>
        <label className="ui-field">Adresse<input name="address" maxLength={200} /></label>
        <label className="ui-field">Code postal<input name="postal_code" maxLength={10} inputMode="numeric" /></label>
        <label className="ui-field">Ville<input name="city" /></label>
        <label className="ui-field">Téléphone<input name="phone" type="tel" maxLength={30} /></label>
        <label className="ui-field">Secteur<input name="sector" placeholder="BTP, commerce, santé…" /></label>
        <label className="ui-field">Statut<select name="status" defaultValue="trial"><option value="trial">Essai</option><option value="active">Actif</option></select></label>
        <label className="ui-field">Nombre de places (utilisateurs)<input name="seats" type="number" min={1} max={500} defaultValue={5} /></label>
      </div>
      <fieldset style={{ border: '1px solid #EEF1F5', borderRadius: 14, padding: '10px 14px' }}><legend style={{ fontSize: 13, fontWeight: 600, padding: '0 4px' }}>Modules activés</legend>
        {mods.filter(m => m.is_active).map(m => <label key={m.key} className="ui-row" style={{ padding: '6px 0', fontSize: 14.5 }}><input type="checkbox" name="modules" value={m.key} style={{ width: 18, height: 18, accentColor: '#0F172A' }} /> <b>{m.name}</b> <span className="ui-note">{eur(m.price_monthly)}/mois</span></label>)}
      </fieldset>
      <label className="ui-field">Premier administrateur <small>il recevra une invitation pour créer son compte et gérer son équipe</small><input name="admin_email" type="email" placeholder="dirigeant@entreprise.fr" /></label>
      <label className="ui-field">Notes internes<textarea name="notes" rows={2} /></label>
      <div className="ui-row end"><button className="ui-btn" type="button" onClick={() => setCreating(false)}>Annuler</button><button className="ui-btn pri" type="submit">Créer l’entreprise</button></div>
    </form></Modal> : null}
  </>;
}
