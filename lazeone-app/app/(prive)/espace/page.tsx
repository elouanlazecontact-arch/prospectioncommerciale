'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/Auth';
import { Badge, Icon, Kpi } from '@/components/ui';
import type { Module } from '@/lib/types';

export default function Accueil() {
  const { api, profile, current, companies } = useAuth();
  const [mods, setMods] = useState<Module[]>([]);
  const [team, setTeam] = useState<number | null>(null);
  useEffect(() => { api.modules().then(setMods).catch(() => {}); }, [api]);
  useEffect(() => { if (current && current.role === 'admin') api.members(current.company.id).then(m => setTeam(m.filter(x => x.status === 'active').length)).catch(() => setTeam(null)); else setTeam(null); }, [api, current]);
  const first = (profile?.full_name || '').split(' ')[0];
  if (!companies.length) return <>
    <div className="ui-head"><h1>Bonjour {first}</h1><p>Votre compte est prêt.</p></div>
    {profile?.is_super_admin ? <div className="ui-card ui-stack"><h2>Espace LazeOne</h2><p style={{ margin: 0 }}>Vous êtes super-admin : gérez les entreprises clientes et leurs modules.</p><div className="ui-row"><Link className="ui-btn pri" href="/super-admin"><Icon name="building" size={16} />Gérer les entreprises</Link></div></div>
      : <div className="ui-card ui-stack"><h2>Aucune entreprise pour l’instant</h2><p style={{ margin: 0 }}>Votre compte n’est rattaché à aucune entreprise. Demandez à l’administrateur de votre entreprise de vous inviter avec l’adresse <b>{profile?.email}</b>, puis reconnectez-vous.</p></div>}
  </>;
  if (!current) return null;
  const c = current.company;
  const suspended = c.status === 'suspended';
  const enabled = mods.filter(m => current.modules.includes(m.key));
  return <>
    <div className="ui-head"><h1>Bonjour {first}</h1><p>Espace <b>{c.name}</b> · {current.role === 'admin' ? 'administrateur' : 'membre'}</p></div>
    {suspended ? <p className="ui-alert bad" style={{ margin: 0 }}>L’accès de {c.name} est suspendu. Contactez LazeOne pour le rétablir.</p> : null}
    {current.status === 'disabled' ? <p className="ui-alert bad" style={{ margin: 0 }}>Votre accès à {c.name} a été désactivé par un administrateur.</p> : null}
    {c.status === 'trial' ? <p className="ui-alert info" style={{ margin: 0 }}>Votre entreprise est en période d’essai.</p> : null}
    <div className="ui-kpis">
      <Kpi icon="modules" label="Modules actifs" value={enabled.length} sub={enabled.map(m => m.name).join(', ') || 'aucun'} />
      {team != null ? <Kpi icon="team" label="Équipe" value={team} sub={`${c.seats} places dans l’abonnement`} /> : null}
      <Kpi icon="shield" label="Statut" value={c.status === 'active' ? 'Actif' : c.status === 'trial' ? 'Essai' : 'Suspendu'} sub={`client depuis le ${new Date(c.created_at).toLocaleDateString('fr-FR')}`} />
    </div>
    <section className="ui-card"><h2>Vos modules</h2>
      {enabled.length ? <div className="ui-mods">{enabled.map(m => <Link key={m.key} className="ui-mod" href={suspended || current.status === 'disabled' ? '#' : `/espace/modules/${m.key}`}><span className="mi"><Icon name={m.key} size={22} /></span><b>{m.name}</b><p>{m.description}</p><span className="ui-row" style={{ marginTop: 'auto' }}><Badge tone="ok">Activé</Badge></span></Link>)}</div> : <div className="ui-empty">Aucun module activé pour le moment.</div>}
      {mods.filter(m => !current.modules.includes(m.key) && m.is_active).length ? <><h2 style={{ marginTop: 22 }}>Disponibles sur demande</h2><div className="ui-mods">{mods.filter(m => !current.modules.includes(m.key) && m.is_active).map(m => <div key={m.key} className="ui-mod off"><span className="mi"><Icon name={m.key} size={22} /></span><b>{m.name}</b><p>{m.description}</p><a className="ui-btn sm" style={{ alignSelf: 'flex-start' }} href={`mailto:elouanlaze.contact@gmail.com?subject=${encodeURIComponent('Activation du module ' + m.name + ' pour ' + c.name)}`}>Demander l’activation</a></div>)}</div></> : null}
    </section>
    {current.role === 'admin' ? <section className="ui-card ui-row" style={{ justifyContent: 'space-between' }}><div><b>Gérer votre équipe</b><p className="ui-note">Invitez vos collaborateurs, choisissez leur rôle, retirez un accès.</p></div><Link className="ui-btn pri" href="/espace/equipe"><Icon name="team" size={16} />Ouvrir l’équipe</Link></section> : null}
  </>;
}
