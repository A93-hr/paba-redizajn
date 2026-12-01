/* ---------- Detalji transakcije ---------- */
import {KNOWN,vopLabel,xLabel} from '../core/nalog.js';
import {PURPOSE,ST,channelLabel,entryOf,kindLabel,stCode} from '../core/seed.js';
import {TX,acc,getSetting,setSetting,state} from '../core/store.js';
import {fmtCcy} from '../core/tecaj.js';
import {$,eur,fromIso,money,r2} from '../core/util.js';
import {addrOf,bankOf,ctryName,dHR,parties,townOf,txNo} from '../lib/docs.js';
import {vopCls} from './brzo-placanje.js';
import {renderAsideDefault,renderList} from './promet.js';
import {esc} from '../ui/common.js';
// Namespace import: t is the transaction variable throughout this module
import * as i18n from '../core/i18n.js';
export const VOP_INFO={'Potpuno podudaranje':['ok','circle-check',i18n.t('detail.vopTxt.match')],'Djelomično podudaranje':['warn','alert-circle',i18n.t('detail.vopTxt.close')],'Ne podudara se':['bad','alert-triangle',i18n.t('detail.vopTxt.noMatch')],'Provjera nije dostupna':['warn','help-circle',i18n.t('detail.vopTxt.na')]};
const L=k=>i18n.t('detail.'+k);
export const DSEC_KEYS=['payer','payee','amount','vop','exec','audit'];
export const NO_REUSE=['Naknada','Kamata','Konverzija','Interni','Kartica','Oročenje'];
export const canReuse=t=>t.amt<0&&!!t.iban&&!NO_REUSE.includes(t.kind)&&!/vlastiti/.test(t.cp);
export let openSecs=new Set();
openSecs=new Set(getSetting('detailSecs',[]));
export const saveSecs=()=>setSetting('detailSecs',[...openSecs]);
export const dash='<span class="muted">—</span>';
export const kvSec=rows=>`<dl class="kv kv-sec">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v===null||v===undefined||v===''?dash:v}</dd>`).join('')}</dl>`;
export const fmtTs=ts=>`${dHR(ts.slice(0,10))}. ${ts.slice(11)}`;
export const purposeTxt=c=>c?(PURPOSE[c]?`${c} · ${PURPOSE[c]}`:c):null;
export const partyTxt=p=>p&&(p.name||p.id)?esc([p.name,p.id].filter(Boolean).join(' · ')):null;
export function detailSections(t){
  const {payer,payee}=parties(t),bk=bankOf(payee.iban),out=t.amt<0,fx=!!t.orig;
  const ctry=c=>c?`${ctryName(c)} (${c})`:null;
  const secs=[];
  secs.push({k:'payer',title:L('payer'),hint:payer.name,body:kvSec([[L('ibanAcc'),payer.iban],[L('name'),payer.name],[L('address'),addrOf(payer)],[L('postTown'),townOf(payer)],[L('county'),payer.county],[L('country'),ctry(payer.ctry)],[L('debtRef'),t.debtRef],[L('ultPayer'),partyTxt(t.ultPayer)]])});
  secs.push({k:'payee',title:L('payee'),hint:payee.name,body:kvSec([[L('ibanAcc'),payee.iban],[L('name'),payee.name],[L('address'),addrOf(payee)],[L('town'),townOf(payee)],[L('country'),ctry(payee.ctry)],['SWIFT/BIC',t.bic||bk.bic],[L('payeeBank'),t.bank||bk.name],[L('credRef'),t.ref],[L('ultPayee'),partyTxt(t.ultPayee)]])});
  const cover=out?money(r2(-t.amt+(t.fee||0))):null,cv=t.conv;
  // Executed currency conversion: sold and bought amounts, applied rates, EUR equivalent and the rate list
  if(cv)secs.push({k:'amount',title:L('amtFx'),hint:`${fmtCcy(cv.sold,cv.from)} → ${fmtCcy(cv.bought,cv.to)}`,body:kvSec([[L('sold'),fmtCcy(cv.sold,cv.from)],[L('bought'),fmtCcy(cv.bought,cv.to)],
    [L('appliedRate'),(cv.rates||[]).map(esc).join('<br>')],[L('equiv'),money(cv.eur)],[L('fee'),money(0)],[L('rateList'),cv.list]])});
  else secs.push({k:'amount',title:L('amtCover'),hint:cover?i18n.t('detail.coverHint',{v:cover}):money(Math.abs(t.amt)),body:kvSec([[L('orderAmt'),money(Math.abs(t.amt))]].concat(fx?[[L('origAmt'),t.orig.replace('+','')]]:[],[[L('rate'),t.fx],[L('fee'),t.fee!=null?money(t.fee):null],[L('orderCover'),cover]]))
    +(t.st!=='ok'||fx?`<p class="dnote">${L('coverNote')}</p>`:'')});
  if(t.vop){
    const vi=VOP_INFO[t.vop]||['warn','help-circle',''];
    const raw=(t.iban||'').replace(/\s/g,''),known=(KNOWN.find(([,i])=>i.replace(/\s/g,'')===raw)||[])[0];
    secs.push({k:'vop',title:L('vopTitle'),hint:vopLabel(t.vop),body:`<div class="vopres ${vi[0]}"><i class="ti ti-${vi[1]}" aria-hidden="true"></i><div><b>${vopLabel(t.vop)}</b><div>${vi[2]}</div>${t.vop==='Djelomično podudaranje'&&known?`<div>${i18n.t('detail.nameOnAcc',{name:esc(known)})}</div>`:''}</div></div><p class="dnote">${L('vopNote')}</p>`});
  }
  const un=entryOf(t);
  secs.push({k:'exec',title:L('exec'),hint:`${ST[t.st][0]}${stCode(t.st)}`,body:kvSec([
    [L('orderStatus'),`${ST[t.st][0]}${stCode(t.st)}`],[L('orderNo'),txNo(t)],[L('entryDate'),un?fmtTs(un.ts):null],
    [L('valueDate'),t.st==='draft'?null:dHR(t.vd||t.d)+'.'],[L('bookDate'),t.st==='ok'?`${dHR(t.d)}. ${t.tm}`:null],
    [L('execMode'),t.exec],[L('channel'),channelLabel(t)||null],[L('costOpt'),t.costOpt],[L('purposeCode'),purposeTxt(t.purpose)],[L('purposeCat'),purposeTxt(t.purposeCat)]
  ].concat((t.extra||[]).map(x=>[esc(xLabel(x.type)),esc(x.value)]),[[L('jobRef'),null]],t.st==='rej'?[[L('rejReason'),t.why]]:[]))});
  const au=t.audit||[];
  secs.push({k:'audit',title:L('audit'),hint:au.length?i18n.tp('detail.actions',au.length):'',body:au.length
    ?`<table class="audit" aria-label="${L('audit')}"><thead><tr><th scope="col">${L('user')}</th><th scope="col">${L('action')}</th><th scope="col">${L('actionTime')}</th></tr></thead><tbody>${au.map(x=>`<tr><td>${esc(x.u)}</td><td>${x.a}${x.file?`<div class="sub" style="white-space:normal">${esc(x.file)}</div>`:''}</td><td>${fmtTs(x.ts)}</td></tr>`).join('')}</tbody></table>`
    :`<div class="sub" style="white-space:normal">${L(t.amt>0?'auditInflow':t.kind==='Kartica'?'auditCard':'auditBank')}</div>`});
  return secs;
}
export function renderDetail(t){
  const a=acc(t.acc),dt=new Intl.DateTimeFormat(i18n.LOCALE,{dateStyle:'long'});
  const vi=t.vop&&VOP_INFO[t.vop];
  const secs=detailSections(t);
  $('#aside').innerHTML=`<div class="card panel">
    <h3 class="dhead"><span>${L('title')}</span><button class="ghost" id="closeD" aria-label="${L('closeAria')}"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="detail-amt" style="color:${t.amt>0&&t.st==='ok'?'var(--ok)':'inherit'}">${eur(t.amt)}</div>${t.orig?`<div class="sub">${t.orig}</div>`:''}
    <div class="dbadges"><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span><span class="badge b-neu">${esc(kindLabel(t.kind))}</span>${t.vop?`<span class="badge ${vopCls(t.vop)} vopchip" title="${L('vopTitle')}"><i class="ti ti-${vi?vi[1]:'help-circle'}" aria-hidden="true"></i>${i18n.t('detail.vopChip',{v:vopLabel(t.vop)})}</span>`:''}</div>
    ${t.why?`<div class="banner" style="background:var(--danger-bg);color:var(--danger);margin:12px 0 0"><i class="ti ti-alert-triangle" aria-hidden="true"></i>${t.why}</div>`:''}
    <dl class="kv">
      <dt>${L('ref')}</dt><dd>${txNo(t)}</dd>
      <dt>${i18n.t('common.description')}</dt><dd>${esc(t.desc||t.t)}${t.sub?'<br><span class="sub">'+t.sub+'</span>':''}</dd>
      <dt>${L(t.amt>0?'payer':'payee')}</dt><dd>${esc(t.cp)}${t.iban?'<br><span class="sub">'+t.iban+'</span>':''}</dd>
      ${t.st==='sched'?`<dt>${L('execDate')}</dt><dd>${dt.format(fromIso(t.d))}</dd>`:`<dt>${L('bookDate')}</dt><dd>${t.st==='ok'?dt.format(fromIso(t.d))+', '+t.tm:'—'}</dd><dt>${L('valueDate')}</dt><dd>${t.st==='draft'?'—':dt.format(fromIso(t.vd||t.d))}</dd>`}
      <dt>${i18n.t('common.account')}</dt><dd>${a.name}<br><span class="sub">${a.iban}</span></dd>
      ${t.balAfter!=null?`<dt>${L('balAfter')}</dt><dd>${money(t.balAfter)}</dd>`:''}
    </dl>
    <div class="dactions">
      ${t.st==='draft'?`<button class="btn primary" data-sign="${t.id}"><i class="ti ti-signature" aria-hidden="true"></i>${i18n.t('common.sign')}</button>`:''}
      ${canReuse(t)?`<button class="btn" data-reuse="${t.id}"><i class="ti ti-copy" aria-hidden="true"></i>${i18n.t('promet.newFromExisting')}</button>`:''}
      <button class="btn" data-pdf="${t.id}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${L('confirmation')}</button>
      <button class="btn" data-a11ydoc="${t.id}"><i class="ti ti-accessible" aria-hidden="true"></i>${L('accessible')}</button>
      <button class="btn btn-report" data-toast="${L('reportToast')}" aria-label="${L('report')}" title="${L('report')}"><i class="ti ti-message-report" aria-hidden="true"></i><span class="lbl-r">${L('reportShort')}</span></button>
    </div>
    <div class="dsec-head"><span class="sub">${L('allData')}</span><button type="button" class="linkbtn" id="secAll"></button></div>
    <div class="dsecs">${secs.map(s=>`<details class="dsec" data-sec="${s.k}"${openSecs.has(s.k)?' open':''}><summary><span>${s.title}</span>${s.hint?`<span class="hint">${esc(s.hint)}</span>`:''}<i class="ti ti-chevron-down" aria-hidden="true"></i></summary><div class="dsec-body">${s.body}</div></details>`).join('')}</div>
  </div>`;
  $('#aside').classList.add('open','detail');
  if(lastDetail!==t.id){$('#aside').scrollTop=0;lastDetail=t.id;}
  syncSecAll();fitSticky();syncDrawer();
}
export let lastDetail=null;
// Drawer (up to 1280 px, panel not pinned): backdrop, page scroll locked
export const drawerMq=matchMedia('(max-width:1280px)');
export const drawerMode=()=>drawerMq.matches&&document.body.dataset.aside!=='pin';
export function syncDrawer(){
  const on=drawerMode()&&$('#aside').classList.contains('open');
  document.documentElement.classList.toggle('drawer-lock',on);
  $('#asideBack').hidden=!on;
}
drawerMq.addEventListener('change',syncDrawer);
export function closeDetail(){
  const id=state.sel;select(null);
  const r=id&&document.querySelector(`.trow[data-id="${id}"]`);if(r)r.focus({preventScroll:true});
}
export function syncSecAll(){
  const b=$('#secAll');if(!b)return;
  const ds=[...document.querySelectorAll('#aside details.dsec')],all=ds.length&&ds.every(d=>d.open);
  b.textContent=L(all?'collapseAll':'expandAll');b.setAttribute('aria-expanded',!!all);
}
// Sticky without its own scroll: if the panel is taller than the window, it sticks by its bottom edge
export function fitSticky(){
  const a=$('#aside');a.style.top='';
  if(!a.classList.contains('detail')||getComputedStyle(a).position!=='sticky')return;
  const h=a.offsetHeight,room=innerHeight-16;
  if(h+76>room)a.style.top=Math.min(76,room-h)+'px';
}
$('#aside').addEventListener('toggle',e=>{
  const d=e.target;if(!d.matches||!d.matches('details.dsec'))return;
  d.open?openSecs.add(d.dataset.sec):openSecs.delete(d.dataset.sec);
  saveSecs();syncSecAll();fitSticky();
},true);
window.addEventListener('resize',fitSticky);
export function toggleAllSecs(){
  const ds=[...document.querySelectorAll('#aside details.dsec')],open=!ds.every(d=>d.open);
  openSecs=new Set(open?DSEC_KEYS:[]);saveSecs();
  ds.forEach(d=>d.open=open);
}
export function select(id){
  const had=document.activeElement&&document.activeElement.classList.contains('trow');
  state.sel=id;
  const t=TX.find(x=>x.id===id);
  if(t)renderDetail(t);else{renderAsideDefault();$('#aside').classList.remove('open');lastDetail=null;}
  syncDrawer();
  renderList();
  if(had&&id){const r=document.querySelector(`.trow[data-id="${id}"]`);if(r)r.focus({preventScroll:true});}
  // Pregled naloga uses the same panel (marks the selected row)
  document.dispatchEvent(new Event('selchange'));
}
