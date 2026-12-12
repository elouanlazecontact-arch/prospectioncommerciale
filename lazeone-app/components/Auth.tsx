'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { getApi, type Api } from '@/lib/data';
import type { MyCompany, Profile } from '@/lib/types';

interface AuthCtx {
  ready: boolean; api: Api; session: { userId: string; email: string } | null; profile: Profile | null;
  companies: MyCompany[]; current: MyCompany | null; setCurrent: (id: string) => void; refresh: () => Promise<void>; error: string;
}
const Ctx = createContext<AuthCtx | null>(null);
export const useAuth = () => { const c = useContext(Ctx); if (!c) throw new Error('AuthProvider manquant'); return c; };

export function AuthProvider({ children }: { children: ReactNode }) {
  const [api, setApi] = useState<Api | null>(null);
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<AuthCtx['session']>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [companies, setCompanies] = useState<MyCompany[]>([]);
  const [currentId, setCurrentId] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { setApi(getApi()); }, []);
  const refresh = useCallback(async () => {
    if (!api) return;
    try {
      const s = await api.session(); setSession(s);
      if (!s) { setProfile(null); setCompanies([]); return; }
      await api.acceptInvitations().catch(() => 0);
      const [p, cs] = await Promise.all([api.profile(), api.myCompanies()]);
      setProfile(p); setCompanies(cs);
      setCurrentId(prev => { const saved = prev || (typeof localStorage !== 'undefined' ? localStorage.getItem('lazeone-company') || '' : ''); return cs.some(c => c.company.id === saved) ? saved : cs.find(c => c.status === 'active')?.company.id || cs[0]?.company.id || ''; });
      setError('');
    } catch (e) { setError((e as Error).message); }
    finally { setReady(true); }
  }, [api]);
  useEffect(() => { if (!api) return; refresh(); return api.onAuth(ev => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') refresh(); }); }, [api, refresh]);
  const setCurrent = (id: string) => { setCurrentId(id); try { localStorage.setItem('lazeone-company', id); } catch { /* vide */ } };
  if (!api) return null;
  const current = companies.find(c => c.company.id === currentId) || null;
  return <Ctx.Provider value={{ ready, api, session, profile, companies, current, setCurrent, refresh, error }}>{children}</Ctx.Provider>;
}
