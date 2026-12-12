import re
SRC='/home/claude/outils/'; DST='/home/claude/lazeone-app/public/modules/'
names={'clients':'Clients & facturation','prospection':'Prospection','reservations':'Réservations','surmesure':'Module sur mesure'}
BRIDGE=r'''
/* ===== Pont LazeOne : les données viennent de la base de l'entreprise (via la page parente), plus du navigateur ===== */
const LZB=(()=>{const id=document.body.dataset.tool;const T=TOOLS[id];let ready=false;
 const send=m=>{try{parent.postMessage(Object.assign({lz:1,tool:id},m),location.origin)}catch(e){}};
 const clear=(S,ks)=>{ks.forEach(k=>{S[k]=[]})};
 const BLANK={
  clients:(co)=>{const S=T.init();clear(S,['clients','devis','factures','pay','cat','dep','relances','log']);Object.assign(S.set,{nom:co.name||'',forme:'',adresse:co.address||'',cp:co.postal_code||'',ville:co.city||'',siret:co.siret||'',rcs:'',tva:'',tel:co.phone||'',email:co.contact_email||'',iban:'',bic:''});return S},
  prospection:(co,u)=>{const S=T.init();clear(S,['list','calls','tasks','log']);S.moi=(u&&u.name)||'';return S},
  reservations:()=>{const S=T.init();clear(S,['clients','rdv','smslog','wait','log']);return S},
  surmesure:()=>{const S=T.init();clear(S,['membres','list','heures','cmd','log']);delete S._h;return S}};
 const ident=co=>{if(!co)return;const l=[[co.address,[co.postal_code,co.city].filter(Boolean).join(' ')].filter(Boolean).join(', '),co.siret?'SIRET '+co.siret:'',[co.phone,co.contact_email].filter(Boolean).join(' · ')].filter(Boolean);
  [EMDEF,EMBTP].forEach(E=>{E.nom=co.name||'';E.ini=ini(co.name);E.lines=l.length?l:['']});T._c.brand=co.name||'';T._c.logo=ini(co.name)};
 window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent)return;const m=e.data;if(!m||!m.lz)return;
  if(m.type==='load'&&m.tool===id){ident(m.company);const fresh=!m.data;T.S=m.data||BLANK[id](m.company||{},m.user);T.ui.drw=null;T.ui.mdl=null;ready=true;T.r();if(fresh)send({type:'save',data:T.S,first:true})}
 });
 window.addEventListener('pagehide',()=>send({type:'flush'}));
 return{start(){send({type:'ready'})},save(Tt){if(ready&&Tt===T)send({type:'save',data:T.S})}};
})();
'''
for k,label in names.items():
    h=open(SRC+k+'.html').read()
    h=re.sub(r'<title>.*?</title>',f'<title>LazeOne · {label}</title>',h,flags=re.S)
    n=0
    for a,b in [("T.S=LS.get(c.key)||c.init();","T.S=window.__LZB?null:(LS.get(c.key)||c.init());"),
                ("T.save=()=>LS.set(c.key,T.S);","T.save=()=>window.__LZB?LZB.save(T):LS.set(c.key,T.S);"),
                ("function mkTool(c){","function mkTool(c){if(window.__LZB){c.hint='Vos données sont enregistrées automatiquement dans l’espace sécurisé de votre entreprise.';c.nostore=true}"),
                ("const T=Object.assign({ui:fresh()},c);","const T=Object.assign({ui:fresh()},c);T._c=c;"),
                ("T.r=()=>{const el=T.el();if(!el)return;","T.r=()=>{const el=T.el();if(!el||!T.S)return;"),
                ("CL.r();PR.r();RS.r();CH.r();",BRIDGE+"\nif(window.__LZB)LZB.start();else{CL.r();PR.r();RS.r();CH.r();}")]:
        assert h.count(a)==1,(k,a,h.count(a)); h=h.replace(a,b); n+=1
    h=h.replace('</head>','<script>window.__LZB=1</script>\n<style>.tool .tbar{display:none!important}.tool.open{min-height:100vh}</style>\n</head>',1)
    h=h.replace('<body>',f'<body data-tool="{k}">',1)
    h=h.replace('aria-label="Démo : ','aria-label="')
    open(DST+k+'.html','w').write(h)
    print(k,len(h))
