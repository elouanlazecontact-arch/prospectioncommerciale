'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from './Auth';
import { Badge, Icon, Kpi, Modal, Search, Seg, Who, downloadCsv, fd, fdt, norm, useSort, useUI } from './ui';
import type { AuditEntry, Invitation, Member, Role } from '@/lib/types';

const ROLE: Record<Role, string> = { admin: 'Administrateur', member: 'Membre' };

export function TeamManager({ cid, seats, companyName }: { cid: string; seats: number; companyName: string }) {
  const { api, session } = useAuth();
  const { toast, confirm } = useUI();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [invites, setInvites] = useState<Invitation[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [q, setQ] = useState('');
  const [f, setF] = useState<'all' | 'admin' | 'member' | 'disabled'>('all');
  const [inviting, setInviting] = useState(false);
  const [link, setLink] = useState<{ email: string; url: string } | null>(null);
  const load = useCallback(async () => {
    try { const [m, i, a] = await Promise.all([api.members(cid), api.invitations(cid), api.audit(cid)]); setMembers(m); setInvites(i); setAudit(a); }
    catch (e) { toast((e as Error).message, true); setMembers([]); }
  }, [api, cid, toast]);
  useEffect(() => { load(); }, [load]);

  const active = (members || []).filter(m => m.status === 'active');
  const used = active.length + invites.length;
  const rows = (members || []).filter(m => (f === 'all' || (f === 'disabled' ? m.status === 'disabled' : m.role === f && m.status === 'active')) && norm(`${m.full_name} ${m.email}`).includes(norm(q)));
  const { sorted, th } = useSort(rows, { key: 'name', dir: 1 }, (m, k) => k === 'name' ? (m.full_name || m.email) : k === 'role' ? m.role : k === 'status' ? m.status : m.created_at);

  async function act(fn: () => Promise<void>, ok: string) { try { await fn(); toast(ok); await load(); } catch (e) { toast((e as Error).message, true); } }
  async function submitInvite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget)) as { email: string; role: Role };
    try {
      const r = await api.invite(cid, v.email, v.role);
      setInviting(false); await load();
      const url = `${location.origin}/connexion?email=${encodeURIComponent(v.email.trim().toLowerCase())}`;
      if (r.emailSent) toast(`Invitation envoyée par e-mail à ${v.email}`);
      else setLink({ email: v.email.trim().toLowerCase(), url });
    } catch (err) { toast((err as Error).message, true); }
  }
  const copy = async (t: string) => { try { await navigator.clipboard.writeText(t); toast('Lien copié'); } catch { toast('Copie impossible : sélectionnez le lien', true); } };

  function exportCsv() {
    const R = (r: Role) => r === 'admin' ? 'Administrateur' : 'Membre';
    const rows: (string | number)[][] = [['Type', 'Personne / e-mail', 'Rôle ou action', 'Statut ou détail', 'Date']];
    (members || []).forEach(m => rows.push(['Membre', `${m.full_name ? m.full_name + ' · ' : ''}${m.email}`, R(m.role), m.status === 'active' ? 'Actif' : 'Désactivé', fd(m.created_at)]));
    invites.forEach(i => rows.push(['Invitation en attente', i.email, R(i.role), `expire le ${fd(i.expires_at)}`, fd(i.created_at)]));
    audit.forEach(a => rows.push(['Journal', a.actor_email || 'Système', a.action, a.detail, fdt(a.created_at)]));
    downloadCsv(`acces-${norm(companyName).replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`, rows);
    toast('Export téléchargé');
  }
  return <>
    <div className="ui-kpis">
      <Kpi icon="team" label="Utilisateurs actifs" value={active.length} sub={<>{used} / {seats} places utilisées<div className="ui-gauge" style={{ marginTop: 8 }}><i style={{ width: `${Math.min(100, used / seats * 100)}%` }} /></div></>} />
      <Kpi icon="shield" label="Administrateurs" value={active.filter(m => m.role === 'admin').length} sub="peuvent gérer l’équipe" />
      <Kpi icon="mail" label="Invitations en attente" value={invites.length} sub="valables 14 jours" hot={invites.length > 0} />
      <Kpi icon="user" label="Comptes désactivés" value={(members || []).filter(m => m.status === 'disabled').length} sub="n’ont plus accès" />
    </div>

    <section className="ui-card">
      <h2>Membres de l’équipe <span className="ui-row"><button className="ui-btn pri" type="button" onClick={() => setInviting(true)} disabled={used >= seats && !inviting}><Icon name="plus" size={16} />Inviter une personne</button></span></h2>
      {used >= seats ? <p className="ui-alert warn" style={{ marginTop: 0 }}>Toutes les places de l’abonnement sont utilisées ({seats}). Désactivez un compte ou contactez LazeOne pour en ajouter.</p> : null}
      <div className="ui-row" style={{ justifyContent: 'space-between', marginBottom: 12 }}>
        <Seg label="Filtrer" value={f} onChange={setF} options={[['all', 'Tous', (members || []).length], ['admin', 'Administrateurs'], ['member', 'Membres'], ['disabled', 'Désactivés']]} />
        <Search value={q} onChange={setQ} placeholder="Rechercher un nom ou un e-mail" />
      </div>
      {members === null ? <div className="ui-empty">Chargement…</div> : sorted.length ? <div className="ui-tw"><table className="ui-table"><thead><tr>{th('name', 'Personne')}{th('role', 'Rôle')}{th('status', 'Accès')}{th('date', 'Membre depuis')}<th className="r">Actions</th></tr></thead><tbody>
        {sorted.map(m => {
          const me = m.user_id === session?.userId;
          return <tr key={m.user_id}>
            <td><Who name={m.full_name || m.email} sub={m.full_name ? m.email : undefined} />{me ? <span className="ui-tag" style={{ marginLeft: 8 }}>vous</span> : null}</td>
            <td><select className="ui-select" style={{ width: 'auto', padding: '6px 10px', fontSize: 14 }} aria-label={`Rôle de ${m.email}`} value={m.role} disabled={m.status !== 'active'} onChange={e => act(() => api.updateMember(cid, m.user_id, e.target.value as Role, m.status), 'Rôle mis à jour')}><option value="admin">Administrateur</option><option value="member">Membre</option></select></td>
            <td>{m.status === 'active' ? <Badge tone="ok">Actif</Badge> : <Badge tone="grey">Désactivé</Badge>}</td>
            <td>{fd(m.created_at)}</td>
            <td className="r"><span className="ui-row" style={{ justifyContent: 'flex-end' }}>
              {m.status === 'active'
                ? <button className="ui-btn sm" type="button" onClick={async () => { if (await confirm({ title: 'Désactiver ce compte ?', text: <>{m.full_name || m.email} n’aura plus accès à l’espace de {companyName}. Vous pourrez le réactiver à tout moment.</>, ok: 'Désactiver' })) act(() => api.updateMember(cid, m.user_id, m.role, 'disabled'), 'Compte désactivé'); }}>Désactiver</button>
                : <button className="ui-btn sm" type="button" onClick={() => act(() => api.updateMember(cid, m.user_id, m.role, 'active'), 'Compte réactivé')}>Réactiver</button>}
              <button className="ui-btn sm danger" type="button" onClick={async () => { if (await confirm({ title: 'Retirer de l’équipe ?', text: <>{m.full_name || m.email} sera retiré de {companyName}. Son compte personnel n’est pas supprimé.</>, ok: 'Retirer', danger: true })) act(() => api.removeMember(cid, m.user_id), 'Personne retirée de l’équipe'); }}>Retirer</button>
            </span></td>
          </tr>;
        })}
      </tbody></table></div> : <div className="ui-empty">Aucune personne ne correspond.</div>}
      <p className="ui-note" style={{ marginTop: 12 }}><b>Administrateur</b> : gère l’équipe (invitations, rôles, accès). <b>Membre</b> : utilise les modules de l’entreprise. Il reste toujours au moins un administrateur actif.</p>
    </section>

    <section className="ui-card">
      <h2>Invitations en attente <small>seules ces adresses peuvent se connecter ; valables 14 jours</small></h2>
      {invites.length ? <div className="ui-tw"><table className="ui-table"><thead><tr><th>E-mail</th><th>Rôle</th><th>Envoyée le</th><th>Expire le</th><th className="r">Actions</th></tr></thead><tbody>
        {invites.map(i => <tr key={i.id}><td><Who name={i.email} size={30} /></td><td>{ROLE[i.role]}</td><td>{fd(i.created_at)}</td><td>{fd(i.expires_at)}</td><td className="r"><span className="ui-row" style={{ justifyContent: 'flex-end' }}>
          <button className="ui-btn sm" type="button" onClick={() => copy(`${location.origin}/connexion?email=${encodeURIComponent(i.email)}`)}>Copier le lien</button>
          <button className="ui-btn sm" type="button" onClick={() => act(async () => { await api.invite(cid, i.email, i.role); }, 'Invitation renvoyée')}>Renvoyer</button>
          <button className="ui-btn sm danger" type="button" onClick={() => act(() => api.cancelInvitation(i.id), 'Invitation annulée')}>Annuler</button>
        </span></td></tr>)}
      </tbody></table></div> : <div className="ui-empty">Aucune invitation en attente.</div>}
    </section>

    <section className="ui-card">
      <h2>Historique des accès <span className="ui-row"><small>{audit.length} action{audit.length > 1 ? 's' : ''}</small><button className="ui-btn sm" type="button" onClick={exportCsv}><Icon name="download" size={16} />Exporter (CSV)</button></span></h2>
      {audit.length ? <ul className="ui-feed">{audit.slice(0, 15).map(a => <li key={a.id}><Who name={a.actor_email || 'Système'} size={28} /><div><b style={{ textTransform: 'capitalize' }}>{a.action}</b><p>{a.detail}</p></div><time>{fdt(a.created_at)}</time></li>)}</ul> : <div className="ui-empty">Les invitations, changements de rôle et retraits apparaîtront ici.</div>}
    </section>

    {inviting ? <Modal title="Inviter une personne" onClose={() => setInviting(false)}><form className="ui-stack" onSubmit={submitInvite}>
      <label className="ui-field">Adresse e-mail<input name="email" type="email" required placeholder="prenom@entreprise.fr" /></label>
      <label className="ui-field">Rôle<select name="role" defaultValue="member"><option value="member">Membre : utilise les modules</option><option value="admin">Administrateur : gère aussi l’équipe</option></select></label>
      <p className="ui-note">Seule cette adresse pourra se connecter, avec un code reçu par e-mail (pas de mot de passe). Si la personne a déjà un compte LazeOne, elle rejoint l’équipe immédiatement.</p>
      <div className="ui-row end"><button className="ui-btn" type="button" onClick={() => setInviting(false)}>Annuler</button><button className="ui-btn pri" type="submit">Envoyer l’invitation</button></div>
    </form></Modal> : null}
    {link ? <Modal title="Invitation créée" onClose={() => setLink(null)}><div className="ui-stack">
      <p style={{ margin: 0 }}>L’invitation pour <b>{link.email}</b> est enregistrée{api.demo ? ' (démonstration : aucun e-mail envoyé)' : ', mais l’e-mail automatique n’est pas encore configuré'}. Envoyez-lui ce lien :</p>
      <input className="ui-input" readOnly value={link.url} onFocus={e => e.currentTarget.select()} aria-label="Lien de connexion" />
      <div className="ui-row end"><button className="ui-btn" type="button" onClick={() => copy(link.url)}>Copier le lien</button><a className="ui-btn pri" href={`mailto:${link.email}?subject=${encodeURIComponent('Invitation à rejoindre ' + companyName + ' sur LazeOne')}&body=${encodeURIComponent('Bonjour,\n\nVous êtes invité(e) à rejoindre l’espace ' + companyName + ' sur LazeOne. Connectez-vous avec cette adresse e-mail : vous recevrez un code à 6 chiffres (pas de mot de passe).\n' + link.url + '\n\nÀ bientôt !')}`}>Ouvrir ma messagerie</a></div>
    </div></Modal> : null}
  </>;
}
