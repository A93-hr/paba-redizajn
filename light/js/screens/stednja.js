/* Light copy of ../js/screens/stednja.js in the advanced version (same flow and data; links to advanced-only screens go through ./veze.js). */
/* Štednja (route #/stednja): own savings and savings with an authorisation (read-only), filter Sve/Aktivne/Dospjele/Zatvorene,
   total of active savings by currency, details in the right column (drawer below 1280 px) with documents and history.
   "Zatraži prijevremeno zatvaranje" opens Zahtjevi with the type zatvaranje-depozita and the contract number in the message. */
import {acc,getRequestTypes,getSaving,getSavings,state,subscribe} from '../core/store.js';
import {SAV_KIND,SAV_STATUS,accruedToday,eksOf,interestTo,maturityOf,onMaturityLabel,productOf,rateTypeLabel,rentFreqLabel,rentPayout,savTypeLabel} from '../core/stednja.js';
import {t,tp} from '../core/i18n.js';
import {$,ccyAmt,pctTxt} from '../core/util.js';
import {dHR,dl,ownerOf} from '../lib/docs.js';
import {savDocs} from '../lib/stednja-pdf.js';
import {curView} from '../router.js';
import {sideDrawer} from '../ui/ladica.js';
import {rowMenu} from '../ui/rowmenu.js';
import {announce,esc,openModalId} from '../ui/common.js';
export const SAV_HASH='#/stednja';
const sv={filter:'all',sel:null};
const ownerSav=()=>getSavings().filter(s=>s.owner===state.subj);
const byFilter=s=>sv.filter==='all'||s.status===sv.filter;
const accLabel=id=>{const a=id&&acc(id);return a?`${a.name} · ${a.iban}`:'';};
// Contract data for the PDF documents (also used by the opening flow)
export function savDocData(s){
  const p=productOf(s.product)||{},a=acc(s.debitAcc),O=ownerOf(a||{owner:s.owner}),maturity=maturityOf(s),eks=eksOf(s.rate,s.term,s.kind,s.rentFreq);
  return{no:s.no,signedAt:s.signedAt||(s.no?s.open+' 09:00:00':''),open:s.open,maturity,ownerName:s.holder||O.name,ownerAddr:`${O.street} ${O.no}, ${O.zip} ${O.city}`,productName:p.name||s.product,
    kind:s.kind,kindLabel:SAV_KIND[s.kind],type:s.type,amount:s.amount,ccy:s.ccy,term:s.term,rate:s.rate,rateType:s.rateType,eks,interest:interestTo(s.amount,s.rate,s.term),
    rentFreq:s.rentFreq,rentPay:s.kind==='renta'?rentPayout(s.amount,s.rate,s.rentFreq):0,onMaturityLabel:onMaturityLabel(s.onMaturity),
    debitIban:a?a.iban:'',payoutIban:(acc(s.payoutAcc)||{}).iban||'',rateTable:Object.entries((p.rates||{})[s.ccy]||{}).map(([m,r])=>[m,r])};
}
// Downloads one of the three documents; returns false if jsPDF is unavailable
export async function downloadSavDoc(d,id){
  const doc=savDocs(d).find(x=>x.id===id);if(!doc||!window.jspdf)return false;
  const pdf=await doc.build();dl(pdf.output('blob'),doc.file);return true;
}
const totals=l=>{const sum={};l.filter(s=>s.status==='active').forEach(s=>{sum[s.ccy]=(sum[s.ccy]||0)+s.amount;});return Object.entries(sum).map(([c,v])=>ccyAmt(v,c)).join(' · ')||ccyAmt(0,'EUR');};

function table(l,own){
  return `<table class="stmt-table sav-table" aria-label="${own?t('sav.mine'):t('sav.auth')}"><thead><tr><th scope="col">${t('sav.contractNo')}</th><th scope="col">${t('sav.product')}</th><th scope="col" class="c-kind">${t('sav.kind')}</th><th scope="col">${t('common.status')}</th><th scope="col" class="c-open">${t('sav.opened')}</th><th scope="col">${t('sav.maturity')}</th><th scope="col" class="r c-rate">${t('sav.rate')}</th><th scope="col" class="r">${t('sav.balance')}</th>${own?`<th scope="col" class="c-act"><span class="vh">${t('sav.actions')}</span></th>`:''}</tr></thead><tbody>${l.map(s=>{
    const p=productOf(s.product)||{},st=SAV_STATUS[s.status];
    return `<tr class="st-row${sv.sel===s.id?' selected':''}" data-sav="${s.id}" tabindex="0" aria-label="${esc(s.no)}, ${esc(p.name||'')}, ${st[0]}">
      <td class="mono">${esc(s.no)}</td><td class="tp-wrap">${esc(p.name||s.product)}${s.holder?`<div class="sub">${esc(s.holder)}</div>`:''}</td><td class="c-kind">${SAV_KIND[s.kind]}</td>
      <td><span class="badge ${st[1]}">${st[0]}</span></td><td class="c-open">${dHR(s.open)}.</td><td>${dHR(maturityOf(s))}.</td><td class="r c-rate">${pctTxt(s.rate)}</td><td class="r"><b>${ccyAmt(s.status==='closed'?0:s.amount,s.ccy)}</b></td>
      ${own?`<td class="c-act"><button type="button" class="ghost ia" data-savmenu="${s.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${t('sav.actions')}: ${esc(s.no)}" title="${t('sav.actions')}"><i class="ti ti-dots" aria-hidden="true"></i></button></td>`:''}</tr>`;}).join('')}</tbody></table>`;
}
function render(){
  menu.close();
  const mine=ownerSav().filter(s=>!s.auth),auth=ownerSav().filter(s=>s.auth);
  $('#savTotal').textContent=t('sav.totalActive',{sum:totals(mine)});
  const lm=mine.filter(byFilter),la=auth.filter(byFilter);
  $('#savMineSum').textContent=t('sav.active',{sum:totals(mine)});
  $('#savMine').innerHTML=!mine.length?`<div class="stmt-empty sav-empty"><p>${t('sav.noneOpen')}</p><a class="btn primary" href="#/stednja/nova"><i class="ti ti-plus" aria-hidden="true"></i>${t('sav.newBtn')}</a></div>`
    :lm.length?table(lm,true):`<div class="stmt-empty">${t('sav.noneFilter')}</div>`;
  $('#savAuthCard').hidden=!auth.length;
  $('#savAuthSum').textContent=auth.length?t('sav.active',{sum:totals(auth)}):'';
  $('#savAuth').innerHTML=la.length?table(la,false):`<div class="stmt-empty">${t('sav.noneFilter')}</div>`;
  renderAside();
}

/* ---- Details (right column, drawer below 1280 px) ---- */
const drawer=sideDrawer($('#savAside'),$('#savAsideBack'));
const kvRows=rows=>`<dl class="kv kv-sec">${rows.filter(r=>r[1]!==null).map(([k,v])=>`<dt>${k}</dt><dd>${v||'<span class="muted">—</span>'}</dd>`).join('')}</dl>`;
function renderAside(){
  const as=$('#savAside'),s=sv.sel?getSaving(sv.sel):null;
  if(!s||s.owner!==state.subj){
    sv.sel=null;as.classList.remove('detail','open');
    const n=ownerSav().filter(x=>!x.auth&&x.status==='active').length;
    as.innerHTML=`<div class="card panel"><h3>${t('sav.title')}</h3><p class="sav-side-p">${n?tp('sav.haveActive',n):t('sav.noneActive')}</p>
      <dl class="kv kv-sec"><dt><span data-term="EKS">${t('sav.eks')}</span></dt><dd>${t('sav.eksDef')}</dd><dt>${t('sav.renta')}</dt><dd>${t('sav.rentaDef')}</dd></dl>
      <a class="btn primary" href="#/stednja/nova"><i class="ti ti-plus" aria-hidden="true"></i>${t('sav.newBtn')}</a></div>`;
    drawer.sync();return;
  }
  const p=productOf(s.product)||{},st=SAV_STATUS[s.status],eks=eksOf(s.rate,s.term,s.kind,s.rentFreq),own=!s.auth;
  const audit=s.audit||[{u:'MARKO HORVAT',a:'UNOS',ts:`${s.open} 09:00:12`},{u:'MARKO HORVAT',a:'POTPIS',ts:`${s.open} 09:01:40`}];
  as.classList.add('detail');
  as.innerHTML=`<div class="card panel">
    <h3 class="dhead"><span>${t('sav.headNo',{no:esc(s.no)})}</span><button type="button" class="ghost" id="savCloseD" aria-label="${t('sav.closeD')}"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="detail-amt">${ccyAmt(s.status==='closed'?0:s.amount,s.ccy)}</div>
    <div class="dbadges"><span class="badge ${st[1]}">${st[0]}</span><span class="badge b-neu">${SAV_KIND[s.kind]}</span>${s.auth?`<span class="badge b-neu">${t('sav.authBadge')}</span>`:''}</div>
    ${kvRows([[t('sav.contractNo'),`<span class="mono">${esc(s.no)}</span>`],[t('sav.product'),esc(p.name||s.product)],[t('sav.kind'),`${SAV_KIND[s.kind]} · ${esc(savTypeLabel(s.type))}`],s.holder?[t('sav.holder'),esc(s.holder)]:[0,null],
      [t('sav.amountCcy'),ccyAmt(s.amount,s.ccy)],[t('sav.term'),t('sav.months',{n:s.term})],[t('sav.opened'),dHR(s.open)+'.'],[t('sav.maturity'),dHR(maturityOf(s))+'.'],s.closed?[t('sav.closed'),dHR(s.closed)+'.']:[0,null],
      [t('sav.rate'),t('sav.ratePa',{rate:pctTxt(s.rate),type:rateTypeLabel(s.rateType)})],[t('sav.eks'),pctTxt(eks)],[t('sav.accrued'),`${ccyAmt(accruedToday(s),s.ccy)} <span class="sub">${s.status==='active'?t('sav.infoToday'):t('sav.infoMaturity')}</span>`],
      [t('sav.onMaturity'),esc(onMaturityLabel(s.onMaturity))],s.kind==='renta'?[t('sav.rentPay'),t('sav.perPayout',{freq:esc(rentFreqLabel(s.rentFreq)),amt:ccyAmt(rentPayout(s.amount,s.rate,s.rentFreq),s.ccy)})]:[0,null],
      own?[t('sav.debitAcc'),esc(accLabel(s.debitAcc))]:[0,null],own?[t('sav.payoutAcc'),esc(accLabel(s.payoutAcc))]:[0,null]])}
    ${own&&s.status==='active'?`<div class="dactions"><button type="button" class="btn" data-savclose="${s.id}"><i class="ti ti-message-2" aria-hidden="true"></i>${t('sav.earlyClose')}</button></div>`:''}
    ${own?`<div class="pv-head sub">${t('sav.docs')}</div><ul class="sav-docs">${savDocs(savDocData(s)).map(d=>`<li><span><b>${esc(d.title)}</b><span class="sub">${esc(d.desc)}</span></span><button type="button" class="btn" data-savdoc="${d.id}" data-sid="${s.id}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${t('common.download')}</button></li>`).join('')}</ul>`:''}
    <div class="pv-head sub">${t('sav.history')}</div>
    <table class="audit" aria-label="${t('sav.historyAria')}"><thead><tr><th scope="col">${t('sav.colUser')}</th><th scope="col">${t('sav.colAction')}</th><th scope="col">${t('sav.colTime')}</th></tr></thead><tbody>${audit.map(x=>`<tr><td>${esc(x.u)}</td><td>${esc(x.a)}</td><td>${dHR(x.ts.slice(0,10))}. ${x.ts.slice(11,16)}</td></tr>`).join('')}</tbody></table>
  </div>`;
  drawer.sync();
}
function openSav(id,focusPanel){
  sv.sel=id;render();
  if(drawer.active){$('#savAside').classList.add('open');drawer.sync();if(focusPanel)$('#savCloseD').focus();}
}
function closeSav(){const id=sv.sel;sv.sel=null;$('#savAside').classList.remove('open');render();const r=document.querySelector(`[data-sav="${id}"]`);if(r)r.focus({preventScroll:true});}
// Early closing: Zahtjevi with the closing request type (if it exists and is active) and the contract number in the message
export function requestEarlyClose(id){
  const s=getSaving(id);if(!s)return;
  const rt=getRequestTypes().find(x=>x.id==='zatvaranje-depozita'&&x.active);
  location.hash=rt?`#/zahtjevi?vrsta=${rt.id}&poruka=${encodeURIComponent(t('sav.earlyCloseMsg',{no:s.no}))}`:'#/zahtjevi?fokus=vrsta';
}

/* ---- Row menu ⋯ ---- */
const menu=rowMenu($('#savRowMenu'),{isActive:()=>curView==='sav',
  render:id=>{const s=getSaving(id);if(!s)return '';
    return `<button type="button" role="menuitem" data-m="detail"><i class="ti ti-list-details" aria-hidden="true"></i>${t('common.details')}</button><button type="button" role="menuitem" data-m="doc"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${t('sav.dlContract')}</button>${s.status==='active'?`<button type="button" role="menuitem" data-m="close"><i class="ti ti-message-2" aria-hidden="true"></i>${t('sav.earlyClose')}</button>`:''}`;},
  onAct:async(a,id)=>{
    if(a==='detail')openSav(id,true);
    else if(a==='doc'){const ok=await downloadSavDoc(savDocData(getSaving(id)),'ugovor');announce(ok?t('sav.contractDl'):t('sav.noPdf'));}
    else requestEarlyClose(id);
  }});

/* ---- Events ---- */
$('#savFilter').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;sv.filter=b.dataset.v;document.querySelectorAll('#savFilter [data-v]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render();});
['#savMine','#savAuth'].forEach(sel=>{
  $(sel).addEventListener('click',e=>{
    const mb=e.target.closest('[data-savmenu]');if(mb){e.stopPropagation();menu.toggle(mb,+mb.dataset.savmenu);return;}
    const r=e.target.closest('[data-sav]');if(r&&!e.target.closest('a,button'))openSav(+r.dataset.sav,true);
  });
  $(sel).addEventListener('keydown',e=>{const r=e.target.closest('[data-sav]');if(r&&e.target===r&&e.key==='Enter'){e.preventDefault();openSav(+r.dataset.sav,true);}});
});
$('#savAside').addEventListener('click',async e=>{
  if(e.target.closest('#savCloseD'))return closeSav();
  const c=e.target.closest('[data-savclose]');if(c)return requestEarlyClose(+c.dataset.savclose);
  const d=e.target.closest('[data-savdoc]');
  if(d){const ok=await downloadSavDoc(savDocData(getSaving(+d.dataset.sid)),d.dataset.savdoc);announce(ok?t('sav.docDl'):t('sav.noPdf'));}
});
$('#savAsideBack').addEventListener('click',closeSav);
document.addEventListener('keydown',e=>{if(curView==='sav'&&e.key==='Escape'&&sv.sel&&!openModalId())closeSav();});
subscribe(ev=>{if(curView==='sav'&&['savings','external','reset'].includes(ev.type))render();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{sv.sel=null;if(curView==='sav')render();},0));
// Route #/stednja (called by router.js); ?ugovor=<id> opens the saving's details
export function showSavings(){
  const id=+new URLSearchParams(location.hash.split('?')[1]||'').get('ugovor');
  if(id){history.replaceState(null,'',SAV_HASH);sv.filter='all';document.querySelectorAll('#savFilter [data-v]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v==='all')));}
  render();
  if(id&&getSaving(id))openSav(id,false);
}
