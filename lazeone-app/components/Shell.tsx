'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './Auth';
import { Avatar, Icon } from './ui';
import { leaveDemo, resetDemo } from '@/lib/data';
import type { Module } from '@/lib/types';

export function DemoBar() {
  const { api } = useAuth();
  if (!api.demo) return null;
  return <div className="ui-demo">Mode démonstration : données fictives enregistrées seulement dans ce navigateur.<button type="button" onClick={() => { resetDemo(); location.href = '/connexion'; }}>Remettre à zéro</button>{process.env.NEXT_PUBLIC_SUPABASE_URL ? <button type="button" onClick={() => { leaveDemo(); location.href = '/connexion'; }}>Quitter la démo</button> : null}</div>;
}

/* Garde : redirige vers la connexion si besoin, et vers l'accueil si le rôle ne convient pas. */
export function Gate({ need, children }: { need: 'user' | 'super'; children: ReactNode }) {
  const { ready, session, profile } = useAuth();
  const router = useRouter();
  const ok = ready && session && (need === 'user' || profile?.is_super_admin);
  useEffect(() => {
    if (!ready) return;
    if (!session) router.replace('/connexion');
    else if (need === 'super' && profile && !profile.is_super_admin) router.replace('/espace');
  }, [ready, session, profile, need, router]);
  if (!ok) return <div style={{ minHeight: '60vh', display: 'grid', placeItems: 'center', color: '#64748B' }}>Chargement…</div>;
  return <>{children}</>;
}

export function Shell({ children }: { children: ReactNode }) {
  const { api, profile, companies, current, setCurrent, session } = useAuth();
  const path = usePathname();
  const [mods, setMods] = useState<Module[]>([]);
  useEffect(() => { if (session) api.modules().then(setMods).catch(() => setMods([])); }, [api, session]);
  const isAdmin = current?.role === 'admin' && current.status === 'active';
  const L = ({ href, icon, children: c, exact }: { href: string; icon: string; children: ReactNode; exact?: boolean }) => {
    const on = exact ? path === href : path === href || path.startsWith(href + '/');
    return <Link href={href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}><Icon name={icon} />{c}</Link>;
  };
  return <>
    <DemoBar />
    <header className="ui-top">
      <Link href="/" className="ui-brand"><span className="ui-logo">L</span>LazeOne</Link>
      {profile?.is_super_admin ? <span className="ui-chip coral hide-s">Super-admin</span> : null}
      <Link href="/espace/compte" className="ui-chip" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, textDecoration: 'none' }}><Avatar name={profile?.full_name || profile?.email || '?'} size={22} /><span className="hide-s">{profile?.full_name || profile?.email}</span></Link>
      <button className="ui-btn sm" type="button" aria-label="Déconnexion" onClick={async () => { await api.signOut(); location.href = '/connexion'; }}><Icon name="logout" size={16} /><span className="hide-s">Déconnexion</span></button>
    </header>
    <div className="ui-wrap">
      <nav className="ui-side" aria-label="Menu principal">
        {companies.length ? <div className="co"><Avatar name={current?.company.name || '?'} size={36} /><div style={{ minWidth: 0, flex: 1 }}><b>{current?.company.name}</b><small>{current?.role === 'admin' ? 'Administrateur' : 'Membre'}</small>{companies.length > 1 ? <select className="ui-select" aria-label="Changer d’entreprise" value={current?.company.id} onChange={e => setCurrent(e.target.value)}>{companies.map(c => <option key={c.company.id} value={c.company.id}>{c.company.name}</option>)}</select> : null}</div></div> : null}
        {companies.length ? <>
          <div className="sec">Mon entreprise</div>
          <L href="/espace" icon="home" exact>Accueil</L>
          {mods.filter(m => current?.modules.includes(m.key)).map(m => <L key={m.key} href={`/espace/modules/${m.key}`} icon={m.key}>{m.name}</L>)}
          {isAdmin ? <L href="/espace/equipe" icon="team">Équipe</L> : null}
        </> : <L href="/espace" icon="home" exact>Accueil</L>}
        {profile?.is_super_admin ? <>
          <div className="sec">LazeOne</div>
          <L href="/super-admin" icon="building" exact>Entreprises</L>
          <L href="/super-admin/modules" icon="modules">Modules</L>
          <L href="/super-admin/acces" icon="shield">Super-admins</L>
        </> : null}
        <div className="sec">Compte</div>
        <L href="/espace/compte" icon="user">Mon compte</L>
      </nav>
      <main className="ui-main" id="contenu">{children}</main>
    </div>
  </>;
}
