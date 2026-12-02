/* Light Nalozi za potpis (route #/nalozi-za-potpis, ?racun=<id>): all unsigned orders of the shown accounts (or one account).
   Sign one (row button), the selected ones or all shown (the shared signing modal, openSignDrafts); edit in Novo plaćanje or
   delete with confirmation. Native account select and order; a row click opens the details drawer. */
import {VIA_LABEL,viaOf} from '../core/seed.js';
import {TX,acc,getTx,isVisible,removeTx,subscribe,visible} from '../core/store.js';
import {$,money,nf,r2} from '../core/util.js';
import {t,tp} from '../core/i18n.js';
import {dHR,txNo} from '../lib/docs.js';
import {curView,openEditOrder} from '../router.js';
import {openDetail} from './detalji.js';
import {openSignDrafts} from './potpis.js';
import {vopIcon} from './veze.js';
import {entryTs,orderAmt} from '../ui/tablica.js';
import {announce,confirmAction,esc,scrollBehavior} from '../ui/common.js';
export const SIGN_HASH='#/nalozi-za-potpis';
const sg={acc:'all',q:'',sort:'entry-desc',picked:new Set(),flash:[],pending:null};
const SORTS={'entry-desc':(a,b)=>entryTs(b).localeCompare(entryTs(a)),'entry-asc':(a,b)=>entryTs(a).localeCompare(entryTs(b)),'exec-asc':(a,b)=>a.d.localeCompare(b.d),'amt-desc':(a,b)=>Math.abs(b.amt)-Math.abs(a.amt)};
const drafts=()=>TX.filter(o=>o.st==='draft'&&(sg.acc==='all'?isVisible(o.acc):o.acc===sg.acc));
function matchQ(o){
  const q=sg.q.trim().toLowerCase();if(!q)return true;const qn=q.replace(/\s/g,'');
  return (o.cp+' '+o.t+' '+(o.ref||'')+' '+txNo(o)+' '+nf.format(-o.amt)).toLowerCase().includes(q)||(qn.length>2&&(o.iban||'').replace(/\s/g,'').toLowerCase().includes(qn));
}
const shown=()=>drafts().filter(matchQ).sort((a,b)=>SORTS[sg.sort](a,b)||b.id-a.id);
const totals=l=>({sum:r2(l.reduce((s,o)=>s-o.amt,0)),fee:r2(l.reduce((s,o)=>s+(o.fee||0),0))});
function renderBulk(){
  const sel=TX.filter(o=>sg.picked.has(o.id)),b=$('#sgnBulk');b.hidden=!sel.length;if(!sel.length){b.innerHTML='';return;}
  const x=totals(sel);
  b.innerHTML=`<span>${t('orders.bulk',{n:sel.length,sum:money(x.sum),fee:money(x.fee)})}</span>
    <button type="button" class="btn primary" data-bulk="sign"><i class="ti ti-signature" aria-hidden="true"></i>${t('signList.signPicked',{n:sel.length})}</button>
    <button type="button" class="btn" data-bulk="clear">${t('orders.clearSel')}</button>`;
}
function render(){
  if(curView!=='sign')return;
  const all=drafts(),l=shown(),showAcc=sg.acc==='all',a=sg.acc!=='all'&&acc(sg.acc);
  [...sg.picked].forEach(id=>{if(!all.some(o=>o.id===id))sg.picked.delete(id);});
  $('#sgnAcc').innerHTML=[`<option value="all">${t('common.allAccounts')} (${TX.filter(o=>o.st==='draft'&&isVisible(o.acc)).length})</option>`].concat(visible().map(x=>`<option value="${x.id}">${esc(x.name)} (${TX.filter(o=>o.st==='draft'&&o.acc===x.id).length})</option>`)).join('');
  $('#sgnAcc').value=sg.acc;
  const x=totals(l);
  $('#sgnSum').textContent=l.length?tp('signList.sum',l.length,{sum:money(x.sum),fee:money(x.fee)}):'';
  $('#sgnAll').disabled=!l.length;
  $('#sgnAll').innerHTML=`<i class="ti ti-signature" aria-hidden="true"></i>${t('signList.signAll')}${l.length?` (${l.length})`:''}`;
  renderBulk();
  if(!l.length){$('#sgnList').innerHTML=`<div class="empty"><p>${sg.q?t('orders.emptyQ'):a?t('signList.emptyAcc',{name:esc(a.name)}):t('signList.empty')}</p></div>`;return;}
  const H={en:t('orders.colEntry'),ex:t('orders.colExec'),p:t('orders.colPayee'),d:t('common.description'),a:t('common.account'),am:t('common.amount'),f:t('lt.sgn.fee'),m:t('lt.sgn.mode')};
  const allPicked=l.every(o=>sg.picked.has(o.id));
  $('#sgnList').innerHTML=`<table class="l-table"><caption class="vh">${t('signList.tableLabel')}</caption>
    <thead><tr><th scope="col" class="l-cb"><input type="checkbox" id="sgnAllCb" aria-label="${t('signList.pickAll')}" ${allPicked?'checked':''}></th><th scope="col">${H.en}</th><th scope="col">${H.ex}</th><th scope="col">${H.p}</th><th scope="col">${H.d}</th>${showAcc?`<th scope="col">${H.a}</th>`:''}<th scope="col" class="r">${H.am}</th><th scope="col" class="r">${H.f}</th><th scope="col">${H.m}</th><th scope="col"><span class="vh">${t('lt.sgn.actions')}</span></th></tr></thead>
    <tbody>${l.map(o=>{const pk=sg.picked.has(o.id),en=entryTs(o);
      return `<tr data-open="${o.id}" tabindex="0" class="${pk?'picked':''}${sg.flash.includes(o.id)?' flash':''}" aria-label="${esc(o.cp)}, ${orderAmt(o)}, ${t('signList.rowExec',{date:dHR(o.d)})}">
        <td class="l-cb"><input type="checkbox" data-pick="${o.id}" aria-label="${t('orders.pickOne')}: ${esc(o.cp)}" ${pk?'checked':''}></td>
        <td data-label="${H.en}">${dHR(en.slice(0,10))}. <span class="sub">${en.slice(11,16)}</span></td>
        <td data-label="${H.ex}">${dHR(o.d)}.</td>
        <td class="l-tmain"><span class="sgn-cp">${esc(o.cp)}${vopIcon(o.vop)}</span>${o.iban?`<span class="sub">${esc(o.iban)}</span>`:''}</td>
        <td data-label="${H.d}">${esc(o.t)}</td>
        ${showAcc?`<td data-label="${H.a}">${esc(acc(o.acc).name)}</td>`:''}
        <td data-label="${H.am}" class="r"><b>${orderAmt(o)}</b>${o.orig?`<span class="sub">≈ ${money(o.amt)}</span>`:''}</td>
        <td data-label="${H.f}" class="r">${money(o.fee||0)}</td>
        <td data-label="${H.m}">${VIA_LABEL[viaOf(o)]}</td>
        <td><span class="l-tacts"><button type="button" class="ghost ia" data-act="sign" data-id="${o.id}" aria-label="${t('common.sign')}: ${esc(o.cp)}" title="${t('common.sign')}"><i class="ti ti-signature" aria-hidden="true"></i></button><button type="button" class="ghost ia" data-act="edit" data-id="${o.id}" aria-label="${t('common.edit')}: ${esc(o.cp)}" title="${t('common.edit')}"><i class="ti ti-pencil" aria-hidden="true"></i></button><button type="button" class="ghost ia" data-act="del" data-id="${o.id}" aria-label="${t('common.delete')}: ${esc(o.cp)}" title="${t('common.delete')}"><i class="ti ti-trash" aria-hidden="true"></i></button></span></td>
      </tr>`;}).join('')}</tbody></table>`;
}
function writeHash(){const h=sg.acc==='all'?SIGN_HASH:`${SIGN_HASH}?racun=${encodeURIComponent(sg.acc)}`;if(location.hash!==h)history.replaceState(null,'',h);}
function delDraft(o){
  confirmAction(t('signList.delTitle',{no:txNo(o)}),t('signList.delText',{cp:o.cp,amt:orderAmt(o)}),t('signList.delBtn'),()=>{
    removeTx(o.id);sg.picked.delete(o.id);render();$('#sgnTitle').focus();announce(t('signList.deleted',{no:txNo(o)}));
  });
}
$('#sgnAcc').addEventListener('change',e=>{sg.acc=e.target.value;sg.picked.clear();writeHash();render();announce(t('lt.sgn.shown',{n:shown().length}));});
$('#sgnSort').addEventListener('change',e=>{sg.sort=e.target.value;render();});
let qT;$('#sgnQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{sg.q=e.target.value;render();},150);});
$('#sgnAll').addEventListener('click',()=>openSignDrafts(shown()));
$('#sgnList').addEventListener('change',e=>{
  if(e.target.id==='sgnAllCb'){shown().forEach(o=>e.target.checked?sg.picked.add(o.id):sg.picked.delete(o.id));render();$('#sgnAllCb').focus();announce(t('orders.pickedCnt',{n:sg.picked.size}));return;}
  const id=+e.target.dataset.pick;if(!id)return;
  if(e.target.checked)sg.picked.add(id);else sg.picked.delete(id);
  e.target.closest('tr').classList.toggle('picked',e.target.checked);renderBulk();announce(t('orders.pickedCnt',{n:sg.picked.size}));
  const all=$('#sgnAllCb');if(all)all.checked=shown().every(o=>sg.picked.has(o.id));
});
$('#sgnList').addEventListener('click',e=>{
  const act=e.target.closest('[data-act]');
  if(act){const o=getTx(+act.dataset.id);if(!o)return;if(act.dataset.act==='sign')openSignDrafts([o]);else if(act.dataset.act==='edit')openEditOrder(o);else delDraft(o);return;}
  if(e.target.closest('input,td.l-cb'))return;
  const row=e.target.closest('[data-open]');if(row)openDetail(+row.dataset.open);
});
$('#sgnList').addEventListener('keydown',e=>{
  const row=e.target.closest('[data-open]');if(!row||e.target!==row)return;
  if(e.key==='Enter'){e.preventDefault();openDetail(+row.dataset.open);}
  else if(e.key===' '){e.preventDefault();const c=row.querySelector('[data-pick]');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=e.key==='ArrowDown'?row.nextElementSibling:row.previousElementSibling;if(n)n.focus();}
});
$('#sgnBulk').addEventListener('click',e=>{
  const b=e.target.closest('[data-bulk]');if(!b)return;
  if(b.dataset.bulk==='sign')openSignDrafts(TX.filter(o=>sg.picked.has(o.id)));else{sg.picked.clear();render();$('#sgnQ').focus();}
});
subscribe(ev=>{if(curView==='sign'&&['tx','executed','external','reset'].includes(ev.type))render();});
document.addEventListener('accountschange',()=>{sg.acc='all';sg.picked.clear();if(curView==='sign'){writeHash();render();}});
export function showSignList(){
  const want=new URLSearchParams(location.hash.split('?')[1]||'').get('racun');
  sg.acc=want&&isVisible(want)?want:'all';sg.q='';$('#sgnQ').value='';$('#sgnSort').value=sg.sort;
  const ids=sg.pending;sg.pending=null;sg.flash=ids||[];
  writeHash();render();
  if(ids&&ids.length){
    const r=$(`#sgnList [data-open="${ids[0]}"]`);if(r){r.scrollIntoView({block:'center',behavior:scrollBehavior()});r.focus({preventScroll:true});}
    openDetail(ids[0]);
    setTimeout(()=>{sg.flash=[];document.querySelectorAll('#sgnList tr.flash').forEach(x=>x.classList.remove('flash'));},2400);
  }
}
// Opens Nalozi za potpis; ids are highlighted and the first is shown in the details drawer
export function openSignList(ids){
  sg.pending=ids&&ids.length?ids:null;
  if(curView==='sign'&&location.hash.split('?')[0]===SIGN_HASH)showSignList();else location.hash=SIGN_HASH;
}
