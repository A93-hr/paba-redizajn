/* Light transaction details: one drawer (a modal docked right, full screen on phones) on every screen. The same data as the
   advanced details panel (summary, payer, payee, amount and coverage, payee check, execution, order history), but the sections
   are plain headings one under the other (no accordion, nothing pinned). Escape, × or a backdrop click closes it and focus
   returns to the row that opened it. */
import {KNOWN,vopLabel,xLabel} from '../core/nalog.js';
import {PURPOSE,ST,channelLabel,entryOf,kindLabel,stCode} from '../core/seed.js';
import {acc,getTx,subscribe} from '../core/store.js';
import {fmtCcy} from '../core/tecaj.js';
import {$,eur,fromIso,money,r2} from '../core/util.js';
import {makeConfirmations,addrOf,bankOf,ctryName,dHR,parties,townOf,txNo} from '../lib/docs.js';
import {openConfirmationHTML} from '../lib/docs-html.js';
import {esc,openModal,registerModal,closeModal,onModalClose} from '../ui/common.js';
// Namespace import: t is the transaction variable throughout this module
import * as i18n from '../core/i18n.js';
const L=k=>i18n.t('detail.'+k);
export const VOP_INFO={'Potpuno podudaranje':['ok','circle-check',L('vopTxt.match')],'Djelomično podudaranje':['warn','alert-circle',L('vopTxt.close')],'Ne podudara se':['bad','alert-triangle',L('vopTxt.noMatch')],'Provjera nije dostupna':['warn','help-circle',L('vopTxt.na')]};
export const vopCls=tag=>tag==='Potpuno podudaranje'?'b-ok':tag==='Ne podudara se'?'b-rej':'b-pend';
export const NO_REUSE=['Naknada','Kamata','Konverzija','Interni','Kartica','Oročenje'];
export const canReuse=t=>t.amt<0&&!!t.iban&&!NO_REUSE.includes(t.kind)&&!/vlastiti/.test(t.cp);
export const dash='<span class="muted">—</span>';
const kv=rows=>`<dl class="kv kv-sec">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v===null||v===undefined||v===''?dash:v}</dd>`).join('')}</dl>`;
const fmtTs=ts=>`${dHR(ts.slice(0,10))}. ${ts.slice(11)}`;
const purposeTxt=c=>c?(PURPOSE[c]?`${c} · ${PURPOSE[c]}`:c):null;
const partyTxt=p=>p&&(p.name||p.id)?esc([p.name,p.id].filter(Boolean).join(' · ')):null;
// Actions added by later parts of Light (sign a draft, new payment from an existing one)
const extra={sign:null,reuse:null};
export function setDetailAction(k,fn){extra[k]=fn;}

function sections(t){
  const {payer,payee}=parties(t),bk=bankOf(payee.iban),out=t.amt<0,fx=!!t.orig,cv=t.conv;
  const ctry=c=>c?`${ctryName(c)} (${c})`:null,s=[];
  s.push([L('payer'),kv([[L('ibanAcc'),payer.iban],[L('name'),payer.name],[L('address'),addrOf(payer)],[L('postTown'),townOf(payer)],[L('county'),payer.county],[L('country'),ctry(payer.ctry)],[L('debtRef'),t.debtRef],[L('ultPayer'),partyTxt(t.ultPayer)]])]);
  s.push([L('payee'),kv([[L('ibanAcc'),payee.iban],[L('name'),payee.name],[L('address'),addrOf(payee)],[L('town'),townOf(payee)],[L('country'),ctry(payee.ctry)],['SWIFT/BIC',t.bic||bk.bic],[L('payeeBank'),t.bank||bk.name],[L('credRef'),t.ref],[L('ultPayee'),partyTxt(t.ultPayee)]])]);
  const cover=out?money(r2(-t.amt+(t.fee||0))):null;
  if(cv)s.push([L('amtFx'),kv([[L('sold'),fmtCcy(cv.sold,cv.from)],[L('bought'),fmtCcy(cv.bought,cv.to)],[L('appliedRate'),(cv.rates||[]).map(esc).join('<br>')],[L('equiv'),money(cv.eur)],[L('fee'),money(0)],[L('rateList'),cv.list]])]);
  else s.push([L('amtCover'),kv([[L('orderAmt'),money(Math.abs(t.amt))]].concat(fx?[[L('origAmt'),t.orig.replace('+','')]]:[],[[L('rate'),t.fx],[L('fee'),t.fee!=null?money(t.fee):null],[L('orderCover'),cover]]))+(t.st!=='ok'||fx?`<p class="dnote">${L('coverNote')}</p>`:'')]);
  if(t.vop){
    const vi=VOP_INFO[t.vop]||['warn','help-circle',''],raw=(t.iban||'').replace(/\s/g,''),known=(KNOWN.find(([,i])=>i.replace(/\s/g,'')===raw)||[])[0];
    s.push([L('vopTitle'),`<div class="vopres ${vi[0]}"><i class="ti ti-${vi[1]}" aria-hidden="true"></i><div><b>${vopLabel(t.vop)}</b><div>${vi[2]}</div>${t.vop==='Djelomično podudaranje'&&known?`<div>${i18n.t('detail.nameOnAcc',{name:esc(known)})}</div>`:''}</div></div><p class="dnote">${L('vopNote')}</p>`]);
  }
  const un=entryOf(t);
  s.push([L('exec'),kv([[L('orderStatus'),`${ST[t.st][0]}${stCode(t.st)}`],[L('orderNo'),txNo(t)],[L('entryDate'),un?fmtTs(un.ts):null],
    [L('valueDate'),t.st==='draft'?null:dHR(t.vd||t.d)+'.'],[L('bookDate'),t.st==='ok'?`${dHR(t.d)}. ${t.tm}`:null],[L('execMode'),t.exec],[L('channel'),channelLabel(t)||null],
    [L('costOpt'),t.costOpt],[L('purposeCode'),purposeTxt(t.purpose)],[L('purposeCat'),purposeTxt(t.purposeCat)]]
    .concat((t.extra||[]).map(x=>[esc(xLabel(x.type)),esc(x.value)]),t.st==='rej'?[[L('rejReason'),t.why]]:[]))]);
  const au=t.audit||[];
  s.push([L('audit'),au.length?`<table class="audit"><caption class="vh">${L('audit')}</caption><thead><tr><th scope="col">${L('user')}</th><th scope="col">${L('action')}</th><th scope="col">${L('actionTime')}</th></tr></thead><tbody>${au.map(x=>`<tr><td>${esc(x.u)}</td><td>${x.a}${x.file?`<div class="sub l-wrap">${esc(x.file)}</div>`:''}</td><td>${fmtTs(x.ts)}</td></tr>`).join('')}</tbody></table>`
    :`<p class="sub l-wrap">${L(t.amt>0?'auditInflow':t.kind==='Kartica'?'auditCard':'auditBank')}</p>`]);
  return s;
}
let curId=null;
function renderBody(id){
  const t=getTx(id);if(!t)return false;curId=id;
  const a=acc(t.acc),dt=new Intl.DateTimeFormat(i18n.LOCALE,{dateStyle:'long'}),vi=t.vop&&VOP_INFO[t.vop];
  $('#drawerBody').innerHTML=`<div class="l-drawer-h"><h2 id="drawerTitle">${L('title')}</h2></div>
    <div class="detail-amt${t.amt>0&&t.st==='ok'?' in':''}">${eur(t.amt)}</div>${t.orig?`<div class="sub">${esc(t.orig)}</div>`:''}
    <div class="dbadges"><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span><span class="badge b-neu">${esc(kindLabel(t.kind))}</span>${t.vop?`<span class="badge ${vopCls(t.vop)} vopchip"><i class="ti ti-${vi?vi[1]:'help-circle'}" aria-hidden="true"></i>${i18n.t('detail.vopChip',{v:vopLabel(t.vop)})}</span>`:''}</div>
    ${t.why?`<div class="banner l-rej"><i class="ti ti-alert-triangle" aria-hidden="true"></i>${esc(t.why)}</div>`:''}
    <dl class="kv">
      <dt>${L('ref')}</dt><dd>${txNo(t)}</dd>
      <dt>${i18n.t('common.description')}</dt><dd>${esc(t.desc||t.t)}${t.sub?`<br><span class="sub">${esc(t.sub)}</span>`:''}</dd>
      <dt>${L(t.amt>0?'payer':'payee')}</dt><dd>${esc(t.cp)}${t.iban?`<br><span class="sub">${esc(t.iban)}</span>`:''}</dd>
      ${t.st==='sched'?`<dt>${L('execDate')}</dt><dd>${dt.format(fromIso(t.d))}</dd>`:`<dt>${L('bookDate')}</dt><dd>${t.st==='ok'?dt.format(fromIso(t.d))+', '+t.tm:'—'}</dd>`}
      <dt>${i18n.t('common.account')}</dt><dd>${esc(a.name)}<br><span class="sub">${a.iban}</span></dd>
      ${t.balAfter!=null?`<dt>${L('balAfter')}</dt><dd>${money(t.balAfter)}</dd>`:''}
    </dl>
    <div class="dactions">
      ${t.st==='draft'&&extra.sign?`<button type="button" class="btn primary" data-dsign><i class="ti ti-signature" aria-hidden="true"></i>${i18n.t('common.sign')}</button>`:''}
      ${canReuse(t)&&extra.reuse?`<button type="button" class="btn" data-dreuse><i class="ti ti-copy" aria-hidden="true"></i>${i18n.t('promet.newFromExisting')}</button>`:''}
      <button type="button" class="btn" data-dpdf><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${L('confirmation')}</button>
      <button type="button" class="btn" data-dhtml><i class="ti ti-accessible" aria-hidden="true"></i>${L('accessible')}</button>
    </div>
    ${sections(t).map(([h,b])=>`<section><h3>${h}</h3>${b}</section>`).join('')}`;
  return true;
}
export function openDetail(id){
  if(!renderBody(id))return;
  openModal('drawerDlg','#drawer .dlg-x');
  document.dispatchEvent(new CustomEvent('detailchange',{detail:id}));
}
export const detailId=()=>curId;
// The open drawer follows changes of its transaction (e.g. an order executes while the details are shown)
export function refreshDetail(id){if(curId&&(id===undefined||id===curId)&&$('#drawerDlg').classList.contains('open'))renderBody(curId);}
registerModal('drawerDlg');
onModalClose('drawerDlg',()=>{curId=null;document.dispatchEvent(new CustomEvent('detailchange',{detail:null}));return false;});
$('#drawerBody').addEventListener('click',e=>{
  if(!curId)return;const t=getTx(curId);if(!t)return;
  if(e.target.closest('[data-dpdf]'))makeConfirmations([t.id]);
  else if(e.target.closest('[data-dhtml]'))openConfirmationHTML(t);
  else if(e.target.closest('[data-dsign]')){closeModal('drawerDlg');extra.sign(t.id);}
  else if(e.target.closest('[data-dreuse]')){closeModal('drawerDlg');extra.reuse(t.id);}
});
subscribe(ev=>{if(['tx','executed','external'].includes(ev.type))refreshDetail();});
