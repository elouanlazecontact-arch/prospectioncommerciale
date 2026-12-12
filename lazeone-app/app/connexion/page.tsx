'use client';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { DEMO_ACCOUNTS, enterDemo, getApi, hasBackend, type Api } from '@/lib/data';

type Mode = 'login' | 'signup' | 'reset' | 'nouveau';
const TITLES: Record<Mode, string> = { login: 'Connexion', signup: 'Créer mon compte', reset: 'Mot de passe oublié', nouveau: 'Choisir mon mot de passe' };

export default function Connexion() {
  const [api, setApi] = useState<Api | null>(null);
  const [mode, setMode] = useState<Mode>('login');
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  useEffect(() => {
    const a = getApi(); setApi(a);
    const q = new URLSearchParams(location.search), h = location.hash;
    if (q.get('mode') === 'nouveau' || q.get('mode') === 'invitation' || /type=(recovery|invite)/.test(h)) setMode('nouveau');
    else if (q.get('mode') === 'inscription') setMode('signup');
    if (q.get('email')) setEmail(q.get('email') || '');
    if (q.get('mode') === 'invitation') setMsg({ t: 'Bienvenue ! Choisissez votre mot de passe pour activer votre accès.' });
    const off = a.onAuth(ev => { if (ev === 'PASSWORD_RECOVERY') setMode('nouveau'); });
    a.session().then(s => { if (s && !/type=(recovery|invite)/.test(h) && !q.get('mode')) location.replace('/espace'); });
    return off;
  }, []);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!api) return;
    const v = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true); setMsg(null);
    try {
      if (mode === 'login') { await api.signIn(v.email.trim(), v.password); location.href = '/espace'; return; }
      if (mode === 'signup') {
        if (v.password.length < 8) throw new Error('8 caractères minimum pour le mot de passe.');
        const r = await api.signUp(v.email.trim(), v.password, v.full_name.trim());
        if (r.needsConfirmation) { setMode('login'); setMsg({ t: 'Compte créé. Confirmez votre adresse avec le lien reçu par e-mail, puis connectez-vous.' }); }
        else location.href = '/espace';
        return;
      }
      if (mode === 'reset') { await api.resetPassword(v.email.trim()); setMsg({ t: 'Si un compte existe, un lien vient d’être envoyé (pensez aux indésirables).' }); return; }
      if (mode === 'nouveau') {
        if (v.password.length < 8) throw new Error('8 caractères minimum.');
        if (v.password !== v.password2) throw new Error('Les deux mots de passe ne sont pas identiques.');
        await api.updatePassword(v.password); location.href = '/espace'; return;
      }
    } catch (err) { setMsg({ t: (err as Error).message, bad: true }); }
    finally { setBusy(false); }
  }
  async function demo(mail: string) { enterDemo(); const a = getApi(); await a.signIn(mail, ''); location.href = mail.startsWith('elouan') ? '/super-admin' : '/espace'; }
  return (
    <div className="ui-auth">
      <div className="pane">
        <form onSubmit={submit} noValidate={false}>
          <Link href="/" className="ui-brand" style={{ marginBottom: 8 }}><span className="ui-logo">L</span>LazeOne</Link>
          <h1>{TITLES[mode]}</h1>
          {mode === 'signup' ? <label className="ui-field">Nom et prénom<input name="full_name" required autoComplete="name" /></label> : null}
          {mode !== 'nouveau' ? <label className="ui-field">E-mail<input name="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></label> : null}
          {mode !== 'reset' ? <label className="ui-field">{mode === 'nouveau' ? 'Nouveau mot de passe' : 'Mot de passe'}<input name="password" type="password" required minLength={mode === 'login' ? 1 : 8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />{mode !== 'login' ? <small>8 caractères minimum</small> : null}</label> : null}
          {mode === 'nouveau' ? <label className="ui-field">Confirmez le mot de passe<input name="password2" type="password" required minLength={8} autoComplete="new-password" /></label> : null}
          {msg ? <p role="status" className={`ui-alert ${msg.bad ? 'bad' : 'info'}`} style={{ margin: 0 }}>{msg.t}</p> : null}
          <button className="ui-btn pri" type="submit" disabled={busy || !api} style={{ justifyContent: 'center', padding: 12, fontSize: 15 }}>{busy ? 'Un instant…' : mode === 'login' ? 'Se connecter' : mode === 'signup' ? 'Créer mon compte' : mode === 'reset' ? 'Recevoir le lien' : 'Enregistrer'}</button>
          <div className="links">
            {mode === 'login' ? <><button type="button" className="ui-link" onClick={() => { setMode('signup'); setMsg(null); }}>J’ai reçu une invitation : créer mon compte</button><button type="button" className="ui-link" onClick={() => { setMode('reset'); setMsg(null); }}>Mot de passe oublié</button></> : mode !== 'nouveau' ? <button type="button" className="ui-link" onClick={() => { setMode('login'); setMsg(null); }}>← Retour à la connexion</button> : null}
          </div>
          {mode === 'signup' ? <p className="ui-note">L’accès à une entreprise se fait sur invitation : utilisez l’adresse e-mail à laquelle vous avez été invité.</p> : null}
          {(!hasBackend || api?.demo) && mode === 'login' ? <div className="ui-demo-box"><b>Essayer en démonstration</b><span className="ui-note">Données fictives, rien n’est envoyé.</span>{DEMO_ACCOUNTS.map(a => <button key={a.email} type="button" className="ui-btn sm" onClick={() => demo(a.email)}>{a.label}</button>)}</div> : null}
          {hasBackend && !api?.demo && mode === 'login' ? <button type="button" className="ui-link" style={{ fontSize: 13, color: '#64748B' }} onClick={() => demo(DEMO_ACCOUNTS[0].email)}>Voir la démonstration</button> : null}
        </form>
      </div>
      <div className="art" aria-hidden="true"><div><h2>Votre plateforme de gestion, à votre image.</h2><p>Clients, factures, prospection, réservations : un seul espace sécurisé pour toute votre équipe.</p></div></div>
    </div>
  );
}
