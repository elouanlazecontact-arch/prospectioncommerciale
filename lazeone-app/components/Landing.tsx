'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { submitLead } from '@/lib/leads';
import '@/app/vitrine.css';

/* Site vitrine LazeOne — converti depuis la maquette HTML. */
export default function Landing() {
  const [note, setNote] = useState<{ text: string; tone: 'ok' | 'err' | 'info' } | null>(null);
  const busy = useRef(false);
  useEffect(() => {
    const els = document.querySelectorAll('.rv');
    if (!('IntersectionObserver' in window)) { els.forEach(e => e.classList.add('in')); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
    els.forEach(e => io.observe(e));
    return () => io.disconnect();
  }, []);
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy.current) return;
    const f = e.currentTarget;
    const v = Object.fromEntries(new FormData(f)) as Record<string, string>;
    if (v.site_web) { setNote({ text: 'Merci, votre demande a bien été envoyée.', tone: 'ok' }); f.reset(); return; }
    if (!v.nom || !v.email || !v.consent) { setNote({ text: 'Merci d’indiquer votre nom, votre e-mail et d’accepter d’être recontacté.', tone: 'err' }); return; }
    busy.current = true; setNote({ text: 'Envoi en cours…', tone: 'info' });
    try { await submitLead(v); setNote({ text: 'Merci ! Votre demande a bien été envoyée. Nous revenons vers vous très vite.', tone: 'ok' }); f.reset(); }
    catch { setNote({ text: 'L’envoi n’a pas pu aboutir. Réessayez dans un instant ou écrivez-nous directement.', tone: 'err' }); }
    finally { busy.current = false; }
  }
  const noteEl = note ? <p role="status" style={{ margin: 0, fontSize: 14, color: note.tone === 'ok' ? '#15803D' : note.tone === 'err' ? '#B91C1C' : '#334155' }}>{note.text}</p> : null;
  return (
<div style={{background: '#FFFFFF', color: '#0F172A', fontFamily: 'Inter, system-ui, sans-serif', fontSize: 17, lineHeight: '1.6'}}>
  {/* En-tête */}
  <header style={{position: 'sticky', top: 0, zIndex: 50, borderBottom: '1px solid #E8EAEE', background: 'rgba(255,255,255,0.94)', backdropFilter: 'saturate(160%) blur(10px)', WebkitBackdropFilter: 'saturate(160%) blur(10px)'}}>
    <div style={{maxWidth: 1200, margin: '0 auto', padding: '18px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap'}}>
      <a href="#accueil" style={{display: 'flex', alignItems: 'center', gap: 12, textDecoration: 'none', color: '#0F172A'}}>
        <svg width={40} height={40} viewBox="0 0 140 140" role="img" aria-label="Logo LazeOne"><rect width={140} height={140} rx={34} fill="#F04E37" /><path d="M30 58 V30 H58" fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="square" /><path d="M110 82 V110 H82" fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="square" /><circle cx={70} cy={70} r={14} fill="#FFFFFF" /></svg>
        <span style={{fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 24, fontWeight: 700, letterSpacing: '-0.02em'}}>LazeOne</span>
      </a>
      <nav aria-label="Navigation principale" style={{display: 'flex', alignItems: 'center', gap: 28, flexWrap: 'wrap', fontSize: 15, fontWeight: 500}}>
        <a className="nl" href="#modules" style={{color: '#334155', textDecoration: 'none'}}>Modules</a>
        <a className="nl" href="#methode" style={{color: '#334155', textDecoration: 'none'}}>Comment ça marche</a>
        <a className="nl" href="#securite" style={{color: '#334155', textDecoration: 'none'}}>Sécurité</a>
        <a href="/connexion" style={{color: '#0F172A', textDecoration: 'none', fontWeight: 600, padding: '10px 14px', border: '1px solid #E2E8F0', borderRadius: 10}}>Espace client</a>
        <a className="btn" href="#contact" style={{background: '#C2361F', color: '#FFFFFF', textDecoration: 'none', padding: '11px 20px', borderRadius: 10, fontWeight: 600}}>Demander une démo</a>
      </nav>
    </div>
  </header>
  {/* Hero */}
  <div className="photo-bg" style={{position: 'relative', background: '#0F172A url(/img/hero-reunion.jpg) center/cover no-repeat'}}>
    <div aria-hidden="true" style={{position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(10,16,30,0.92) 0%, rgba(10,16,30,0.80) 45%, rgba(10,16,30,0.45) 100%)'}} />
    <section id="accueil" style={{position: 'relative', zIndex: 1, maxWidth: 1200, margin: '0 auto', padding: 'clamp(40px, 7vw, 88px) 24px 72px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(460px, 100%), 1fr))', gap: 56, alignItems: 'center'}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
        <span style={{alignSelf: 'flex-start', fontSize: 14, fontWeight: 600, color: '#C2361F', background: '#FDEDEA', padding: '6px 14px', borderRadius: 999}}>Plateformes de gestion pour TPE et PME</span>
        <h1 style={{margin: 0, color: '#FFFFFF', fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 'clamp(38px, 5vw, 58px)', lineHeight: '1.08', letterSpacing: '-0.03em', fontWeight: 700, textWrap: 'balance'}}>Votre outil de gestion, fait sur mesure pour votre activité.</h1>
        <p style={{margin: 0, fontSize: 19, color: '#E2E8F0', maxWidth: 540}}>LazeOne crée pour chaque entreprise une plateforme unique : vos clients, vos devis, votre prospection et vos réservations au même endroit, avec votre logo, et seulement les modules dont vous avez besoin.</p>
        <div style={{display: 'flex', gap: 12, flexWrap: 'wrap'}}>
          <a className="btn" href="#contact" style={{background: '#C2361F', color: '#FFFFFF', textDecoration: 'none', padding: '15px 26px', borderRadius: 12, fontWeight: 600, fontSize: 16}}>Demander une démo gratuite</a>
          <a className="btn2" href="#methode" style={{color: '#FFFFFF', textDecoration: 'none', padding: '15px 22px', transition: 'transform .2s ease, border-color .2s ease, background-color .2s ease', borderRadius: 12, fontWeight: 600, fontSize: 16, border: '1px solid rgba(255,255,255,0.55)', background: 'rgba(255,255,255,0.06)'}}>Voir comment ça marche</a>
        </div>
        <div style={{display: 'flex', gap: 22, flexWrap: 'wrap', fontSize: 14, color: '#E2E8F0'}}>
          <span style={{display: 'flex', alignItems: 'center', gap: 8}}><svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10" fill="none" stroke="#4ADE80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>Conforme RGPD</span>
          <span style={{display: 'flex', alignItems: 'center', gap: 8}}><svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10" fill="none" stroke="#4ADE80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>Accès réservé à votre équipe</span>
          <span style={{display: 'flex', alignItems: 'center', gap: 8}}><svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4 10-10" fill="none" stroke="#4ADE80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>Accompagnement inclus</span>
        </div>
      </div>
      {/* Illustration : aperçu de la plateforme */}
      <figure className="mock" style={{margin: 0, position: 'relative'}}>
        <div style={{border: '1px solid #DDE2E8', borderRadius: 18, background: '#FFFFFF', boxShadow: '0 30px 60px -30px rgba(15,23,42,0.35)', overflow: 'hidden'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', background: '#F4F5F7', borderBottom: '1px solid #E8EAEE'}}>
            <span style={{width: 10, height: 10, borderRadius: '50%', background: '#D3D8DF'}} /><span style={{width: 10, height: 10, borderRadius: '50%', background: '#D3D8DF'}} /><span style={{width: 10, height: 10, borderRadius: '50%', background: '#D3D8DF'}} />
            <span style={{marginLeft: 12, fontSize: 12, color: '#64748B', background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 6, padding: '2px 10px'}}>votre-entreprise.lazeone.com</span>
          </div>
          <div style={{display: 'flex', minHeight: 340}}>
            <div style={{width: '34%', maxWidth: 150, minWidth: 104, flex: 'none', boxSizing: 'border-box', background: '#0F172A', padding: '18px 14px', display: 'flex', flexDirection: 'column', gap: 10, color: '#CBD5E1', fontSize: 13}}>
              <span style={{color: '#FFFFFF', fontWeight: 700, fontFamily: '"Space Grotesk", Inter, sans-serif', marginBottom: 8}}>Votre logo</span>
              <span style={{background: 'rgba(255,255,255,0.1)', color: '#FFFFFF', padding: '7px 10px', borderRadius: 8}}>Tableau de bord</span>
              <span style={{padding: '7px 10px'}}>Clients</span>
              <span style={{padding: '7px 10px'}}>Devis &amp; factures</span>
              <span style={{padding: '7px 10px'}}>Prospection</span>
              <span style={{padding: '7px 10px'}}>Réservations</span>
            </div>
            <div style={{flex: 1, padding: 20, display: 'flex', flexDirection: 'column', gap: 14, background: '#FAFBFC', minWidth: 0}}>
              <span style={{fontWeight: 700, fontSize: 15}}>Bonjour, voici votre journée</span>
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(78px, 1fr))', gap: 10}}>
                <div style={{background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 10, padding: 10}}><span style={{fontSize: 11, color: '#64748B'}}>Rendez-vous</span><div style={{height: 8, width: '60%', background: '#F04E37', borderRadius: 4, marginTop: 8}} /></div>
                <div style={{background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 10, padding: 10}}><span style={{fontSize: 11, color: '#64748B'}}>Devis</span><div style={{height: 8, width: '80%', background: '#94A3B8', borderRadius: 4, marginTop: 8}} /></div>
                <div style={{background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 10, padding: 10}}><span style={{fontSize: 11, color: '#64748B'}}>Relances</span><div style={{height: 8, width: '40%', background: '#0F172A', borderRadius: 4, marginTop: 8}} /></div>
              </div>
              <div style={{background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 10, padding: 12, display: 'flex', alignItems: 'flex-end', gap: 8, height: 110}} aria-hidden="true">
                <div style={{flex: 1, height: '35%', background: '#E2E8F0', borderRadius: 4}} /><div style={{flex: 1, height: '55%', background: '#E2E8F0', borderRadius: 4}} /><div style={{flex: 1, height: '45%', background: '#E2E8F0', borderRadius: 4}} /><div style={{flex: 1, height: '70%', background: '#E2E8F0', borderRadius: 4}} /><div style={{flex: 1, height: '62%', background: '#E2E8F0', borderRadius: 4}} /><div style={{flex: 1, height: '88%', background: '#F04E37', borderRadius: 4}} />
              </div>
              <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                <div style={{background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 8, padding: '8px 10px', display: 'flex', justifyContent: 'space-between', fontSize: 12}}><span>Rappeler un client</span><span style={{color: '#C2361F', fontWeight: 600}}>10h00</span></div>
                <div style={{background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 8, padding: '8px 10px', display: 'flex', justifyContent: 'space-between', fontSize: 12}}><span>Envoyer un devis</span><span style={{color: '#475569'}}>14h30</span></div>
              </div>
            </div>
          </div>
        </div>
        <figcaption style={{position: 'absolute', left: 16, right: 16, width: 'max-content', maxWidth: 'calc(100% - 32px)', boxSizing: 'border-box', bottom: '-22px', background: '#FFFFFF', border: '1px solid #E8EAEE', borderRadius: 12, padding: '10px 14px', boxShadow: '0 12px 30px -16px rgba(15,23,42,0.4)', fontSize: 13, display: 'flex', alignItems: 'center', gap: 10}}><svg width={20} height={22} viewBox="0 0 24 26" aria-hidden="true"><path d="M12 2 L22 6 V13 C22 19 17 23 12 25 C7 23 2 19 2 13 V6 Z" fill="none" stroke="#15803D" strokeWidth="2.2" strokeLinejoin="round" /><path d="M8 13l3 3 5-6" fill="none" stroke="#15803D" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg><span><b>Accès protégé</b> · votre équipe uniquement</span></figcaption>
      </figure>
    </section>
  </div>
  {/* Pour qui (illustrations) */}
  <section aria-labelledby="pourqui" style={{maxWidth: 1200, margin: '0 auto', padding: '24px 24px 88px', display: 'flex', flexDirection: 'column', gap: 36}}>
    <h2 id="pourqui" style={{margin: 0, fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 'clamp(26px, 3vw, 34px)', letterSpacing: '-0.02em', textAlign: 'center'}}>Une plateforme adaptée à chaque métier</h2>
    <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(240px, 100%), 1fr))', gap: 22}}>
      <figure className="sector" style={{margin: 0, display: 'flex', flexDirection: 'column', gap: 14}}>
        <div className="ph" style={{borderRadius: 16, overflow: 'hidden', aspectRatio: '3 / 2', background: '#E2E8F0'}}><img src="/img/btp.jpg" alt="Deux artisans en tenue de chantier consultent des plans sur une tablette" loading="lazy" width={900} height={600} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} /></div>
        <figcaption style={{display: 'flex', flexDirection: 'column', gap: 4}}><b style={{fontSize: 18, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Artisans &amp; BTP</b><span style={{color: '#475569', fontSize: 15}}>Devis, chantiers, rendez-vous et suivi des clients.</span></figcaption>
      </figure>
      <figure className="sector" style={{margin: 0, display: 'flex', flexDirection: 'column', gap: 14}}>
        <div className="ph" style={{borderRadius: 16, overflow: 'hidden', aspectRatio: '3 / 2', background: '#E2E8F0'}}><img src="/img/commerce.jpg" alt="Une commerçante souriante dans son café" loading="lazy" width={900} height={600} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} /></div>
        <figcaption style={{display: 'flex', flexDirection: 'column', gap: 4}}><b style={{fontSize: 18, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Commerces &amp; restaurants</b><span style={{color: '#475569', fontSize: 15}}>Réservations, fichier clients et fidélisation.</span></figcaption>
      </figure>
      <figure className="sector" style={{margin: 0, display: 'flex', flexDirection: 'column', gap: 14}}>
        <div className="ph" style={{borderRadius: 16, overflow: 'hidden', aspectRatio: '3 / 2', background: '#E2E8F0'}}><img src="/img/cabinet.jpg" alt="Deux femmes en rendez-vous de travail dans un bureau lumineux" loading="lazy" width={900} height={600} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} /></div>
        <figcaption style={{display: 'flex', flexDirection: 'column', gap: 4}}><b style={{fontSize: 18, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Cabinets &amp; services</b><span style={{color: '#475569', fontSize: 15}}>Agenda, dossiers clients et facturation.</span></figcaption>
      </figure>
      <figure className="sector" style={{margin: 0, display: 'flex', flexDirection: 'column', gap: 14}}>
        <div className="ph" style={{borderRadius: 16, overflow: 'hidden', aspectRatio: '3 / 2', background: '#E2E8F0'}}><img src="/img/prospection.jpg" alt="Un commercial au téléphone devant son ordinateur portable" loading="lazy" width={900} height={600} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} /></div>
        <figcaption style={{display: 'flex', flexDirection: 'column', gap: 4}}><b style={{fontSize: 18, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Équipes commerciales</b><span style={{color: '#475569', fontSize: 15}}>Prospection, appels, relances et prise de rendez-vous.</span></figcaption>
      </figure>
    </div>
  </section>
  {/* Modules */}
  <section id="modules" style={{background: '#F6F7F9', borderTop: '1px solid #E8EAEE', borderBottom: '1px solid #E8EAEE'}}>
    <div style={{maxWidth: 1200, margin: '0 auto', padding: 'clamp(56px, 8vw, 88px) 24px', display: 'flex', flexDirection: 'column', gap: 44}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 720}}>
        <span style={{fontSize: 14, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#C2361F'}}>Les modules</span>
        <h2 style={{margin: 0, fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 'clamp(30px, 3.6vw, 42px)', lineHeight: '1.15', letterSpacing: '-0.02em'}}>Choisissez les briques dont votre entreprise a besoin. Rien de plus.</h2>
      </div>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(250px, 100%), 1fr))', gap: 20}}>
        <article className="card" style={{background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 12}}>
          <svg width={44} height={44} viewBox="0 0 44 44" aria-hidden="true"><rect width={44} height={44} rx={12} fill="#FDEDEA" /><circle cx={22} cy={17} r={5} fill="none" stroke="#C2361F" strokeWidth="2.2" /><path d="M13 31c1.5-5 5-7 9-7s7.5 2 9 7" fill="none" stroke="#C2361F" strokeWidth="2.2" strokeLinecap="round" /></svg>
          <h3 style={{margin: 0, fontSize: 20, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Clients &amp; facturation</h3>
          <p style={{margin: 0, color: '#475569', fontSize: 16}}>Fiches clients, devis, factures et suivi des paiements, au même endroit.</p>
          <a href="/demos/clients.html" target="_blank" rel="noopener" className="seetool" style={{marginTop: 6, alignSelf: 'flex-start', fontWeight: 600, fontSize: 14, color: '#C2361F', textDecoration: 'none', border: '1.5px solid #F3B7AC', background: '#FFF6F4', borderRadius: 10, padding: '8px 14px'}}>Voir l’outil →</a>
          <div aria-hidden="true" style={{marginTop: 'auto', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 7}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, background: '#F8FAFC', border: '1px solid #EEF1F4', borderRadius: 8, padding: '7px 9px'}}><span style={{width: 18, height: 18, borderRadius: '50%', background: '#FDEDEA'}} /><span style={{flex: 1, height: 6, borderRadius: 3, background: '#E2E8F0'}} /><span style={{fontSize: 11, fontWeight: 600, color: '#15803D', background: '#DCFCE7', borderRadius: 99, padding: '1px 8px'}}>Payée</span></div>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, background: '#F8FAFC', border: '1px solid #EEF1F4', borderRadius: 8, padding: '7px 9px'}}><span style={{width: 18, height: 18, borderRadius: '50%', background: '#E0E7FF'}} /><span style={{flex: 1, height: 6, borderRadius: 3, background: '#E2E8F0'}} /><span style={{fontSize: 11, fontWeight: 600, color: '#B45309', background: '#FEF3C7', borderRadius: 99, padding: '1px 8px'}}>Envoyée</span></div>
          </div>
        </article>
        <article className="card" style={{background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 12}}>
          <svg width={44} height={44} viewBox="0 0 44 44" aria-hidden="true"><rect width={44} height={44} rx={12} fill="#FDEDEA" /><path d="M13 29l6-6 4 4 8-9" fill="none" stroke="#C2361F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /><path d="M26 18h5v5" fill="none" stroke="#C2361F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <h3 style={{margin: 0, fontSize: 20, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Prospection</h3>
          <p style={{margin: 0, color: '#475569', fontSize: 16}}>Liste de prospects, appels, rappels et rendez-vous, pour ne plus rien oublier.</p>
          <a href="/demos/prospection.html" target="_blank" rel="noopener" className="seetool" style={{marginTop: 6, alignSelf: 'flex-start', fontWeight: 600, fontSize: 14, color: '#C2361F', textDecoration: 'none', border: '1.5px solid #F3B7AC', background: '#FFF6F4', borderRadius: 10, padding: '8px 14px'}}>Voir l’outil →</a>
          <div aria-hidden="true" style={{marginTop: 'auto', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 7}}>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: '#475569'}}><span style={{width: 62}}>Appels</span><span style={{height: 10, width: '100%', borderRadius: 5, background: '#FBD5CE'}} /></div>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: '#475569'}}><span style={{width: 62, flex: 'none'}}>Rendez-vous</span><span style={{height: 10, width: '62%', borderRadius: 5, background: '#F7A595'}} /></div>
            <div style={{display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: '#475569'}}><span style={{width: 62, flex: 'none'}}>Signés</span><span style={{height: 10, width: '30%', borderRadius: 5, background: '#F04E37'}} /></div>
          </div>
        </article>
        <article className="card" style={{background: '#FFFFFF', border: '1px solid #E3E7EC', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 12}}>
          <svg width={44} height={44} viewBox="0 0 44 44" aria-hidden="true"><rect width={44} height={44} rx={12} fill="#FDEDEA" /><rect x={12} y={14} width={20} height={18} rx={3} fill="none" stroke="#C2361F" strokeWidth="2.2" /><path d="M12 20h20M17 11v5M27 11v5" fill="none" stroke="#C2361F" strokeWidth="2.2" strokeLinecap="round" /></svg>
          <h3 style={{margin: 0, fontSize: 20, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Réservations</h3>
          <p style={{margin: 0, color: '#475569', fontSize: 16}}>Agenda et prises de rendez-vous pour vos clients, adaptés à votre métier.</p>
          <a href="/demos/reservations.html" target="_blank" rel="noopener" className="seetool" style={{marginTop: 6, alignSelf: 'flex-start', fontWeight: 600, fontSize: 14, color: '#C2361F', textDecoration: 'none', border: '1.5px solid #F3B7AC', background: '#FFF6F4', borderRadius: 10, padding: '8px 14px'}}>Voir l’outil →</a>
          <div aria-hidden="true" style={{marginTop: 'auto', paddingTop: 10, display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 4, fontSize: 10, color: '#64748B', textAlign: 'center'}}>
            <span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span>
            <span style={{height: 22, borderRadius: 5, background: '#F1F5F9'}} /><span style={{height: 22, borderRadius: 5, background: '#F04E37'}} /><span style={{height: 22, borderRadius: 5, background: '#F1F5F9'}} /><span style={{height: 22, borderRadius: 5, background: '#FBD5CE'}} /><span style={{height: 22, borderRadius: 5, background: '#F1F5F9'}} /><span style={{height: 22, borderRadius: 5, background: '#F04E37'}} /><span style={{height: 22, borderRadius: 5, background: '#F8FAFC'}} />
          </div>
        </article>
        <article className="card" style={{background: '#0F172A', color: '#FFFFFF', borderRadius: 16, padding: 28, display: 'flex', flexDirection: 'column', gap: 12}}>
          <svg width={44} height={44} viewBox="0 0 44 44" aria-hidden="true"><rect width={44} height={44} rx={12} fill="#F04E37" /><path d="M22 14v16M14 22h16" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" /></svg>
          <h3 style={{margin: 0, fontSize: 20, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Votre besoin précis</h3>
          <p style={{margin: 0, color: '#CBD5E1', fontSize: 16}}>Un module qui n’existe pas encore ? On le construit pour votre activité.</p>
          <a href="/demos/surmesure.html" target="_blank" rel="noopener" className="seetool" style={{alignSelf: 'flex-start', fontWeight: 600, fontSize: 14, color: '#FFFFFF', textDecoration: 'none', border: '1.5px solid #F04E37', background: '#C2361F', borderRadius: 10, padding: '8px 14px'}}>Voir un exemple →</a>
          <div aria-hidden="true" style={{marginTop: 'auto', paddingTop: 10}}><div style={{height: 58, border: '2px dashed #475569', borderRadius: 10, display: 'grid', placeItems: 'center', color: '#94A3B8', fontSize: 12, fontWeight: 600}}>Votre module ici</div></div>
        </article>
      </div>
    </div>
  </section>
  {/* Méthode */}
  <section id="methode" style={{maxWidth: 1200, margin: '0 auto', padding: 'clamp(56px, 8vw, 88px) 24px', display: 'flex', flexDirection: 'column', gap: 44}}>
    <div style={{display: 'flex', flexDirection: 'column', gap: 12, maxWidth: 720}}>
      <span style={{fontSize: 14, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#C2361F'}}>Comment ça marche</span>
      <h2 style={{margin: 0, fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 'clamp(30px, 3.6vw, 42px)', lineHeight: '1.15', letterSpacing: '-0.02em'}}>Trois étapes, et vous travaillez avec votre propre outil.</h2>
    </div>
    <div className="ph wide" style={{borderRadius: 24, overflow: 'hidden', aspectRatio: '21 / 8', background: '#E2E8F0'}}><img src="/img/equipe-ordinateur.jpg" alt="Une équipe travaille ensemble sur des ordinateurs portables autour d’une table" loading="lazy" width={1400} height={934} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 40%', display: 'block'}} /></div>
    <ol style={{listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))', gap: 24}}>
      <li className="step" style={{display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 24, borderTop: '2px dashed #F3B7AC'}}>
        <span style={{fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 24, fontWeight: 700, color: '#C2361F', lineHeight: 1, width: 56, height: 56, borderRadius: '50%', background: '#FDEDEA', display: 'grid', placeItems: 'center', transition: 'background-color .25s, color .25s'}}>1</span>
        <h3 style={{margin: 0, fontSize: 21, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>On échange sur votre activité</h3>
        <p style={{margin: 0, color: '#475569'}}>Vos méthodes de travail, vos outils actuels, ce qui vous fait perdre du temps.</p>
      </li>
      <li className="step" style={{display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 24, borderTop: '2px dashed #F3B7AC'}}>
        <span style={{fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 24, fontWeight: 700, color: '#C2361F', lineHeight: 1, width: 56, height: 56, borderRadius: '50%', background: '#FDEDEA', display: 'grid', placeItems: 'center', transition: 'background-color .25s, color .25s'}}>2</span>
        <h3 style={{margin: 0, fontSize: 21, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>On configure votre plateforme</h3>
        <p style={{margin: 0, color: '#475569'}}>Les bons modules, votre logo, vos couleurs, et les liens avec vos outils existants.</p>
      </li>
      <li className="step" style={{display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 24, borderTop: '2px dashed #F3B7AC'}}>
        <span style={{fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 24, fontWeight: 700, color: '#C2361F', lineHeight: 1, width: 56, height: 56, borderRadius: '50%', background: '#FDEDEA', display: 'grid', placeItems: 'center', transition: 'background-color .25s, color .25s'}}>3</span>
        <h3 style={{margin: 0, fontSize: 21, fontFamily: '"Space Grotesk", Inter, sans-serif'}}>Vous l’utilisez, on vous accompagne</h3>
        <p style={{margin: 0, color: '#475569'}}>Support quand vous en avez besoin, et des recommandations pour gagner encore du temps.</p>
      </li>
    </ol>
  </section>
  {/* Sécurité */}
  <section id="securite" className="photo-bg" style={{position: 'relative', background: '#0F172A url(/img/bureau-travail.jpg) center/cover no-repeat', color: '#FFFFFF'}}>
    <div aria-hidden="true" style={{position: 'absolute', inset: 0, background: 'rgba(10,16,30,0.88)'}} />
    <div style={{position: 'relative', maxWidth: 1200, margin: '0 auto', padding: 'clamp(56px, 8vw, 88px) 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(420px, 100%), 1fr))', gap: 48, alignItems: 'start'}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
        <span style={{fontSize: 14, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#FF9C8A'}}>Sécurité &amp; confidentialité</span>
        <h2 style={{margin: 0, fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 'clamp(30px, 3.6vw, 42px)', lineHeight: '1.15', letterSpacing: '-0.02em'}}>Vos données restent les vôtres.</h2>
        <p style={{margin: 0, color: '#CBD5E1', maxWidth: 480}}>La confiance de vos clients passe par la protection de leurs informations. C’est pour ça que la sécurité est au cœur de chaque plateforme LazeOne.</p>
        <svg viewBox="0 0 360 170" role="img" aria-label="Illustration : données protégées par un bouclier" style={{width: '100%', maxWidth: 420, height: 'auto', marginTop: 12}}><rect x={20} y={40} width={150} height={34} rx={8} fill="#1E293B" stroke="#334155" strokeWidth={2} /><rect x={20} y={82} width={150} height={34} rx={8} fill="#1E293B" stroke="#334155" strokeWidth={2} /><rect x={20} y={124} width={150} height={34} rx={8} fill="#1E293B" stroke="#334155" strokeWidth={2} /><circle cx={40} cy={57} r={5} fill="#4ADE80" /><circle cx={40} cy={99} r={5} fill="#4ADE80" /><circle cx={40} cy={141} r={5} fill="#4ADE80" /><rect x={56} y={53} width={80} height={8} rx={4} fill="#475569" /><rect x={56} y={95} width={60} height={8} rx={4} fill="#475569" /><rect x={56} y={137} width={90} height={8} rx={4} fill="#475569" /><path d="M180 99 H220" stroke="#475569" strokeWidth={3} strokeDasharray="6 6" /><path d="M280 14 L336 34 V80 C336 118 312 142 280 156 C248 142 224 118 224 80 V34 Z" fill="#FF9C8A" opacity="0.18" stroke="#FF9C8A" strokeWidth={3} /><rect x={262} y={78} width={36} height={30} rx={5} fill="none" stroke="#FFFFFF" strokeWidth={4} /><path d="M268 78 V68 a12 12 0 0 1 24 0 V78" fill="none" stroke="#FFFFFF" strokeWidth={4} /></svg>
      </div>
      <div style={{display: 'flex', flexDirection: 'column', gap: 14}}>
        <div className="sec" style={{display: 'flex', gap: 16, padding: 20, border: '1px solid rgba(255,255,255,0.16)', borderRadius: 14, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)'}}><svg width={26} height={26} viewBox="0 0 24 24" aria-hidden="true" style={{flex: 'none'}}><rect x={5} y={10} width={14} height={10} rx={2} fill="none" stroke="#FF9C8A" strokeWidth={2} /><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#FF9C8A" strokeWidth={2} /></svg><div><b style={{display: 'block', fontSize: 17}}>Accès réservé</b><span style={{color: '#CBD5E1', fontSize: 15}}>Seules les adresses e-mail que vous autorisez peuvent se connecter.</span></div></div>
        <div className="sec" style={{display: 'flex', gap: 16, padding: 20, border: '1px solid rgba(255,255,255,0.16)', borderRadius: 14, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)'}}><svg width={26} height={26} viewBox="0 0 24 26" aria-hidden="true" style={{flex: 'none'}}><path d="M12 2 L22 6 V13 C22 19 17 23 12 25 C7 23 2 19 2 13 V6 Z" fill="none" stroke="#FF9C8A" strokeWidth={2} strokeLinejoin="round" /></svg><div><b style={{display: 'block', fontSize: 17}}>Protégé contre les attaques</b><span style={{color: '#CBD5E1', fontSize: 15}}>Chaque plateforme est conçue pour résister aux cyberattaques courantes.</span></div></div>
        <div className="sec" style={{display: 'flex', gap: 16, padding: 20, border: '1px solid rgba(255,255,255,0.16)', borderRadius: 14, background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(4px)'}}><svg width={26} height={26} viewBox="0 0 24 24" aria-hidden="true" style={{flex: 'none'}}><path d="M6 4h9l4 4v12H6z" fill="none" stroke="#FF9C8A" strokeWidth={2} strokeLinejoin="round" /><path d="M9 13l2 2 4-4" fill="none" stroke="#FF9C8A" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></svg><div><b style={{display: 'block', fontSize: 17}}>Conforme au RGPD</b><span style={{color: '#CBD5E1', fontSize: 15}}>Vos données sont traitées dans le respect de la réglementation européenne.</span></div></div>
      </div>
    </div>
  </section>
  {/* Bandeau photo */}
  <section className="photo-bg" aria-label="Appel à l’action" style={{position: 'relative', background: '#0F172A url(/img/echange-client.jpg) center 35%/cover no-repeat', marginTop: 'clamp(56px, 8vw, 88px)'}}>
    <div aria-hidden="true" style={{position: 'absolute', inset: 0, background: 'linear-gradient(90deg, rgba(10,16,30,0.9), rgba(10,16,30,0.55))'}} />
    <div style={{position: 'relative', maxWidth: 1200, margin: '0 auto', padding: 'clamp(64px, 10vw, 120px) 24px', display: 'flex', flexDirection: 'column', gap: 18, alignItems: 'flex-start'}}>
      <h2 style={{margin: 0, color: '#FFFFFF', fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 'clamp(30px, 4vw, 46px)', lineHeight: '1.12', letterSpacing: '-0.02em', maxWidth: 680, textWrap: 'balance'}}>Concentrez-vous sur vos clients. On s’occupe de votre outil.</h2>
      <p style={{margin: 0, color: '#E2E8F0', fontSize: 18, maxWidth: 560}}>Une plateforme pensée avec vous, qui évolue au même rythme que votre entreprise.</p>
      <a className="btn" href="#contact" style={{background: '#C2361F', color: '#FFFFFF', textDecoration: 'none', padding: '15px 26px', borderRadius: 12, fontWeight: 600, fontSize: 16}}>Demander une démo gratuite</a>
    </div>
  </section>
  {/* Contact */}
  <section id="contact" style={{maxWidth: 1200, margin: 'clamp(56px, 8vw, 88px) auto', padding: 'clamp(32px, 5vw, 56px)', background: '#FFF6F4', border: '1px solid #FBDDD6', borderRadius: 28, width: 'calc(100% - 48px)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(420px, 100%), 1fr))', gap: 48, alignItems: 'start'}}>
    <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
      <span style={{fontSize: 14, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#C2361F'}}>Contact</span>
      <h2 style={{margin: 0, fontFamily: '"Space Grotesk", Inter, sans-serif', fontSize: 'clamp(30px, 3.6vw, 42px)', lineHeight: '1.15', letterSpacing: '-0.02em'}}>Parlons de votre entreprise.</h2>
      <p style={{margin: 0, color: '#475569', maxWidth: 460}}>Une démo de 20 minutes pour voir ce que LazeOne peut faire pour vous. Tarif sur devis, selon les modules choisis.</p>
      <p style={{margin: 0, display: 'flex', gap: 10, alignItems: 'flex-start', color: '#334155', fontSize: 15, maxWidth: 460}}><svg width={20} height={20} viewBox="0 0 24 24" aria-hidden="true" style={{flex: 'none', marginTop: 3}}><rect x={5} y={10} width={14} height={10} rx={2} fill="none" stroke="#15803D" strokeWidth={2} /><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#15803D" strokeWidth={2} /></svg>Vos informations servent uniquement à vous répondre. Elles ne sont jamais vendues ni partagées.</p>
      <div style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 16}}><span><b>E-mail :</b> [votre e-mail de contact]</span><span><b>Téléphone :</b> [votre numéro]</span></div>
      <div className="ph" style={{borderRadius: 18, overflow: 'hidden', aspectRatio: '3 / 2', marginTop: 8, background: '#E2E8F0'}}><img src="/img/collegues.jpg" alt="Quatre collègues souriants autour d’un ordinateur portable" loading="lazy" width={1000} height={667} style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}} /></div>
    </div>
    <form id="f" onSubmit={onSubmit} noValidate style={{display: 'flex', flexDirection: 'column', gap: 16, background: '#FFFFFF', border: '1px solid #F3D9D3', borderRadius: 18, padding: 28, boxShadow: '0 24px 48px -32px rgba(15,23,42,0.35)'}}>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 16}}>
        <label style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 600}}>Nom<input type="text" name="nom" required maxLength={120} autoComplete="name" placeholder="Votre nom" style={{font: 'inherit', fontWeight: 400, fontSize: 16, padding: '12px 14px', border: '1px solid #CBD2DC', borderRadius: 10, background: '#FFFFFF'}} /></label>
        <label style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 600}}>Entreprise<input type="text" name="entreprise" maxLength={160} autoComplete="organization" placeholder="Nom de l’entreprise" style={{font: 'inherit', fontWeight: 400, fontSize: 16, padding: '12px 14px', border: '1px solid #CBD2DC', borderRadius: 10, background: '#FFFFFF'}} /></label>
      </div>
      <label style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 600}}>E-mail professionnel<input type="email" name="email" required maxLength={200} autoComplete="email" placeholder="vous@entreprise.fr" style={{font: 'inherit', fontWeight: 400, fontSize: 16, padding: '12px 14px', border: '1px solid #CBD2DC', borderRadius: 10, background: '#FFFFFF'}} /></label>
      <label style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 600}}>Téléphone (facultatif)<input type="tel" name="tel" maxLength={40} autoComplete="tel" placeholder="06 00 00 00 00" style={{font: 'inherit', fontWeight: 400, fontSize: 16, padding: '12px 14px', border: '1px solid #CBD2DC', borderRadius: 10, background: '#FFFFFF'}} /></label>
      <label style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 600}}>Outil qui vous intéresse<select name="outil" style={{font: 'inherit', fontWeight: 400, fontSize: 16, padding: '12px 14px', border: '1px solid #CBD2DC', borderRadius: 10, background: '#FFFFFF'}}><option>Clients &amp; facturation</option><option>Prospection</option><option>Réservations</option><option>Module sur mesure</option><option>Je ne sais pas encore</option></select></label>
      <label style={{position: 'absolute', left: '-9999px', width: 1, height: 1, overflow: 'hidden'}} aria-hidden="true">Ne pas remplir<input type="text" name="site_web" tabIndex={-1} autoComplete="off" /></label>
      <label style={{display: 'flex', flexDirection: 'column', gap: 6, fontSize: 14, fontWeight: 600}}>Votre besoin<textarea name="message" maxLength={3000} rows={4} placeholder="Votre activité, vos outils actuels, ce que vous aimeriez simplifier…" style={{font: 'inherit', fontWeight: 400, fontSize: 16, padding: '12px 14px', border: '1px solid #CBD2DC', borderRadius: 10, background: '#FFFFFF', resize: 'vertical'}} defaultValue={""} /></label>
      <label style={{display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 14, color: '#334155'}}><input type="checkbox" name="consent" value="1" required style={{width: 20, height: 20, marginTop: 2, flex: 'none', accentColor: '#C2361F'}} /><span>J’accepte que mes informations soient utilisées uniquement pour être recontacté par LazeOne. Voir la <a href="#contact">politique de confidentialité</a>.</span></label>
      <button className="btn" type="submit" style={{font: 'inherit', fontWeight: 600, fontSize: 16, background: '#C2361F', color: '#FFFFFF', border: 0, borderRadius: 12, padding: '15px 22px', cursor: 'pointer'}}>Demander ma démo</button>
    {noteEl}
</form>
  </section>
  {/* Pied de page */}
  <footer style={{background: '#0F172A', color: '#CBD5E1'}}>
    <div style={{maxWidth: 1200, margin: '0 auto', padding: '56px 24px 28px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(200px, 100%), 1fr))', gap: 32}}>
      <div style={{display: 'flex', flexDirection: 'column', gap: 12, gridColumn: 'span 2', maxWidth: 380}}><span style={{display: 'flex', alignItems: 'center', gap: 10, color: '#FFFFFF', fontFamily: '"Space Grotesk", Inter, sans-serif', fontWeight: 700, fontSize: 20}}><svg width={32} height={32} viewBox="0 0 140 140" aria-hidden="true"><rect width={140} height={140} rx={34} fill="#F04E37" /><path d="M30 58 V30 H58" fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="square" /><path d="M110 82 V110 H82" fill="none" stroke="#FFFFFF" strokeWidth={14} strokeLinecap="square" /><circle cx={70} cy={70} r={14} fill="#FFFFFF" /></svg>LazeOne</span><span style={{fontSize: 15}}>Des plateformes de gestion sur mesure, sécurisées et conformes au RGPD, pour les TPE et PME.</span></div>
      <nav aria-label="Plan du site" style={{display: 'flex', flexDirection: 'column', gap: 10, fontSize: 15}}><b style={{color: '#FFFFFF', fontSize: 14}}>Le site</b><a href="#modules" style={{color: '#CBD5E1', textDecoration: 'none'}}>Modules</a><a href="#methode" style={{color: '#CBD5E1', textDecoration: 'none'}}>Comment ça marche</a><a href="#securite" style={{color: '#CBD5E1', textDecoration: 'none'}}>Sécurité</a><a href="#contact" style={{color: '#CBD5E1', textDecoration: 'none'}}>Contact</a></nav>
      <nav aria-label="Liens légaux" style={{display: 'flex', flexDirection: 'column', gap: 10, fontSize: 15}}><b style={{color: '#FFFFFF', fontSize: 14}}>Informations</b><a href="#contact" style={{color: '#CBD5E1', textDecoration: 'none'}}>Mentions légales</a><a href="#contact" style={{color: '#CBD5E1', textDecoration: 'none'}}>Politique de confidentialité</a></nav>
    </div>
    <div style={{maxWidth: 1200, margin: '0 auto', padding: '18px 24px 28px', borderTop: '1px solid #1E293B', fontSize: 13, color: '#94A3B8'}}>© 2026 LazeOne · lazeone.com · Photos : Unsplash</div>
  </footer>
</div>

  );
}
