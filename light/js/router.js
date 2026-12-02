/* Light routes (one page, light/index.html). Route ids are the same as in the advanced version, so the copied flows work as
   they are: promet (#/ Računi) · prometi · stmt (#/izvodi) · pay (#/novo-placanje) · tpl (#/predlosci/novi, #/predlosci/<id>) ·
   tplList (#/predlosci) · sign (#/nalozi-za-potpis) · orders (#/pregled-naloga) · imp (#/nalozi-iz-datoteke).
   req (#/zahtjevi) · fx (#/mjenjacnica) · sav (#/stednja) · savNew (#/stednja/nova) · cards · loans · a11y (#/pristupacnost).
   Leaving the order or template form or a typed request message asks for confirmation (#leaveDlg; closing the window: the browser
   dialog). goToPromet: Light has no promet on Računi, so shown orders open on Nalozi za potpis (unsigned) or Pregled naloga. */
import {t} from './core/i18n.js';
import {tplAll} from './core/nalog.js';
import {getTx,payAccounts,subscribe,useTemplate} from './core/store.js';
import {$} from './core/util.js';
import {closeAllModals,closeModal,onModalClose,openModal} from './ui/common.js';
import {closeMenu,closeRail,shellActive} from './ui/shell.js';
import {showAccounts} from './screens/racuni.js';
import {showTx} from './screens/prometi.js';
import {showStmts} from './screens/izvodi.js';
import {PAY_HASH,npEditLoaded,npEl,npFill,npRefresh,npReset,npSetMode,npSnap,payDirty,pf} from './screens/novo-placanje.js';
import {TPL_HASH,openTplEditor} from './screens/predlozak-forma.js';
import {showTplList} from './screens/predlosci.js';
import {openSignList,showSignList} from './screens/nalozi-potpis.js';
import {openOrders,showOrders} from './screens/pregled-naloga.js';
import {showImportView,showPainGen} from './screens/uvoz-pain.js';
import {showHubGen} from './screens/uplatnica.js';
import {showFx} from './screens/mjenjacnica.js';
import {showLoans} from './screens/krediti.js';
import {showSavings} from './screens/stednja.js';
import {SAV_NEW_HASH,showSavNew} from './screens/stednja-nova.js';
import {reqDirty,reqReset,showRequests} from './screens/zahtjevi.js';
import {showA11yStatement} from './screens/pristupacnost.js';
import {showReqAdmin} from './screens/zahtjevi-admin.js';
import {showDevDocs} from './dev/dokumentacija.js';
import {showStyleGuide} from './dev/stilski-vodic.js';
import {showTests} from './dev/testovi.js';
import {showAxe} from './dev/axe-provjera.js';
import {showDevI18n} from './dev/lokalizacija.js';
export let curView=null,leaveOk=false;
let leaveCb=null;
// route id → [view, navigation id, title, show]
const VIEWS={
  promet:['#accView','racuni',t('titles.promet'),showAccounts],
  prometi:['#txView','prometi',t('titles.prometi'),showTx],
  stmt:['#stmtView','izvodi',t('titles.stmt'),showStmts],
  pay:['#payView','placanja',t('titles.pay'),showPay],
  tpl:['#payView','predlosci',t('titles.tpl'),showTpl],
  tplList:['#tplListView','predlosci',t('titles.tplList'),showTplList],
  sign:['#sgnView','potpis',t('titles.sign'),showSignList],
  orders:['#ordView','pregled',t('titles.orders'),showOrders],
  imp:['#impView','datoteke',t('titles.imp'),showImportView],
  req:['#reqView','zahtjevi',t('titles.req'),showRequests],
  fx:['#fxView','mjenjacnica',t('titles.fx'),showFx],
  sav:['#savView','stednja',t('titles.sav'),showSavings],
  savNew:['#savNewView','stednja',t('titles.savNew'),showSavNew],
  cards:['#cardsView','kartice',t('nav.kartice'),()=>{}],
  loans:['#loansView','krediti',t('nav.krediti'),showLoans],
  a11y:['#a11yView','a11y',t('titles.a11y'),showA11yStatement],
  // Dev generators (not translated)
  devPain:['#devPainView','devpain','Generator pain.001 (Dev)',showPainGen],
  devHub:['#devHubView','devhub','Generator HUB-3 barkoda (Dev)',showHubGen],
  devDocs:['#devDocsView','devdocs','Dokumentacija (Dev)',showDevDocs],
  devStyle:['#devStyleView','devstil','Stilski vodič (Dev)',showStyleGuide],
  devTests:['#devTestsView','devtests','Testovi (Dev)',showTests],
  devA11y:['#devA11yView','deva11y','Pristupačnost (Dev)',showAxe],
  devI18n:['#devI18nView','devi18n','Lokalizacija (Dev)',showDevI18n],
  reqAdmin:['#raView','devzahtjevi','Administracija zahtjeva',showReqAdmin]
};
export function routeOf(h){
  if(h.startsWith('#/dev/pain001'))return 'devPain';
  if(h.startsWith('#/dev/hub3'))return 'devHub';
  if(h.startsWith('#/dev/docs'))return 'devDocs';
  if(h.startsWith('#/dev/stil'))return 'devStyle';
  if(h.startsWith('#/dev/testovi'))return 'devTests';
  if(h.startsWith('#/dev/a11y'))return 'devA11y';
  if(h.startsWith('#/dev/lokalizacija'))return 'devI18n';
  if(h.startsWith('#/dev/zahtjevi'))return 'reqAdmin';
  if(h.startsWith('#/prometi'))return 'prometi';
  if(h.startsWith('#/izvodi'))return 'stmt';
  if(h.startsWith('#/novo-placanje'))return 'pay';
  if(h.startsWith(TPL_HASH))return 'tpl';
  if(h==='#/predlosci'||h.startsWith('#/predlosci?'))return 'tplList';
  if(h.startsWith('#/nalozi-za-potpis')||/^#\/pregled-naloga\?(.*&)?status=nepotpisani/.test(h))return 'sign';
  if(h.startsWith('#/pregled-naloga')||h.startsWith('#/nalozi'))return h.startsWith('#/nalozi-iz-datoteke')?'imp':'orders';
  if(h.startsWith('#/zahtjevi'))return 'req';
  if(h.startsWith('#/mjenjacnica'))return 'fx';
  if(h.startsWith(SAV_NEW_HASH))return 'savNew';
  if(h.startsWith('#/stednja'))return 'sav';
  if(h.startsWith('#/kartice'))return 'cards';
  if(h.startsWith('#/krediti'))return 'loans';
  if(h.startsWith('#/pristupacnost'))return 'a11y';
  return 'promet';
}
const onForm=()=>curView==='pay'||curView==='tpl';
const dirtyHere=()=>onForm()?payDirty():curView==='req'&&reqDirty();
const formHash=()=>curView==='tpl'?TPL_HASH+encodeURIComponent(pf.tplId||'novi'):PAY_HASH;
// #/novo-placanje?predlozak=<id> (Koristi on the template list)
function takeTplParam(){
  const id=new URLSearchParams(location.hash.split('?')[1]||'').get('predlozak');if(!id)return;
  history.replaceState(null,'',PAY_HASH);
  const tpl=tplAll().find(x=>String(x.id)===id);if(tpl){useTemplate(tpl.id);pf.pending={src:tpl,tpl:true};}
}
function consumePending(){const p=pf.pending;pf.pending=null;npFill(p.src,p.tpl);if(p.edit)npEditLoaded(p.src);}
function showPay(prev){
  npSetMode('order');takeTplParam();
  if(pf.pending)consumePending();else if(!pf.acc||prev==='tpl')npReset(true);else npRefresh();
}
function showTpl(){openTplEditor();}
let first=true;
export function showView(v){
  const prev=curView;curView=v;
  if(prev!==v)closeAllModals();
  closeMenu();closeRail(false);
  document.querySelectorAll('.l-view').forEach(x=>{x.hidden=true;});
  const [sel,nav,title,fn]=VIEWS[v];$(sel).hidden=false;shellActive(nav);fn(prev);
  document.title=t('titles.doc',{title});
  if(!first&&prev!==v){scrollTo(0,0);focusHeading();}
  first=false;
}
export function focusHeading(){
  const el=document.querySelector('.l-view:not([hidden]) h1');
  if(el){if(!el.hasAttribute('tabindex'))el.setAttribute('tabindex','-1');el.focus({preventScroll:true});}
}
addEventListener('hashchange',()=>{
  const want=routeOf(location.hash);
  const otherTpl=want==='tpl'&&curView==='tpl'&&location.hash.split('?')[0]!==formHash();
  if(onForm()&&(want!==curView||otherTpl)&&!leaveOk&&npSnap()!==pf.snap){
    const target=location.hash||'#/';history.replaceState(null,'',formHash());
    askLeave(()=>{location.hash=target;});return;
  }
  if(want!=='req'&&curView==='req'&&!leaveOk&&reqDirty()){
    const target=location.hash||'#/';history.replaceState(null,'','#/zahtjevi');
    askLeave(()=>{location.hash=target;});return;
  }
  leaveOk=false;
  if(want!==curView)showView(want);
  else if(otherTpl)openTplEditor();
  else if(want==='pay'){takeTplParam();if(pf.pending)consumePending();}
  else if(VIEWS[want])VIEWS[want][3](curView);
});
export function askLeave(cb){
  leaveCb=cb;const tpl=curView==='tpl',req=curView==='req';
  $('#leaveTitle').textContent=t(req?'router.leaveReqTitle':tpl?'router.leaveTplTitle':'router.leavePayTitle');
  $('#leaveTxt').textContent=t(req?'router.leaveReqText':tpl?'router.leaveTplText':'router.leavePayText');
  openModal('leaveDlg','#leaveStay');
}
$('#leaveStay').addEventListener('click',()=>closeModal('leaveDlg'));
$('#leaveGo').addEventListener('click',()=>{const cb=leaveCb;leaveCb=null;$('#leaveDlg').classList.remove('open');if(curView==='req')reqReset();else{npReset(true);$('#payMsg').textContent='';}leaveOk=true;if(cb)cb();});
onModalClose('leaveDlg',()=>{leaveCb=null;});
// Links outside the app with unsaved changes (links inside the app go through hashchange)
document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||e.defaultPrevented)return;
  const here=location.href.split('#')[0],to=a.href.split('#')[0];
  if(to===here||!dirtyHere())return;
  e.preventDefault();askLeave(()=>{location.href=a.href;});
},true);
addEventListener('beforeunload',e=>{if(!leaveOk&&dirtyHere()){e.preventDefault();e.returnValue='';}});
subscribe(ev=>{if(ev.type==='reset')leaveOk=true;});

/* ---- Showing orders after a flow (the advanced version shows them in promet on Računi) ----
   Unsigned orders open on Nalozi za potpis, the others on Pregled naloga (highlighted, details of the first); o.type 'pend'
   (Neizvršeni nalozi) opens Pregled naloga with the orders in processing and scheduled. */
export function goToPromet(o={}){
  closeAllModals();
  const ids=(o.ids||[]).filter(id=>getTx(id)),drafts=ids.filter(id=>getTx(id).st==='draft');
  if(drafts.length&&drafts.length===ids.length)return openSignList(drafts);
  openOrders(o.type==='pend'?'open':null,ids.filter(id=>!drafts.includes(id)));
}
$('#payToDrafts').addEventListener('click',()=>openSignList());
$('#payToOpen').addEventListener('click',()=>goToPromet({type:'pend'}));
// Edit a draft in the Novo plaćanje form (saving changes the same order)
export function openEditOrder(x){pf.pending={src:x,tpl:false,edit:true};if(curView==='pay')consumePending();else location.hash=PAY_HASH;}
// Opens Novo plaćanje: empty, with order data (Novi iz postojećeg) or with a template
export function openNewPayment(src,isTpl){
  if(src)pf.pending={src,tpl:!!isTpl};
  if(curView==='pay'){if(pf.pending)consumePending();npEl('iban').focus();}
  else location.hash=PAY_HASH;
}
document.addEventListener('subjectchange',()=>{if(!payAccounts().some(a=>a.id===pf.acc)){pf.acc=null;if(onForm())npReset(false);}else if(onForm())npRefresh();});
// Skip link: focus the heading of the shown screen without changing the route
$('#skipLink').addEventListener('click',e=>{e.preventDefault();focusHeading();});
export function initRoute(){showView(routeOf(location.hash));}
