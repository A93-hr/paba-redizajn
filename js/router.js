/* ---- Rute aplikacije (jedna stranica, index.html) i napuštanje formi ----
   #/ Računi i promet · #/novo-placanje nalog · #/predlosci/novi i #/predlosci/<id> predložak (ista forma)
   #/predlosci popis predložaka · #/izvodi Izvodi (?racun=&mjesec=) · #/pregled-naloga Pregled naloga (?status=&datoteka=)
   #/nalozi-iz-datoteke uvoz pain.001 · #/zahtjevi Zahtjevi · #/administracija-zahtjeva mock administracija vrsta zahtjeva · #/mjenjacnica Mjenjačnica (?racun=)
   #/dev/docs[/<datoteka>] Dokumentacija · #/dev/stil[/<sekcija>] Stilski vodič (Dev sekcija) */
import {tplAll} from './core/nalog.js';
import {accN,getTx,isVisible,payAccounts,state,subscribe,useTemplate,visible} from './core/store.js';
import {$,TODAY} from './core/util.js';
import {showDevDocs} from './dev/dokumentacija.js';
import {showStyleGuide} from './dev/stilski-vodic.js';
import {select} from './screens/detalji.js';
import {showStmtView} from './screens/izvodi.js';
import {showFx} from './screens/mjenjacnica.js';
import {PAY_HASH,npEditLoaded,npEl,npFill,npRefresh,npReset,npSetMode,npSnap,payDirty,pf} from './screens/novo-placanje.js';
import {closeNew} from './screens/potpis.js';
import {showTplList} from './screens/predlosci.js';
import {TPL_HASH,openTplEditor} from './screens/predlozak-forma.js';
import {openOrders,showOrders} from './screens/pregled-naloga.js';
import {renderAccounts,revealAcc} from './screens/promet-racuni.js';
import {updateRangeLbl} from './screens/promet-razdoblje.js';
import {focusTx,renderAsideDefault,renderList} from './screens/promet.js';
import {showImportView} from './screens/uvoz-pain.js';
import {showReqAdmin} from './screens/zahtjevi-admin.js';
import {reqDirty,reqReset,showRequests} from './screens/zahtjevi.js';
import {closeAllModals,closeModal,onModalClose,openModal,setSeg} from './ui/common.js';
import {closeMenu,shellActive} from './ui/shell.js';
export let curView='promet',leaveCb=null,leaveOk=false,afterPromet=null;
const VIEWS={promet:'#promView',pay:'#payView',tpl:'#payView',stmt:'#stmtView',tplList:'#tplListView',orders:'#ordView',imp:'#impView',req:'#reqView',reqAdmin:'#raView',fx:'#fxView',devDocs:'#devDocsView',devStyle:'#devStyleView'};
const NAV={promet:'promet',pay:'placanja',tpl:'predlosci',tplList:'predlosci',stmt:'izvodi',orders:'pregled',imp:'datoteke',req:'zahtjevi',reqAdmin:'',fx:'mjenjacnica',devDocs:'devdocs',devStyle:'devstil'};
const TITLES={promet:'Računi i promet',pay:'Novo plaćanje',tpl:'Predložak',tplList:'Predlošci',stmt:'Izvodi',orders:'Pregled naloga',imp:'Nalozi iz datoteke',req:'Zahtjevi',reqAdmin:'Administracija zahtjeva',fx:'Mjenjačnica',devDocs:'Dokumentacija (Dev)',devStyle:'Stilski vodič (Dev)'};
export function routeOf(h){
  h=h||'';
  if(h.startsWith(PAY_HASH))return 'pay';
  if(h.startsWith(TPL_HASH))return 'tpl';
  if(h==='#/predlosci'||h.startsWith('#/predlosci?'))return 'tplList';
  if(h==='#/izvodi'||h.startsWith('#/izvodi?'))return 'stmt';
  if(h.startsWith('#/nalozi-iz-datoteke'))return 'imp';
  if(h.startsWith('#/pregled-naloga')||h==='#/nalozi'||h.startsWith('#/nalozi?'))return 'orders';
  if(h.startsWith('#/zahtjevi'))return 'req';
  if(h.startsWith('#/administracija-zahtjeva'))return 'reqAdmin';
  if(h.startsWith('#/mjenjacnica'))return 'fx';
  if(h.startsWith('#/dev/docs'))return 'devDocs';
  if(h.startsWith('#/dev/stil'))return 'devStyle';
  return 'promet';
}
const onForm=()=>curView==='pay'||curView==='tpl';
// Leaving Zahtjevi with a typed message asks for confirmation
const reqLeave=()=>curView==='req'&&reqDirty();
const dirtyHere=()=>onForm()?payDirty():reqLeave();
// Hash prikazane forme (za povratak kad korisnik odustane od napuštanja)
const formHash=()=>curView==='tpl'?TPL_HASH+encodeURIComponent(pf.tplId||'novi'):PAY_HASH;
// Poveznica s popisa predložaka: #/novo-placanje?predlozak=<id>
export function takeTplParam(){
  const id=new URLSearchParams(location.hash.split('?')[1]||'').get('predlozak');if(!id)return;
  history.replaceState(null,'',PAY_HASH);
  const t=tplAll().find(x=>String(x.id)===id);if(t){useTemplate(t.id);pf.pending={src:t,tpl:true};}
}
// Ladice desnog stupca pripadaju ekranu: pri promjeni ekrana se zatvaraju
function closeDrawers(){
  document.querySelectorAll('aside.open').forEach(a=>a.classList.remove('open'));
  document.documentElement.classList.remove('drawer-lock');
  ['#asideBack','#stAsideBack','#tpAsideBack','#impAsideBack','#reqAsideBack'].forEach(s=>{const b=$(s);if(b)b.hidden=true;});
}
// Odabir računa, odabir razdoblja i panel s detaljima (#aside) pripadaju prometu; Pregled naloga koristi iste elemente
const SHARED=[['#pickWrap','#ordPickSlot'],['#rangeWrap','#ordRangeSlot'],['#aside','#ordAsideSlot'],['#asideBack','#ordAsideSlot']];
const homes={};
function mountShared(v){
  SHARED.slice().reverse().forEach(([sel,slot])=>{
    const el=$(sel);if(!el)return;
    if(!homes[sel]){homes[sel]=document.createComment(sel);el.parentNode.insertBefore(homes[sel],el);}
    if(v==='orders')$(slot).after(el);else homes[sel].after(el);
  });
  // On Pregled naloga the period filters by entry date
  const rw=$('#rangeWrap');if(rw){if(v==='orders')rw.title='Razdoblje se odnosi na datum unosa naloga';else rw.removeAttribute('title');}
}
// Podaci naloga ili predloška za formu Novo plaćanje; edit: uređivanje postojećeg nepotpisanog naloga
function consumePending(){const p=pf.pending;pf.pending=null;npFill(p.src,p.tpl);if(p.edit)npEditLoaded(p.src);}
export function showView(v){
  const prev=curView;curView=v;
  if(v==='orders'||prev==='orders')mountShared(v);
  Object.values(VIEWS).forEach(s=>{const el=$(s);if(el)el.hidden=true;});
  $(VIEWS[v]).hidden=false;
  shellActive(NAV[v]);closeMenu();
  document.title=`Partner banka – ${TITLES[v]} (redizajn 2027)`;
  if(v!=='promet'&&state.sel)select(null);
  closeDrawers();
  if(v==='tpl'){openTplEditor();scrollTo(0,0);$('#payTitle').focus({preventScroll:true});}
  else if(v==='pay'){
    npSetMode('order');
    takeTplParam();
    if(pf.pending)consumePending();
    else if(!pf.acc||prev==='tpl')npReset(true);
    else npRefresh();
    scrollTo(0,0);$('#payTitle').focus({preventScroll:true});
  }else if(v==='stmt'){showStmtView();scrollTo(0,0);}
  else if(v==='tplList'){showTplList();scrollTo(0,0);}
  else if(v==='imp'){showImportView();scrollTo(0,0);}
  else if(v==='req'){showRequests();scrollTo(0,0);}
  else if(v==='reqAdmin'){showReqAdmin();scrollTo(0,0);}
  else if(v==='fx'){showFx();scrollTo(0,0);}
  else if(v==='devDocs'){showDevDocs();scrollTo(0,0);}
  else if(v==='devStyle'){showStyleGuide();scrollTo(0,0);}
  else if(v==='orders'){showOrders();scrollTo(0,0);}
  else{
    renderAccounts();renderList();if(!state.sel)renderAsideDefault();
    const f=afterPromet;afterPromet=null;if(f)f();
  }
}
addEventListener('hashchange',()=>{
  const want=routeOf(location.hash);
  // Drugi predložak (ili novi) na istoj ruti također napušta trenutnu formu
  const otherTpl=want==='tpl'&&curView==='tpl'&&location.hash.split('?')[0]!==formHash();
  if(onForm()&&(want!==curView||otherTpl)&&!leaveOk&&npSnap()!==pf.snap){
    const target=location.hash||'#/';history.replaceState(null,'',formHash());
    askLeave(()=>{location.hash=target;});return;
  }
  if(want!=='req'&&!leaveOk&&reqLeave()){
    const target=location.hash||'#/';history.replaceState(null,'','#/zahtjevi');
    askLeave(()=>{location.hash=target;});return;
  }
  leaveOk=false;
  if(want!==curView)showView(want);
  else if(otherTpl)openTplEditor();
  else if(want==='pay'){takeTplParam();if(pf.pending)consumePending();}
  else if(want==='stmt')showStmtView();
  else if(want==='orders')showOrders();
  else if(want==='req')showRequests();
  else if(want==='fx')showFx();
  else if(want==='devDocs')showDevDocs();
  else if(want==='devStyle'){showStyleGuide();scrollTo(0,0);}
  else if(want==='promet'){const f=afterPromet;afterPromet=null;if(f)f();}
});
export function askLeave(cb){
  leaveCb=cb;const tpl=curView==='tpl',req=curView==='req';
  $('#leaveTitle').textContent=req?'Napustiti zahtjev?':tpl?'Napustiti uređivanje predloška?':'Napustiti novo plaćanje?';
  $('#leaveTxt').textContent=req?'Upisana poruka nije poslana i bit će izgubljena.':tpl?'Izmjene predloška nisu spremljene i bit će izgubljene.':'Unesene izmjene nisu spremljene i bit će izgubljene.';
  openModal('leaveDlg','#leaveStay');
}
$('#leaveStay').addEventListener('click',()=>closeModal('leaveDlg'));
$('#leaveGo').addEventListener('click',()=>{const cb=leaveCb;leaveCb=null;$('#leaveDlg').classList.remove('open');if(curView==='req')reqReset();else{npReset(true);$('#payMsg').textContent='';}leaveOk=true;if(cb)cb();});
// Poveznice izvan aplikacije uz nespremljene izmjene (poveznice unutar aplikacije mijenjaju hash i prolaze kroz hashchange)
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.defaultPrevented)return;
  const here=location.href.split('#')[0],to=a.href.split('#')[0];
  if(to===here||!dirtyHere())return;
  e.preventDefault();askLeave(()=>{location.href=a.href;});
},true);
addEventListener('beforeunload',e=>{if(!leaveOk&&dirtyHere()){e.preventDefault();e.returnValue='';}});
subscribe(ev=>{if(ev.type==='reset')leaveOk=true;});

/* ---- Prijelaz na Računi i promet ----
   o.ids: nalozi koje treba prikazati (ističu se, prvi se otvara u detaljima); račun, razdoblje i filter postavljaju se tako da su vidljivi
   (više računa: Svi računi; nalozi u najavi: filter Neizvršeni). o.acc, o.type, o.period ili o.from/o.to postavljaju to izričito;
   o.then se izvršava nakon prikaza, o.focusSearch fokusira pretragu prometa. Otvoreni modali se zatvaraju. */
export function goToPromet(o={}){
  closeAllModals();
  // Nepotpisani nalozi nisu u prometu: prikazuju se na ekranu Nalozi (istaknuti, s detaljima prvoga)
  const drafts=(o.ids||[]).filter(id=>{const t=getTx(id);return t&&t.st==='draft';});
  if(drafts.length&&drafts.length===o.ids.length)return openOrders('draft',drafts);
  if(drafts.length)o=Object.assign({},o,{ids:o.ids.filter(id=>!drafts.includes(id))});
  const apply=()=>{
    const txs=(o.ids||[]).map(id=>getTx(id)).filter(Boolean);
    let acc=o.acc;
    if(!acc&&txs.length){const ids=[...new Set(txs.map(t=>t.acc))];acc=ids.length===1?ids[0]:'all';}
    if(acc){if(acc!=='all'&&!isVisible(acc))acc='all';if(acc==='all'&&accN()===1)acc=visible()[0].id;state.acc=acc;}
    const type=o.type||(txs.length?(txs.some(t=>t.st==='sched')?'pend':'all'):null);
    if(type)state.type=type;
    let from=o.from,to=o.to||o.from,period=o.period;
    if(!period&&!from&&txs.length){const ds=txs.filter(t=>t.st!=='sched').map(t=>t.d).sort();if(ds.length){from=ds[0];to=ds[ds.length-1];}}
    if(from){if(from>=TODAY.slice(0,8)+'01'&&to<=TODAY)period='month';else{period='custom';state.from=from;state.to=to;}}
    if(period)state.period=period;
    if(acc||type||period||txs.length){state.q='';state.sort=null;$('#q').value='';}
    setSeg('#typeSeg',state.type);setSeg('#periodSeg',state.period);updateRangeLbl();
    renderAccounts();if(state.acc!=='all')revealAcc(state.acc);
    if(txs.length){
      select(txs[0].id);
      txs.forEach(t=>{const r=document.querySelector(`.trow[data-id="${t.id}"]`);if(r){r.classList.add('flash');setTimeout(()=>r.classList.remove('flash'),2400);}});
      focusTx(txs[0].id);
    }else{renderList();if(!state.sel)renderAsideDefault();}
    if(o.focusSearch)$('#q').focus();
    if(o.then)o.then();
  };
  if(curView==='promet')apply();else{afterPromet=apply;location.hash='#/';}
}
export const payShowInList=t=>{if(t)goToPromet({ids:[t.id]});};
$('#payToDrafts').addEventListener('click',()=>openOrders('draft'));
// Uredi nepotpisani nalog u formi Novo plaćanje (spremanje mijenja isti nalog)
export function openEditOrder(t){pf.pending={src:t,tpl:false,edit:true};if(curView==='pay')consumePending();else location.hash=PAY_HASH;}
$('#payToOpen').addEventListener('click',()=>goToPromet({type:'pend'}));
// Otvara ekran: prazan, s podacima naloga (Novi iz postojećeg) ili predloška
export function openNewPayment(src,isTpl){
  closeNew();
  if(src)pf.pending={src,tpl:!!isTpl};
  if(curView==='pay'){if(pf.pending)consumePending();npEl('iban').focus();}
  else location.hash=PAY_HASH;
}
document.addEventListener('subjectchange',()=>{if(!payAccounts().some(a=>a.id===pf.acc)){pf.acc=null;if(onForm())npReset(false);}else if(onForm())npRefresh();});

// Prvi prikaz rute; poziva ga main-index.js kad su svi moduli učitani
export function initRoute(){const r=routeOf(location.hash);if(r!=='promet')showView(r);}
onModalClose('leaveDlg',()=>{leaveCb=null;});
