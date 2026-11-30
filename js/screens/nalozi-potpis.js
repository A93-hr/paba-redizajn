/* Nalozi za potpis (route #/nalozi-za-potpis, ?racun=<id>): all unsigned orders (status 1) of the visible accounts, default
   "Svi računi" with a choice per account. Orders are signed here one by one or together (shared signing modal, openSignDrafts);
   drafts can also be edited (Novo plaćanje) or deleted. A row click opens the same details panel as on Računi (#aside). */
import {VIA_LABEL,viaOf} from '../core/seed.js';
import {TX,acc,getTx,ibanRaw,isVisible,removeTx,state,subscribe,visible} from '../core/store.js';
import {$,money,nf,plural,r2} from '../core/util.js';
import {dHR,txNo} from '../lib/docs.js';
import {curView,openEditOrder} from '../router.js';
import {select} from './detalji.js';
import {openSignDrafts} from './potpis.js';
import {vopIcon} from './promet.js';
import {accountPicker} from '../ui/racun-pick.js';
import {rowMenu} from '../ui/rowmenu.js';
import {entryTs,orderAmt,sortTh} from '../ui/tablica.js';
import {announce,confirmAction,esc,openModalId,scrollBehavior} from '../ui/common.js';
export const SIGN_HASH='#/nalozi-za-potpis';
const sg={acc:'all',q:'',picked:new Set(),sort:{k:'entry',dir:'desc'},flash:[],pending:null};
const SORTS={entry:t=>entryTs(t),exec:t=>`${t.d} ${entryTs(t)}`,amt:t=>Math.abs(t.amt)};
function cmp(a,b){const f=SORTS[sg.sort.k],x=f(a),y=f(b),d=sg.sort.dir==='asc'?1:-1;return (typeof x==='number'?x-y:String(x).localeCompare(String(y)))*d||b.id-a.id;}
// Unsigned orders of the chosen account (or all visible accounts)
const drafts=()=>TX.filter(t=>t.st==='draft'&&(sg.acc==='all'?isVisible(t.acc):t.acc===sg.acc));
function matchQ(t){
  const q=sg.q.trim().toLowerCase();if(!q)return true;
  const qn=q.replace(/\s/g,'');
  return (t.cp+' '+t.t+' '+(t.ref||'')+' '+txNo(t)+' '+nf.format(-t.amt)).toLowerCase().includes(q)||(qn.length>2&&(t.iban||'').replace(/\s/g,'').toLowerCase().includes(qn));
}
const shown=()=>drafts().filter(matchQ).sort(cmp);
const totals=l=>({sum:r2(l.reduce((s,t)=>s-t.amt,0)),fee:r2(l.reduce((s,t)=>s+(t.fee||0),0))});

const sgnTh=(k,label,cls)=>sortTh({key:k,label,cls,dir:sg.sort.k===k?sg.sort.dir:null});
function renderBulk(){
  const sel=TX.filter(t=>sg.picked.has(t.id)),b=$('#sgnBulk');
  b.hidden=!sel.length;if(!sel.length){b.innerHTML='';return;}
  const x=totals(sel);
  b.innerHTML=`<span>Odabrano: <b>${sel.length}</b> · ukupno <b>${money(x.sum)}</b> · naknada <b>${money(x.fee)}</b></span><span class="sgn-sp"></span>
    <button type="button" class="btn primary" data-bulk="sign"><i class="ti ti-signature" aria-hidden="true"></i>Potpiši odabrane (${sel.length})</button>
    <button type="button" class="ghost" data-bulk="clear">Poništi odabir</button>`;
}
function render(){
  if(curView!=='sign')return;
  menu.close();
  const all=drafts(),l=shown(),showAcc=sg.acc==='all';
  [...sg.picked].forEach(id=>{if(!all.some(t=>t.id===id))sg.picked.delete(id);});
  const a=sg.acc!=='all'&&acc(sg.acc);
  $('#sgnPick b').textContent=a?a.name:'Svi računi';
  const x=totals(l);
  $('#sgnSum').textContent=l.length?`${l.length} ${plural(l.length,'nalog','naloga','naloga')} · ukupno ${money(x.sum)} · naknada ${money(x.fee)}`:'';
  $('#sgnAll').disabled=!l.length;
  $('#sgnAll').innerHTML=`<i class="ti ti-signature" aria-hidden="true"></i>Potpiši sve${l.length?` (${l.length})`:''}`;
  renderBulk();
  if(!l.length){
    $('#sgnList').innerHTML=`<div class="stmt-empty">${sg.q?'Nijedan nalog ne odgovara pretrazi.':a?`Na računu ${esc(a.name)} nema naloga za potpis.`:'Nema naloga za potpis.'}</div>`;return;
  }
  const allPicked=l.every(t=>sg.picked.has(t.id));
  $('#sgnList').innerHTML=`<table class="stmt-table ord-table" aria-label="Nalozi za potpis">
    <thead><tr><th scope="col" class="c-sel"><input type="checkbox" id="sgnAllCb" aria-label="Označi sve prikazane naloge" ${allPicked?'checked':''}></th>${sgnTh('entry','Unos')}${sgnTh('exec','Izvršenje','c-exec')}<th scope="col">Primatelj</th><th scope="col" class="c-desc">Opis</th>${showAcc?'<th scope="col" class="c-acc">Račun</th>':''}${sgnTh('amt','Iznos','r')}<th scope="col" class="r c-fee">Naknada</th><th scope="col" class="c-mode">Način unosa</th><th scope="col" class="c-act"><span class="vh">Akcije</span></th></tr></thead>
    <tbody>${l.map(t=>{
      const ac=acc(t.acc),pk=sg.picked.has(t.id),en=entryTs(t);
      return `<tr class="st-row${pk?' picked':''}${state.sel===t.id?' selected':''}${sg.flash.includes(t.id)?' flash':''}" data-id="${t.id}" tabindex="0" aria-label="${esc(t.cp)}, ${orderAmt(t)}, izvršenje ${dHR(t.d)}.">
        <td class="c-sel"><input type="checkbox" data-pick="${t.id}" aria-label="Označi nalog: ${esc(t.cp)}" ${pk?'checked':''}></td>
        <td>${dHR(en.slice(0,10))}.<div class="sub">${en.slice(11,16)}</div></td>
        <td class="c-exec">${dHR(t.d)}.</td>
        <td class="tp-wrap"><span class="sgn-cp">${esc(t.cp)}${vopIcon(t.vop)}</span>${t.iban?`<div class="sub">${esc(t.iban)}</div>`:''}</td>
        <td class="c-desc tp-wrap">${esc(t.t)}</td>
        ${showAcc?`<td class="c-acc">${ac?esc(ac.name):''}</td>`:''}
        <td class="r"><b>${orderAmt(t)}</b>${t.orig?`<div class="sub">≈ ${money(t.amt)}</div>`:''}</td>
        <td class="r c-fee">${money(t.fee||0)}</td>
        <td class="c-mode">${VIA_LABEL[viaOf(t)]}</td>
        <td class="c-act"><span class="ord-acts"><button type="button" class="ghost ia" data-act="sign" data-id="${t.id}" aria-label="Potpiši: ${esc(t.cp)}" title="Potpiši"><i class="ti ti-signature" aria-hidden="true"></i></button><button type="button" class="ghost ia" data-menu="${t.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Ostale akcije: ${esc(t.cp)}" title="Ostale akcije"><i class="ti ti-dots" aria-hidden="true"></i></button></span></td>
      </tr>`;}).join('')}</tbody></table>`;
}

/* ---- Account picker (Svi računi and each visible account, with the number of orders) ---- */
const draftsOn=id=>TX.filter(t=>t.st==='draft'&&(id==='all'?isVisible(t.acc):t.acc===id)).length;
const nOrders=n=>`${n} ${plural(n,'nalog','naloga','naloga')}`;
const picker=accountPicker({btn:$('#sgnPick'),pop:$('#sgnPickPop'),input:$('#sgnPickIn'),list:$('#sgnPickList'),
  items:()=>[{id:'all',name:'Svi računi',sub:`${visible().length} računa`,right:nOrders(draftsOn('all'))},...visible().map(a=>({id:a.id,name:a.name,sub:a.iban,search:ibanRaw(a)+a.type,right:nOrders(draftsOn(a.id))}))],
  selected:i=>i.id===sg.acc,
  onPick:i=>{setAcc(i.id);announce(`Račun: ${i.name}. ${shown().length} naloga za potpis.`);}});
function setAcc(id){sg.acc=id;sg.picked.clear();if(state.sel)select(null);writeHash();render();}

/* ---- Row menu ⋯: Uredi, Obriši ---- */
function delDraft(t){
  confirmAction(`Obrisati nalog ${txNo(t)}?`,`Nepotpisani nalog za ${t.cp} (${orderAmt(t)}) bit će trajno obrisan.`,'Obriši nalog',()=>{
    if(state.sel===t.id)select(null);
    removeTx(t.id);sg.picked.delete(t.id);render();$('#sgnTitle').focus();announce(`Nalog ${txNo(t)} je obrisan.`);
  });
}
const menu=rowMenu($('#sgnRowMenu'),{isActive:()=>curView==='sign',
  render:()=>'<button type="button" role="menuitem" data-m="edit"><i class="ti ti-pencil" aria-hidden="true"></i>Uredi</button><button type="button" role="menuitem" data-m="del"><i class="ti ti-trash" aria-hidden="true"></i>Obriši</button>',
  onAct:(a,id)=>{const t=getTx(id);if(!t)return;if(a==='edit')openEditOrder(t);else delDraft(t);}});

/* ---- Events ---- */
function writeHash(){const h=sg.acc==='all'?SIGN_HASH:`${SIGN_HASH}?racun=${encodeURIComponent(sg.acc)}`;if(location.hash!==h)history.replaceState(null,'',h);}
function openRow(id){select(id);}
$('#sgnAll').addEventListener('click',()=>openSignDrafts(shown()));
let qT;$('#sgnQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{sg.q=e.target.value;render();},150);});
$('#sgnList').addEventListener('change',e=>{
  if(e.target.id==='sgnAllCb'){shown().forEach(t=>e.target.checked?sg.picked.add(t.id):sg.picked.delete(t.id));render();$('#sgnAllCb').focus();announce(`Odabrano naloga: ${sg.picked.size}`);return;}
  const id=+e.target.dataset.pick;if(!id)return;
  if(e.target.checked)sg.picked.add(id);else sg.picked.delete(id);
  e.target.closest('tr').classList.toggle('picked',e.target.checked);renderBulk();announce(`Odabrano naloga: ${sg.picked.size}`);
  const all=$('#sgnAllCb');if(all)all.checked=shown().every(t=>sg.picked.has(t.id));
});
$('#sgnList').addEventListener('click',e=>{
  const srt=e.target.closest('[data-sort]');if(srt){const k=srt.dataset.sort;sg.sort=sg.sort.k===k?{k,dir:sg.sort.dir==='desc'?'asc':'desc'}:{k,dir:'desc'};render();const n=$(`#sgnList [data-sort="${k}"]`);if(n)n.focus();return;}
  const mb=e.target.closest('[data-menu]');if(mb){e.stopPropagation();menu.toggle(mb,+mb.dataset.menu);return;}
  const act=e.target.closest('[data-act]');if(act){const t=getTx(+act.dataset.id);if(t)openSignDrafts([t]);return;}
  if(e.target.closest('input'))return;
  const cell=e.target.closest('td.c-sel');
  if(cell){const c=cell.querySelector('[data-pick]');if(c){c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}return;}
  const row=e.target.closest('.st-row');if(row)openRow(+row.dataset.id);
});
$('#sgnList').addEventListener('keydown',e=>{
  const row=e.target.closest('.st-row');if(!row||e.target!==row)return;
  if(e.key==='Enter'){e.preventDefault();openRow(+row.dataset.id);}
  else if(e.key===' '){e.preventDefault();const c=row.querySelector('[data-pick]');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const rs=[...document.querySelectorAll('#sgnList .st-row')],n=rs[rs.indexOf(row)+(e.key==='ArrowDown'?1:-1)];if(n){n.focus();if(state.sel)openRow(+n.dataset.id);}}
});
$('#sgnBulk').addEventListener('click',e=>{
  const b=e.target.closest('[data-bulk]');if(!b)return;
  if(b.dataset.bulk==='sign')openSignDrafts(TX.filter(t=>sg.picked.has(t.id)));
  else{sg.picked.clear();render();$('#sgnQ').focus();}
});
document.addEventListener('keydown',e=>{
  if(curView!=='sign'||e.key!=='Escape'||!state.sel||openModalId())return;
  const id=state.sel;select(null);const r=$(`#sgnList .st-row[data-id="${id}"]`);if(r)r.focus({preventScroll:true});
});
document.addEventListener('selchange',()=>{if(curView==='sign')document.querySelectorAll('#sgnList .st-row').forEach(r=>r.classList.toggle('selected',+r.dataset.id===state.sel));});
// Signed orders leave the list as soon as their status changes
subscribe(ev=>{if(curView==='sign'&&['tx','executed','external','reset'].includes(ev.type))render();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{sg.acc='all';sg.picked.clear();if(curView==='sign'){writeHash();render();}},0));

/* ---- Route (router.js) ---- */
export function showSignList(){
  const want=new URLSearchParams(location.hash.split('?')[1]||'').get('racun');
  sg.acc=want&&isVisible(want)?want:'all';sg.q='';$('#sgnQ').value='';
  const ids=sg.pending;sg.pending=null;sg.flash=ids||[];
  writeHash();render();
  if(ids&&ids.length){
    openRow(ids[0]);
    const r=$(`#sgnList .st-row[data-id="${ids[0]}"]`);if(r){r.scrollIntoView({block:'center',behavior:scrollBehavior()});r.focus({preventScroll:true});}
    setTimeout(()=>{sg.flash=[];document.querySelectorAll('#sgnList .st-row.flash').forEach(x=>x.classList.remove('flash'));},2400);
  }
}
// Opens Nalozi za potpis; ids are highlighted and the first is shown in details
export function openSignList(ids){
  sg.pending=ids&&ids.length?ids:null;
  if(curView==='sign'&&location.hash.split('?')[0]===SIGN_HASH)showSignList();else location.hash=SIGN_HASH;
}
