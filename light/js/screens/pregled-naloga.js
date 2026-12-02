/* Light Pregled naloga (route #/pregled-naloga, ?status=u-obradi|u-najavi|izvrseni|odbijeni|neizvrseni, ?datoteka=<id>): signed
   orders of the shown accounts (unsigned ones are on Nalozi za potpis). Status tabs (with Neizvršeni = processing + scheduled),
   account, period of the entry date (scheduled orders always shown), search. Row actions as buttons: Potvrda (PDF), Opozovi
   (scheduled, challenge/response), Novi iz postojećeg. Selection: confirmations (PDF) and Excel. Details in the drawer. */
import {ST,ST_CODE,VIA_LABEL,isOrder,viaOf} from '../core/seed.js';
import {vopLabel} from '../core/nalog.js';
import {TX,acc,getImports,getTx,isRejSeen,isVisible,markRejSeen,subscribe,updateOrderStatus,visible} from '../core/store.js';
import {$,TODAY,USER,addDays,lastDay,money,nf,nowTs,r2} from '../core/util.js';
import {t,tp} from '../core/i18n.js';
import {dHR,makeConfirmations,makeXlsx,txNo} from '../lib/docs.js';
import {curView,openNewPayment} from '../router.js';
import {canReuse,openDetail} from './detalji.js';
import {openSignList} from './nalozi-potpis.js';
import {entryTs,orderAmt} from '../ui/tablica.js';
import {announce,bindResp,checkResp,closeModal,esc,makeChallenge,onModalClose,openModal,scrollBehavior,setSeg,showChallenge} from '../ui/common.js';
const ORD_HASH='#/pregled-naloga',PAGE=100;
const TABS=[['all',t('orders.tabAll')],['open',t('lt.ord.tabOpen')],['pend',t('orders.tabPend')],['sched',t('orders.tabSched')],['ok',t('orders.tabOk')],['rej',t('orders.tabRej')]];
const SLUG={open:'neizvrseni',pend:'u-obradi',sched:'u-najavi',ok:'izvrseni',rej:'odbijeni'};
const ov={tab:'all',acc:'all',per:'180',from:'',to:'',q:'',sort:'entry-desc',file:null,picked:new Set(),limit:PAGE,flash:[],pending:null};
const SORTS={'entry-desc':(a,b)=>entryTs(b).localeCompare(entryTs(a)),'entry-asc':(a,b)=>entryTs(a).localeCompare(entryTs(b)),'exec-desc':(a,b)=>b.d.localeCompare(a.d),'amt-desc':(a,b)=>Math.abs(b.amt)-Math.abs(a.amt)};
const VOP_WARN=['Ne podudara se','Djelomično podudaranje'];
function range(){
  if(ov.per==='custom')return [ov.from,ov.to];
  if(ov.per==='7')return [addDays(TODAY,-6),TODAY];
  if(ov.per==='month')return [TODAY.slice(0,8)+'01',TODAY];
  if(ov.per==='prev'){const y=+TODAY.slice(0,4),m=+TODAY.slice(5,7)-1,py=m?y:y-1,pm=m?m-1:11;return [`${py}-${String(pm+1).padStart(2,'0')}-01`,lastDay(py,pm)];}
  return [addDays(TODAY,-179),TODAY];
}
const inTab=o=>ov.tab==='all'||(ov.tab==='open'?o.st==='pend'||o.st==='sched':o.st===ov.tab);
function base(){
  const [f,to]=range();
  return TX.filter(o=>isOrder(o)&&o.st!=='draft'&&(ov.acc==='all'?isVisible(o.acc):o.acc===ov.acc)
    &&(o.st==='sched'||(()=>{const d=entryTs(o).slice(0,10);return d>=f&&d<=to;})())&&(!ov.file||o.impId===ov.file))
    .sort((a,b)=>SORTS[ov.sort](a,b)||b.id-a.id);
}
function matchQ(o){
  const q=ov.q.trim().toLowerCase();if(!q)return true;const qn=q.replace(/\s/g,'');
  return (o.cp+' '+o.t+' '+(o.ref||'')+' '+txNo(o)+' '+nf.format(-o.amt)).toLowerCase().includes(q)||(qn.length>2&&(o.iban||'').replace(/\s/g,'').toLowerCase().includes(qn));
}
function renderBulk(){
  const sel=TX.filter(o=>ov.picked.has(o.id)),b=$('#ordBulk');b.hidden=!sel.length;if(!sel.length){b.innerHTML='';return;}
  b.innerHTML=`<span>${t('orders.bulk',{n:sel.length,sum:money(r2(sel.reduce((s,o)=>s-o.amt,0))),fee:money(r2(sel.reduce((s,o)=>s+(o.fee||0),0)))})}</span>
    <button type="button" class="btn" data-bulk="pdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${t('orders.confirmsPdf')}</button>
    <button type="button" class="btn" data-bulk="xlsx"><i class="ti ti-table-export" aria-hidden="true"></i>Excel</button>
    <button type="button" class="btn" data-bulk="clear">${t('orders.clearSel')}</button>`;
}
function actions(o){
  const b=(a,i,l)=>`<button type="button" class="ghost ia" data-act="${a}" data-id="${o.id}" aria-label="${l}: ${esc(o.cp)}" title="${l}"><i class="ti ti-${i}" aria-hidden="true"></i></button>`;
  return (o.st==='sched'?b('revoke','ban',t('orders.revoke')):'')+b('pdf','file-type-pdf',t('orders.confirmation'))+(canReuse(o)?b('reuse','copy',t('orders.reuse')):'');
}
// Rejected orders not opened yet: the Odbijeni tab shows their number in the navigation badge colour (.ord-new); opening the order clears it
const rejCnt=(l,total)=>{const n=l.filter(o=>o.st==='rej'&&!isRejSeen(o.id)).length,w=n?tp('shell.badgeRejected',n):'';
  return n?`<span class="ord-cnt ord-new" title="${w}"><span aria-hidden="true">${n}</span><span class="vh">, ${w}</span></span>`:`<span class="ord-cnt">${total}</span>`;};
function render(){
  if(curView!=='orders')return;
  const all=base(),l=all.filter(matchQ).filter(inTab),showAcc=ov.acc==='all';
  [...ov.picked].forEach(id=>{if(!all.some(o=>o.id===id))ov.picked.delete(id);});
  $('#ordAcc').innerHTML=[`<option value="all">${t('common.allAccounts')}</option>`].concat(visible().map(x=>`<option value="${x.id}">${esc(x.name)} · ${x.iban}</option>`)).join('');$('#ordAcc').value=ov.acc;
  const cnt=v=>v==='all'?all.length:all.filter(o=>v==='open'?o.st==='pend'||o.st==='sched':o.st===v).length;
  $('#ordTabs').innerHTML=TABS.map(([v,lab])=>`<button type="button" data-v="${v}" aria-pressed="${ov.tab===v}">${lab} ${v==='rej'?rejCnt(all,cnt(v)):`<span class="ord-cnt">${cnt(v)}</span>`}</button>`).join('');
  const e=ov.file?getImports().find(x=>x.id===ov.file):null;
  $('#ordFileChip').hidden=!e;$('#ordFileChip').innerHTML=e?`<i class="ti ti-file-code" aria-hidden="true"></i>${t('orders.fileChip',{file:esc(e.file)})}<button type="button" class="ghost ia" id="ordFileClr" aria-label="${t('orders.fileClear',{file:esc(e.file)})}"><i class="ti ti-x" aria-hidden="true"></i></button>`:'';
  $('#ordCount').textContent=t('lt.ord.count',{n:l.length});
  renderBulk();
  if(!l.length){$('#ordList').innerHTML=`<div class="empty"><p>${ov.q?t('orders.emptyQ'):t('lt.ord.empty')}</p></div>`;return;}
  const page=l.slice(0,ov.limit),allPicked=page.every(o=>ov.picked.has(o.id));
  const H={en:t('orders.colEntry'),ex:t('orders.colExec'),p:t('orders.colPayee'),d:t('common.description'),a:t('common.account'),am:t('common.amount'),s:t('common.status'),m:t('lt.sgn.mode')};
  $('#ordList').innerHTML=`<table class="l-table"><caption class="vh">${t('lt.ord.caption')}</caption>
    <thead><tr><th scope="col" class="l-cb"><input type="checkbox" id="ordAll" aria-label="${t('orders.pickAll')}" ${allPicked?'checked':''}></th><th scope="col">${H.en}</th><th scope="col">${H.ex}</th><th scope="col">${H.p}</th><th scope="col">${H.d}</th>${showAcc?`<th scope="col">${H.a}</th>`:''}<th scope="col" class="r">${H.am}</th><th scope="col">${H.s}</th><th scope="col">${H.m}</th><th scope="col"><span class="vh">${t('lt.sgn.actions')}</span></th></tr></thead>
    <tbody>${page.map(o=>{const pk=ov.picked.has(o.id),en=entryTs(o),warn=VOP_WARN.includes(o.vop);
      return `<tr data-open="${o.id}" tabindex="0" class="${pk?'picked':''}${ov.flash.includes(o.id)?' flash':''}" aria-label="${esc(o.cp)}, ${orderAmt(o)}, ${ST[o.st][0]} (${t('lt.ord.code',{c:ST_CODE[o.st]})})">
        <td class="l-cb"><input type="checkbox" data-pick="${o.id}" aria-label="${t('orders.pickOne')}: ${esc(o.cp)}" ${pk?'checked':''}></td>
        <td data-label="${H.en}">${dHR(en.slice(0,10))}. <span class="sub">${en.slice(11,16)}</span></td>
        <td data-label="${H.ex}">${dHR(o.d)}.</td>
        <td class="l-tmain"><span>${esc(o.cp)}</span>${o.iban?`<span class="sub">${esc(o.iban)}</span>`:''}</td>
        <td data-label="${H.d}">${esc(o.t)}</td>
        ${showAcc?`<td data-label="${H.a}">${esc(acc(o.acc).name)}</td>`:''}
        <td data-label="${H.am}" class="r"><b>${orderAmt(o)}</b></td>
        <td data-label="${H.s}"><span class="badge ${ST[o.st][1]}" title="${t('orders.statusTitle',{code:ST_CODE[o.st]})}">${ST[o.st][0]}</span>${warn?` <span class="ord-warn" role="img" aria-label="${t('lt.ord.vop',{v:vopLabel(o.vop)})}" title="${t('lt.ord.vop',{v:vopLabel(o.vop)})}"><i class="ti ti-alert-triangle" aria-hidden="true"></i></span>`:''}</td>
        <td data-label="${H.m}">${VIA_LABEL[viaOf(o)]}</td>
        <td><span class="l-tacts">${actions(o)}</span></td></tr>`;}).join('')}</tbody></table>
    ${l.length>ov.limit?`<div class="l-pager"><button type="button" class="btn" id="ordMore">${t('lt.ord.more',{n:Math.min(PAGE,l.length-ov.limit)})}</button></div>`:''}`;
}
function writeHash(){
  const p=new URLSearchParams();if(ov.tab!=='all')p.set('status',SLUG[ov.tab]);if(ov.file)p.set('datoteka',ov.file);
  const h=ORD_HASH+(p.toString()?'?'+p.toString():'');if(location.hash!==h)history.replaceState(null,'',h);
}
const changed=()=>{ov.limit=PAGE;render();};
function syncPeriod(){const [f,to]=range();setSeg('#ordPer',ov.per==='custom'?'':ov.per);$('#ordFrom').value=f;$('#ordTo').value=to;$('#ordFrom').max=$('#ordTo').max=TODAY;$('#ordTo_e').textContent='';$('#ordTo').removeAttribute('aria-invalid');}

/* ---- Revoke (scheduled orders), challenge/response ---- */
let revoke=null;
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
  render();announce(t('orders.revoked',{no:txNo(o)}));
});
onModalClose('revokeDlg',()=>{revoke=null;});
function rowAct(a,o){if(a==='revoke')openRevoke(o);else if(a==='reuse')openNewPayment(o);else if(a==='pdf')makeConfirmations([o.id],true);}

/* ---- Events ---- */
$('#ordTabs').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;ov.tab=b.dataset.v;writeHash();changed();const n=$(`#ordTabs [data-v="${b.dataset.v}"]`);if(n)n.focus();});
$('#ordAcc').addEventListener('change',e=>{ov.acc=e.target.value;ov.picked.clear();changed();});
$('#ordPer').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;ov.per=b.dataset.v;syncPeriod();changed();});
function dateInput(){
  const f=$('#ordFrom').value,to=$('#ordTo').value;if(!f||!to)return;
  if(to<f){$('#ordTo_e').textContent=t('period.errOrder');$('#ordTo').setAttribute('aria-invalid','true');return;}
  ov.per='custom';ov.from=f>TODAY?TODAY:f;ov.to=to>TODAY?TODAY:to;syncPeriod();changed();
}
$('#ordFrom').addEventListener('change',dateInput);$('#ordTo').addEventListener('change',dateInput);
$('#ordSort').addEventListener('change',e=>{ov.sort=e.target.value;changed();});
let qT;$('#ordQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{ov.q=e.target.value;changed();},150);});
$('#ordFileChip').addEventListener('click',e=>{if(e.target.closest('#ordFileClr')){ov.file=null;writeHash();changed();$('#ordQ').focus();}});
$('#ordList').addEventListener('change',e=>{
  if(e.target.id==='ordAll'){base().filter(matchQ).filter(inTab).slice(0,ov.limit).forEach(o=>e.target.checked?ov.picked.add(o.id):ov.picked.delete(o.id));render();$('#ordAll').focus();announce(t('orders.pickedCnt',{n:ov.picked.size}));return;}
  const id=+e.target.dataset.pick;if(!id)return;
  if(e.target.checked)ov.picked.add(id);else ov.picked.delete(id);
  e.target.closest('tr').classList.toggle('picked',e.target.checked);renderBulk();announce(t('orders.pickedCnt',{n:ov.picked.size}));
});
$('#ordList').addEventListener('click',e=>{
  if(e.target.closest('#ordMore')){ov.limit+=PAGE;render();return;}
  const act=e.target.closest('[data-act]');if(act){const o=getTx(+act.dataset.id);if(o)rowAct(act.dataset.act,o);return;}
  if(e.target.closest('input,td.l-cb'))return;
  const row=e.target.closest('[data-open]');if(row)openByUser(+row.dataset.open);
});
// Opened by the user (click or Enter): a rejected order counts as seen
function openByUser(id){const o=getTx(id);if(o&&o.st==='rej')markRejSeen([id]);openDetail(id);}
$('#ordList').addEventListener('keydown',e=>{
  const row=e.target.closest('[data-open]');if(!row||e.target!==row)return;
  if(e.key==='Enter'){e.preventDefault();openByUser(+row.dataset.open);}
  else if(e.key===' '){e.preventDefault();const c=row.querySelector('[data-pick]');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=e.key==='ArrowDown'?row.nextElementSibling:row.previousElementSibling;if(n)n.focus();}
});
$('#ordBulk').addEventListener('click',e=>{
  const b=e.target.closest('[data-bulk]');if(!b)return;
  const sel=TX.filter(o=>ov.picked.has(o.id));
  if(b.dataset.bulk==='pdf')makeConfirmations(sel.map(o=>o.id));
  else if(b.dataset.bulk==='xlsx'){const [f,to]=range();try{makeXlsx(sel,f,to,ov.acc==='all'?visible():[acc(ov.acc)],`nalozi_${TODAY}.xlsx`);announce(t('orders.xlsxDone'));}catch(err){announce(err.message,true);}}
  else{ov.picked.clear();render();}
});
subscribe(ev=>{if(curView==='orders'&&['tx','executed','external','reset','imports','rejSeen'].includes(ev.type))render();});
document.addEventListener('accountschange',()=>{ov.acc='all';ov.picked.clear();if(curView==='orders')render();});
export function showOrders(){
  const p=new URLSearchParams(location.hash.split('?')[1]||''),slug=p.get('status');
  if(slug==='nepotpisani'||slug==='draft'){history.replaceState(null,'',ORD_HASH);return openSignList();}
  ov.tab=Object.keys(SLUG).find(k=>SLUG[k]===slug)||(TABS.some(([v])=>v===slug)?slug:'all');
  ov.file=p.get('datoteka')?+p.get('datoteka'):null;ov.limit=PAGE;
  $('#ordSort').value=ov.sort;syncPeriod();
  const ids=ov.pending;ov.pending=null;ov.flash=ids||[];
  render();
  if(ids&&ids.length){
    const r=$(`#ordList [data-open="${ids[0]}"]`);if(r){r.scrollIntoView({block:'center',behavior:scrollBehavior()});r.focus({preventScroll:true});}
    openDetail(ids[0]);
    setTimeout(()=>{ov.flash=[];document.querySelectorAll('#ordList tr.flash').forEach(x=>x.classList.remove('flash'));},2400);
  }
}
// Opens Pregled naloga on a status tab (open = processing and scheduled); ids are highlighted, the first opens in the drawer
export function openOrders(status,ids){
  if(status==='draft')return openSignList(ids);
  ov.pending=ids&&ids.length?ids:null;
  // Shown orders must not be hidden by the period: the period goes back to the default 180 days
  if(ids&&ids.length){ov.per='180';ov.acc='all';ov.q='';$('#ordQ').value='';}
  const h=!status||status==='all'?ORD_HASH:`${ORD_HASH}?status=${SLUG[status]||status}`;
  if(location.hash===h&&curView==='orders')showOrders();else location.hash=h;
}
