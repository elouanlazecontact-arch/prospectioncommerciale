'use client';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/Auth';
import { Badge, Who, useUI } from '@/components/ui';

export default function Compte() {
  const { api, profile, companies, refresh } = useAuth();
  const { toast } = useUI();
  const [busy, setBusy] = useState(false);
  async function saveName(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const v = new FormData(e.currentTarget); setBusy(true); try { await api.updateProfile(String(v.get('full_name')).trim()); await refresh(); toast('Nom enregistré'); } catch (er) { toast((er as Error).message, true); } finally { setBusy(false); } }
  async function savePw(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = e.currentTarget; const v = new FormData(f); const a = String(v.get('p1')), b = String(v.get('p2')); if (a.length < 8) return toast('8 caractères minimum', true); if (a !== b) return toast('Les deux mots de passe ne sont pas identiques', true); setBusy(true); try { await api.updatePassword(a); f.reset(); toast('Mot de passe modifié'); } catch (er) { toast((er as Error).message, true); } finally { setBusy(false); } }
  return <>
    <div className="ui-head"><h1>Mon compte</h1></div>
    <div className="ui-grid2">
      <form className="ui-card ui-stack" onSubmit={saveName}><h2>Profil</h2><Who name={profile?.full_name || profile?.email || ''} sub={profile?.email} size={44} /><label className="ui-field">Nom et prénom<input name="full_name" defaultValue={profile?.full_name} required /></label><div className="ui-row"><button className="ui-btn pri" disabled={busy}>Enregistrer</button></div></form>
      <form className="ui-card ui-stack" onSubmit={savePw}><h2>Mot de passe</h2><label className="ui-field">Nouveau mot de passe<input name="p1" type="password" minLength={8} required autoComplete="new-password" /></label><label className="ui-field">Confirmation<input name="p2" type="password" minLength={8} required autoComplete="new-password" /></label><div className="ui-row"><button className="ui-btn pri" disabled={busy}>Modifier</button></div></form>
    </div>
    <section className="ui-card"><h2>Mes entreprises</h2>{companies.length ? <table className="ui-table"><tbody>{companies.map(c => <tr key={c.company.id}><td><Who name={c.company.name} sub={c.company.city} /></td><td>{c.role === 'admin' ? 'Administrateur' : 'Membre'}</td><td>{c.status === 'active' ? <Badge tone="ok">Accès actif</Badge> : <Badge tone="grey">Désactivé</Badge>}</td></tr>)}</tbody></table> : <div className="ui-empty">Aucune entreprise.</div>}</section>
  </>;
}
