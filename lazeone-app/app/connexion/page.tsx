'use client';
import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DEMO_ACCOUNTS, enterDemo, getApi, hasBackend, type Api } from '@/lib/data';

/* Connexion sans mot de passe : e-mail → code à 6 chiffres reçu par e-mail.
   Inscriptions fermées : seules les adresses invitées (liste blanche) reçoivent un code. */
export default function Connexion() {
  const [api, setApi] = useState<Api | null>(null);
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const leaving = useRef(false);
  useEffect(() => {
    const a = getApi(); setApi(a);
    const q = new URLSearchParams(location.search);
    if (q.get('email')) setEmail(q.get('email') || '');
    if (q.get('email') && !/access_token/.test(location.hash)) setMsg({ t: 'Vous avez été invité : saisissez votre adresse pour recevoir votre code de connexion.' });
    const go = () => a.session().then(s => { if (s && !leaving.current) { leaving.current = true; location.replace('/espace'); } });
    go(); return a.onAuth(ev => { if (ev === 'SIGNED_IN') go(); });
  }, []);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(w => w - 1), 1000); return () => clearTimeout(t); }, [wait]);
  useEffect(() => { if (step === 'code') codeRef.current?.focus(); }, [step]);

  async function ask(e?: FormEvent) {
    e?.preventDefault(); if (!api || busy || wait > 0) return;
    setBusy(true); setMsg(null);
    try { const m = await api.requestCode(email.trim()); setStep('code'); setCode(''); setWait(60); setMsg({ t: m }); }
    catch (er) { setMsg({ t: (er as Error).message, bad: true }); }
    finally { setBusy(false); }
  }
  async function verify(e: FormEvent) {
    e.preventDefault(); if (!api) return;
    if (!/^\d{6}$/.test(code.trim())) return setMsg({ t: 'Le code contient 6 chiffres.', bad: true });
    setBusy(true); setMsg(null);
    try { leaving.current = true; await api.verifyCode(email, code); location.href = '/espace'; }
    catch (er) { leaving.current = false; setMsg({ t: (er as Error).message, bad: true }); setBusy(false); }
  }
  async function demo(mail: string) { leaving.current = true; enterDemo(); const a = getApi(); await a.verifyCode(mail, '123456'); location.href = mail.startsWith('elouan') ? '/super-admin' : '/espace'; }

  return (
    <div className="ui-auth">
      <div className="pane">
        <div className="ui-authbox">
          <Link href="/" className="ui-brand" style={{ marginBottom: 8 }}><span className="ui-logo">L</span>LazeOne</Link>
          <h1>{step === 'email' ? 'Connexion à votre espace' : 'Saisissez votre code'}</h1>
          {step === 'email' ? <form onSubmit={ask}>
            <p className="ui-note" style={{ fontSize: 14.5 }}>Pas de mot de passe : nous vous envoyons un e-mail de connexion (un lien et/ou un code à 6 chiffres).</p>
            <label className="ui-field">Adresse e-mail professionnelle<input name="email" type="email" required autoComplete="email" inputMode="email" value={email} onChange={e => setEmail(e.target.value)} /></label>
            {msg ? <p role="status" className={`ui-alert ${msg.bad ? 'bad' : 'info'}`} style={{ margin: 0 }}>{msg.t}</p> : null}
            <button className="ui-btn pri big" type="submit" disabled={busy || !api}>{busy ? 'Envoi…' : 'Recevoir mon code'}</button>
            <p className="ui-note">Accès sur invitation uniquement. Pas encore d’accès ? Demandez-le à l’administrateur de votre entreprise.</p>
          </form> : <form onSubmit={verify}>
            <p className="ui-note" style={{ fontSize: 14.5 }}>Envoyé à <b style={{ color: '#0F172A' }}>{email}</b> : cliquez sur le lien de l’e-mail, ou saisissez le code s’il en contient un. Pensez aux indésirables.</p>
            <label className="ui-field">Code à 6 chiffres<input ref={codeRef} name="code" className="ui-otp" required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
            {msg ? <p role="status" className={`ui-alert ${msg.bad ? 'bad' : 'info'}`} style={{ margin: 0 }}>{msg.t}</p> : null}
            <button className="ui-btn pri big" type="submit" disabled={busy || code.length !== 6}>{busy ? 'Vérification…' : 'Me connecter'}</button>
            <div className="links">
              <button type="button" className="ui-link" disabled={wait > 0 || busy} onClick={() => ask()}>{wait > 0 ? `Renvoyer un code (${wait} s)` : 'Renvoyer un code'}</button>
              <button type="button" className="ui-link" onClick={() => { setStep('email'); setMsg(null); }}>Changer d’adresse</button>
            </div>
          </form>}
          {(!hasBackend || api?.demo) && step === 'email' ? <div className="ui-demo-box"><b>Essayer en démonstration</b><span className="ui-note">Données fictives, rien n’est envoyé. Code de démonstration : 123456.</span>{DEMO_ACCOUNTS.map(a => <button key={a.email} type="button" className="ui-btn sm" onClick={() => demo(a.email)}>{a.label}</button>)}</div> : null}
          {hasBackend && !api?.demo && step === 'email' ? <button type="button" className="ui-link" style={{ fontSize: 13, color: '#64748B' }} onClick={() => demo(DEMO_ACCOUNTS[0].email)}>Voir la démonstration</button> : null}
        </div>
      </div>
      <div className="art" aria-hidden="true"><div><h2>Votre plateforme de gestion, à votre image.</h2><p>Clients, factures, prospection, réservations : un seul espace sécurisé pour toute votre équipe.</p></div></div>
    </div>
  );
}
