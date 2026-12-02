/* ---- App routes (one page, index.html) and leaving forms ----
   #/ Računi · #/prometi Prometi (booked items with filters in the URL) · #/novo-placanje order · #/predlosci/novi and #/predlosci/<id> template (same form)
   #/predlosci template list · #/izvodi Izvodi (?racun=&mjesec=) · #/pregled-naloga Pregled naloga (?status=&datoteka=)
   #/nalozi-iz-datoteke pain.001 import · #/zahtjevi Zahtjevi · #/dev/zahtjevi mock request-type admin (old #/administracija-zahtjeva) · #/dev/pain001, #/dev/hub3 generators · #/kartice placeholder (coming soon) · #/krediti Krediti · #/mjenjacnica Mjenjačnica (?racun=) · #/stednja Štednja (?ugovor=) · #/stednja/nova opening a saving
   #/dev/docs[/<file>] Dokumentacija · #/dev/stil[/<section>] Stilski vodič · #/dev/lokalizacija dictionaries (Dev section) */
import {t} from './core/i18n.js';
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
import {SIGN_HASH,openSignList,showSignList} from './screens/nalozi-potpis.js';
import {showOrders} from './screens/pregled-naloga.js';
import {renderAccounts,revealAcc} from './screens/promet-racuni.js';
import {updateRangeLbl} from './screens/promet-razdoblje.js';
import {focusTx,renderAsideDefault,renderList} from './screens/promet.js';
import {showImportView,showPainGen} from './screens/uvoz-pain.js';
import {showLoans} from './screens/krediti.js';
import {showSavings} from './screens/stednja.js';
import {SAV_NEW_HASH,showSavNew} from './screens/stednja-nova.js';
import {TR_HASH,prometiEnter,prometiLeave,showPrometi} from './screens/prometi.js';
import {showReqAdmin} from './screens/zahtjevi-admin.js';
import {showAxe} from './dev/axe-provjera.js';
import {showDevI18n} from './dev/lokalizacija.js';
import {showTests} from './dev/testovi.js';
import {showA11yStatement} from './screens/pristupacnost.js';
import {showHubGen} from './screens/uplatnica.js';
import {reqDirty,reqReset,showRequests} from './screens/zahtjevi.js';
import {closeAllModals,closeModal,onModalClose,openModal,setSeg} from './ui/common.js';
import {closeMenu,shellActive} from './ui/shell.js';
export let curView='promet',leaveCb=null,leaveOk=false,afterPromet=null;
const VIEWS={devTests:'#devTestsView',promet:'#promView',prometi:'#trView',sign:'#sgnView',pay:'#payView',tpl:'#payView',stmt:'#stmtView',tplList:'#tplListView',orders:'#ordView',imp:'#impView',req:'#reqView',reqAdmin:'#raView',fx:'#fxView',devDocs:'#devDocsView',devStyle:'#devStyleView',a11y:'#a11yView',cards:'#cardsView',loans:'#loansView',devA11y:'#devA11yView',devI18n:'#devI18nView',devPain:'#devPainView',devHub:'#devHubView',sav:'#savView',savNew:'#savNewView'};
const NAV={devTests:'devtests',promet:'promet',prometi:'prometi',sign:'potpis',pay:'placanja',tpl:'predlosci',tplList:'predlosci',stmt:'izvodi',orders:'pregled',imp:'datoteke',req:'zahtjevi',reqAdmin:'devzahtjevi',fx:'mjenjacnica',devDocs:'devdocs',devStyle:'devstil',a11y:'a11y',cards:'kartice',loans:'krediti',devA11y:'deva11y',devI18n:'devi18n',devPain:'devpain',devHub:'devhub',sav:'stednja',savNew:'stednja'};
// Screen titles (document.title); the Dev screens are not translated
const TITLES={devTests:'Testovi (Dev)',promet:t('titles.promet'),prometi:t('titles.prometi'),sign:t('titles.sign'),pay:t('titles.pay'),tpl:t('titles.tpl'),tplList:t('titles.tplList'),stmt:t('titles.stmt'),orders:t('titles.orders'),imp:t('titles.imp'),req:t('titles.req'),reqAdmin:'Administracija zahtjeva',fx:t('titles.fx'),devDocs:'Dokumentacija (Dev)',devStyle:'Stilski vodič (Dev)',a11y:t('titles.a11y'),cards:t('nav.kartice'),loans:t('nav.krediti'),devA11y:'Pristupačnost (Dev)',devI18n:'Lokalizacija (Dev)',devPain:'Generator pain.001 (Dev)',devHub:'Generator HUB-3 barkoda (Dev)',sav:t('titles.sav'),savNew:t('titles.savNew')};
export function routeOf(h){
  h=h||'';
  if(h.startsWith(PAY_HASH))return 'pay';
  if(h.startsWith(TPL_HASH))return 'tpl';
  if(h==='#/predlosci'||h.startsWith('#/predlosci?'))return 'tplList';
  if(h==='#/izvodi'||h.startsWith('#/izvodi?'))return 'stmt';
  if(h.startsWith('#/nalozi-iz-datoteke'))return 'imp';
  if(h.startsWith('#/pregled-naloga')||h==='#/nalozi'||h.startsWith('#/nalozi?'))return 'orders';
  if(h.startsWith('#/zahtjevi'))return 'req';
  if(h.startsWith('#/dev/zahtjevi')||h.startsWith('#/administracija-zahtjeva'))return 'reqAdmin';
  if(h.startsWith('#/dev/pain001'))return 'devPain';
  if(h.startsWith('#/dev/hub3'))return 'devHub';
  if(h===TR_HASH||h.startsWith(TR_HASH+'?'))return 'prometi';
  if(h===SIGN_HASH||h.startsWith(SIGN_HASH+'?')||/^#\/pregled-naloga\?(.*&)?status=nepotpisani/.test(h))return 'sign';
  if(h.startsWith(SAV_NEW_HASH))return 'savNew';
  if(h==='#/stednja'||h.startsWith('#/stednja?'))return 'sav';
  if(h.startsWith('#/mjenjacnica'))return 'fx';
  if(h.startsWith('#/dev/docs'))return 'devDocs';
  if(h.startsWith('#/dev/stil'))return 'devStyle';
  if(h.startsWith('#/dev/a11y'))return 'devA11y';
  if(h.startsWith('#/dev/lokalizacija'))return 'devI18n';
  if(h.startsWith('#/dev/testovi'))return 'devTests';
  if(h.startsWith('#/pristupacnost'))return 'a11y';
  if(h.startsWith('#/kartice'))return 'cards';
  if(h.startsWith('#/krediti'))return 'loans';
  return 'promet';
}
const onForm=()=>curView==='pay'||curView==='tpl';
// Leaving Zahtjevi with a typed message asks for confirmation
const reqLeave=()=>curView==='req'&&reqDirty();
const dirtyHere=()=>onForm()?payDirty():reqLeave();
// Hash of the shown form (to return to when the user cancels leaving)
const formHash=()=>curView==='tpl'?TPL_HASH+encodeURIComponent(pf.tplId||'novi'):PAY_HASH;
// Link from the template list: #/novo-placanje?predlozak=<id>
export function takeTplParam(){
  const id=new URLSearchParams(location.hash.split('?')[1]||'').get('predlozak');if(!id)return;
  history.replaceState(null,'',PAY_HASH);
  const tpl=tplAll().find(x=>String(x.id)===id);if(tpl){useTemplate(tpl.id);pf.pending={src:tpl,tpl:true};}
}
// Right-column drawers belong to their screen: they close when the screen changes
function closeDrawers(){
  document.querySelectorAll('aside.open').forEach(a=>a.classList.remove('open'));
  document.documentElement.classList.remove('drawer-lock');
  ['#asideBack','#stAsideBack','#tpAsideBack','#impAsideBack','#reqAsideBack'].forEach(s=>{const b=$(s);if(b)b.hidden=true;});
}
// Account picker, period picker and the details panel (#aside) belong to promet; Pregled naloga reuses the same elements
// Elements of Računi shown on other screens: slot after which each one is placed (Pregled naloga, Prometi)
const SHARED_ELS=['#pickWrap','#rangeWrap','#aside','#asideBack'];
const SHARED={orders:{'#pickWrap':'#ordPickSlot','#rangeWrap':'#ordRangeSlot','#aside':'#ordAsideSlot','#asideBack':'#ordAsideSlot'},
  prometi:{'#rangeWrap':'#trRangeSlot','#aside':'#trAsideSlot','#asideBack':'#trAsideSlot'},
  sign:{'#aside':'#sgnAsideSlot','#asideBack':'#sgnAsideSlot'}};
const homes={};
function mountShared(v){
  const map=SHARED[v]||{};
  SHARED_ELS.slice().reverse().forEach(sel=>{
    const el=$(sel);if(!el)return;
    if(!homes[sel]){homes[sel]=document.createComment(sel);el.parentNode.insertBefore(homes[sel],el);}
    if(map[sel])$(map[sel]).after(el);else homes[sel].after(el);
  });
  // On Pregled naloga the period filters by entry date
  const rw=$('#rangeWrap');if(rw){if(v==='orders')rw.title=t('router.periodEntry');else rw.removeAttribute('title');}
}
// Order or template data for the Novo plaćanje form; edit: editing an existing draft
function consumePending(){const p=pf.pending;pf.pending=null;npFill(p.src,p.tpl);if(p.edit)npEditLoaded(p.src);}
export function showView(v){
  const prev=curView;curView=v;
  if(prev==='prometi'&&v!=='prometi')prometiLeave();
  if(v==='prometi'&&prev!=='prometi')prometiEnter();
  if(SHARED[v]||SHARED[prev])mountShared(v);
  Object.values(VIEWS).forEach(s=>{const el=$(s);if(el)el.hidden=true;});
  $(VIEWS[v]).hidden=false;
  shellActive(NAV[v]);closeMenu();
  document.title=t('titles.doc',{title:TITLES[v]});
  if(v!=='promet'&&state.sel)select(null);
  closeDrawers();
  // After navigation focus goes to the screen heading (screens may move it further, e.g. to a field or a highlighted row)
  if(routed)focusHeading(v);
  routed=true;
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
  else if(v==='prometi'){showPrometi();scrollTo(0,0);}
  else if(v==='sign'){showSignList();scrollTo(0,0);}
  else if(v==='sav'){showSavings();scrollTo(0,0);}
  else if(v==='savNew'){showSavNew();scrollTo(0,0);}
  else if(v==='devDocs'){showDevDocs();scrollTo(0,0);}
  else if(v==='devStyle'){showStyleGuide();scrollTo(0,0);}
  else if(v==='a11y'){showA11yStatement();scrollTo(0,0);}
  else if(v==='cards')scrollTo(0,0);
  else if(v==='loans'){showLoans();scrollTo(0,0);}
  else if(v==='devA11y'){showAxe();scrollTo(0,0);}
  else if(v==='devI18n'){showDevI18n();scrollTo(0,0);}
  else if(v==='devTests'){showTests();scrollTo(0,0);}
  else if(v==='devPain'){showPainGen();scrollTo(0,0);}
  else if(v==='devHub'){showHubGen();scrollTo(0,0);}
  else if(v==='orders'){showOrders();scrollTo(0,0);}
  else{
    renderAccounts();renderList();if(!state.sel)renderAsideDefault();
    const f=afterPromet;afterPromet=null;if(f)f();
  }
}
addEventListener('hashchange',()=>{
  const want=routeOf(location.hash);
  // Another template (or a new one) on the same route also leaves the current form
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
  else if(want==='prometi')showPrometi();
  else if(want==='sign')showSignList();
  else if(want==='sav')showSavings();
  else if(want==='loans')showLoans();
  else if(want==='devDocs')showDevDocs();
  else if(want==='devStyle'){showStyleGuide();scrollTo(0,0);}
  else if(want==='promet'){const f=afterPromet;afterPromet=null;if(f)f();}
});
export function askLeave(cb){
  leaveCb=cb;const tpl=curView==='tpl',req=curView==='req';
  $('#leaveTitle').textContent=t(req?'router.leaveReqTitle':tpl?'router.leaveTplTitle':'router.leavePayTitle');
  $('#leaveTxt').textContent=t(req?'router.leaveReqText':tpl?'router.leaveTplText':'router.leavePayText');
  openModal('leaveDlg','#leaveStay');
}
$('#leaveStay').addEventListener('click',()=>closeModal('leaveDlg'));
$('#leaveGo').addEventListener('click',()=>{const cb=leaveCb;leaveCb=null;$('#leaveDlg').classList.remove('open');if(curView==='req')reqReset();else{npReset(true);$('#payMsg').textContent='';}leaveOk=true;if(cb)cb();});
// Links outside the app with unsaved changes (links inside the app change the hash and go through hashchange)
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.defaultPrevented)return;
  const here=location.href.split('#')[0],to=a.href.split('#')[0];
  if(to===here||!dirtyHere())return;
  e.preventDefault();askLeave(()=>{location.href=a.href;});
},true);
addEventListener('beforeunload',e=>{if(!leaveOk&&dirtyHere()){e.preventDefault();e.returnValue='';}});
subscribe(ev=>{if(ev.type==='reset')leaveOk=true;});

/* ---- Going to Računi i promet ----
   o.ids: orders to show (highlighted, the first opens in details); account, period and filter are set so they are visible
   (several accounts: Svi računi; scheduled orders: filter Neizvršeni). o.acc, o.type, o.period or o.from/o.to set these explicitly;
   o.then runs after rendering, o.focusSearch focuses the promet search. Open modals are closed. */
export function goToPromet(o={}){
  closeAllModals();
  // Drafts are not in promet: they are shown on Pregled naloga (highlighted, with details of the first)
  const drafts=(o.ids||[]).filter(id=>{const x=getTx(id);return x&&x.st==='draft';});
  if(drafts.length&&drafts.length===o.ids.length)return openSignList(drafts);
  if(drafts.length)o=Object.assign({},o,{ids:o.ids.filter(id=>!drafts.includes(id))});
  const apply=()=>{
    const txs=(o.ids||[]).map(id=>getTx(id)).filter(Boolean);
    let acc=o.acc;
    if(!acc&&txs.length){const ids=[...new Set(txs.map(x=>x.acc))];acc=ids.length===1?ids[0]:'all';}
    if(acc){if(acc!=='all'&&!isVisible(acc))acc='all';if(acc==='all'&&accN()===1)acc=visible()[0].id;state.acc=acc;}
    const type=o.type||(txs.length?(txs.some(x=>x.st==='sched')?'pend':'all'):null);
    if(type)state.type=type;
    let from=o.from,to=o.to||o.from,period=o.period;
    if(!period&&!from&&txs.length){const ds=txs.filter(x=>x.st!=='sched').map(x=>x.d).sort();if(ds.length){from=ds[0];to=ds[ds.length-1];}}
    if(from){if(from>=TODAY.slice(0,8)+'01'&&to<=TODAY)period='month';else{period='custom';state.from=from;state.to=to;}}
    if(period)state.period=period;
    if(acc||type||period||txs.length){state.q='';state.sort=null;$('#q').value='';}
    setSeg('#typeSeg',state.type);setSeg('#periodSeg',state.period);updateRangeLbl();
    renderAccounts();if(state.acc!=='all')revealAcc(state.acc);
    if(txs.length){
      select(txs[0].id);
      txs.forEach(x=>{const r=document.querySelector(`.trow[data-id="${x.id}"]`);if(r){r.classList.add('flash');setTimeout(()=>r.classList.remove('flash'),2400);}});
      focusTx(txs[0].id);
    }else{renderList();if(!state.sel)renderAsideDefault();}
    if(o.focusSearch)$('#q').focus();
    if(o.then)o.then();
  };
  if(curView==='promet')apply();else{afterPromet=apply;location.hash='#/';}
}
$('#payToDrafts').addEventListener('click',()=>openSignList());
// Edit a draft in the Novo plaćanje form (saving changes the same order)
export function openEditOrder(x){pf.pending={src:x,tpl:false,edit:true};if(curView==='pay')consumePending();else location.hash=PAY_HASH;}
$('#payToOpen').addEventListener('click',()=>goToPromet({type:'pend'}));
// Opens the screen: empty, with order data (Novi iz postojećeg) or with a template
export function openNewPayment(src,isTpl){
  closeNew();
  if(src)pf.pending={src,tpl:!!isTpl};
  if(curView==='pay'){if(pf.pending)consumePending();npEl('iban').focus();}
  else location.hash=PAY_HASH;
}
document.addEventListener('subjectchange',()=>{if(!payAccounts().some(a=>a.id===pf.acc)){pf.acc=null;if(onForm())npReset(false);}else if(onForm())npRefresh();});

// First route render; called by main-index.js once all modules are loaded
export function initRoute(){const r=routeOf(location.hash);if(r!=='promet')showView(r);else{routed=true;document.title=t('titles.doc',{title:TITLES.promet});}}
let routed=false;
export function focusHeading(v){
  const view=$(VIEWS[v||curView]),h=view&&(view.querySelector('h1')||view.querySelector('main'));
  if(!h)return;if(!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');h.focus({preventScroll:true});
}
// "Preskoči na sadržaj": focus the current screen heading without changing the hash route
$('#skipLink').addEventListener('click',e=>{e.preventDefault();focusHeading();const view=$(VIEWS[curView]);if(view)view.scrollIntoView({block:'start'});});
onModalClose('leaveDlg',()=>{leaveCb=null;});
