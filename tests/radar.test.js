/* Radar — batterie de tests automatiques.
   Lancer depuis la racine du dépôt :  node tests/radar.test.js
   (nécessite Playwright + Chromium ; aucun accès réseau : tout est simulé en local) */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url.split('?')[0]); const f = path.join(ROOT, u === '/' ? 'index.html' : u);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

const results = []; let cur = '';
const iso0 = d => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);
const ok = (cond, msg) => { results.push({ t: cur, ok: !!cond, msg }); };

async function page(b, file, vp, mocks = {}) {
  const ctx = await b.newContext({ viewport: vp || { width: 1440, height: 900 } });
  await ctx.route('**/*', r => { const u = r.request().url();
    for (const [k, v] of Object.entries(mocks)) if (u.includes(k)) return r.fulfill({ body: JSON.stringify(v), contentType: 'application/json', headers: { 'access-control-allow-origin': '*' } });
    if (u.includes('config.js')) return r.fulfill({ body: 'window.RADAR_CONFIG={}', contentType: 'text/javascript' });
    if (u.startsWith('http://127.0.0.1')) return r.continue(); return r.abort(); });
  const pg = await ctx.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto(`http://127.0.0.1:${server.address().port}/${file}`); await pg.waitForFunction(() => typeof S !== 'undefined' && S.P);
  await pg.waitForTimeout(300); return { pg, ctx, errs };
}

const T = {
  async 'Démarrage PC et mobile sans erreur'(b) {
    for (const f of ['pc.html', 'mobile.html']) { const { pg, ctx, errs } = await page(b, f, f === 'mobile.html' ? { width: 390, height: 844 } : null);
      for (const v of ['today', 'list', 'agenda']) await pg.evaluate(v => { S.view = v; render() }, v);
      ok(!errs.length, `${f} : aucune erreur JS (${errs.join(' | ') || 'ok'})`); await ctx.close(); }
  },
  async 'Issues d’appel : NRP / Pas le temps / Pas intéressé'(b) {
    const { pg, ctx, errs } = await page(b, 'pc.html');
    const r = await pg.evaluate(async () => { window.__cal = 0; window.addToCal = () => { __cal++ };
      const mk = n => { const p = blank('tel'); p.ent = { nom: n, tel: '0147223344' }; S.P.set(p.id, p); return p };
      const out = {}; for (const k of ['nrp', 'temps', 'ko', 'barrage']) { const p = mk('Test ' + k); S.view = 'list'; openFiche(p.id, 'ent');
        await commitNote(p, '', OUT.poste.find(o => o.k === k)); const a = p.actions.filter(x => !x.fait);
        out[k] = { statut: p.statut, n: a.length, heure: a[0]?.heure, retry: a[0]?.retry, untreated: untreated(p) } }
      out.cal = __cal; return out });
    ok(r.nrp.n === 1 && /^\d\d:\d\d$/.test(r.nrp.heure) && r.nrp.retry === 'NRP', 'NRP → 1 rappel avec heure, marqué « speech à faire »');
    ok(r.temps.statut === 'rappel' && r.temps.retry === 'Pas le temps', 'Pas le temps → rappel calé');
    ok(r.barrage.retry, 'Barrage → rappel calé');
    ok(r.ko.statut === 'ko' && r.ko.n === 0, 'Pas intéressé → statut KO, aucune action');
    ok(r.cal === 0, 'Aucune ouverture Outlook pour NRP / barrage / pas le temps / KO');
    ok(!r.nrp.untreated, 'Une fiche appelée sort de « À traiter »');
    ok(!errs.length, 'aucune erreur JS'); await ctx.close();
  },
  async 'Analyse des notes'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(async () => { const t = async txt => { const p = blank('tel'); p.ent = { nom: 'N' }; S.P.set(p.id, p); openFiche(p.id, 'ent'); await commitNote(p, txt, null); return p };
      const a = await t('dg mr martin, 12 postes, rappeler jeudi 14h'); const b2 = await t('il a pas le temps, en réunion'); const c = await t('pas intéressé, non merci');
      const ra = a.actions.find(x => !x.fait); return { a: [ra?.type, ra?.heure], b: [b2.statut, b2.actions.find(x => !x.fait)?.retry], c: c.statut } });
    ok(r.a[0] === 'Rappel' && r.a[1] === '14:00', '« rappeler jeudi 14h » → Rappel à 14:00');
    ok(r.b[0] === 'rappel' && r.b[1], '« pas le temps » → rappel (pas « pas intéressé »)');
    ok(r.c === 'ko', '« pas intéressé » → KO'); await ctx.close();
  },
  async 'Fiche « à traiter » : saisie manuelle vs automatique'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { const p = blank('tel'); p.ent = { nom: 'Auto', tel: '0100000000', secteur: 'Avocats' }; S.P.set(p.id, p); const before = untreated(p);
      openFiche(p.id, 'ent'); setField('ent.nom', 'Auto 2'); const afterName = untreated(p); setField('ent.email', 'a@b.fr'); return [before, afterName, untreated(p)] });
    ok(r[0] && r[1] && !r[2], 'Remplissage auto / nom = reste à traiter ; champ saisi à la main = traitée'); await ctx.close();
  },
  async 'Alertes de rappel 30 / 15 / 0 min'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { const hm = d => { const x = new Date(Date.now() + d * 60e3); return pad(x.getHours()) + ':' + pad(x.getMinutes()) };
      const mk = m => { const p = blank('tel'); p.ent = { nom: 'A' + m }; p.actions = [{ id: rid(), type: 'Rappel', date: iso(new Date(Date.now() + m * 60e3)), heure: hm(m), fait: false }]; S.P.set(p.id, p) };
      mk(29); mk(14); mk(0); mk(120); remScan(); const n1 = $$('#remstack .remc').length; remScan(); return [n1, $$('#remstack .remc').length, $$('#remstack .remc').map(x => x.dataset.st).sort().join()] });
    ok(r[0] === 3 && r[1] === 3, '3 alertes (30, 15, maintenant), pas de doublon au 2e passage');
    ok(r[2] === '0,15,30', 'bons niveaux d’alerte'); await ctx.close();
  },
  async 'Espaces de travail : suppression avec déplacement'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { S.settings.ws = [{ id: 'main', name: 'Data Links' }, { id: 't', name: 'test' }];
      for (let i = 0; i < 2; i++) { const p = blank('tel'); p.ent = { nom: 'T' + i }; p.ws = 't'; S.P.set(p.id, p) }
      ACT.wsdelok({ dataset: { v: 't', to: 'main' } }); return [wsList().length, [...S.P.values()].filter(p => wsOf(p) === 'main').length] });
    ok(r[0] === 1 && r[1] === 2, 'espace supprimé, fiches déplacées'); await ctx.close();
  },
  async 'Priorité des fiches'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { const mk = (n, e, c) => { const p = blank('tel'); p.ent = { nom: n, ...e }; p.contacts = c || []; S.P.set(p.id, p); return p };
      const a = mk('Cabinet Avocats', { tel: '0100000000', secteur: 'Avocats', effectif: '6–10' }, [{ id: 'c', nom: 'X', decideur: 'Oui', mobile: '0600000000' }]);
      const g = mk('Garage', { tel: '0100000001', secteur: 'Garage' }); const ph = mk('Pharmacie du centre', { tel: '0100000002' }); const z = mk('Sans num', {});
      return [prio(a).s, prio(g).s, prio(ph).s, prio(z).s, [z, ph, g, a].sort(byPrio).map(p => p.ent.nom).join(',')] });
    ok(r[0] > r[1] && r[1] > r[2] && r[2] >= 0, `scores cohérents (${r.slice(0, 4).join(' / ')})`);
    ok(r[4].startsWith('Cabinet Avocats'), 'tri : la meilleure fiche d’abord'); await ctx.close();
  },
  async 'Mails tout prêts'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { const vide = blank('tel'); vide.ent = { nom: 'Vide' }; S.P.set(vide.id, vide);
      const plein = blank('tel'); plein.ent = { nom: 'Plein', secteur: 'Notaire', email: 'x@y.fr' }; plein.contacts = [{ id: 'c', civ: 'Mme', nom: 'Durand', email: 'd@y.fr', decideur: 'Oui' }];
      plein.besoins = { sel: ['Cybersécurité'] }; plein.impr = { nb: 2, marques: ['Canon'], finContrat: '2027-06' }; plein.actions = [{ id: 'r', type: 'RDV', date: iso(bizDays(today(), 2)), heure: '10:00', note: 'RDV au cabinet', fait: false }]; S.P.set(plein.id, plein);
      const bad = []; for (const p of [vide, plein]) for (const [k] of MAIL_K) { const m = mailBuild(p, k); if (/undefined|null|NaN|\$\{/.test(m.subject + m.body)) bad.push(p.ent.nom + ':' + k) }
      return { bad, def: mailDefaultK(plein), to: mailBuild(plein, 'doc').to, hello: mailBuild(plein, 'doc').body.split('\n')[0] } });
    ok(!r.bad.length, 'aucun trou (« undefined »…) dans les 6 modèles' + (r.bad.length ? ' : ' + r.bad.join(', ') : ''));
    ok(r.def === 'rdvconf', 'modèle proposé selon la situation (RDV à venir → confirmation)');
    ok(r.to === 'd@y.fr' && r.hello === 'Bonjour Maître Durand,', 'destinataire et formule de politesse');
    await ctx.close();
  },
  async 'Jours fériés'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => [iso(bizDays(new Date(2026, 10, 10), 1)), iso(bizDays(new Date(2026, 11, 24), 1)), workDay('2027-05-01')]);
    ok(r[0] === '2026-11-12' && r[1] === '2026-12-28' && r[2] === '2027-05-03', 'pas de rappel le 11 nov., à Noël ni le 1er mai'); await ctx.close();
  },
  async 'Import Excel/CSV avec fusion des doublons'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(async () => { const p = blank('tel'); p.ent = { nom: 'Existante', siret: '84768975900011' }; S.P.set(p.id, p);
      const csv = 'Entreprise;SIRET;Téléphone;Ville\nExistante SARL;84768975900011;0147223344;Paris\nNouvelle Société;;0147000001;Levallois\n';
      await fimpFile(new File([csv], 'test.csv', { type: 'text/csv' })); for (let i = 0; i < 40 && !S.fimp?.rows; i++) await new Promise(r => setTimeout(r, 100));
      fimpRun(); for (let i = 0; i < 150 && !(S.fimp?.run?.end); i++) await new Promise(r => setTimeout(r, 100));
      return { n: S.P.size, tel: S.P.get(p.id).ent.tel, nouv: [...S.P.values()].some(x => x.ent?.nom === 'Nouvelle Société') } });
    ok(r.n === 2, `2 fiches au total (doublon fusionné) — trouvé ${r.n}`);
    ok(r.tel === '0147223344', 'le numéro importé complète la fiche existante');
    ok(r.nouv, 'la nouvelle société est créée'); await ctx.close();
  },
  async 'Correcteur automatique des notes'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    await pg.evaluate(() => { const p = blank('tel'); p.ent = { nom: 'X' }; S.P.set(p.id, p); S.view = 'list'; openFiche(p.id, 'ent') });
    await pg.click('#note-in'); await pg.keyboard.type('vu la secretaire mme durand, probleme de reseau. nrp rapl jeudi 14h ');
    const v = await pg.$eval('#note-in', e => e.value);
    ok(v === 'Vu la secrétaire Mme Durand, problème de réseau. nrp rapl jeudi 14h ', 'accents, majuscules et noms corrigés, abréviations gardées : ' + v);
    await pg.fill('#note-in', ''); await pg.keyboard.type('le reseau '); await pg.keyboard.press('Backspace');
    ok(await pg.$eval('#note-in', e => e.value) === 'Le reseau', 'retour arrière = mot d’origine'); await ctx.close();
  },
  async 'Statistiques'(b) {
    const { pg, ctx, errs } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { const iss = ['Répondeur / NRP', 'Barrage', 'Pas le temps', 'Échange sans suite', 'RDV pris · 12 nov.', 'Pas intéressé'];
      for (let i = 0; i < 60; i++) { const p = blank('tel'); p.ent = { nom: 'S' + i, secteur: i % 2 ? 'Avocats' : 'Garage' }; const d = iso(bizDays(today(), -(i % 10)));
        p.journal = [{ id: rid(), date: d + 'T' + pad(9 + i % 8) + ':10:00', canal: 'tel', issue: iss[i % 6] }]; if (i % 6 === 4) p.rdvPrisLe = Date.now(); S.P.set(p.id, p) }
      const D = statsData('30'); S.view = 'stats'; render(); return { n: D.n, reach: D.reach, rdv: D.rdv, cells: $$('.st-c').length, ins: $$('.st-ins li').length } });
    ok(r.n === 60 && r.reach === 40 && r.rdv === 10, `chiffres justes (${r.n} appels, ${r.reach} décrochés, ${r.rdv} RDV)`);
    ok(r.cells === 45 && r.ins >= 2, 'carte des créneaux et conseils affichés'); ok(!errs.length, 'aucune erreur JS'); await ctx.close();
  },
  async 'Doublons : détection et fusion'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { const mk = (n, e) => { const p = blank('tel'); p.ent = { nom: n, ...e }; S.P.set(p.id, p); return p };
      mk('Cabinet Durand', { siret: '84768975900011' }); mk('Cabinet Durand SARL', { siret: '84768975900011', tel: '0147223344' });
      mk('Etude Martin', { tel: '0147000001', cp: '75017' }); mk('Etude Martin Notaires', { tel: '0147000001', cp: '75017' });
      mk('Société A', { siren: '111111111', tel: '0147000009' }); mk('Société B', { siren: '222222222', tel: '0147000009' });
      const G = dupGroups2(); ACT.dupopen2(); ACT.dupgo(); return { g: G.length, strong: G.filter(g => g.strong).length, left: S.P.size, tel: [...S.P.values()].find(p => p.ent.siret)?.ent.tel } });
    ok(r.g === 2, `2 groupes trouvés (SIRET identique, même téléphone + nom proche) — standard partagé entre 2 SIREN ignoré (${r.g})`);
    ok(r.strong === 1 && r.left === 5 && r.tel === '0147223344', 'seul le groupe sûr est fusionné par défaut, sans perte d’info'); await ctx.close();
  },
  async 'Recherche multi-sources (INPI + BODACC)'(b) {
    const { pg, ctx, errs } = await page(b, 'pc.html', null, {
      ratios_inpi_bce: { results: [{ date_cloture_exercice: '2024-12-31', chiffre_d_affaires: 1850000, resultat_net: 142000, marge_ebe: 12.4 }, { date_cloture_exercice: '2023-12-31', chiffre_d_affaires: 1520000 }] },
      'bodacc-datadila': { results: [{ dateparution: iso0(-60), familleavis: 'modification', familleavis_lib: 'Modifications diverses', listepersonnes: JSON.stringify({ personne: { capital: { montantCapital: '10000' }, formeJuridique: 'Société par actions simplifiée', administration: 'Président : nomination de Mme Durand' } }) },
        { dateparution: iso0(-200), familleavis: 'collective', familleavis_lib: 'Procédures collectives', jugement: JSON.stringify({ nature: 'Jugement d’ouverture d’une procédure de redressement judiciaire' }) }] } });
    const r = await pg.evaluate(async () => { const p = blank('tel'); p.ent = { nom: 'Test', siren: '833987195', tel: '0147223344', secteur: 'Avocats' }; S.P.set(p.id, p); const before = prio(p).s; await enrichMore(p, true);
      return { ca: p.ent.ca, evol: p.ent.caEvol, cap: p.ent.capital, forme: p.ent.forme, src: p.cpl.src.join(), sig: bodaccSignals(p).length, after: prio(p).s, before } });
    ok(r.ca === '1,9 M€ (2024)' && r.evol.startsWith('+22 %'), 'CA et évolution récupérés des comptes INPI');
    ok(r.cap === '10 k€' && r.forme === 'SAS', 'capital et forme récupérés du BODACC');
    ok(r.src.includes('inpi') && r.src.includes('bodacc'), 'sources affichées'); ok(r.sig >= 2, 'signaux : changement de dirigeant, procédure collective');
    ok(r.after < r.before, 'une procédure collective fait baisser la priorité'); ok(!errs.length, 'aucune erreur JS'); await ctx.close();
  },
  async 'Voisins à 100 m (PC)'(b) {
    const et = (siren, nom, naf, d, tr) => ({ siren, nom_complete: nom, nom_raison_sociale: nom, nature_juridique: '5710', activite_principale: naf, dirigeants: [], siege: { siret: siren + '00011' },
      matching_etablissements: [{ siret: siren + '00011', latitude: String(48.88 + d), longitude: '2.3', adresse: '1 RUE X 75017 PARIS', code_postal: '75017', libelle_commune: 'PARIS', activite_principale: naf, tranche_effectif_salarie: tr, est_siege: true, etat_administratif: 'A' }] });
    const { pg, ctx, errs } = await page(b, 'pc.html', null, { near_point: { total_pages: 1, results: [et('111111111', 'CABINET A', '69.10Z', .0002, '03'), et('222222222', 'BOULANGERIE', '10.71C', .0001, '02'), et('333333333', 'AGENCE IMMO', '68.31Z', .0004, '11'), et('444444444', 'MEDECIN', '86.21Z', .0003, '01'), et('999999999', 'MOI', '62.02A', 0, '03')] } });
    const r = await pg.evaluate(async () => { const p = blank('tel'); p.ent = { nom: 'Moi', siren: '999999999' }; p.geo = { lat: 48.88, lon: 2.3 }; S.P.set(p.id, p); await voisLoad(p);
      return { names: p.vois.list.slice(0, 3).map(v => v.name), n: S.P.size } });
    ok(r.names.length === 3 && !r.names.includes('Moi') && r.names[0] === 'Cabinet A', '3 voisins, cibles en premier, sans la société elle-même : ' + r.names.join(', '));
    ok(r.n === 1, 'aucune fiche créée automatiquement'); ok(!errs.length, 'aucune erreur JS'); await ctx.close();
  },
  async 'Groupes de sociétés'(b) {
    const { pg, ctx, errs } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { const mk = (nom, siren, e) => { const p = blank('tel'); p.ent = { nom, siren, cp: '75017', ...e }; S.P.set(p.id, p); return p };
      const cac = 'Salustro Reydel : commissaire aux comptes suppléant · Kpmg SA : commissaire aux comptes titulaire';
      const d1 = mk('Dentsu France', '352567986', { adresse: '67 Avenue de Wagram' }), d2 = mk('Dentsu Creative France', '490746344', { adresse: '67 Av de Wagram', holding: cac }),
        a1 = mk('Aegis Finance', '519185185', { adresse: '67 Avenue de Wagram', holding: cac }), x = mk('Boulangerie du coin', '111222333', { adresse: '67 Avenue de Wagram' }),
        s1 = mk('Solvha', '912362142', { adresse: '27 Quai Alphonse le Gallo', cp: '92100', tel: '0141104700', holding: 'Meogroup : président de sas' }),
        s2 = mk('Cost House', '452223688', { adresse: '33 Quai Alphonse le Gallo', cp: '92100', tel: '0141104700', holding: 'Cost House Development : président de sas' }),
        k1 = mk('Cabinet Kpmg Client A', '999000111', { holding: 'Kpmg SA : commissaire aux comptes titulaire', cp: '69001' }), k2 = mk('Autre Client B', '999000222', { holding: 'Kpmg SA : commissaire aux comptes titulaire', cp: '13001' });
      cleanAllContacts(); const g = p => grpOf(p)?.name || '';
      return { d1: g(d1), d2: g(d2), a1: g(a1), x: g(x), s1: g(s1), s2: g(s2), k1: g(k1), cac: d2.ent.cac, hold: d2.ent.holding } });
    ok(r.d1 === 'Groupe Dentsu' && r.d2 === r.d1 && r.a1 === r.d1, 'Dentsu France, Dentsu Creative et Aegis (même adresse, mêmes commissaires) → « Groupe Dentsu »');
    ok(!r.x, 'une société sans lien à la même adresse reste seule');
    ok(r.s1 && r.s1 === r.s2, 'même standard → même groupe (' + r.s1 + ')');
    ok(!r.k1, 'un commissaire aux comptes commun ne crée pas de groupe');
    ok(!r.hold && /Kpmg/.test(r.cac), 'commissaires aux comptes rangés à part (plus dans « société mère »)'); ok(!errs.length, 'aucune erreur JS'); await ctx.close();
  },
  async 'Ce qu’ils font (BODACC)'(b) {
    const { pg, ctx } = await page(b, 'pc.html', null, { 'bodacc-datadila': { results: [{ dateparution: '2024-03-01', familleavis: 'immatriculation', familleavis_lib: 'Immatriculations', listeetablissements: JSON.stringify({ etablissement: { activite: 'Conseil en organisation, recrutement et formation des cadres dirigeants' } }) }] }, ratios_inpi_bce: { results: [] } });
    const r = await pg.evaluate(async () => { const p = blank('tel'); p.ent = { nom: 'T', siren: '123456789' }; S.P.set(p.id, p); await enrichMore(p, true); return p.ent.metier });
    ok(r === 'Conseil en organisation, recrutement et formation des cadres dirigeants', 'activité réelle déclarée récupérée : ' + r); await ctx.close();
  },
  async 'Suppression de comptes (admin)'(b) {
    const { pg, ctx, errs } = await page(b, 'pc.html');
    const r = await pg.evaluate(async () => {
      USER = { id: 'u-owner', email: 'chef@x.fr' }; window.__rpc = [];
      SB = { rpc: async (fn, args) => { __rpc.push([fn, args]); return { error: null, data: 0 } }, from: () => ({}) };
      S.team = [{ id: 'u-owner', email: 'chef@x.fr' }, { id: 'u-adm', email: 'adm@x.fr' }, { id: 'u-com', email: 'com@x.fr' }, { id: 'u-com2', email: 'com2@x.fr' }];
      S.admins = [{ user_id: 'u-owner', role: 'owner' }, { user_id: 'u-adm', role: 'admin' }];
      const mk = (o, n) => { const p = blank('tel'); p.ent = { nom: n }; p._owner = o; S.P.set(p.id, p); return p };
      const a1 = mk('u-com', 'A'), a2 = mk('u-com', 'B'), b1 = mk('u-com2', 'C');
      const out = {};
      S.role = 'admin'; out.adminRules = [canDelAcct('u-owner'), canDelAcct('u-adm'), canDelAcct('u-com'), canDelAcct('u-owner')];
      S.role = 'owner'; out.ownerRules = [canDelAcct('u-owner'), canDelAcct('u-adm'), canDelAcct('u-com')];
      S.view = 'team'; render(); out.btns = document.querySelectorAll('#team [data-act="acctdel"]').length;
      document.querySelector('#team [data-act="acctdel"][data-v="u-com"]').click();
      out.modal = !!document.querySelector('.modal [data-act="acctdel2"]'); out.view = S.view;
      document.querySelector('[data-act="acctdel2"]').click(); await new Promise(r => setTimeout(r, 50));
      out.rpc1 = JSON.stringify(__rpc[0]); out.kept = [a1, a2].every(p => S.P.get(p.id)?._owner === 'u-owner'); out.teamLeft = S.team.map(m => m.id).join(',');
      document.querySelector('#team [data-act="acctdel"][data-v="u-com2"]').click();
      document.querySelector('[data-act="acctkeep"][data-v="0"]').click(); document.querySelector('[data-act="acctdel2"]').click(); await new Promise(r => setTimeout(r, 50));
      out.rpc2 = JSON.stringify(__rpc[1]); out.gone = !S.P.has(b1.id); out.modalClosed = !document.querySelector('.modal');
      SB.rpc = async () => ({ error: { message: 'Could not find the function public.admin_delete_user in the schema cache' } });
      document.querySelector('#team [data-act="acctdel"][data-v="u-adm"]').click(); document.querySelector('[data-act="acctdel2"]').click(); await new Promise(r => setTimeout(r, 50));
      out.err = document.querySelector('.modal .warnbox')?.textContent || ''; out.admStill = S.team.some(m => m.id === 'u-adm');
      return out });
    ok(JSON.stringify(r.adminRules) === '[false,false,true,false]', `admin : supprime seulement les commerciaux (${r.adminRules})`);
    ok(JSON.stringify(r.ownerRules) === '[false,true,true]', `admin principal : supprime admins et commerciaux, jamais lui-même (${r.ownerRules})`);
    ok(r.btns === 3, `3 boutons Supprimer dans le tableau Équipe (${r.btns})`);
    ok(r.modal && r.view === 'team', 'le clic ouvre la confirmation sans ouvrir les fiches');
    ok(r.rpc1 === '["admin_delete_user",{"cible":"u-com","garder_fiches":true}]', `appel serveur avec récupération des fiches (${r.rpc1})`);
    ok(r.kept && r.teamLeft === 'u-owner,u-adm,u-com2', 'fiches récupérées, compte retiré de l’équipe');
    ok(r.rpc2 === '["admin_delete_user",{"cible":"u-com2","garder_fiches":false}]' && r.gone && r.modalClosed, 'option « les supprimer aussi » respectée');
    ok(/supabase-suppression-comptes\.sql/.test(r.err) && r.admStill, 'message clair si la fonction SQL n’est pas installée');
    ok(!errs.length, `aucune erreur JS (${errs.join(' | ') || 'ok'})`); await ctx.close();
  },
  async 'Changer d’admin principal'(b) {
    const { pg, ctx, errs } = await page(b, 'pc.html');
    const r = await pg.evaluate(async () => {
      USER = { id: 'u-owner', email: 'chef@x.fr' }; window.__rpc = [];
      SB = { rpc: async (fn, args) => { __rpc.push([fn, args]); return { error: null } }, from: () => ({ select: async () => ({ data: [{ user_id: 'u-owner', role: 'admin' }, { user_id: 'u-com', role: 'owner' }] }) }) };
      S.team = [{ id: 'u-owner', email: 'chef@x.fr' }, { id: 'u-adm', email: 'adm@x.fr' }, { id: 'u-com', email: 'com@x.fr' }];
      S.admins = [{ user_id: 'u-owner', role: 'owner' }, { user_id: 'u-adm', role: 'admin' }];
      const out = {}; S.role = 'admin'; out.adminSees = [canOwnAcct('u-com'), canOwnAcct('u-adm')];
      S.role = 'owner'; S.view = 'team'; render(); out.btns = document.querySelectorAll('#team [data-act="ownset"]').length;
      document.querySelector('#team [data-act="ownset"][data-v="u-com"]').click(); out.view = S.view; out.modal = !!document.querySelector('[data-act="own2"]');
      document.querySelector('[data-act="own2"]').click(); await new Promise(r => setTimeout(r, 80));
      out.rpc = JSON.stringify(__rpc[0]); out.role = S.role; out.newOwner = S.admins.find(a => a.role === 'owner')?.user_id;
      out.btnsAfter = document.querySelectorAll('#team [data-act="ownset"]').length; out.delAfter = canDelAcct('u-com');
      return out });
    ok(JSON.stringify(r.adminSees) === '[false,false]', 'un simple admin ne peut pas changer l’admin principal');
    ok(r.btns === 2 && r.modal && r.view === 'team', `bouton « Nommer admin principal » sur les 2 autres comptes, confirmation affichée`);
    ok(r.rpc === '["admin_transfer_owner",{"cible":"u-com"}]', `appel serveur (${r.rpc})`);
    ok(r.role === 'admin' && r.newOwner === 'u-com', 'l’ancien principal reste admin, le nouveau est principal');
    ok(r.btnsAfter === 0 && r.delAfter === false, 'après le changement : plus de bouton, le nouveau principal ne peut pas être supprimé');
    ok(!errs.length, `aucune erreur JS (${errs.join(' | ') || 'ok'})`); await ctx.close();
  },
  async 'Onglet Recherche (emploi, admin principal)'(b) {
    const { pg, ctx, errs } = await page(b, 'pc.html');
    const r = await pg.evaluate(async () => {
      USER = { id: 'u-owner', email: 'chef@x.fr' }; const out = {};
      const pro = blank('tel'); pro.ent = { nom: 'Cabinet Pro', siren: '123456789' }; S.P.set(pro.id, pro);
      S.role = 'admin'; render(); out.noBtnAdmin = !document.querySelector('#nav [data-act="jobtoggle"]'); jobToggle(true); out.adminBlocked = !JOB();
      S.role = 'owner'; render(); out.btnOwner = !!document.querySelector('#nav [data-act="jobtoggle"]');
      document.querySelector('#nav [data-act="jobtoggle"]').click();
      out.job = JOB(); out.ws = curWs().id; out.today = !!document.querySelector('.job-lock'); out.proHidden = !VP().some(p => p.id === pro.id);
      out.tabs = TABS.map(t => t.id).join(','); out.statut = ST.contacte.l;
      ACT.blanknew(); const p = cur(); out.newWs = p.ws; p.ent.nom = 'Société Cible'; p.ent.siren = '123456789';
      out.dup = !dupOf('123456789', p.id); out.links = linkedOf(p).length === 0;
      await analyze(p, 'eu la RH Mme Durand au tel, poste de Ingénieur d’affaires en CDI, 42k fixe, hybride 2j, offre https://jobs.societe.fr/ia-123 , cv envoyé, rappeler jeudi 10h', { kind: 'note' });
      out.poste = p.cand?.poste; out.contrat = p.cand?.contrat; out.sal = p.cand?.salaire; out.tt = p.cand?.teletravail; out.offre = p.cand?.offre; out.envoi = !!p.cand?.envoi;
      out.contact = JSON.stringify((p.contacts || []).map(c => [c.civ, c.nom, c.fonction, c.decideur]));
      out.act = (p.actions || []).some(a => !a.fait && a.type === 'Rappel'); out.noIt = !p.it?.postes && !p.impr?.nb;
      S.tab = 'cand'; renderFiche(); out.candHead = !!document.querySelector('.job-head [data-act="mailopen"]'); out.offerLink = !!document.querySelector('.job-head a[href^="https://jobs.societe.fr"]');
      out.noCr = !document.querySelector('[data-act="copycr"]');
      mailOpen(p.id); out.mailK = S.mail.k; out.mailTo = S.mail.subject; out.gmail = !!document.querySelector('[data-act="mailgo"][data-v="gmail"]');
      out.noFake = !/Data Links/.test(S.mail.body); S.mail = null; renderLayer();
      const o = OUT.poste.find(x => x.k === 'cand'); await commitNote(p, '', o); out.statutAfter = p.statut;
      { const q = blank('tel'); q.ws = 'emploi'; q.ent = { nom: 'Société Transmis' }; S.P.set(q.id, q); openFiche(q.id, 'ent'); out.trBtn = !!document.querySelector('[data-act="out"][data-v="transmis"]')?.textContent.includes('Transmission de contact');
        await commitNote(q, '', OUT.poste.find(x => x.k === 'transmis')); out.trStatut = q.statut; out.trIssue = (q.journal || []).at(-1)?.issue; out.trAct = (q.actions || []).some(a => !a.fait && a.type === 'Relance' && /coordonnées transmises/.test(a.note || '')) }
      out.outsJob = OUT.poste.map(x => x.l).includes('Entretien obtenu');
      const a = { id: 'x', type: 'RDV', date: iso(bizDays(today(), 2)), heure: '10:00', note: 'RDV Visio' }; p.actions.push(a);
      let opened = 0; const wo = window.open; window.open = () => { opened++; return null }; addToCal(p, a); window.open = wo; out.noAutoOutlook = opened === 0 && S.calMsg?.pid === p.id;
      out.calTitle = rdvInfo(p, a).title;
      jobToggle(false); out.back = !JOB() && curWs().id === 'main' && TABS.some(t => t.id === 'cyber') && ST.contacte.l === 'Contacté';
      out.jobHiddenInPro = !VP().some(x => x.id === p.id); out.knownPro = !!VP().find(x => x.id === pro.id);
      S.view = 'team'; S.team = [{ id: 'u-owner', email: 'chef@x.fr' }]; render(); out.teamNoJob = memberStats('u-owner', 'mois').fiches === 1;
      return out });
    ok(r.noBtnAdmin && r.adminBlocked, 'un admin simple n’a ni le bouton ni l’accès');
    ok(r.btnOwner && r.job && r.ws === 'emploi' && r.today, 'l’admin principal ouvre l’onglet Recherche (tableau de bord dédié)');
    ok(r.proHidden && r.jobHiddenInPro && r.knownPro, 'fiches de prospection et de recherche totalement séparées');
    ok(r.tabs === 'ent,cand,contacts,suivi', `onglets adaptés : ${r.tabs} (pas d’informatique, télécom, impression…)`);
    ok(r.statut === 'Candidature envoyée' && r.outsJob, 'statuts et issues d’appel adaptés à la recherche d’emploi');
    ok(r.newWs === 'emploi' && r.dup && r.links, 'nouvelle fiche dans l’espace emploi, jamais fusionnée avec une fiche prospect');
    ok(r.poste === 'Ingénieur d’affaires' && r.contrat === 'CDI' && /42k/.test(r.sal || '') && r.tt === 'Hybride' && /jobs\.societe\.fr/.test(r.offre || '') && r.envoi, `note analysée : ${r.poste} · ${r.contrat} · ${r.sal} · ${r.tt}`);
    ok(/Durand/.test(r.contact) && /Resp\. RH/.test(r.contact), `contact recruteur détecté ${r.contact}`);
    ok(r.act && r.noIt, 'rappel planifié, aucun champ informatique rempli');
    ok(r.candHead && r.offerLink && r.noCr, 'onglet Candidature : mail, relance, liens offres / LinkedIn');
    ok(r.mailK === 'relance' && r.gmail && r.noFake, `mails de candidature (${r.mailK} : ${r.mailTo}), Gmail proposé, rien sur Data Links`);
    ok(r.statutAfter === 'contacte', 'issue « Candidature envoyée » → statut mis à jour');
    ok(r.trBtn && r.trStatut === 'rappel' && r.trIssue === 'Transmission de contact' && r.trAct, `issue « Transmission de contact » : bouton, statut À relancer, relance planifiée (${r.trStatut} · ${r.trIssue})`);
    ok(r.noAutoOutlook && /^Entretien/.test(r.calTitle), `entretien jamais envoyé automatiquement dans l’Outlook du travail (${r.calTitle})`);
    ok(r.back, 'retour à la prospection : onglets et statuts d’origine');
    ok(r.teamNoJob, 'statistiques d’équipe : les fiches de recherche ne comptent pas');
    ok(!errs.length, `aucune erreur JS (${errs.join(' | ') || 'ok'})`); await ctx.close();
  },
  async 'Version de l’appli = version du service worker (pas de boucle de rechargement)'() {
    const a = +(fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8').match(/const APP_V=(\d+)/) || [])[1];
    const w = +(fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8').match(/radar-v(\d+)/) || [])[1];
    ok(a && a === w, `APP_V ${a} = sw.js radar-v${w}`);
    for (const f of ['pc.html', 'mobile.html']) { const v = [...fs.readFileSync(path.join(ROOT, f), 'utf8').matchAll(/\?v=(\d+)/g)].map(m => +m[1]); ok(v.length && v.every(x => x === a), `${f} : fichiers en ?v=${a}`) }
  },
  async 'Recherche : trouver des entreprises sans créer de fiche'(b) {
    const reg = { total_results: 2, total_pages: 1, results: [
      { siren: '111111111', nom_complet: 'ALPHA CONSEIL IT', nom_raison_sociale: 'ALPHA CONSEIL IT', activite_principale: '62.02A', tranche_effectif_salarie: '12', categorie_entreprise: 'PME', nombre_etablissements_ouverts: 2,
        siege: { siret: '11111111100011', adresse: '1 RUE DE LYON 69001 LYON', code_postal: '69001', libelle_commune: 'LYON', est_siege: true, etat_administratif: 'A' },
        matching_etablissements: [{ siret: '11111111100029', adresse: '5 AVENUE DE PARIS 92100 BOULOGNE-BILLANCOURT', code_postal: '92100', libelle_commune: 'BOULOGNE-BILLANCOURT', etat_administratif: 'A' }] },
      { siren: '222222222', nom_complet: 'BETA TELECOM', activite_principale: '61.10Z', tranche_effectif_salarie: '21', categorie_entreprise: 'PME',
        siege: { siret: '22222222200016', adresse: '2 RUE X 92200 NEUILLY-SUR-SEINE', code_postal: '92200', libelle_commune: 'NEUILLY-SUR-SEINE', est_siege: true, etat_administratif: 'A' }, matching_etablissements: [] }] };
    const { pg, ctx, errs } = await page(b, 'pc.html', null, { 'recherche-entreprises.api.gouv.fr/search': reg });
    const r = await pg.evaluate(async () => { try {
      USER = { id: 'u-owner', email: 'chef@x.fr' }; S.role = 'owner'; jobToggle(true); const out = {}; const n0 = S.P.size;
      document.querySelector('[data-act="new"]').click(); out.view = S.view; out.noFiche = S.P.size === n0; out.navBtn = !!document.querySelector('#nav [data-v="find"]');
      document.querySelector('[data-act="fdgo"]').click(); out.err = FD().err;
      document.querySelector('[data-act="fdchip"][data-g="sect"]').click(); document.querySelector('[data-act="fdchip"][data-g="dep"][data-v="92"]').click();
      document.querySelector('[data-act="fdchip"][data-g="taille"]').click();
      window.__u = ''; const gj = getJSON; getJSON = async (u, o) => { __u = u; return gj(u, o) };
      document.querySelector('[data-act="fdgo"]').click(); await new Promise(r => setTimeout(r, 900)); getJSON = gj;
      out.url = __u; out.rows = document.querySelectorAll('.fd-i').length; out.stillNoFiche = S.P.size === n0;
      out.row1 = document.querySelector('.fd-i small')?.textContent;
      document.querySelector('[data-act="fdadd"]').click(); await new Promise(r => setTimeout(r, 300));
      const p = [...S.P.values()].find(x => x.ent?.siren === '111111111'); out.created = !!p && p.ws === 'emploi' && S.view === 'find'; out.cp = p?.ent?.cp;
      out.addedBtn = /Ajoutée/.test(document.querySelector('.fd-i')?.textContent || '');
      document.querySelector('[data-act="blanknew"]').click(); out.blank = S.P.size === n0 + 2 && S.view === 'list';
      jobToggle(false); out.navGone = !document.querySelector('#nav [data-v="find"]'); ACT.view({ dataset: { v: 'find' } }); out.proBlocked = S.view !== 'find';
      return out } catch (e) { return { crash: e.stack } } });
    if (r.crash) console.log(r.crash);
    ok(r.view === 'find' && r.noFiche && r.navBtn, '« + Nouvelle entreprise » ouvre la recherche, sans créer de fiche');
    ok(/au moins un secteur/.test(r.err), 'message clair si aucun critère');
    ok(/activite_principale=62\.02A/.test(r.url) && /departement=92/.test(r.url) && /tranche_effectif_salarie=11%2C12/.test(r.url) && /etat_administratif=A/.test(r.url), `filtres envoyés au registre officiel`);
    ok(r.rows === 2 && r.stillNoFiche, '2 résultats affichés, toujours aucune fiche créée');
    ok(/92100/.test(r.row1 || '') && /Conseil en systèmes/.test(r.row1 || '') && /20–49/.test(r.row1 || ''), `établissement du 92 affiché (${r.row1})`);
    ok(r.created && r.cp === '92100' && r.addedBtn, 'Ajouter crée la fiche (espace emploi, bon établissement) et reste sur les résultats');
    ok(r.blank, '« Fiche vide » reste possible');
    ok(r.navGone && r.proBlocked, 'hors Recherche : bouton et page masqués');
    ok(!errs.length, `aucune erreur JS (${errs.join(' | ') || 'ok'})`); await ctx.close();
  },
  async 'Fluidité (400 fiches)'(b) {
    const { pg, ctx } = await page(b, 'pc.html');
    const r = await pg.evaluate(() => { for (let i = 0; i < 400; i++) { const p = blank('tel'); p.ent = { nom: 'Societe ' + i, tel: '01' + String(47000000 + i).padStart(8, '0') }; p.manual = i % 2; S.P.set(p.id, p) }
      S.view = 'list'; render(); const t = f => { const a = performance.now(); f(); return performance.now() - a };
      const id = [...S.P.keys()][3]; return [t(() => renderList()), t(() => openFiche(id, 'ent'))] });
    ok(r[0] < 150, `liste redessinée en ${Math.round(r[0])} ms`); ok(r[1] < 250, `fiche ouverte en ${Math.round(r[1])} ms`); await ctx.close();
  },
};

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const b = await chromium.launch();
  for (const [name, fn] of Object.entries(T)) { cur = name; try { await fn(b) } catch (e) { ok(false, 'plantage : ' + e.message.split('\n')[0]) } }
  await b.close(); server.close();
  let last = '', bad = 0; for (const x of results) { if (x.t !== last) { console.log('\n■ ' + x.t); last = x.t } console.log(`  ${x.ok ? '✓' : '✗'} ${x.msg}`); if (!x.ok) bad++ }
  console.log(`\n${results.length - bad}/${results.length} vérifications OK`); process.exit(bad ? 1 : 0);
})();
