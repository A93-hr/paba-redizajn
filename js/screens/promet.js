/* ---------- Tablica prometa ---------- */
import {OPEN_ST,ST} from '../core/seed.js';
import {TX,acc,accN,getSetting,getTx,isVisible,setSetting,state,visible} from '../core/store.js';
import {$,TODAY,addDays,eur,fromIso,lastDay,money,nf,r2,shortDate,toIso} from '../core/util.js';
import {booked,dHR,makeConfirmations,makeCsv,makeXlsx,stmtAccounts,stmtCamt,stmtPdf,txNo} from '../lib/docs.js';
import {openConfirmationHTML} from '../lib/docs-html.js';
import {curView,goToPromet,openNewPayment} from '../router.js';
import {openPay} from './brzo-placanje.js';
import {VOP_INFO,canReuse,closeDetail,select,toggleAllSecs} from './detalji.js';
import {vopLabel} from '../core/nalog.js';
import {depSel,openInternal} from './interni.js';
import {closePal,openPal} from './postavke.js';
import {closeNew,openSignDrafts,signAll} from './potpis.js';
import {accAction,closeAccMenus,closePick,closeRename,curIdx,openAccMenu,perView,renameId,renderAccounts,scrollToIdx,setAcc} from './promet-racuni.js';
import {cancelRange,closeRange,rangeLabel,updateRangeLbl} from './promet-razdoblje.js';
import {announce,closeModal,esc,copyWithFeedback,openModal,openModalId,scrollBehavior,setSeg,toast} from '../ui/common.js';
import {closeRail} from '../ui/shell.js';
// Namespace import: t is the transaction variable throughout this module
import * as i18n from '../core/i18n.js';
// Reference first; type (Vrsta) and balance after (Stanje nakon) are not table columns (they stay in the details panel)
export const COLS=[{id:'no',l:i18n.t('promet.colNo'),w:92},{id:'time',l:i18n.t('promet.colTime'),w:96,min:0,opt:true},{id:'desc',l:i18n.t('promet.colDesc')},{id:'cp',l:i18n.t('promet.colCp'),w:230,min:860,opt:true},{id:'ref',l:i18n.t('promet.colRef'),w:150,min:1150,opt:true},{id:'amt',l:i18n.t('promet.colAmt'),w:140},{id:'act',l:i18n.t('promet.colAct'),w:80}];
export const colPref=Object.assign({},getSetting('cols',{}));
export const userOn=c=>colPref[c.id]!==false;
export function shownCols(){const w=$('#list').clientWidth||1200;return COLS.filter(c=>!c.opt||(userOn(c)&&w>=c.min));}
export let colKey='';
export function periodRange(){
  const T=fromIso(TODAY);
  if(state.period==='7')return[addDays(TODAY,-6),TODAY];
  if(state.period==='180')return[addDays(TODAY,-179),TODAY];
  if(state.period==='month')return[TODAY.slice(0,8)+'01',TODAY];
  if(state.period==='prev'){const p=new Date(T.getFullYear(),T.getMonth()-1,1,12);return[toIso(p),lastDay(p.getFullYear(),p.getMonth())];}
  return[state.from,state.to];
}
export function inPeriod(d){const[f,t]=periodRange();return d>=f&&d<=t;}
export const periodText=()=>state.period==='custom'?rangeLabel(state.from,state.to):i18n.t('promet.period.'+{'7':'last7','180':'last180',month:'month',prev:'prev'}[state.period]);
export function filtered(){
  const q=state.q.trim().toLowerCase(),qn=q.replace(/\s/g,''),ids=visible().map(a=>a.id);
  return TX.filter(t=>{
    // Drafts do not affect the balance and are not transactions; they are shown on Pregled naloga
    if(t.st==='draft')return false;
    if(state.acc==='all'?!ids.includes(t.acc):t.acc!==state.acc)return false;
    if(state.type==='pend'){if(!OPEN_ST.includes(t.st))return false;if(t.st!=='sched'&&!inPeriod(t.d))return false;}
    else{if(t.st==='sched'||!inPeriod(t.d))return false;}
    if(state.type==='in'&&t.amt<=0)return false;
    if(state.type==='out'&&t.amt>=0)return false;
    if(q){
      const hay=(t.t+' '+t.cp+' '+(t.sub||'')+' '+(t.ref||'')+' '+t.kind+' '+ST[t.st][0]+' '+nf.format(Math.abs(t.amt))).toLowerCase();
      const ib=(t.iban||'').replace(/\s/g,'').toLowerCase();
      if(!hay.includes(q)&&!(qn.length>2&&ib.includes(qn)))return false;
    }
    return true;
  });
}
export const cmpDesc=(a,b)=>(b.d+b.tm).localeCompare(a.d+a.tm)||b.id-a.id;
export function thHTML(c){
  if(c.id==='amt'){const ic=state.sort==='desc'?'arrow-down':state.sort==='asc'?'arrow-up':'arrows-sort';return `<th scope="col" class="num" aria-sort="${state.sort==='desc'?'descending':state.sort==='asc'?'ascending':'none'}"><button class="thsort" data-sort="amt" title="${i18n.t('promet.sortAmt')}">${c.l}<i class="ti ti-${ic}" aria-hidden="true"></i></button></th>`;}
  if(c.id==='time')return `<th scope="col" aria-sort="${state.sort?'none':'descending'}"><button class="thsort" data-sort="time" title="${i18n.t('promet.sortDate')}">${c.l}${state.sort?'':'<i class="ti ti-arrow-down" aria-hidden="true"></i>'}</button></th>`;
  if(c.id==='act')return `<th scope="col"><span class="sr">${c.l}</span></th>`;
  return `<th scope="col">${c.l}</th>`;
}
export function cellHTML(id,t,x){
  switch(id){
    case 'no':return `<td class="mono c-no">${txNo(t)}</td>`;
    case 'time':return `<td class="mono c-time"${t.vd?` title="${i18n.t('promet.valueDateT',{d:shortDate(t.vd)})}"`:''}><div>${dHR(t.d)}.</div><div class="sub">${t.tm}</div></td>`;
    case 'desc':{const sub=[t.sub,!x.has.cp?t.cp:'',!x.has.time?`${dHR(t.d)}. ${t.tm}`:'',x.showAcc?acc(t.acc).name:''].filter(Boolean).join(' · ');
      // Icon shows only the direction: inflow (arrow down) or outflow (arrow up)
      const inflow=t.amt>0,inst=t.kind==='SEPA Inst'||t.exec==='Instant';
      return `<td><div class="dwrap"><span class="ico ${inflow?'in':'out'}" role="img" aria-label="${i18n.t(inflow?'promet.credit':'promet.debit')}"><i class="ti ti-arrow-${inflow?'down':'up'}" aria-hidden="true"></i></span><div class="dtxt"><div class="dtop"><span class="ttl">${t.t}</span>${inst?'<span class="badge b-inst"><i class="ti ti-bolt" aria-hidden="true"></i>Instant</span>':''}${t.st!=='ok'?`<span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span>`:''}</div>${sub?`<div class="sub">${sub}</div>`:''}</div></div></td>`;}
    case 'cp':return `<td title="${t.iban||''}"><div class="ttl" style="font-weight:400">${t.cp}</div>${t.iban?`<div class="sub mono">${t.iban}</div>`:''}</td>`;
    case 'ref':return `<td class="mono">${t.ref||'<span class="muted">—</span>'}</td>`;
    case 'amt':return `<td class="num"><div class="amt ${t.st==='rej'?'rej':t.st==='draft'||t.st==='sched'?'soft':t.amt>0?'in':''}">${eur(t.amt)}</div>${t.orig?`<div class="sub">${t.orig}</div>`:''}</td>`;
    case 'act':return `<td class="c-act">${t.st==='draft'?`<button class="ghost ia" data-sign="${t.id}" aria-label="${i18n.t('promet.signOrder')}" title="${i18n.t('promet.signOrder')}"><i class="ti ti-signature" aria-hidden="true"></i></button>`:''}${canReuse(t)?`<button class="ghost ia" data-reuse="${t.id}" aria-label="${i18n.t('promet.newFromExisting')}" title="${i18n.t('promet.newFromExisting')}"><i class="ti ti-copy" aria-hidden="true"></i></button>`:''}<button class="ghost ia" data-pdf="${t.id}" aria-label="${i18n.t('promet.confPdfAria')}" title="${i18n.t('promet.confPdf')}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i></button></td>`;
  }
  return '<td></td>';
}
export function renderBanner(){
  const drafts=TX.filter(t=>t.st==='draft'&&isVisible(t.acc));
  $('#banner').hidden=!drafts.length;
  $('#bannerTxt').innerHTML=i18n.t('promet.banner',{orders:i18n.tp('promet.orders',drafts.length),verb:i18n.t(drafts.length===1?'promet.waitsOne':'promet.waitsMany'),sum:money(r2(drafts.reduce((s,t)=>s-t.amt,0))),fee:money(r2(drafts.reduce((s,t)=>s+(t.fee||0),0)))});
}
export function renderList(){
  const rows=filtered(),live=rows.filter(t=>t.st==='ok'||t.st==='pend');
  const inn=live.filter(t=>t.amt>0).reduce((a,t)=>a+t.amt,0),out=live.filter(t=>t.amt<0).reduce((a,t)=>a+t.amt,0);
  $('#sum').innerHTML=`<span>${i18n.tp('promet.txCount',rows.length)}</span><span class="in">${i18n.t('promet.inflowsV',{v:eur(inn)})}</span><span>${i18n.t('promet.outflowsV',{v:eur(out)})}</span>`;
  $('#qClear').hidden=!state.q;
  renderBanner();
  const ids=new Set(rows.map(t=>t.id));
  [...state.picked].forEach(i=>{if(!ids.has(i))state.picked.delete(i);});
  const cols=shownCols();colKey=cols.map(c=>c.id).join();
  renderInsights(rows);
  if(!rows.length){
    const per=state.period==='custom'?i18n.t('promet.inPeriod',{range:rangeLabel(state.from,state.to)}):'';
    $('#list').innerHTML=`<div class="empty"><i class="ti ti-search" style="font-size:28px" aria-hidden="true"></i><p>${i18n.t('promet.emptyList',{per})}</p><button class="btn" id="reset">${i18n.t('promet.resetFilters')}</button></div>`;
    updatePickUI();return;
  }
  const has={};cols.forEach(c=>has[c.id]=true);
  const x={has,showAcc:state.acc==='all'&&accN()>1};
  const rowHTML=t=>`<tr class="trow ${state.sel===t.id?'selected':''}" tabindex="0" data-id="${t.id}"><td class="c-sel"><input type="checkbox" class="cb" data-pick="${t.id}" ${state.picked.has(t.id)?'checked':''} aria-label="${i18n.t('promet.pickRow',{name:t.t})}"></td>${cols.map(c=>cellHTML(c.id,t,x)).join('')}</tr>`;
  let body='';
  // One flat list, newest first (no day separators); amount sorting when chosen
  if(state.sort)body=[...rows].sort((a,b)=>state.sort==='desc'?Math.abs(b.amt)-Math.abs(a.amt):Math.abs(a.amt)-Math.abs(b.amt)).map(rowHTML).join('');
  else body=[...rows].sort(cmpDesc).map(rowHTML).join('');
  $('#list').innerHTML=`<table class="tbl" aria-label="${i18n.t('promet.tableLabel')}"><colgroup><col style="width:40px">${cols.map(c=>`<col${c.w?` style="width:${c.w}px"`:''}>`).join('')}</colgroup><thead><tr><th scope="col" class="c-sel"><input type="checkbox" id="pickAll" aria-label="${i18n.t('promet.pickAll')}"></th>${cols.map(thHTML).join('')}</tr></thead><tbody>${body}</tbody></table>`;
  if(!theadObs)theadObs=new ResizeObserver(es=>{const h=es[0]&&es[0].target.offsetHeight;if(h)document.documentElement.style.setProperty('--thead-h',h+'px');});
  theadObs.disconnect();const th=$('#list thead');if(th)theadObs.observe(th);
  updatePickUI();
}
// Header height of the current table (--thead-h) keeps rows focused with the arrow keys below the sticky header
export let theadObs=null;
export function updatePickUI(){
  const ids=filtered().map(t=>t.id);
  document.querySelectorAll('.trow').forEach(r=>r.classList.toggle('picked',state.picked.has(+r.dataset.id)));
  const all=$('#pickAll'),k=ids.filter(i=>state.picked.has(i)).length;
  if(all){all.checked=k>0&&k===ids.length;all.indeterminate=k>0&&k<ids.length;}
  const tbl=$('.tbl');if(tbl)tbl.classList.toggle('picking',state.picked.size>0);
  const b=$('#bulk');
  if(!state.picked.size){b.hidden=true;b.innerHTML='';return;}
  const sum=TX.filter(t=>state.picked.has(t.id)&&(t.st==='ok'||t.st==='pend')).reduce((s,t)=>s+t.amt,0);
  const nd=TX.filter(t=>state.picked.has(t.id)&&t.st==='draft').length;
  b.hidden=false;
  b.innerHTML=`<span>${i18n.t('promet.bulkSel',{n:state.picked.size,sum:eur(sum)})}</span><span style="margin-left:auto"></span>${nd?`<button class="btn primary" style="height:30px" id="bulkSign"><i class="ti ti-signature" aria-hidden="true"></i>${i18n.t('promet.bulkSign',{n:nd})}</button>`:''}<button class="btn" style="height:30px" id="bulkXlsx"><i class="ti ti-file-spreadsheet" aria-hidden="true"></i>Excel</button><button class="btn" style="height:30px" id="bulkPdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${i18n.t('promet.bulkPdf')}</button><button class="ghost" style="height:30px" id="clearPick">${i18n.t('promet.clearPick')}</button>`;
}
export function drawColPop(){
  const w=$('#list').clientWidth||1200;
  $('#colPop').innerHTML=COLS.filter(c=>c.opt).map(c=>`<label><input type="checkbox" data-col="${c.id}" ${userOn(c)?'checked':''}>${c.l}${userOn(c)&&w<c.min?`<span class="sub">${i18n.t('promet.colHidden')}</span>`:''}</label>`).join('')+`<div class="sub" style="padding:6px 8px 2px;white-space:normal">${i18n.t('promet.colNote')}</div>`;
}
export function closeColPop(){$('#colPop').classList.remove('open');$('#colBtn').setAttribute('aria-expanded','false');}
export function setQuery(v){state.q=v;$('#q').value=v;renderList();}

/* ---------- Desni panel ---------- */
export function topCp(rows,sign){
  const map={};
  rows.forEach(t=>{
    if(t.st!=='ok'||t.kind==='Interni'||t.kind==='Konverzija'||t.kind==='Oročenje')return;
    if(sign>0?t.amt<=0:t.amt>=0)return;
    const k=t.cp;map[k]=map[k]||{cp:k,sum:0,n:0};map[k].sum+=Math.abs(t.amt);map[k].n++;
  });
  return Object.values(map).sort((a,b)=>b.sum-a.sum).slice(0,3);
}
export function renderInsights(rows){
  const el=$('#insights');if(!el)return;
  rows=rows||filtered();
  const ctx=`${periodText()} · ${state.acc==='all'?i18n.t('promet.insAll'):acc(state.acc).name}${state.type!=='all'?' · '+i18n.t('promet.ins.'+state.type):''}`;
  const block=(title,icon,list,sign)=>{
    const h=`<div class="ins-h"><i class="ti ti-${icon}" aria-hidden="true"></i>${title}</div>`;
    if(!list.length)return h+`<div class="sub" style="padding:4px 0 2px;white-space:normal">${i18n.t(sign>0?'promet.insNoneIn':'promet.insNoneOut')}</div>`;
    const max=list[0].sum;
    return h+list.map(x=>`<button type="button" class="ins-row" data-cpf="${x.cp}" aria-pressed="${state.q===x.cp}" title="${state.q===x.cp?i18n.t('promet.insRemove'):i18n.t('promet.insOnly',{cp:x.cp})}"><span class="ins-top"><span class="ttl" style="font-weight:500">${x.cp}</span><span class="amt ${sign>0?'in':''}">${sign>0?'+':'−'}${nf.format(x.sum)} EUR</span></span><span class="ins-bar"><span style="width:${x.sum/max*100}%;background:${sign>0?'var(--ok)':'var(--text-2)'}"></span></span><span class="sub">${i18n.tp('promet.txCount',x.n)}</span></button>`).join('');
  };
  el.innerHTML=`<h3>${i18n.t('promet.insTitle')}</h3><div class="sub" style="margin:-6px 0 4px;white-space:normal">${ctx}</div>${block(i18n.t('promet.insPayers'),'arrow-down-left',topCp(rows,1),1)}${block(i18n.t('promet.insPayees'),'arrow-up-right',topCp(rows,-1),-1)}`;
}
// Account or period change (promet and Pregled naloga use the same components)
export function filtersChanged(){renderList();document.dispatchEvent(new Event('filterchange'));}
// Order status as one of five icons (Nepotpisan, U obradi, U najavi, Izvršen, Odbijen) in the round .ico
export const TX_ICON={draft:'signature',pend:'clock',sched:'calendar',ok:'check',rej:'x'};
export const txIcon=t=>`<span class="ico st-${t.st}" role="img" aria-label="${ST[t.st][0]}" title="${ST[t.st][0]}"><i class="ti ti-${TX_ICON[t.st]}" aria-hidden="true"></i></span>`;
// Recipient check as a small icon with a tooltip (the full result is in the order details)
export function vopIcon(v){
  if(!v)return '';
  const i=VOP_INFO[v]||['warn','help-circle'];
  return `<span class="li-vop ${i[0]}" role="img" aria-label="${i18n.t('promet.vopAria',{v:vopLabel(v)})}" title="${i18n.t('promet.vopAria',{v:vopLabel(v)})}"><i class="ti ti-${i[1]}" aria-hidden="true"></i></span>`;
}
export function renderAsideDefault(){
  // On Pregled naloga the right column (same #aside) shows a hint when no order is selected
  if(curView==='prometi'){$('#aside').classList.remove('detail');$('#aside').innerHTML=`<div class="card panel"><h3>${i18n.t('promet.asideItemT')}</h3><div class="sub" style="white-space:normal">${i18n.t('promet.asideItemTxt')}</div></div>`;return;}
  if(curView==='sign'){$('#aside').classList.remove('detail');$('#aside').innerHTML=`<div class="card panel"><h3>${i18n.t('promet.asideOrderT')}</h3><div class="sub" style="white-space:normal">${i18n.t('promet.asideSignTxt')}</div></div>`;return;}
  if(curView==='orders'){$('#aside').classList.remove('detail');$('#aside').innerHTML=`<div class="card panel"><h3>${i18n.t('promet.asideOrderT')}</h3><div class="sub" style="white-space:normal">${i18n.t('promet.asideOrdersTxt')}</div></div>`;return;}
  const drafts=TX.filter(t=>t.st==='draft'&&isVisible(t.acc)).sort(cmpDesc);
  const sched=TX.filter(t=>t.st==='sched'&&isVisible(t.acc)).sort((a,b)=>a.d.localeCompare(b.d));
  $('#aside').innerHTML=`<div class="card panel"><h3>${i18n.t('promet.awaitSig')} <span class="badge b-pend">${drafts.length}</span></h3>
    ${drafts.length?drafts.slice(0,3).map(t=>`<div class="li">${txIcon(t)}<span class="li-m li-row"><span class="li-cp">${esc(t.cp)}</span>${vopIcon(t.vop)}</span><span class="r">${nf.format(-t.amt)} EUR</span></div>`).join(''):`<div class="sub">${i18n.t('promet.noDrafts')}</div>`}
    ${drafts.length>3?`<div class="sub" style="padding-top:4px">${i18n.t('promet.andMore',{n:drafts.length-3})}</div>`:''}
    ${drafts.length?`<a href="#/nalozi-za-potpis" class="morelink">${i18n.t('promet.allDrafts')}<i class="ti ti-arrow-right" aria-hidden="true"></i></a>`:''}
    ${drafts.length?`<div class="sub" style="margin-top:8px;white-space:normal">${i18n.t('promet.feeV',{v:money(r2(drafts.reduce((s,t)=>s+(t.fee||0),0)))})}</div><button class="btn primary" style="width:100%;justify-content:center;margin-top:8px" id="signAll"><i class="ti ti-signature" aria-hidden="true"></i>${i18n.t('promet.signAll',{n:drafts.length})}</button>`:''}</div>
  <div class="card panel"><h3>${i18n.t('promet.sched')} <span class="badge b-sched">${sched.length}</span></h3>
    ${sched.slice(0,3).map(t=>`<div class="li">${txIcon(t)}<span class="li-m li-row"><span class="li-cp">${shortDate(t.d)} · ${esc(t.t)}</span></span><span class="r">${nf.format(-t.amt)} EUR</span></div>`).join('')||`<div class="sub">${i18n.t('promet.noSched')}</div>`}
    <a href="#/pregled-naloga?status=u-najavi" class="morelink" id="allScheduled">${i18n.t('promet.allSched')}<i class="ti ti-arrow-right" aria-hidden="true"></i></a></div>
  <div class="card panel" id="insights"></div>`;
  $('#aside').classList.remove('detail');$('#aside').style.top='';
  renderInsights();
}
export function focusTx(id){const row=document.querySelector(`.trow[data-id="${id}"]`);if(row){row.scrollIntoView({block:'center',behavior:scrollBehavior()});row.focus({preventScroll:true});}}


export function openStmt(){
  const [f,t]=periodRange(),accs=stmtAccounts();
  const n=accs.reduce((s,a)=>s+booked(a,f,t).length,0);
  $('#stmtInfo').innerHTML=`<b>${accs.length===1?accs[0].name+' · '+accs[0].iban:i18n.t('promet.nAccounts',{n:accs.length})}</b>`+i18n.t('promet.stmtInfo',{range:rangeLabel(f,t),count:i18n.tp('promet.execTx',n)});
  $('#stmtErr').textContent='';
  openModal('stmtDlg','#stmtForm input[name=fmt]:checked');
}
$('#stmtForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const fmt=$('#stmtForm input[name=fmt]:checked').value,[f,t]=periodRange(),accs=stmtAccounts(),go=$('#stmtGo');
  go.disabled=true;
  try{
    if(fmt==='pdf'){toast(i18n.t('promet.preparingPdf'));await stmtPdf(accs,f,t);}
    else stmtCamt(accs,f,t);
    toast(i18n.t(fmt==='pdf'?'promet.pdfDone':'promet.camtDone'));closeModal('stmtDlg');
  }catch(err){$('#stmtErr').textContent=i18n.t('promet.stmtFail',{msg:err.message});}
  go.disabled=false;
});
$('#stmtCancel').onclick=()=>closeModal('stmtDlg');
$('#actStmt').onclick=openStmt;

export function openExport(){
  const [f,t]=periodRange(),accs=stmtAccounts(),rows=filtered();
  const flt=[state.type!=='all'?i18n.t('promet.flt.'+state.type):'',state.q?i18n.t('promet.fltQ',{q:state.q}):''].filter(Boolean);
  $('#expInfo').innerHTML=`<b>${accs.length===1?accs[0].name+' · '+accs[0].iban:i18n.t('promet.nAccounts',{n:accs.length})}</b>`+i18n.t('promet.expInfo',{range:rangeLabel(f,t),count:i18n.tp('promet.txCount',rows.length),flt:flt.length?i18n.t('promet.fltList',{list:flt.join(', ')}):''});
  $('#expErr').textContent='';
  openModal('expDlg','#expForm input[name=efmt]:checked');
}
$('#expForm').addEventListener('submit',e=>{
  e.preventDefault();
  const fmt=$('#expForm input[name=efmt]:checked').value,[f,t]=periodRange(),accs=stmtAccounts(),rows=filtered();
  try{
    if(fmt==='xlsx')makeXlsx(rows,f,t,accs,`promet_${f}_${t}.xlsx`);
    else makeCsv(rows,`promet_${f}_${t}.csv`);
    toast(i18n.t(fmt==='xlsx'?'promet.xlsxDone':'promet.csvDone'));closeModal('expDlg');
  }catch(err){$('#expErr').textContent=i18n.t('promet.exportFail',{msg:err.message});}
});
$('#expCancel').onclick=()=>closeModal('expDlg');
$('#actExport').onclick=openExport;


/* ---------- Global events ---------- */
document.addEventListener('change',e=>{
  if(e.target.matches('.cb')){const id=+e.target.dataset.pick;e.target.checked?state.picked.add(id):state.picked.delete(id);updatePickUI();announce(i18n.t('promet.pickedAnn',{n:state.picked.size}));}
  else if(e.target.id==='pickAll'){const on=e.target.checked;filtered().forEach(t=>on?state.picked.add(t.id):state.picked.delete(t.id));document.querySelectorAll('.cb').forEach(c=>c.checked=on);updatePickUI();}
  else if(e.target.matches('[data-col]')){colPref[e.target.dataset.col]=e.target.checked;setSetting('cols',Object.assign({},colPref));renderList();drawColPop();const c=$(`[data-col="${e.target.dataset.col}"]`);if(c)c.focus();}
});
document.addEventListener('click',e=>{
  if(e.target.closest('#stmtDlg,#renameDlg,#expDlg,#payDlg,#leaveDlg,#askDlg,#revokeDlg'))return;
  if(e.target.id==='asideBack'){closeDetail();return;}
  if(!e.target.closest('#newWrap'))closeNew();
  const more=e.target.closest('.more');
  if(more){const open=!more.nextElementSibling.classList.contains('open');closeAccMenus();if(open)openAccMenu(more);return;}
  const item=e.target.closest('.acc-menu [data-act]');
  if(item){const id=item.closest('[data-acc]').dataset.acc;closeAccMenus();return accAction(item.dataset.act,id);}
  closeAccMenus();
  if(!e.target.closest('#rangeWrap'))closeRange();
  if(e.target.closest('#rangeWrap'))return;
  if(!e.target.closest('#colWrap'))closeColPop();
  if(e.target.closest('#colBtn')){const p=$('#colPop');if(p.classList.contains('open'))closeColPop();else{drawColPop();p.classList.add('open');$('#colBtn').setAttribute('aria-expanded','true');}return;}
  if(e.target.closest('#colPop'))return;
  const pdf=e.target.closest('[data-pdf]');if(pdf){makeConfirmations([+pdf.dataset.pdf]);return;}
  const ad=e.target.closest('[data-a11ydoc]');if(ad){const t=getTx(+ad.dataset.a11ydoc);if(t)openConfirmationHTML(t);return;}
  const ru=e.target.closest('[data-reuse]');if(ru){openNewPayment(TX.find(t=>t.id===+ru.dataset.reuse));return;}
  if(e.target.closest('#secAll')){toggleAllSecs();return;}
  const sg=e.target.closest('[data-sign]');if(sg){openSignDrafts(TX.filter(t=>t.id===+sg.dataset.sign));return;}
  if(e.target.closest('#signAll')){signAll();return;}
  if(e.target.closest('#bulkSign')){openSignDrafts(TX.filter(t=>state.picked.has(t.id)));return;}
  if(e.target.closest('#bulkPdf')){makeConfirmations([...state.picked]);return;}
  if(e.target.closest('#bulkXlsx')){const l=TX.filter(t=>state.picked.has(t.id)),[f,t]=periodRange();try{makeXlsx(l,f,t,stmtAccounts(),`odabrane_transakcije_${TODAY}.xlsx`);toast(i18n.t('promet.xlsxDone'));}catch(err){toast(err.message);}return;}
  const cpf=e.target.closest('[data-cpf]');
  if(cpf){const v=cpf.dataset.cpf;setQuery(state.q===v?'':v);const b=$(`[data-cpf="${v}"]`);if(b)b.focus();return;}
  if(e.target.closest('#qClear')){setQuery('');$('#q').focus();return;}
  const srt=e.target.closest('[data-sort]');
  if(srt){const k=srt.dataset.sort;state.sort=k==='time'?null:state.sort===null?'desc':state.sort==='desc'?'asc':null;renderList();const b=$(`[data-sort="${k}"]`);if(b)b.focus();return;}
  if(e.target.closest('#clearPick')){state.picked.clear();document.querySelectorAll('.cb').forEach(c=>c.checked=false);updatePickUI();return;}
  if(e.target.closest('#carPrev')){scrollToIdx(curIdx()-perView());return;}
  if(e.target.closest('#carNext')){scrollToIdx(curIdx()+perView());return;}
  if(e.target.closest('#pickWrap'))return;
  const cp=e.target.closest('[data-copy]');
  if(cp)return void copyWithFeedback(cp,cp.dataset.copy,true);
  const cu=e.target.closest('[data-cur]');if(cu){state.cur[cu.closest('[data-acc]').dataset.acc]=cu.dataset.cur;renderAccounts();return;}
  if(e.target.closest('.ibanrow'))return;
  const tr=e.target.closest('.trow');if(tr&&!e.target.closest('input,button'))return select(+tr.dataset.id);
  const sel=e.target.closest('.acc-sel');if(sel)return setAcc(sel.closest('[data-acc]').dataset.acc);
  if(e.target.closest('#reset')){state.type='all';state.q='';state.period='month';$('#q').value='';setSeg('#typeSeg','all');setSeg('#periodSeg','month');updateRangeLbl();return renderList();}
  if(e.target.closest('#closeD'))return closeDetail();
  const tb=e.target.closest('[data-toast]');if(tb)return toast(tb.dataset.toast);
});
document.addEventListener('keydown',e=>{
  const om=openModalId();
  if(om){if(e.key==='Escape'){e.preventDefault();closeModal(om);}return;}
  if(renameId){if(e.key==='Escape')closeRename();return;}
  if(e.key==='Escape'&&$('#newMenu').classList.contains('open')){closeNew();$('#newBtn').focus();return;}
  if(e.key==='Escape'&&$('#rangePop').classList.contains('open')){cancelRange();return;}
  const nm=e.target.closest&&e.target.closest('#newMenu');
  if(nm&&(e.key==='ArrowDown'||e.key==='ArrowUp')){e.preventDefault();const b=[...nm.querySelectorAll('button')],i=b.indexOf(document.activeElement);b[(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length].focus();return;}
  const mm=e.target.closest&&e.target.closest('.acc-menu.open');
  if(mm&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const b=[...mm.querySelectorAll('button')],i=b.indexOf(document.activeElement);b[e.key==='Home'?0:e.key==='End'?b.length-1:(i+(e.key==='ArrowDown'?1:-1)+b.length)%b.length].focus();return;}
  if(mm&&e.key==='Escape'){const t=mm.previousElementSibling;closeAccMenus();t.focus({preventScroll:true});return;}
  if(e.target.id==='track'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){e.preventDefault();scrollToIdx(curIdx()+(e.key==='ArrowRight'?1:-1));return;}
  if(e.target.classList&&e.target.classList.contains('trow')){
    if(e.key==='Enter'){select(+e.target.dataset.id);return;}
    if(e.key===' '){e.preventDefault();const c=e.target.querySelector('.cb');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}));return;}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const rs=[...document.querySelectorAll('.trow')],i=rs.indexOf(e.target),n=rs[i+(e.key==='ArrowDown'?1:-1)];if(n)n.focus();return;}
  }
  const typing=['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)&&e.target.type!=='checkbox'&&e.target.type!=='radio';
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPal();}
  else if(e.key==='Escape'&&$('#overlay').classList.contains('open')){closePal();}
  // Shortcuts / (search transactions) and N (quick payment) work on every screen
  else if(!typing&&e.key==='/'&&!e.ctrlKey&&!e.metaKey){e.preventDefault();if(curView==='prometi')$('#trQ').focus();else goToPromet({focusSearch:true});}
  else if(!typing&&e.key.toLowerCase()==='n'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();depSel()&&document.body.dataset.page==='promet'?openInternal('dep'):openPay();}
  else if(document.body.dataset.page!=='promet')return;
  else if(e.key==='Escape'){closeRail();closePal();closePick();closeColPop();closeAccMenus();$('#menu').classList.remove('open');if(state.sel)closeDetail();}
});
document.querySelectorAll('#typeSeg button').forEach(b=>b.onclick=()=>{state.type=b.dataset.v;setSeg('#typeSeg',state.type);renderList();});
export let qt;$('#q').addEventListener('input',e=>{clearTimeout(qt);qt=setTimeout(()=>{state.q=e.target.value;renderList();},150);});
