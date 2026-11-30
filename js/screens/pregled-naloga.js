/* Pregled naloga (route #/pregled-naloga, ?status=nepotpisani|u-obradi|u-najavi|izvrseni|odbijeni, ?datoteka=<imported file id>).
   Orders entered by the user (isOrder), all statuses. The account and period pickers are the same components as in promet (the router
   moves them onto this screen; the filter is shared with promet), and a row click opens the same order details panel (#aside, select).
   Drafts and scheduled orders are always shown regardless of the period; for the rest the period applies to the entry date. */
import {ST,ST_CODE,VIA_LABEL,entryOf,isOrder,viaOf} from '../core/seed.js';
import {TX,acc,getImports,getTx,removeTx,state,subscribe,updateOrderStatus,visible} from '../core/store.js';
import {$,TODAY,USER,money,nf,nowTs,r2} from '../core/util.js';
import {dHR,makeConfirmations,makeXlsx,stmtAccounts,txNo} from '../lib/docs.js';
import {curView,openEditOrder,openNewPayment} from '../router.js';
import {canReuse,select} from './detalji.js';
import {openSignDrafts} from './potpis.js';
import {inPeriod,periodRange,renderAsideDefault} from './promet.js';
import {announce,bindResp,checkResp,closeModal,confirmAction,esc,makeChallenge,onModalClose,openModal,openModalId,scrollBehavior,showChallenge,toast} from '../ui/common.js';
const ORD_TABS=[['all','Svi'],['draft','Nepotpisani'],['pend','U obradi'],['sched','U najavi'],['ok','Izvršeni'],['rej','Odbijeni']];
const SLUG={draft:'nepotpisani',pend:'u-obradi',sched:'u-najavi',ok:'izvrseni',rej:'odbijeni'};
const ORD_PAGE=100;
const ov={tab:'all',q:'',file:null,picked:new Set(),limit:ORD_PAGE,flash:[],pending:null,sort:{k:'entry',dir:'desc'},menuId:null,menuBtn:null};
const ORD_HASH='#/pregled-naloga';

const entryMode=t=>VIA_LABEL[viaOf(t)];
// Entry timestamp from the order history (UNOS, file import or payment slip); fallback is the booking time
const entryTs=t=>{const e=entryOf(t);return e?e.ts:`${t.d} ${t.tm}:00`;};
const execDate=t=>t.st==='draft'?'':t.d;
// Default newest entry first; ties by id descending
const SORTS={entry:t=>entryTs(t),exec:t=>`${execDate(t)} ${entryTs(t)}`,amt:t=>Math.abs(t.amt)};
function cmpOrders(a,b){
  const f=SORTS[ov.sort.k],x=f(a),y=f(b),d=ov.sort.dir==='asc'?1:-1;
  const c=typeof x==='number'?x-y:String(x).localeCompare(String(y));
  return c*d||b.id-a.id;
}
const amtTxt=t=>t.orig?'−'+t.orig.replace('+',''):money(t.amt);
// Orders by account, period and file (without the status tab and search)
function base(){
  const ids=visible().map(a=>a.id);
  return TX.filter(t=>isOrder(t)&&(state.acc==='all'?ids.includes(t.acc):t.acc===state.acc)
    &&(t.st==='draft'||t.st==='sched'||inPeriod(entryTs(t).slice(0,10)))&&(!ov.file||t.impId===ov.file))
    .sort(cmpOrders);
}
function matchQ(t){
  const q=ov.q.trim().toLowerCase();if(!q)return true;
  const qn=q.replace(/\s/g,'');
  return (t.cp+' '+t.t+' '+(t.ref||'')+' '+txNo(t)+' '+nf.format(-t.amt)).toLowerCase().includes(q)||(qn.length>2&&(t.iban||'').replace(/\s/g,'').toLowerCase().includes(qn));
}

function renderTabs(l){
  const cnt=st=>st==='all'?l.length:l.filter(t=>t.st===st).length;
  $('#ordTabs').innerHTML=ORD_TABS.map(([v,lab])=>`<button type="button" data-v="${v}" aria-pressed="${ov.tab===v}">${lab}<span class="ord-cnt">${cnt(v)}</span></button>`).join('');
}
function renderChip(){
  const c=$('#ordFileChip'),e=ov.file?getImports().find(x=>x.id===ov.file):null;
  c.hidden=!e;c.innerHTML=e?`<i class="ti ti-file-code" aria-hidden="true"></i>Datoteka: ${esc(e.file)}<button type="button" class="ghost" id="ordFileClr" aria-label="Ukloni filter datoteke ${esc(e.file)}"><i class="ti ti-x" aria-hidden="true"></i></button>`:'';
}
function renderBulk(){
  const sel=TX.filter(t=>ov.picked.has(t.id)),b=$('#ordBulk');
  b.hidden=!sel.length;if(!sel.length){b.innerHTML='';return;}
  const sum=r2(sel.reduce((s,t)=>s-t.amt,0)),fees=r2(sel.reduce((s,t)=>s+(t.fee||0),0)),dr=sel.filter(t=>t.st==='draft').length;
  b.innerHTML=`<span>Odabrano: <b>${sel.length}</b> · ukupno <b>${money(sum)}</b> · naknada <b>${money(fees)}</b></span><span style="margin-left:auto"></span>
    ${dr?`<button type="button" class="btn primary" data-bulk="sign" style="height:30px"><i class="ti ti-signature" aria-hidden="true"></i>Potpiši odabrane (${dr})</button>`:''}
    <button type="button" class="btn" data-bulk="pdf" style="height:30px"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>Potvrde (PDF)</button>
    <button type="button" class="btn" data-bulk="xlsx" style="height:30px"><i class="ti ti-table-export" aria-hidden="true"></i>Excel</button>
    <button type="button" class="ghost" data-bulk="clear" style="height:30px">Poništi odabir</button>`;
}
// Primary action by status as an icon button; the rest in the ⋯ menu (visible on hover and focus, always on touch)
function menuItems(t){
  if(t.st==='draft')return[['edit','pencil','Uredi'],['del','trash','Obriši']];
  return (t.st==='sched'?[['pdf','file-type-pdf','Potvrda']]:[]).concat(canReuse(t)?[['reuse','copy','Novi iz postojećeg']]:[]);
}
function actions(t){
  const b=(a,i,l)=>`<button type="button" class="ghost ia" data-act="${a}" data-id="${t.id}" aria-label="${l}: ${esc(t.cp)}" title="${l}"><i class="ti ti-${i}" aria-hidden="true"></i></button>`;
  const main=t.st==='draft'?b('sign','signature','Potpiši'):t.st==='sched'?b('revoke','ban','Opozovi'):b('pdf','file-type-pdf','Potvrda');
  const more=menuItems(t).length?`<button type="button" class="ghost ia" data-menu="${t.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Ostale akcije: ${esc(t.cp)}" title="Ostale akcije"><i class="ti ti-dots" aria-hidden="true"></i></button>`:'';
  return main+more;
}
const VOP_WARN=['Ne podudara se','Djelomično podudaranje'];
function sortTh(k,label,cls){
  const on=ov.sort.k===k,dir=on?ov.sort.dir:null;
  return `<th scope="col" class="${cls||''}" aria-sort="${on?(dir==='asc'?'ascending':'descending'):'none'}"><button type="button" class="thsort" data-sort="${k}" title="Sortiraj: ${label}">${label}<i class="ti ti-${on?(dir==='asc'?'arrow-up':'arrow-down'):'arrows-sort'}" aria-hidden="true"></i></button></th>`;
}
function renderNote(){
  $('#ordNote').textContent=ov.tab==='sched'?'Prikazani su svi nalozi u najavi, neovisno o odabranom razdoblju.'
    :ov.tab==='draft'?'Nepotpisani nalozi prikazuju se neovisno o odabranom razdoblju.'
    :'Razdoblje se odnosi na datum unosa naloga; nepotpisani i nalozi u najavi prikazuju se uvijek.';
}
function render(){
  closeRowMenu();
  const all=base();
  [...ov.picked].forEach(id=>{if(!all.some(t=>t.id===id))ov.picked.delete(id);});
  const inQ=all.filter(matchQ);
  renderTabs(inQ);renderChip();renderBulk();renderNote();
  const l=inQ.filter(t=>ov.tab==='all'||t.st===ov.tab),page=l.slice(0,ov.limit),showAcc=state.acc==='all';
  if(!l.length){
    $('#ordList').innerHTML=`<div class="stmt-empty">${ov.q?'Nijedan nalog ne odgovara pretrazi.':ov.tab==='draft'?'Nema nepotpisanih naloga.':'Nema naloga za odabrani račun, razdoblje i status.'}</div>`;return;
  }
  const allPicked=page.every(t=>ov.picked.has(t.id));
  $('#ordList').innerHTML=`<table class="stmt-table ord-table" aria-label="Nalozi">
    <thead><tr><th scope="col" class="c-sel"><input type="checkbox" class="cb-all" id="ordAll" aria-label="Označi sve naloge u prikazu" ${allPicked?'checked':''}></th>${sortTh('entry','Unos')}${sortTh('exec','Izvršenje','c-exec')}<th scope="col">Primatelj</th><th scope="col" class="c-desc">Opis</th>${showAcc?'<th scope="col" class="c-acc">Račun</th>':''}${sortTh('amt','Iznos','r')}<th scope="col">Status</th><th scope="col" class="c-mode">Način unosa</th><th scope="col" class="c-act"><span class="vh">Akcije</span></th></tr></thead>
    <tbody>${page.map(t=>{
      const a=acc(t.acc),pk=ov.picked.has(t.id),ex=execDate(t),en=entryTs(t),warn=VOP_WARN.includes(t.vop);
      return `<tr class="st-row${pk?' picked':''}${state.sel===t.id?' selected':''}${ov.flash.includes(t.id)?' flash':''}" data-id="${t.id}" tabindex="0" aria-label="${esc(t.cp)}, ${amtTxt(t)}, ${ST[t.st][0]} (status ${ST_CODE[t.st]})">
        <td class="c-sel"><input type="checkbox" class="st-cb" data-pick="${t.id}" aria-label="Označi nalog: ${esc(t.cp)}" ${pk?'checked':''}></td>
        <td>${dHR(en.slice(0,10))}.<div class="sub">${en.slice(11,16)}</div></td>
        <td class="c-exec">${ex?`${dHR(ex)}.`:'<span class="muted">—</span>'}</td>
        <td class="tp-wrap">${esc(t.cp)}${t.iban?`<div class="sub">${esc(t.iban)}</div>`:''}</td>
        <td class="c-desc tp-wrap">${esc(t.t)}</td>
        ${showAcc?`<td class="c-acc">${a?esc(a.name):''}</td>`:''}
        <td class="r"><b>${amtTxt(t)}</b>${t.orig?`<div class="sub">≈ ${money(t.amt)}</div>`:''}</td>
        <td class="c-st"><span class="badge ${ST[t.st][1]}" title="Status ${ST_CODE[t.st]}">${ST[t.st][0]}</span>${warn?`<span class="ord-warn" role="img" aria-label="Provjera primatelja: ${t.vop}" title="Provjera primatelja: ${t.vop}"><i class="ti ti-alert-triangle" aria-hidden="true"></i></span>`:''}</td>
        <td class="c-mode">${entryMode(t)}</td>
        <td class="c-act"><span class="ord-acts">${actions(t)}</span></td>
      </tr>`;}).join('')}</tbody></table>
    ${l.length>page.length?`<div class="ord-more"><button type="button" class="btn" id="ordMore">Prikaži još (${l.length-page.length})</button></div>`:''}`;
}
/* ---- Row menu ⋯ (one shared menu) ---- */
function openRowMenu(btn){
  closeRowMenu();
  const t=getTx(+btn.dataset.menu);if(!t)return;
  const m=$('#ordRowMenu'),r=btn.getBoundingClientRect();
  m.innerHTML=menuItems(t).map(([a,i,l])=>`<button type="button" role="menuitem" data-mact="${a}"><i class="ti ti-${i}" aria-hidden="true"></i>${l}</button>`).join('');
  ov.menuId=t.id;ov.menuBtn=btn;btn.setAttribute('aria-expanded','true');m.classList.add('open');
  m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+'px';m.style.left=Math.max(8,r.right-m.offsetWidth)+'px';
  m.querySelector('button').focus();
}
function closeRowMenu(){$('#ordRowMenu').classList.remove('open');if(ov.menuBtn)ov.menuBtn.setAttribute('aria-expanded','false');ov.menuId=null;}
$('#ordRowMenu').addEventListener('click',e=>{
  const b=e.target.closest('[data-mact]');if(!b)return;
  const t=getTx(ov.menuId),btn=ov.menuBtn;closeRowMenu();if(btn)btn.focus();if(t)rowAct(b.dataset.mact,t);
});
$('#ordRowMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();const b=ov.menuBtn;closeRowMenu();if(b)b.focus();return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();
  const bs=[...$('#ordRowMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
document.addEventListener('click',e=>{if(curView==='orders'&&!e.target.closest('#ordRowMenu')&&!e.target.closest('[data-menu]'))closeRowMenu();});
addEventListener('scroll',()=>{if(ov.menuId)closeRowMenu();},true);
function writeHash(){
  const p=new URLSearchParams();if(ov.tab!=='all')p.set('status',SLUG[ov.tab]);if(ov.file)p.set('datoteka',ov.file);
  const h=ORD_HASH+(p.toString()?'?'+p.toString():'');
  if(location.hash!==h)history.replaceState(null,'',h);
}
function setTab(v){ov.tab=v;ov.limit=ORD_PAGE;writeHash();render();}
function openRow(id){select(id);document.querySelectorAll('#ordList .st-row').forEach(r=>r.classList.toggle('selected',+r.dataset.id===id));}
function closeRow(){const id=state.sel;select(null);render();const r=id&&document.querySelector(`#ordList .st-row[data-id="${id}"]`);if(r)r.focus({preventScroll:true});}

/* ---- Akcije naloga ---- */
function delDraft(t){
  confirmAction(`Obrisati nalog ${txNo(t)}?`,`Nepotpisani nalog za ${t.cp} (${amtTxt(t)}) bit će trajno obrisan.`,'Obriši nalog',()=>{
    if(state.sel===t.id)select(null);
    removeTx(t.id);ov.picked.delete(t.id);render();$('#ordTitle').focus();
  });
}
let revoke=null; // {id, ch}
function openRevoke(t){
  revoke={id:t.id,ch:makeChallenge()};
  $('#revokeSum').innerHTML=`Nalog <b>${txNo(t)}</b> · ${esc(t.cp)} · <b>${amtTxt(t)}</b><br>Datum izvršenja ${dHR(t.d)}.<br>Opozvani nalog neće se izvršiti i dobiva status Odbijen (razlog: Opozvao korisnik).`;
  showChallenge($('#revokeChal'),revoke.ch,c=>{if(revoke)revoke.ch=c;});$('#revokeResp').value='';$('#revokeResp').removeAttribute('aria-invalid');$('#revokeErr').textContent='';
  openModal('revokeDlg','#revokeResp');
}
bindResp($('#revokeResp'),$('#revokeErr'));
$('#revokeMock').addEventListener('click',()=>{if(revoke){$('#revokeResp').value=revoke.ch.resp;$('#revokeResp').focus();}});
$('#revokeNo').addEventListener('click',()=>closeModal('revokeDlg'));
$('#revokeForm').addEventListener('submit',e=>{
  e.preventDefault();if(!revoke||!checkResp($('#revokeResp'),$('#revokeErr'),revoke.ch))return;
  const t=getTx(revoke.id);revoke=null;closeModal('revokeDlg');
  if(t&&t.st==='sched')updateOrderStatus(t.id,'rej',{why:'Opozvao korisnik',audit:(t.audit||[]).concat({u:USER,a:'OPOZIV',ts:nowTs()})});
  if(state.sel===t.id)select(t.id);
  render();announce(`Nalog ${txNo(t)} je opozvan.`);
});
onModalClose('revokeDlg',()=>{revoke=null;});
function rowAct(a,t){
  if(a==='sign')openSignDrafts([t]);
  else if(a==='edit')openEditOrder(t);
  else if(a==='del')delDraft(t);
  else if(a==='revoke')openRevoke(t);
  else if(a==='reuse')openNewPayment(t);
  else if(a==='pdf')makeConfirmations([t.id],true);
}

/* ---- Events ---- */
$('#ordTabs').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){setTab(b.dataset.v);const n=$(`#ordTabs [data-v="${b.dataset.v}"]`);if(n)n.focus();}});
let qT;$('#ordQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{ov.q=e.target.value;ov.limit=ORD_PAGE;render();},150);});
$('#ordFileChip').addEventListener('click',e=>{if(e.target.closest('#ordFileClr')){ov.file=null;writeHash();render();$('#ordQ').focus();}});
$('#ordList').addEventListener('change',e=>{
  if(e.target.id==='ordAll'){const l=base().filter(matchQ).filter(t=>ov.tab==='all'||t.st===ov.tab).slice(0,ov.limit);l.forEach(t=>e.target.checked?ov.picked.add(t.id):ov.picked.delete(t.id));render();$('#ordAll').focus();return;}
  const id=+e.target.dataset.pick;if(!id)return;
  if(e.target.checked)ov.picked.add(id);else ov.picked.delete(id);
  e.target.closest('tr').classList.toggle('picked',e.target.checked);renderBulk();announce(`Odabrano naloga: ${ov.picked.size}`);
});
$('#ordList').addEventListener('click',e=>{
  if(e.target.closest('#ordMore')){ov.limit+=ORD_PAGE;render();return;}
  const srt=e.target.closest('[data-sort]');if(srt){const k=srt.dataset.sort;ov.sort=ov.sort.k===k?{k,dir:ov.sort.dir==='desc'?'asc':'desc'}:{k,dir:'desc'};render();const n=$(`#ordList [data-sort="${k}"]`);if(n)n.focus();return;}
  const mb=e.target.closest('[data-menu]');if(mb){e.stopPropagation();if(ov.menuBtn===mb&&$('#ordRowMenu').classList.contains('open'))closeRowMenu();else openRowMenu(mb);return;}
  const act=e.target.closest('[data-act]');if(act){const t=getTx(+act.dataset.id);if(t)rowAct(act.dataset.act,t);return;}
  if(e.target.closest('input'))return;
  // A click that misses the checkbox (inside its cell) selects the order instead of opening details
  const cell=e.target.closest('td.c-sel');
  if(cell){const c=cell.querySelector('[data-pick]');if(c){c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}return;}
  const row=e.target.closest('.st-row');if(row)openRow(+row.dataset.id);
});
$('#ordList').addEventListener('keydown',e=>{
  const row=e.target.closest('.st-row');if(!row||e.target!==row)return;
  if(e.key==='Enter'){e.preventDefault();openRow(+row.dataset.id);}
  else if(e.key===' '){e.preventDefault();const c=row.querySelector('[data-pick]');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const rs=[...document.querySelectorAll('#ordList .st-row')],n=rs[rs.indexOf(row)+(e.key==='ArrowDown'?1:-1)];if(n){n.focus();if(state.sel)openRow(+n.dataset.id);}}
});
$('#ordBulk').addEventListener('click',e=>{
  const b=e.target.closest('[data-bulk]');if(!b)return;
  const sel=TX.filter(t=>ov.picked.has(t.id));
  if(b.dataset.bulk==='sign')openSignDrafts(sel.filter(t=>t.st==='draft'));
  else if(b.dataset.bulk==='pdf')makeConfirmations(sel.map(t=>t.id));
  else if(b.dataset.bulk==='xlsx'){const[f,to]=periodRange();try{makeXlsx(sel,f,to,stmtAccounts(),`nalozi_${TODAY}.xlsx`);toast('Excel preuzet');}catch(err){toast(err.message);}}
  else{ov.picked.clear();render();}
});
document.addEventListener('keydown',e=>{if(curView==='orders'&&e.key==='Escape'&&state.sel&&!openModalId())closeRow();});
// Account or period change (shared components), signing, execution and changes in another tab
document.addEventListener('selchange',()=>{if(curView==='orders')document.querySelectorAll('#ordList .st-row').forEach(r=>r.classList.toggle('selected',+r.dataset.id===state.sel));});
document.addEventListener('filterchange',()=>{if(curView==='orders'){ov.limit=ORD_PAGE;render();}});
subscribe(ev=>{if(curView==='orders'&&['tx','executed','external','reset','imports'].includes(ev.type))render();});
document.addEventListener('subjectchange',()=>{ov.picked.clear();if(curView==='orders')render();});

// Route render (called by router.js, also when the address parameters change)
export function showOrders(){
  const p=new URLSearchParams(location.hash.split('?')[1]||''),slug=p.get('status');
  ov.tab=Object.keys(SLUG).find(k=>SLUG[k]===slug)||(ORD_TABS.some(([v])=>v===slug)?slug:'all');
  ov.file=p.get('datoteka')?+p.get('datoteka'):null;ov.limit=ORD_PAGE;
  const ids=ov.pending;ov.pending=null;ov.flash=ids||[];
  renderAsideDefault();
  render();
  if(ids&&ids.length){
    openRow(ids[0]);
    const r=document.querySelector(`#ordList .st-row[data-id="${ids[0]}"]`);if(r){r.scrollIntoView({block:'center',behavior:scrollBehavior()});r.focus({preventScroll:true});}
    setTimeout(()=>{ov.flash=[];document.querySelectorAll('#ordList .st-row.flash').forEach(x=>x.classList.remove('flash'));},2400);
  }
}
// Opens Pregled naloga on a status tab; ids are highlighted and the first is shown in details
export function openOrders(status,ids){
  ov.pending=ids&&ids.length?ids:null;
  const h=!status||status==='all'?ORD_HASH:`${ORD_HASH}?status=${SLUG[status]||status}`;
  if(location.hash===h&&curView==='orders')showOrders();else location.hash=h;
}
