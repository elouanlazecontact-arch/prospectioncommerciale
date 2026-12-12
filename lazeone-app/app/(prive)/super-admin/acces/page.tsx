'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/Auth';
import { Who, fd, useUI } from '@/components/ui';
import type { Profile } from '@/lib/types';

export default function Acces() {
  const { api, session } = useAuth();
  const { toast, confirm } = useUI();
  const [list, setList] = useState<Profile[] | null>(null);
  const load = useCallback(async () => { try { setList(await api.superAdmins()); } catch (e) { toast((e as Error).message, true); } }, [api, toast]);
  useEffect(() => { load(); }, [load]);
  async function add(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const f = e.currentTarget; const email = String(new FormData(f).get('email')); if (!(await confirm({ title: 'Donner l’accès super-admin ?', text: <><b>{email}</b> pourra voir et modifier toutes les entreprises clientes, leurs modules et leurs équipes.</>, ok: 'Donner l’accès' }))) return; try { await api.setSuperAdmin(email, true); f.reset(); toast('Accès super-admin accordé'); load(); } catch (er) { toast((er as Error).message, true); } }
  async function remove(p: Profile) { if (!(await confirm({ title: 'Retirer l’accès super-admin ?', text: <>{p.full_name || p.email} ne pourra plus gérer les entreprises clientes.</>, ok: 'Retirer', danger: true }))) return; try { await api.setSuperAdmin(p.email, false); toast('Accès retiré'); load(); } catch (er) { toast((er as Error).message, true); } }
  return <>
    <div className="ui-head"><h1>Super-admins</h1><p>Les personnes de l’équipe LazeOne qui gèrent toutes les entreprises clientes.</p></div>
    <section className="ui-card"><h2>Personnes ayant l’accès</h2>{list === null ? <div className="ui-empty">Chargement…</div> : <table className="ui-table"><tbody>{list.map(p => <tr key={p.id}><td><Who name={p.full_name || p.email} sub={p.email} /></td><td>{p.id.startsWith('pending:') ? <span className="ui-tag">en attente de première connexion</span> : <>depuis le {fd(p.created_at)}</>}</td><td className="r">{p.id === session?.userId ? <span className="ui-tag">vous</span> : <button className="ui-btn sm danger" type="button" onClick={() => remove(p)}>Retirer</button>}</td></tr>)}</tbody></table>}</section>
    <form className="ui-card ui-stack" onSubmit={add}><h2>Ajouter un super-admin</h2><p className="ui-note">L’adresse est ajoutée à la liste blanche : la personne pourra se connecter avec un code reçu par e-mail et aura directement l’accès super-admin.</p><div className="ui-row"><input className="ui-input" name="email" type="email" required placeholder="prenom@lazeone.com" style={{ flex: 1, minWidth: 220 }} aria-label="E-mail" /><button className="ui-btn pri" type="submit">Donner l’accès</button></div></form>
  </>;
}
