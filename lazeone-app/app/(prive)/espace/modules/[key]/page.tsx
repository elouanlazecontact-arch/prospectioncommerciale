'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/Auth';
import { Icon } from '@/components/ui';
import type { Module } from '@/lib/types';

const DEMO: Record<string, string> = { clients: '/demos/clients.html', prospection: '/demos/prospection.html', reservations: '/demos/reservations.html', surmesure: '/demos/surmesure.html' };
export default function ModulePage() {
  const { key } = useParams<{ key: string }>();
  const { api, current } = useAuth();
  const [mod, setMod] = useState<Module | null>(null);
  useEffect(() => { api.modules().then(ms => setMod(ms.find(m => m.key === key) || null)).catch(() => {}); }, [api, key]);
  const allowed = current && current.status === 'active' && current.company.status !== 'suspended' && current.modules.includes(key);
  if (!current) return null;
  if (!allowed) return <div className="ui-card"><h2>Module non disponible</h2><p style={{ margin: 0 }}>Ce module n’est pas activé pour {current.company.name}.</p><p><Link className="ui-btn" href="/espace">Retour à l’accueil</Link></p></div>;
  return <>
    <div className="ui-head"><h1>{mod?.name || key}</h1>{DEMO[key] ? <a className="ui-btn sm" href={DEMO[key]} target="_blank" rel="noopener"><Icon name="ext" size={15} />Plein écran</a> : null}<p>{mod?.description}</p></div>
    <p className="ui-alert info" style={{ margin: 0 }}>Version de démonstration du module : les données sont fictives et restent dans votre navigateur. La version reliée à votre base arrive à l’étape suivante.</p>
    {DEMO[key] ? <iframe title={mod?.name || key} src={DEMO[key]} style={{ width: '100%', height: 'calc(100vh - 230px)', minHeight: 560, border: '1px solid #EEF1F5', borderRadius: 18, background: '#fff' }} /> : <div className="ui-empty">Ce module est en cours de développement.</div>}
  </>;
}
