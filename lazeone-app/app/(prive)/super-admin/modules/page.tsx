'use client';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '@/components/Auth';
import { Badge, Icon, Modal, Switch, eur, useUI } from '@/components/ui';
import type { CompanyRow, Module } from '@/lib/types';

export default function Modules() {
  const { api } = useAuth();
  const { toast } = useUI();
  const [mods, setMods] = useState<Module[] | null>(null);
  const [cos, setCos] = useState<CompanyRow[]>([]);
  const [edit, setEdit] = useState<Module | 'new' | null>(null);
  const load = useCallback(async () => { try { const [m, c] = await Promise.all([api.modules(), api.companies()]); setMods(m); setCos(c); } catch (e) { toast((e as Error).message, true); } }, [api, toast]);
  useEffect(() => { load(); }, [load]);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const m: Module = { key: edit === 'new' ? v.key.trim().toLowerCase() : (edit as Module).key, name: v.name.trim(), description: v.description.trim(), price_monthly: Math.max(0, Number(String(v.price).replace(',', '.')) || 0), sort_order: Number(v.sort_order) || 0, is_active: edit === 'new' ? true : (edit as Module).is_active };
    if (!/^[a-z0-9_-]{2,40}$/.test(m.key)) return toast('Identifiant : lettres minuscules, chiffres, - ou _ (2 à 40 caractères)', true);
    if (edit === 'new' && mods?.some(x => x.key === m.key)) return toast('Cet identifiant existe déjà', true);
    try { await api.saveModule(m); setEdit(null); toast('Module enregistré'); load(); } catch (er) { toast((er as Error).message, true); }
  }
  async function toggle(m: Module, v: boolean) { try { await api.saveModule({ ...m, is_active: v }); toast(v ? 'Module proposé à nouveau' : 'Module retiré du catalogue (les entreprises qui l’ont le gardent)'); load(); } catch (e) { toast((e as Error).message, true); } }
  return <>
    <div className="ui-head"><h1>Catalogue des modules</h1><button className="ui-btn pri" type="button" onClick={() => setEdit('new')}><Icon name="plus" size={16} />Nouveau module</button><p>Les modules que vous pouvez activer pour vos entreprises clientes, avec leur prix mensuel hors taxes.</p></div>
    <section className="ui-card">{mods === null ? <div className="ui-empty">Chargement…</div> : <div className="ui-tw"><table className="ui-table"><thead><tr><th>Module</th><th>Identifiant</th><th className="r">Prix / mois HT</th><th className="r">Entreprises</th><th className="r">Revenu mensuel</th><th>Au catalogue</th><th /></tr></thead><tbody>
      {mods.map(m => { const users = cos.filter(c => c.modules.includes(m.key)); const paying = users.filter(c => c.status === 'active').length; return <tr key={m.key}>
        <td><span className="ui-row" style={{ flexWrap: 'nowrap' }}><span className="ui-mod" style={{ padding: 0, border: 0, background: 'none' }}><span className="mi" style={{ width: 36, height: 36 }}><Icon name={m.key} /></span></span><span><b>{m.name}</b><br /><small className="ui-note">{m.description}</small></span></span></td>
        <td><code>{m.key}</code></td>
        <td className="r"><b>{eur(m.price_monthly)}</b></td>
        <td className="r">{users.length}{users.length !== paying ? <small className="ui-note"> ({paying} payantes)</small> : null}</td>
        <td className="r">{eur(paying * m.price_monthly)}</td>
        <td>{m.is_active ? <Badge tone="ok">Proposé</Badge> : <Badge tone="grey">Retiré</Badge>} <Switch label={`Proposer ${m.name}`} checked={m.is_active} onChange={v => toggle(m, v)} /></td>
        <td className="r"><button className="ui-btn sm" type="button" onClick={() => setEdit(m)}>Modifier</button></td>
      </tr>; })}
    </tbody></table></div>}<p className="ui-note" style={{ marginTop: 12 }}>Retirer un module du catalogue empêche de l’activer pour de nouvelles entreprises ; celles qui l’ont déjà le conservent.</p></section>
    {edit ? <Modal title={edit === 'new' ? 'Nouveau module' : `Modifier ${(edit as Module).name}`} onClose={() => setEdit(null)}><form className="ui-stack" onSubmit={save}>
      {edit === 'new' ? <label className="ui-field">Identifiant <small>court, sans espace, définitif (ex. stock)</small><input name="key" required pattern="[a-z0-9_-]{2,40}" /></label> : null}
      <label className="ui-field">Nom<input name="name" required defaultValue={edit === 'new' ? '' : edit.name} /></label>
      <label className="ui-field">Description<textarea name="description" rows={2} defaultValue={edit === 'new' ? '' : edit.description} /></label>
      <div className="ui-fgrid"><label className="ui-field">Prix mensuel HT (€)<input name="price" type="number" min={0} step="0.01" defaultValue={edit === 'new' ? 0 : edit.price_monthly} /></label><label className="ui-field">Ordre d’affichage<input name="sort_order" type="number" defaultValue={edit === 'new' ? (mods?.length || 0) + 1 : edit.sort_order} /></label></div>
      <div className="ui-row end"><button className="ui-btn" type="button" onClick={() => setEdit(null)}>Annuler</button><button className="ui-btn pri" type="submit">Enregistrer</button></div>
    </form></Modal> : null}
  </>;
}
