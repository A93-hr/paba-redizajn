/* ---------- Postavke profila ---------- */
import {TX,accN,countedAccounts,isVisible,loadN,nKey,setSetting,state,visible} from '../core/store.js';
import {t as tr} from '../core/i18n.js';
import {$,eur} from '../core/util.js';
import {goToPromet,openNewPayment} from '../router.js';
import {openPay} from './brzo-placanje.js';
import {select,syncDrawer} from './detalji.js';
import {openInternal} from './interni.js';
import {openSignList} from './nalozi-potpis.js';
import {renderAccounts} from './promet-racuni.js';
import {renderAsideDefault,renderList} from './promet.js';
import {openSlip} from './uplatnica.js';
import {openImport} from './uvoz-pain.js';
import {activeRequestTypes} from './zahtjevi.js';
import {esc,setSeg} from '../ui/common.js';
export function setAccountCount(n){
  n=Math.min(n,countedAccounts(state.subj).length);
  state.n=n;setSetting(nKey(state.subj),String(n));setSeg('#nSeg',n);
  if(accN()===1||(state.acc!=='all'&&!isVisible(state.acc)))state.acc=visible()[0].id;
  if(state.sel){const t=TX.find(x=>x.id===state.sel);if(t&&!isVisible(t.acc))select(null);}
  renderAccounts();renderList();if(!state.sel)renderAsideDefault();
}
document.querySelectorAll('#nSeg button').forEach(b=>b.onclick=()=>setAccountCount(+b.dataset.v));
// The account-count choice offers only as many accounts as the subject has
export function syncSubjUi(){const max=countedAccounts(state.subj).length;document.querySelectorAll('#nSeg button').forEach(b=>b.hidden=+b.dataset.v>max);setSeg('#nSeg',state.n);}
// The subject (company or natural person) decides which accounts and transactions are shown
export function setSubject(v){
  state.subj=v==='osoba'?'osoba':'firma';setSetting('subject',state.subj);
  state.n=loadN(state.subj);
  $('#subjSel').value=state.subj;syncSubjUi();
  state.acc=accN()>1?'all':visible()[0].id;state.picked.clear();state.q='';$('#q').value='';
  renderAccounts();select(null);
}
document.addEventListener('subjectchange',e=>setSubject(e.detail));
export function applyAside(v){setSetting('aside',v);setSeg('#asideSeg',v);document.body.dataset.aside=v;syncDrawer();}
document.querySelectorAll('#asideSeg button').forEach(b=>b.onclick=()=>applyAside(b.dataset.v));

/* ---------- Quick actions (Ctrl K) ----------
   Only what a client does often: payments and signing, then the main screens. Filters, display settings, Dev tools and
   one action per request type are left out (they are on their screens, in the profile menu or in the Dev section).
   While typing, matching request types and transactions are added below the actions. */
export const ACTIONS=[
{l:tr('palette.quickPay'),i:'bolt',k:'N',f:()=>openPay()},
{l:tr('palette.newPay'),i:'adjustments',f:()=>openNewPayment()},
{l:tr('palette.slip'),i:'scan',f:()=>openSlip()},
{l:tr('palette.transfer'),i:'arrows-right-left',f:()=>openInternal('tr')},
{l:tr('palette.sign'),i:'signature',f:()=>openSignList()},
{l:tr('palette.import'),i:'file-import',f:()=>openImport()},
{l:tr('palette.fx'),i:'arrows-exchange',f:()=>{location.hash='#/mjenjacnica';}},
{l:tr('palette.savNew'),i:'pig-money',f:()=>{location.hash='#/stednja/nova';}},
{l:tr('palette.newReq'),i:'message-plus',f:()=>{location.hash='#/zahtjevi?fokus=vrsta';}},
{l:tr('palette.prometi'),i:'list-details',f:()=>{location.hash='#/prometi';}},
{l:tr('palette.stmts'),i:'file-text',f:()=>{location.hash='#/izvodi';}},
{l:tr('palette.orders'),i:'list-check',f:()=>{location.hash='#/pregled-naloga';}},
{l:tr('palette.tpl'),i:'template',f:()=>{location.hash='#/predlosci';}}];
export let palIdx=0,palItems=ACTIONS;
export function drawPal(){
  const q=$('#palIn').value.toLowerCase();
  const hits=q.length>1?TX.filter(t=>isVisible(t.acc)&&(t.t+' '+t.cp+' '+(t.ref||'')).toLowerCase().includes(q)).slice(0,4).map(t=>({l:t.t+' · '+eur(t.amt),i:'receipt',f:()=>goToPromet({ids:[t.id]})})):[];
  // Request types (managed by the bank, read on every open) only as search results, like transactions
  const types=q.length>1?activeRequestTypes().filter(x=>x.title.toLowerCase().includes(q)).map(x=>({l:x.title,i:'message-2',f:()=>{location.hash='#/zahtjevi?vrsta='+encodeURIComponent(x.id);}})):[];
  palItems=ACTIONS.filter(a=>a.l.toLowerCase().includes(q)).concat(types,hits);
  palIdx=Math.min(palIdx,Math.max(palItems.length-1,0));
  $('#palList').innerHTML=palItems.length?palItems.map((a,i)=>`<li class="${i===palIdx?'act':''}" data-i="${i}"><i class="ti ti-${a.i}" aria-hidden="true"></i>${esc(a.l)}${a.k?'<kbd>'+a.k+'</kbd>':''}</li>`).join(''):`<li style="color:var(--text-3)">${tr('ui.noResults')}</li>`;
}
export function openPal(){$('#overlay').classList.add('open');$('#palIn').value='';palIdx=0;drawPal();$('#palIn').focus();}
export function closePal(){$('#overlay').classList.remove('open');}
export function runPal(i){const a=palItems[i];closePal();if(a)setTimeout(a.f,0);}
$('#openPal').onclick=openPal;
$('#palIn').addEventListener('input',()=>{palIdx=0;drawPal();});
$('#palIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();palIdx=Math.min(palIdx+1,palItems.length-1);drawPal();}
  if(e.key==='ArrowUp'){e.preventDefault();palIdx=Math.max(palIdx-1,0);drawPal();}
  if(e.key==='Enter'){e.preventDefault();runPal(palIdx);}
});
$('#palList').addEventListener('click',e=>{e.stopPropagation();const li=e.target.closest('li[data-i]');if(li)runPal(+li.dataset.i);});
$('#overlay').addEventListener('click',e=>{if(e.target.id==='overlay')closePal();});
