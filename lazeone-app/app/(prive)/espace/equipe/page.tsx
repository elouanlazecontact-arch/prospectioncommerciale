'use client';
import { useAuth } from '@/components/Auth';
import { TeamManager } from '@/components/Team';

export default function Equipe() {
  const { current } = useAuth();
  if (!current) return <div className="ui-empty">Aucune entreprise sélectionnée.</div>;
  if (current.role !== 'admin' || current.status !== 'active') return <div className="ui-card"><h2>Accès réservé</h2><p style={{ margin: 0 }}>Seuls les administrateurs de {current.company.name} peuvent gérer l’équipe.</p></div>;
  return <>
    <div className="ui-head"><h1>Équipe</h1><p>Les personnes qui ont accès à l’espace {current.company.name}.</p></div>
    <TeamManager cid={current.company.id} seats={current.company.seats} companyName={current.company.name} />
  </>;
}
