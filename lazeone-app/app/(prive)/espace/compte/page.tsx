'use client';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/components/Auth';
import { Badge, Who, useUI } from '@/components/ui';

export default function Compte() {
  const { api, profile, companies, refresh } = useAuth();
  const { toast } = useUI();
  const [busy, setBusy] = useState(false);
  async function saveName(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const v = new FormData(e.currentTarget); setBusy(true); try { await api.updateProfile(String(v.get('full_name')).trim()); await refresh(); toast('Nom enregistré'); } catch (er) { toast((er as Error).message, true); } finally { setBusy(false); } }
  return <>
    <div className="ui-head"><h1>Mon compte</h1></div>
    <div className="ui-grid2">
      <form className="ui-card ui-stack" onSubmit={saveName}><h2>Profil</h2><Who name={profile?.full_name || profile?.email || ''} sub={profile?.email} size={44} /><label className="ui-field">Nom et prénom<input name="full_name" defaultValue={profile?.full_name} required /></label><div className="ui-row"><button className="ui-btn pri" disabled={busy}>Enregistrer</button></div></form>
      <section className="ui-card ui-stack"><h2>Connexion sécurisée</h2><p className="ui-note" style={{ fontSize: 14.5 }}>Votre compte n’a pas de mot de passe : à chaque connexion, un code à 6 chiffres est envoyé à <b style={{ color: '#0F172A' }}>{profile?.email}</b>. Personne ne peut donc voler ou deviner un mot de passe.</p><p className="ui-note">Vous changez d’adresse e-mail ? Demandez à l’administrateur de votre entreprise de vous réinviter avec la nouvelle.</p></section>
    </div>
    <section className="ui-card"><h2>Mes entreprises</h2>{companies.length ? <table className="ui-table"><tbody>{companies.map(c => <tr key={c.company.id}><td><Who name={c.company.name} sub={c.company.city} /></td><td>{c.role === 'admin' ? 'Administrateur' : 'Membre'}</td><td>{c.status === 'active' ? <Badge tone="ok">Accès actif</Badge> : <Badge tone="grey">Désactivé</Badge>}</td></tr>)}</tbody></table> : <div className="ui-empty">Aucune entreprise.</div>}</section>
  </>;
}
