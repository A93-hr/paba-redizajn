/* Pregled naloga (route #/pregled-naloga, ?status=u-obradi|u-najavi|izvrseni|odbijeni, ?datoteka=<imported file id>).
   Signed orders entered by the user (isOrder): U obradi, U najavi, Izvršeni, Odbijeni. Unsigned orders are on Nalozi za potpis
   (nalozi-potpis.js; the old ?status=nepotpisani leads there). The account and period pickers are the same components as in promet (the router
   moves them onto this screen; the filter is shared with promet), and a row click opens the same order details panel (#aside, select).
   Scheduled orders are always shown regardless of the period; for the rest the period applies to the entry date. */
import {vopLabel} from '../core/nalog.js';
import {ST,ST_CODE,VIA_LABEL,isOrder,viaOf} from '../core/seed.js';
import {TX,acc,getImports,getTx,isRejSeen,markRejSeen,state,subscribe,updateOrderStatus,visible} from '../core/store.js';
import {$,TODAY,USER,money,nf,nowTs,r2} from '../core/util.js';
import {t,tp} from '../core/i18n.js';
import {dHR,makeConfirmations,makeXlsx,stmtAccounts,txNo} from '../lib/docs.js';
import {curView,openNewPayment} from '../router.js';
import {canReuse,select} from './detalji.js';
import {openSignList} from './nalozi-potpis.js';
import {inPeriod,periodRange,renderAsideDefault} from './promet.js';
import {entryTs,orderAmt,sortTh} from '../ui/tablica.js';
import {rowMenu} from '../ui/rowmenu.js';
import {announce,bindResp,checkResp,closeModal,esc,makeChallenge,onModalClose,openModal,openModalId,scrollBehavior,showChallenge,toast} from '../ui/common.js';
const ORD_TABS=[['all',t('orders.tabAll')],['pend',t('orders.tabPend')],['sched',t('orders.tabSched')],['ok',t('orders.tabOk')],['rej',t('orders.tabRej')]];
const SLUG={pend:'u-obradi',sched:'u-najavi',ok:'izvrseni',rej:'odbijeni'};
const ORD_PAGE=100;
const ov={tab:'all',q:'',file:null,picked:new Set(),limit:ORD_PAGE,flash:[],pending:null,sort:{k:'entry',dir:'desc'}};
const ORD_HASH='#/pregled-naloga';

const entryMode=o=>VIA_LABEL[viaOf(o)];
const execDate=o=>o.d;
// Default newest entry first; ties by id descending
const SORTS={entry:o=>entryTs(o),exec:o=>`${execDate(o)} ${entryTs(o)}`,amt:o=>Math.abs(o.amt)};
function cmpOrders(a,b){
  const f=SORTS[ov.sort.k],x=f(a),y=f(b),d=ov.sort.dir==='asc'?1:-1;
  const c=typeof x==='number'?x-y:String(x).localeCompare(String(y));
  return c*d||b.id-a.id;
}
// Orders by account, period and file (without the status tab and search)
function base(){
  const ids=visible().map(a=>a.id);
  return TX.filter(o=>isOrder(o)&&o.st!=='draft'&&(state.acc==='all'?ids.includes(o.acc):o.acc===state.acc)
    &&(o.st==='sched'||inPeriod(entryTs(o).slice(0,10)))&&(!ov.file||o.impId===ov.file))
    .sort(cmpOrders);
}
function matchQ(o){
  const q=ov.q.trim().toLowerCase();if(!q)return true;
  const qn=q.replace(/\s/g,'');
  return (o.cp+' '+o.t+' '+(o.ref||'')+' '+txNo(o)+' '+nf.format(-o.amt)).toLowerCase().includes(q)||(qn.length>2&&(o.iban||'').replace(/\s/g,'').toLowerCase().includes(qn));
}

// Rejected orders not opened yet: the Odbijeni tab shows their number in the navigation badge colour (.ord-new); opening the order clears it
const rejCnt=(l,total)=>{const n=l.filter(o=>o.st==='rej'&&!isRejSeen(o.id)).length,w=n?tp('shell.badgeRejected',n):'';
  return n?`<span class="ord-cnt ord-new" title="${w}"><span aria-hidden="true">${n}</span><span class="vh">, ${w}</span></span>`:`<span class="ord-cnt">${total}</span>`;};
function renderTabs(l){
  const cnt=st=>st==='all'?l.length:l.filter(o=>o.st===st).length;
  $('#ordTabs').innerHTML=ORD_TABS.map(([v,lab])=>`<button type="button" data-v="${v}" aria-pressed="${ov.tab===v}">${lab}${v==='rej'?rejCnt(l,cnt(v)):`<span class="ord-cnt">${cnt(v)}</span>`}</button>`).join('');
}
function renderChip(){
  const c=$('#ordFileChip'),e=ov.file?getImports().find(x=>x.id===ov.file):null;
  c.hidden=!e;c.innerHTML=e?`<i class="ti ti-file-code" aria-hidden="true"></i>${t('orders.fileChip',{file:esc(e.file)})}<button type="button" class="ghost" id="ordFileClr" aria-label="${t('orders.fileClear',{file:esc(e.file)})}"><i class="ti ti-x" aria-hidden="true"></i></button>`:'';
}
function renderBulk(){
  const sel=TX.filter(o=>ov.picked.has(o.id)),b=$('#ordBulk');
  b.hidden=!sel.length;if(!sel.length){b.innerHTML='';return;}
  const sum=r2(sel.reduce((s,o)=>s-o.amt,0)),fees=r2(sel.reduce((s,o)=>s+(o.fee||0),0));
  b.innerHTML=`<span>${t('orders.bulk',{n:sel.length,sum:money(sum),fee:money(fees)})}</span><span style="margin-left:auto"></span>
    <button type="button" class="btn" data-bulk="pdf" style="height:30px"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${t('orders.confirmsPdf')}</button>
    <button type="button" class="btn" data-bulk="xlsx" style="height:30px"><i class="ti ti-table-export" aria-hidden="true"></i>Excel</button>
    <button type="button" class="ghost" data-bulk="clear" style="height:30px">${t('orders.clearSel')}</button>`;
}
// Primary action by status as an icon button; the rest in the ⋯ menu (visible on hover and focus, always on touch)
function menuItems(o){
  return (o.st==='sched'?[['pdf','file-type-pdf',t('orders.confirmation')]]:[]).concat(canReuse(o)?[['reuse','copy',t('orders.reuse')]]:[]);
}
function actions(o){
  const b=(a,i,l)=>`<button type="button" class="ghost ia" data-act="${a}" data-id="${o.id}" aria-label="${l}: ${esc(o.cp)}" title="${l}"><i class="ti ti-${i}" aria-hidden="true"></i></button>`;
  const main=o.st==='sched'?b('revoke','ban',t('orders.revoke')):b('pdf','file-type-pdf',t('orders.confirmation'));
  const more=menuItems(o).length?`<button type="button" class="ghost ia" data-menu="${o.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${t('orders.moreActions')}: ${esc(o.cp)}" title="${t('orders.moreActions')}"><i class="ti ti-dots" aria-hidden="true"></i></button>`:'';
  return main+more;
}
// VoP tags are stored in Croatian (data values); the warning shows the label from the dictionary
const VOP_WARN={'Ne podudara se':'noMatch','Djelomično podudaranje':'close'};
const vopTagLabel=vopLabel;
const ordTh=(k,label,cls)=>sortTh({key:k,label,cls,dir:ov.sort.k===k?ov.sort.dir:null});
function renderNote(){
  $('#ordNote').textContent=ov.tab==='sched'?t('orders.noteSched'):t('orders.note');
}
function render(){
  menu.close();
  const all=base();
  [...ov.picked].forEach(id=>{if(!all.some(o=>o.id===id))ov.picked.delete(id);});
  const inQ=all.filter(matchQ);
  renderTabs(inQ);renderChip();renderBulk();renderNote();
  const l=inQ.filter(o=>ov.tab==='all'||o.st===ov.tab),page=l.slice(0,ov.limit),showAcc=state.acc==='all';
  if(!l.length){
    $('#ordList').innerHTML=`<div class="stmt-empty">${ov.q?t('orders.emptyQ'):t('orders.empty')}</div>`;return;
  }
  const allPicked=page.every(o=>ov.picked.has(o.id));
  $('#ordList').innerHTML=`<table class="stmt-table ord-table" aria-label="${t('orders.tableLabel')}">
    <thead><tr><th scope="col" class="c-sel"><input type="checkbox" class="cb-all" id="ordAll" aria-label="${t('orders.pickAll')}" ${allPicked?'checked':''}></th>${ordTh('entry',t('orders.colEntry'))}${ordTh('exec',t('orders.colExec'),'c-exec')}<th scope="col">${t('orders.colPayee')}</th><th scope="col" class="c-desc">${t('common.description')}</th>${showAcc?`<th scope="col" class="c-acc">${t('common.account')}</th>`:''}${ordTh('amt',t('common.amount'),'r')}<th scope="col">${t('common.status')}</th><th scope="col" class="c-mode">${t('orders.colMode')}</th><th scope="col" class="c-act"><span class="vh">${t('orders.colActions')}</span></th></tr></thead>
    <tbody>${page.map(o=>{
      const a=acc(o.acc),pk=ov.picked.has(o.id),ex=execDate(o),en=entryTs(o),warn=!!VOP_WARN[o.vop];
      return `<tr class="st-row${pk?' picked':''}${state.sel===o.id?' selected':''}${ov.flash.includes(o.id)?' flash':''}" data-id="${o.id}" tabindex="0" aria-label="${esc(o.cp)}, ${orderAmt(o)}, ${ST[o.st][0]} (${t('orders.statusCode',{code:ST_CODE[o.st]})})">
        <td class="c-sel"><input type="checkbox" class="st-cb" data-pick="${o.id}" aria-label="${t('orders.pickOne')}: ${esc(o.cp)}" ${pk?'checked':''}></td>
        <td>${dHR(en.slice(0,10))}.<div class="sub">${en.slice(11,16)}</div></td>
        <td class="c-exec">${dHR(ex)}.</td>
        <td class="tp-wrap">${esc(o.cp)}${o.iban?`<div class="sub">${esc(o.iban)}</div>`:''}</td>
        <td class="c-desc tp-wrap">${esc(o.t)}</td>
        ${showAcc?`<td class="c-acc">${a?esc(a.name):''}</td>`:''}
        <td class="r"><b>${orderAmt(o)}</b>${o.orig?`<div class="sub">≈ ${money(o.amt)}</div>`:''}</td>
        <td class="c-st"><span class="badge ${ST[o.st][1]}" title="${t('orders.statusTitle',{code:ST_CODE[o.st]})}">${ST[o.st][0]}</span>${warn?`<span class="ord-warn" role="img" aria-label="${t('orders.vopWarn',{vop:vopTagLabel(o.vop)})}" title="${t('orders.vopWarn',{vop:vopTagLabel(o.vop)})}"><i class="ti ti-alert-triangle" aria-hidden="true"></i></span>`:''}</td>
        <td class="c-mode">${entryMode(o)}</td>
        <td class="c-act"><span class="ord-acts">${actions(o)}</span></td>
      </tr>`;}).join('')}</tbody></table>
    ${l.length>page.length?`<div class="ord-more"><button type="button" class="btn" id="ordMore">${t('orders.more',{n:l.length-page.length})}</button></div>`:''}`;
}
/* ---- Row menu ⋯ (one shared menu) ---- */
const menu=rowMenu($('#ordRowMenu'),{isActive:()=>curView==='orders',
  render:id=>{const o=getTx(id);return o?menuItems(o).map(([a,i,l])=>`<button type="button" role="menuitem" data-m="${a}"><i class="ti ti-${i}" aria-hidden="true"></i>${l}</button>`).join(''):'';},
  onAct:(a,id)=>{const o=getTx(id);if(o)rowAct(a,o);}});
function writeHash(){
  const p=new URLSearchParams();if(ov.tab!=='all')p.set('status',SLUG[ov.tab]);if(ov.file)p.set('datoteka',ov.file);
  const h=ORD_HASH+(p.toString()?'?'+p.toString():'');
  if(location.hash!==h)history.replaceState(null,'',h);
}
function setTab(v){ov.tab=v;ov.limit=ORD_PAGE;writeHash();render();}
// Opened by the user (click or Enter): a rejected order counts as seen
function openByUser(id){const o=getTx(id);if(o&&o.st==='rej')markRejSeen([id]);openRow(id);}
function openRow(id){select(id);document.querySelectorAll('#ordList .st-row').forEach(r=>r.classList.toggle('selected',+r.dataset.id===id));}
function closeRow(){const id=state.sel;select(null);render();const r=id&&document.querySelector(`#ordList .st-row[data-id="${id}"]`);if(r)r.focus({preventScroll:true});}

/* ---- Akcije naloga ---- */
let revoke=null; // {id, ch}
function openRevoke(o){
  revoke={id:o.id,ch:makeChallenge()};
  $('#revokeSum').innerHTML=t('orders.revokeSum',{no:txNo(o),cp:esc(o.cp),amt:orderAmt(o),date:dHR(o.d)});
  showChallenge($('#revokeChal'),revoke.ch,c=>{if(revoke)revoke.ch=c;});$('#revokeResp').value='';$('#revokeResp').removeAttribute('aria-invalid');$('#revokeErr').textContent='';
  openModal('revokeDlg','#revokeResp');
}
bindResp($('#revokeResp'),$('#revokeErr'));
$('#revokeMock').addEventListener('click',()=>{if(revoke){$('#revokeResp').value=revoke.ch.resp;$('#revokeResp').focus();}});
$('#revokeNo').addEventListener('click',()=>closeModal('revokeDlg'));
$('#revokeForm').addEventListener('submit',e=>{
  e.preventDefault();if(!revoke||!checkResp($('#revokeResp'),$('#revokeErr'),revoke.ch))return;
  const o=getTx(revoke.id);revoke=null;closeModal('revokeDlg');
  // The reason is stored with the order in Croatian (data value, like the audit actions)
  // Revoked by the user, so it is not counted as a new rejection
  if(o&&o.st==='sched')markRejSeen([o.id]);
  if(o&&o.st==='sched')updateOrderStatus(o.id,'rej',{why:'Opozvao korisnik',audit:(o.audit||[]).concat({u:USER,a:'OPOZIV',ts:nowTs()})});
  if(state.sel===o.id)select(o.id);
  render();announce(t('orders.revoked',{no:txNo(o)}));
});
onModalClose('revokeDlg',()=>{revoke=null;});
function rowAct(a,o){
  if(a==='revoke')openRevoke(o);
  else if(a==='reuse')openNewPayment(o);
  else if(a==='pdf')makeConfirmations([o.id],true);
}

/* ---- Events ---- */
$('#ordTabs').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(b){setTab(b.dataset.v);const n=$(`#ordTabs [data-v="${b.dataset.v}"]`);if(n)n.focus();}});
let qT;$('#ordQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{ov.q=e.target.value;ov.limit=ORD_PAGE;render();},150);});
$('#ordFileChip').addEventListener('click',e=>{if(e.target.closest('#ordFileClr')){ov.file=null;writeHash();render();$('#ordQ').focus();}});
$('#ordList').addEventListener('change',e=>{
  if(e.target.id==='ordAll'){const l=base().filter(matchQ).filter(o=>ov.tab==='all'||o.st===ov.tab).slice(0,ov.limit);l.forEach(o=>e.target.checked?ov.picked.add(o.id):ov.picked.delete(o.id));render();$('#ordAll').focus();return;}
  const id=+e.target.dataset.pick;if(!id)return;
  if(e.target.checked)ov.picked.add(id);else ov.picked.delete(id);
  e.target.closest('tr').classList.toggle('picked',e.target.checked);renderBulk();announce(t('orders.pickedCnt',{n:ov.picked.size}));
});
$('#ordList').addEventListener('click',e=>{
  if(e.target.closest('#ordMore')){ov.limit+=ORD_PAGE;render();return;}
  const srt=e.target.closest('[data-sort]');if(srt){const k=srt.dataset.sort;ov.sort=ov.sort.k===k?{k,dir:ov.sort.dir==='desc'?'asc':'desc'}:{k,dir:'desc'};render();const n=$(`#ordList [data-sort="${k}"]`);if(n)n.focus();return;}
  const mb=e.target.closest('[data-menu]');if(mb){e.stopPropagation();menu.toggle(mb,+mb.dataset.menu);return;}
  const act=e.target.closest('[data-act]');if(act){const o=getTx(+act.dataset.id);if(o)rowAct(act.dataset.act,o);return;}
  if(e.target.closest('input'))return;
  // A click that misses the checkbox (inside its cell) selects the order instead of opening details
  const cell=e.target.closest('td.c-sel');
  if(cell){const c=cell.querySelector('[data-pick]');if(c){c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}return;}
  const row=e.target.closest('.st-row');if(row)openByUser(+row.dataset.id);
});
$('#ordList').addEventListener('keydown',e=>{
  const row=e.target.closest('.st-row');if(!row||e.target!==row)return;
  if(e.key==='Enter'){e.preventDefault();openByUser(+row.dataset.id);}
  else if(e.key===' '){e.preventDefault();const c=row.querySelector('[data-pick]');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const rs=[...document.querySelectorAll('#ordList .st-row')],n=rs[rs.indexOf(row)+(e.key==='ArrowDown'?1:-1)];if(n){n.focus();if(state.sel)openRow(+n.dataset.id);}}
});
$('#ordBulk').addEventListener('click',e=>{
  const b=e.target.closest('[data-bulk]');if(!b)return;
  const sel=TX.filter(o=>ov.picked.has(o.id));
  if(b.dataset.bulk==='pdf')makeConfirmations(sel.map(o=>o.id));
  else if(b.dataset.bulk==='xlsx'){const[f,to]=periodRange();try{makeXlsx(sel,f,to,stmtAccounts(),`nalozi_${TODAY}.xlsx`);toast(t('orders.xlsxDone'));}catch(err){toast(err.message);}}
  else{ov.picked.clear();render();}
});
document.addEventListener('keydown',e=>{if(curView==='orders'&&e.key==='Escape'&&state.sel&&!openModalId())closeRow();});
// Account or period change (shared components), signing, execution and changes in another tab
document.addEventListener('selchange',()=>{if(curView==='orders')document.querySelectorAll('#ordList .st-row').forEach(r=>r.classList.toggle('selected',+r.dataset.id===state.sel));});
document.addEventListener('filterchange',()=>{if(curView==='orders'){ov.limit=ORD_PAGE;render();}});
subscribe(ev=>{if(curView==='orders'&&['tx','executed','external','reset','imports','rejSeen'].includes(ev.type))render();});
document.addEventListener('subjectchange',()=>{ov.picked.clear();if(curView==='orders')render();});

// Route render (called by router.js, also when the address parameters change)
export function showOrders(){
  const p=new URLSearchParams(location.hash.split('?')[1]||''),slug=p.get('status');
  if(slug==='nepotpisani'||slug==='draft'){history.replaceState(null,'',ORD_HASH);return openSignList();}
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
  if(status==='draft')return openSignList(ids);
  ov.pending=ids&&ids.length?ids:null;
  const h=!status||status==='all'?ORD_HASH:`${ORD_HASH}?status=${SLUG[status]||status}`;
  if(location.hash===h&&curView==='orders')showOrders();else location.hash=h;
}
