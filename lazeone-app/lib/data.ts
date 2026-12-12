'use client';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { AuditEntry, Company, CompanyRow, Invitation, Member, Module, ModuleBackup, ModuleDoc, MyCompany, NewCompany, Profile, Role, MemberStatus } from './types';

export interface Api {
  demo: boolean;
  session(): Promise<{ userId: string; email: string } | null>;
  onAuth(cb: (event: string) => void): () => void;
  /** Demande un code à 6 chiffres (envoyé seulement si l'adresse est sur la liste blanche). */
  requestCode(email: string): Promise<string>;
  /** Vérifie le code et ouvre la session. */
  verifyCode(email: string, code: string): Promise<void>;
  signOut(): Promise<void>;
  profile(): Promise<Profile | null>;
  updateProfile(fullName: string): Promise<void>;
  acceptInvitations(): Promise<number>;
  myCompanies(): Promise<MyCompany[]>;
  modules(): Promise<Module[]>;
  saveModule(m: Module): Promise<void>;
  companies(): Promise<CompanyRow[]>;
  company(id: string): Promise<Company | null>;
  companyModules(id: string): Promise<string[]>;
  createCompany(n: NewCompany): Promise<{ id: string; emailSent: boolean }>;
  updateCompany(id: string, patch: Partial<Company>): Promise<void>;
  setCompanyModule(id: string, key: string, enabled: boolean): Promise<void>;
  deleteCompany(id: string): Promise<void>;
  members(cid: string): Promise<Member[]>;
  invitations(cid: string): Promise<Invitation[]>;
  audit(cid: string): Promise<AuditEntry[]>;
  invite(cid: string, email: string, role: Role): Promise<{ emailSent: boolean }>;
  updateMember(cid: string, uid: string, role: Role, status: MemberStatus): Promise<void>;
  removeMember(cid: string, uid: string): Promise<void>;
  cancelInvitation(id: string): Promise<void>;
  /** Données d'un outil (une entreprise, un module). */
  moduleLoad(cid: string, key: string): Promise<ModuleDoc>;
  /** Enregistre ; lève « conflit » si quelqu'un a modifié entre-temps. Renvoie la nouvelle version. */
  moduleSave(cid: string, key: string, data: unknown, version: number): Promise<number>;
  moduleBackups(cid: string, key: string): Promise<ModuleBackup[]>;
  restoreBackup(cid: string, key: string, id: number): Promise<void>;
  superAdmins(): Promise<Profile[]>;
  setSuperAdmin(email: string, flag: boolean): Promise<void>;
}

const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
export const hasBackend = Boolean(URL_ && KEY);

const err = (e: { message?: string } | null) => { if (e) throw new Error(translate(e.message || 'Erreur')); };
export function translate(m: string) {
  if (/expired|invalid|otp|token/i.test(m)) return 'Code incorrect ou expiré : demandez-en un nouveau.';
  if (/rate limit/i.test(m)) return 'Trop de tentatives : réessayez dans quelques minutes.';
  if (/duplicate key|unique/i.test(m)) return 'Cet élément existe déjà.';
  return m;
}

/* ===================== Supabase ===================== */
function supabaseApi(): Api {
  const sb: SupabaseClient = createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  const uid = async () => (await sb.auth.getSession()).data.session?.user.id || '';
  const sendInviteMail = async (cid: string, email: string) => {
    try {
      const token = (await sb.auth.getSession()).data.session?.access_token;
      const r = await fetch('/api/invite', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ company_id: cid, email }) });
      const j = await r.json().catch(() => ({}));
      return Boolean(j.sent);
    } catch { return false; }
  };
  const api: Api = {
    demo: false,
    async session() { const s = (await sb.auth.getSession()).data.session; return s ? { userId: s.user.id, email: s.user.email || '' } : null; },
    onAuth(cb) { const { data } = sb.auth.onAuthStateChange(ev => cb(ev)); return () => data.subscription.unsubscribe(); },
    async requestCode(email) {
      const r = await fetch('/api/code', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const j = await r.json().catch(() => ({ ok: false, message: 'Service indisponible, réessayez.' }));
      if (!j.ok) throw new Error(j.message || 'Service indisponible, réessayez.');
      return j.message as string;
    },
    async verifyCode(email, code) { const { error } = await sb.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' }); err(error); },
    async signOut() { await sb.auth.signOut(); },
    async profile() { const id = await uid(); if (!id) return null; const { data, error } = await sb.from('profiles').select('*').eq('id', id).maybeSingle(); err(error); return data as Profile | null; },
    async updateProfile(full_name) { const { error } = await sb.from('profiles').update({ full_name }).eq('id', await uid()); err(error); },
    async acceptInvitations() { const { data, error } = await sb.rpc('accept_invitations'); err(error); return (data as number) || 0; },
    async myCompanies() {
      const id = await uid();
      const { data: ms, error } = await sb.from('memberships').select('*').eq('user_id', id); err(error);
      if (!ms?.length) return [];
      const ids = ms.map(m => m.company_id);
      const [{ data: cs, error: e2 }, { data: cm, error: e3 }] = await Promise.all([sb.from('companies').select('*').in('id', ids), sb.from('company_modules').select('*').in('company_id', ids).eq('enabled', true)]);
      err(e2); err(e3);
      return ms.map(m => ({ company: (cs || []).find(c => c.id === m.company_id) as Company, role: m.role, status: m.status, modules: (cm || []).filter(x => x.company_id === m.company_id).map(x => x.module_key) })).filter(x => x.company);
    },
    async modules() { const { data, error } = await sb.from('modules').select('*').order('sort_order'); err(error); return (data || []).map(m => ({ ...m, price_monthly: Number(m.price_monthly) })) as Module[]; },
    async saveModule(m) { const { error } = await sb.from('modules').upsert(m); err(error); },
    async companies() {
      const [c, cm, ms, inv] = await Promise.all([sb.from('companies').select('*').order('created_at', { ascending: false }), sb.from('company_modules').select('*').eq('enabled', true), sb.from('memberships').select('company_id,role,status'), sb.from('invitations').select('company_id').is('accepted_at', null)]);
      err(c.error); err(cm.error); err(ms.error); err(inv.error);
      return (c.data || []).map(x => ({ ...x, modules: (cm.data || []).filter(m => m.company_id === x.id).map(m => m.module_key), members: (ms.data || []).filter(m => m.company_id === x.id && m.status === 'active').length, admins: (ms.data || []).filter(m => m.company_id === x.id && m.status === 'active' && m.role === 'admin').length, pending: (inv.data || []).filter(i => i.company_id === x.id).length })) as CompanyRow[];
    },
    async company(id) {
      const [{ data, error }, { data: n }] = await Promise.all([sb.from('companies').select('*').eq('id', id).maybeSingle(), sb.from('company_notes').select('notes').eq('company_id', id).maybeSingle()]); err(error);
      return data ? { ...data, notes: n?.notes || '' } as Company : null;
    },
    async companyModules(id) { const { data, error } = await sb.from('company_modules').select('*').eq('company_id', id).eq('enabled', true); err(error); return (data || []).map(x => x.module_key); },
    async createCompany(n) {
      const { modules, admin_email, notes, ...c } = n;
      const { data, error } = await sb.from('companies').insert(c).select('id').single(); err(error);
      const id = (data as { id: string }).id;
      if (notes) { const { error: en } = await sb.from('company_notes').insert({ company_id: id, notes }); err(en); }
      if (modules.length) { const { error: e2 } = await sb.from('company_modules').insert(modules.map(k => ({ company_id: id, module_key: k, enabled: true }))); err(e2); }
      let emailSent = false;
      if (admin_email) { const { error: e3 } = await sb.rpc('invite_member', { cid: id, p_email: admin_email, p_role: 'admin' }); err(e3); emailSent = await sendInviteMail(id, admin_email); }
      return { id, emailSent };
    },
    async updateCompany(id, patch) {
      const { notes, ...rest } = patch;
      if (Object.keys(rest).length) { const { error } = await sb.from('companies').update(rest).eq('id', id); err(error); }
      if (notes !== undefined) { const { error } = await sb.from('company_notes').upsert({ company_id: id, notes, updated_at: new Date().toISOString() }); err(error); }
    },
    async moduleLoad(cid, key) {
      const { data, error } = await sb.from('module_data').select('data,version,updated_at,updated_by').eq('company_id', cid).eq('module_key', key).maybeSingle(); err(error);
      if (!data) return { data: null, version: 0, updated_at: null, updated_by: null };
      let who: string | null = null;
      if (data.updated_by) { const { data: p } = await sb.from('profiles').select('full_name,email').eq('id', data.updated_by).maybeSingle(); who = p ? (p.full_name || p.email) : null; }
      return { data: data.data, version: data.version, updated_at: data.updated_at, updated_by: who };
    },
    async moduleSave(cid, key, payload, version) { const { data, error } = await sb.rpc('save_module_data', { cid, k: key, payload, expected: version }); if (error && /conflit/.test(error.message)) throw new Error('conflit'); err(error); return data as number; },
    async moduleBackups(cid, key) { const { data, error } = await sb.from('module_backups').select('id,version,created_at').eq('company_id', cid).eq('module_key', key).order('created_at', { ascending: false }).limit(72); err(error); return (data || []) as ModuleBackup[]; },
    async restoreBackup(_cid, _key, id) { const { error } = await sb.rpc('restore_module_backup', { backup_id: id }); err(error); },
    async setCompanyModule(id, key, enabled) { const { error } = await sb.from('company_modules').upsert({ company_id: id, module_key: key, enabled, updated_at: new Date().toISOString() }); err(error); },
    async deleteCompany(id) { const { error } = await sb.from('companies').delete().eq('id', id); err(error); },
    async members(cid) {
      const { data: ms, error } = await sb.from('memberships').select('*').eq('company_id', cid); err(error);
      const ids = (ms || []).map(m => m.user_id);
      const { data: ps, error: e2 } = ids.length ? await sb.from('profiles').select('id,email,full_name').in('id', ids) : { data: [], error: null }; err(e2);
      return (ms || []).map(m => { const p = (ps || []).find(x => x.id === m.user_id); return { ...m, email: p?.email || '—', full_name: p?.full_name || '' }; }) as Member[];
    },
    async invitations(cid) { const { data, error } = await sb.from('invitations').select('*').eq('company_id', cid).is('accepted_at', null).order('created_at', { ascending: false }); err(error); return (data || []) as Invitation[]; },
    async audit(cid) {
      const { data, error } = await sb.from('audit_log').select('*').eq('company_id', cid).order('created_at', { ascending: false }).limit(100); err(error);
      const ids = [...new Set((data || []).map(a => a.actor).filter(Boolean))];
      const { data: ps } = ids.length ? await sb.from('profiles').select('id,email').in('id', ids) : { data: [] };
      return (data || []).map(a => ({ ...a, actor_email: (ps || []).find(p => p.id === a.actor)?.email })) as AuditEntry[];
    },
    async invite(cid, email, role) { const { error } = await sb.rpc('invite_member', { cid, p_email: email, p_role: role }); err(error); return { emailSent: await sendInviteMail(cid, email) }; },
    async updateMember(cid, u, role, status) { const { error } = await sb.rpc('update_member', { cid, uid: u, p_role: role, p_status: status }); err(error); },
    async removeMember(cid, u) { const { error } = await sb.rpc('remove_member', { cid, uid: u }); err(error); },
    async cancelInvitation(id) { const { error } = await sb.rpc('cancel_invitation', { inv: id }); err(error); },
    async superAdmins() {
      const [{ data, error }, { data: w }] = await Promise.all([sb.from('profiles').select('*').eq('is_super_admin', true), sb.from('staff_whitelist').select('*')]); err(error);
      return [...(data || []), ...(w || []).map(x => ({ id: 'pending:' + x.email, email: x.email, full_name: '', is_super_admin: true, created_at: x.created_at }))] as Profile[];
    },
    async setSuperAdmin(email, flag) {
      const { data, error } = await sb.from('profiles').select('id').eq('email', email.toLowerCase().trim()).maybeSingle(); err(error);
      const e = email.toLowerCase().trim();
      if (!data) { // pas encore de compte : on l'ajoute à la liste blanche du personnel (ou on l'en retire)
        const r = flag ? await sb.from('staff_whitelist').upsert({ email: e }) : await sb.from('staff_whitelist').delete().eq('email', e); err(r.error); return;
      }
      const { error: e2 } = await sb.from('profiles').update({ is_super_admin: flag }).eq('id', data.id); err(e2);
    },
  };
  return api;
}

/* ===================== Mode démo (navigateur uniquement) ===================== */
interface DemoState { profiles: Profile[]; modules: Module[]; companies: Company[]; cmods: { company_id: string; module_key: string; enabled: boolean }[]; memberships: Membership2[]; invitations: Invitation[]; audit: AuditEntry[]; staff?: { email: string; created_at: string }[]; mdata?: Record<string, { data: Record<string, unknown>; version: number; updated_at: string; updated_by: string }>; mback?: { id: number; k: string; data: Record<string, unknown>; version: number; created_at: string }[] }
type Membership2 = { company_id: string; user_id: string; role: Role; status: MemberStatus; created_at: string };
const DKEY = 'lazeone-app-demo-v2';
const days = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
function demoSeed(): DemoState {
  const P = (id: string, email: string, full_name: string, sa = false, d = -60): Profile => ({ id, email, full_name, is_super_admin: sa, created_at: days(d) });
  const profiles = [P('u-elouan', 'elouanlaze.contact@gmail.com', 'Elouan', true, -120), P('u-sophie', 'sophie@boulangerie-martin.fr', 'Sophie Martin'), P('u-lucas', 'lucas@boulangerie-martin.fr', 'Lucas Martin', false, -40), P('u-amina', 'amina@boulangerie-martin.fr', 'Amina Haddad', false, -20), P('u-paul', 'p.girard@girard-btp.fr', 'Paul Girard', false, -90), P('u-ines', 'ines@girard-btp.fr', 'Inès Morel', false, -80), P('u-leo', 'leo@cabinet-durand.fr', 'Léo Durand', false, -10)];
  const modules: Module[] = [
    { key: 'clients', name: 'Clients & facturation', description: 'Fichier clients, devis, factures, paiements, relances', price_monthly: 59, sort_order: 1, is_active: true },
    { key: 'prospection', name: 'Prospection', description: 'Pipeline, appels, rendez-vous, tournées terrain', price_monthly: 49, sort_order: 2, is_active: true },
    { key: 'reservations', name: 'Réservations', description: 'Agenda, réservation en ligne, rappels SMS, caisse', price_monthly: 49, sort_order: 3, is_active: true },
    { key: 'surmesure', name: 'Module sur mesure', description: 'Développé pour le métier du client (ex. suivi de chantiers)', price_monthly: 149, sort_order: 4, is_active: true },
  ];
  const C = (id: string, name: string, city: string, sector: string, status: Company['status'], seats: number, d: number): Company => ({ id, name, siret: '', contact_email: '', address: '', postal_code: '', phone: '', city, sector, status, seats, notes: '', created_at: days(d) });
  const companies = [C('c-boul', 'Boulangerie Martin', 'Asnières-sur-Seine', 'Commerce', 'active', 5, -60), C('c-btp', 'Girard BTP', 'Nanterre', 'BTP', 'active', 10, -95), C('c-cab', 'Cabinet Durand', 'Courbevoie', 'Services', 'trial', 3, -12), C('c-hotel', 'Hôtel du Parc', 'Rueil-Malmaison', 'Hôtellerie', 'suspended', 8, -150)];
  const cm = (c: string, ks: string[]) => ks.map(k => ({ company_id: c, module_key: k, enabled: true }));
  const M = (c: string, u: string, role: Role, status: MemberStatus = 'active', d = -30): Membership2 => ({ company_id: c, user_id: u, role, status, created_at: days(d) });
  return {
    profiles, modules, companies,
    cmods: [...cm('c-boul', ['clients', 'reservations']), ...cm('c-btp', ['clients', 'surmesure']), ...cm('c-cab', ['clients']), ...cm('c-hotel', ['reservations', 'clients'])],
    memberships: [M('c-boul', 'u-sophie', 'admin', 'active', -60), M('c-boul', 'u-lucas', 'member', 'active', -40), M('c-boul', 'u-amina', 'member', 'disabled', -20), M('c-btp', 'u-paul', 'admin', 'active', -90), M('c-btp', 'u-ines', 'member', 'active', -80), M('c-cab', 'u-leo', 'admin', 'active', -10)],
    invitations: [{ id: 'i1', company_id: 'c-boul', email: 'compta@boulangerie-martin.fr', role: 'member', created_at: days(-2), expires_at: days(12), accepted_at: null }, { id: 'i2', company_id: 'c-btp', email: 'chef.chantier@girard-btp.fr', role: 'member', created_at: days(-1), expires_at: days(13), accepted_at: null }],
    audit: [{ id: 1, company_id: 'c-boul', actor: 'u-sophie', action: 'invitation', detail: 'compta@boulangerie-martin.fr (member)', created_at: days(-2) }, { id: 2, company_id: 'c-boul', actor: 'u-sophie', action: 'membre modifié', detail: 'amina@boulangerie-martin.fr → member, disabled', created_at: days(-5) }, { id: 3, company_id: 'c-boul', actor: 'u-lucas', action: 'arrivée', detail: 'lucas@boulangerie-martin.fr', created_at: days(-40) }],
  };
}
function demoApi(): Api {
  const load = (): DemoState => { try { const s = localStorage.getItem(DKEY); if (s) return JSON.parse(s); } catch { /* vide */ } return demoSeed(); };
  let S = load();
  const save = () => { try { localStorage.setItem(DKEY, JSON.stringify(S)); } catch { /* vide */ } };
  const me = () => { try { return sessionStorage.getItem('lazeone-demo-user') || ''; } catch { return ''; } };
  const meP = () => S.profiles.find(p => p.id === me()) || null;
  const isSA = () => !!meP()?.is_super_admin;
  const isAdmin = (cid: string) => isSA() || S.memberships.some(m => m.company_id === cid && m.user_id === me() && m.role === 'admin' && m.status === 'active');
  const deny = () => { throw new Error('Accès refusé'); };
  const canUse = (cid: string, key: string) => S.memberships.some(m => m.company_id === cid && m.user_id === me() && m.status === 'active') && S.companies.find(c => c.id === cid)?.status !== 'suspended' && S.cmods.some(x => x.company_id === cid && x.module_key === key && x.enabled);
  const log = (cid: string, action: string, detail: string) => { S.audit.unshift({ id: Date.now(), company_id: cid, actor: me(), action, detail, created_at: new Date().toISOString() }); };
  const listeners = new Set<(e: string) => void>();
  const wait = () => new Promise(r => setTimeout(r, 120));
  const api: Api = {
    demo: true,
    async session() { const p = meP(); return p ? { userId: p.id, email: p.email } : null; },
    onAuth(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    async requestCode(email) { await wait(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) throw new Error('Adresse e-mail invalide.'); return 'Démonstration : aucun e-mail n’est envoyé, le code est 123456.'; },
    async verifyCode(email, code) {
      await wait(); const e = email.toLowerCase().trim();
      const staff = (S.staff || []).some(x => x.email === e);
      const allowed = staff || S.profiles.some(p => p.email === e) || S.invitations.some(i => i.email === e && !i.accepted_at);
      if (code.trim() !== '123456' || !allowed) throw new Error('Code incorrect ou expiré : demandez-en un nouveau.');
      let p = S.profiles.find(x => x.email === e);
      if (!p) { p = { id: 'u-' + Math.random().toString(36).slice(2, 8), email: e, full_name: '', is_super_admin: staff, created_at: new Date().toISOString() }; S.profiles.push(p); S.staff = (S.staff || []).filter(x => x.email !== e); save(); }
      sessionStorage.setItem('lazeone-demo-user', p.id); listeners.forEach(l => l('SIGNED_IN'));
    },
    async signOut() { sessionStorage.removeItem('lazeone-demo-user'); listeners.forEach(l => l('SIGNED_OUT')); },
    async profile() { return meP(); },
    async updateProfile(n) { const p = meP(); if (p) { p.full_name = n; save(); } },
    async acceptInvitations() { const p = meP(); if (!p) return 0; let n = 0; S.invitations.filter(i => i.email === p.email && !i.accepted_at).forEach(i => { if (!S.memberships.some(m => m.company_id === i.company_id && m.user_id === p.id)) S.memberships.push({ company_id: i.company_id, user_id: p.id, role: i.role, status: 'active', created_at: new Date().toISOString() }); i.accepted_at = new Date().toISOString(); log(i.company_id, 'arrivée', p.email); n++; }); save(); return n; },
    async myCompanies() { await wait(); return S.memberships.filter(m => m.user_id === me()).map(m => ({ company: S.companies.find(c => c.id === m.company_id)!, role: m.role, status: m.status, modules: S.cmods.filter(x => x.company_id === m.company_id && x.enabled).map(x => x.module_key) })).filter(x => x.company); },
    async modules() { return [...S.modules].sort((a, b) => a.sort_order - b.sort_order); },
    async saveModule(m) { if (!isSA()) deny(); const i = S.modules.findIndex(x => x.key === m.key); if (i >= 0) S.modules[i] = m; else S.modules.push(m); save(); },
    async companies() { await wait(); if (!isSA()) deny(); return S.companies.map(c => ({ ...c, modules: S.cmods.filter(x => x.company_id === c.id && x.enabled).map(x => x.module_key), members: S.memberships.filter(m => m.company_id === c.id && m.status === 'active').length, admins: S.memberships.filter(m => m.company_id === c.id && m.status === 'active' && m.role === 'admin').length, pending: S.invitations.filter(i => i.company_id === c.id && !i.accepted_at).length })).sort((a, b) => b.created_at.localeCompare(a.created_at)); },
    async company(id) { return S.companies.find(c => c.id === id) || null; },
    async companyModules(id) { return S.cmods.filter(x => x.company_id === id && x.enabled).map(x => x.module_key); },
    async createCompany(n) { if (!isSA()) deny(); const { modules, admin_email, ...c } = n; const id = 'c-' + Math.random().toString(36).slice(2, 8); S.companies.push({ ...c, id, created_at: new Date().toISOString() }); modules.forEach(k => S.cmods.push({ company_id: id, module_key: k, enabled: true })); save(); if (admin_email) await api.invite(id, admin_email, 'admin'); return { id, emailSent: false }; },
    async updateCompany(id, patch) { if (!isSA()) deny(); Object.assign(S.companies.find(c => c.id === id)!, patch); save(); },
    async moduleLoad(cid, key) {
      await wait(); if (!canUse(cid, key)) deny(); const d = (S.mdata || {})[cid + '|' + key];
      return d ? { data: d.data, version: d.version, updated_at: d.updated_at, updated_by: S.profiles.find(p => p.id === d.updated_by)?.full_name || null } : { data: null, version: 0, updated_at: null, updated_by: null };
    },
    async moduleSave(cid, key, data, version) {
      if (!canUse(cid, key)) deny(); S.mdata = S.mdata || {}; S.mback = S.mback || []; const k = cid + '|' + key; const cur = S.mdata[k];
      if ((cur?.version || 0) !== version) throw new Error('conflit');
      if (cur) { const last = S.mback.filter(b => b.k === k)[0]; if (!last || Date.now() - Date.parse(last.created_at) > 3600e3) S.mback.unshift({ id: Date.now(), k, data: cur.data, version: cur.version, created_at: new Date().toISOString() }); }
      S.mdata[k] = { data: data as Record<string, unknown>, version: version + 1, updated_at: new Date().toISOString(), updated_by: me() };
      try { save(); } catch { throw new Error('Espace de stockage du navigateur plein (démonstration)'); }
      return version + 1;
    },
    async moduleBackups(cid, key) { return (S.mback || []).filter(b => b.k === cid + '|' + key).map(b => ({ id: b.id, version: b.version, created_at: b.created_at })); },
    async restoreBackup(cid, key, id) { const b = (S.mback || []).find(x => x.id === id); if (!b || !isAdmin(cid)) deny(); const cur = (S.mdata || {})[cid + '|' + key]; await api.moduleSave(cid, key, b!.data, cur?.version || 0); log(cid, 'sauvegarde restaurée', key); save(); },
    async setCompanyModule(id, key, enabled) { if (!isSA()) deny(); const x = S.cmods.find(c => c.company_id === id && c.module_key === key); if (x) x.enabled = enabled; else S.cmods.push({ company_id: id, module_key: key, enabled }); save(); },
    async deleteCompany(id) { if (!isSA()) deny(); S.companies = S.companies.filter(c => c.id !== id); S.cmods = S.cmods.filter(c => c.company_id !== id); S.memberships = S.memberships.filter(c => c.company_id !== id); S.invitations = S.invitations.filter(c => c.company_id !== id); save(); },
    async members(cid) { await wait(); return S.memberships.filter(m => m.company_id === cid).map(m => { const p = S.profiles.find(x => x.id === m.user_id); return { ...m, email: p?.email || '—', full_name: p?.full_name || '' }; }); },
    async invitations(cid) { return S.invitations.filter(i => i.company_id === cid && !i.accepted_at); },
    async audit(cid) { return S.audit.filter(a => a.company_id === cid).map(a => ({ ...a, actor_email: S.profiles.find(p => p.id === a.actor)?.email })); },
    async invite(cid, email, role) {
      if (!isAdmin(cid)) deny(); const e = email.toLowerCase().trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw new Error('Adresse e-mail invalide');
      const ex = S.profiles.find(p => p.email === e); if (ex && S.memberships.some(m => m.company_id === cid && m.user_id === ex.id)) throw new Error('Cette personne fait déjà partie de l’équipe');
      const c = S.companies.find(x => x.id === cid)!; const used = S.memberships.filter(m => m.company_id === cid && m.status === 'active').length + S.invitations.filter(i => i.company_id === cid && !i.accepted_at).length;
      if (used >= c.seats && !isSA()) throw new Error(`Nombre maximum d’utilisateurs atteint (${c.seats})`);
      S.invitations = S.invitations.filter(i => !(i.company_id === cid && i.email === e && !i.accepted_at));
      const inv: Invitation = { id: 'i' + Date.now(), company_id: cid, email: e, role, created_at: new Date().toISOString(), expires_at: days(14), accepted_at: null };
      S.invitations.push(inv); log(cid, 'invitation', `${e} (${role})`);
      if (ex) { S.memberships.push({ company_id: cid, user_id: ex.id, role, status: 'active', created_at: new Date().toISOString() }); inv.accepted_at = new Date().toISOString(); }
      save(); return { emailSent: false };
    },
    async updateMember(cid, u, role, status) { if (!isAdmin(cid)) deny(); const others = S.memberships.filter(m => m.company_id === cid && m.role === 'admin' && m.status === 'active' && m.user_id !== u).length; if (!others && (role !== 'admin' || status !== 'active')) throw new Error('L’entreprise doit garder au moins un administrateur actif'); const m = S.memberships.find(x => x.company_id === cid && x.user_id === u)!; m.role = role; m.status = status; log(cid, 'membre modifié', `${S.profiles.find(p => p.id === u)?.email} → ${role}, ${status}`); save(); },
    async removeMember(cid, u) { if (!isAdmin(cid)) deny(); const others = S.memberships.filter(m => m.company_id === cid && m.role === 'admin' && m.status === 'active' && m.user_id !== u).length; if (!others) throw new Error('L’entreprise doit garder au moins un administrateur actif'); log(cid, 'membre retiré', S.profiles.find(p => p.id === u)?.email || ''); S.memberships = S.memberships.filter(m => !(m.company_id === cid && m.user_id === u)); save(); },
    async cancelInvitation(id) { const i = S.invitations.find(x => x.id === id); if (!i) return; if (!isAdmin(i.company_id)) deny(); S.invitations = S.invitations.filter(x => x.id !== id); log(i.company_id, 'invitation annulée', i.email); save(); },
    async superAdmins() { return [...S.profiles.filter(p => p.is_super_admin), ...(S.staff || []).map(x => ({ id: 'pending:' + x.email, email: x.email, full_name: '', is_super_admin: true, created_at: x.created_at }))]; },
    async setSuperAdmin(email, flag) { if (!isSA()) deny(); const e = email.toLowerCase().trim(); const p = S.profiles.find(x => x.email === e); if (!p) { S.staff = (S.staff || []).filter(x => x.email !== e); if (flag) S.staff.push({ email: e, created_at: new Date().toISOString() }); save(); return; } if (p.id === me() && !flag) throw new Error('Vous ne pouvez pas retirer votre propre accès super-admin'); p.is_super_admin = flag; save(); },
  };
  return api;
}
export const resetDemo = () => { try { localStorage.removeItem(DKEY); sessionStorage.removeItem('lazeone-demo-user'); } catch { /* vide */ } };
export const DEMO_ACCOUNTS = [
  { email: 'elouanlaze.contact@gmail.com', label: 'Elouan · Super-admin LazeOne' },
  { email: 'sophie@boulangerie-martin.fr', label: 'Sophie Martin · Admin de Boulangerie Martin' },
  { email: 'lucas@boulangerie-martin.fr', label: 'Lucas Martin · Membre de Boulangerie Martin' },
];

let cached: Api | null = null;
export function getApi(): Api {
  if (cached) return cached;
  let demo = !hasBackend;
  try { if (sessionStorage.getItem('lazeone-demo') === '1') demo = true; } catch { /* vide */ }
  cached = demo ? demoApi() : supabaseApi();
  return cached;
}
export function enterDemo() { try { sessionStorage.setItem('lazeone-demo', '1'); } catch { /* vide */ } cached = null; }
export function leaveDemo() { try { sessionStorage.removeItem('lazeone-demo'); sessionStorage.removeItem('lazeone-demo-user'); } catch { /* vide */ } cached = null; }
