/* Light copy of ../js/screens/stednja-nova.js in the advanced version (same flow and data; links to advanced-only screens go through ./veze.js). */
/* Nova štednja (route #/stednja/nova): form and live summary, then the steps Pregled i dokumenti (three DEMO PDFs and acceptance),
   Potpis (challenge/response) and Rezultat. Signing stores the saving as Aktivna and books an "Oročenje" transaction on the debit account. */
import {MATURITY_OPTS,SAVINGS_PRODUCTS} from '../core/seed.js';
import {parseAmt} from '../core/nalog.js';
import {acc,bookSaving,getSavings,nextOrderNo,nextSavingNo,nextTxId,payAccounts,state,subscribe} from '../core/store.js';
import {SAV_KIND,addMonths,eksOf,interestTo,productOf,rateFor,rateTypeLabel,rentFreqLabel,rentPayout,savTypeLabel} from '../core/stednja.js';
import {t} from '../core/i18n.js';
import {$,TODAY,USER,ccyAmt,nowHM,nowTs,pctTxt} from '../core/util.js';
import {dHR,dl} from '../lib/docs.js';
import {savDocs} from '../lib/stednja-pdf.js';
import {curView} from '../router.js';
import {announce,bindResp,checkResp,confirmAction,esc,makeChallenge,showChallenge} from '../ui/common.js';
import {enhanceTerms} from './veze.js';
import {savDocData} from './stednja.js';
export const SAV_NEW_HASH='#/stednja/nova';
const STEPS=[t('savNew.stepData'),t('savNew.stepReview'),t('savNew.stepSign'),t('savNew.stepResult')];
const KIND_HINT={orocenje:t('savNew.hintOrocenje'),renta:t('savNew.hintRenta')};
const MAT_HINT={'renew-all':t('savNew.matRenewAll'),'renew-principal':t('savNew.matRenewPrincipal'),'payout':t('savNew.matPayout')};
const sn={step:1,kind:'orocenje',prod:null,type:'Standardna',ccy:'EUR',term:12,freq:'mjesečno',rateType:'fiksna',mat:'renew-all',debit:null,payout:null,
  docs:null,blobs:{},got:new Set(),ch:null,done:null,entered:null};
const prod=()=>productOf(sn.prod);
const products=()=>SAVINGS_PRODUCTS.filter(p=>p.kinds.includes(sn.kind));
const balOf=(a,c)=>c==='EUR'?a.avail:((a.fx||[]).find(x=>x[0]===c)||[0,0])[1];
// Accounts that can fund (or receive) a saving in the currency: EUR accounts, or accounts with that foreign sub-account
const accsFor=c=>payAccounts().filter(a=>c==='EUR'||(a.fx||[]).some(x=>x[0]===c));
const amount=()=>{const n=parseAmt($('#sn_amt').value);return isFinite(n)?n:0;};
const radio=(name,v)=>{document.querySelectorAll(`input[name="${name}"]`).forEach(r=>{r.checked=r.value===v;});};
const chips=(name,vals,label)=>vals.map(v=>`<label class="chip"><input type="radio" name="${name}" value="${esc(v)}"><span>${esc(label?label(v):v)}</span></label>`).join('');

/* ---- Form ---- */
// Keeps the choices valid for the product: a product change resets values the new product does not allow
function normalize(){
  if(!products().some(p=>p.id===sn.prod))sn.prod=products()[0].id;
  const p=prod();
  if(!p.types.includes(sn.type))sn.type=p.types[0];
  if(!p.ccys.includes(sn.ccy))sn.ccy=p.ccys[0];
  if(!p.terms.includes(+sn.term))sn.term=p.terms.includes(12)?12:p.terms[0];
  if(!p.rateTypes.includes(sn.rateType))sn.rateType=p.rateTypes[0];
  if(p.rentFreqs&&!p.rentFreqs.includes(sn.freq))sn.freq=p.rentFreqs[0];
  const l=accsFor(sn.ccy);
  if(!l.some(a=>a.id===sn.debit))sn.debit=l[0]?l[0].id:null;
  if(!l.some(a=>a.id===sn.payout))sn.payout=sn.debit;
}
function renderForm(){
  normalize();
  const p=prod(),l=accsFor(sn.ccy);
  radio('sn_kind',sn.kind);
  $('#snKindHint').textContent=KIND_HINT[sn.kind];
  $('#sn_prod').innerHTML=products().map(x=>`<option value="${x.id}">${esc(x.name)}</option>`).join('');$('#sn_prod').value=sn.prod;
  $('#snTypeFs').hidden=p.types.length<2;$('#snProdFld').classList.toggle('sn-span2',p.types.length<2);$('#snTypes').innerHTML=chips('sn_type',p.types,savTypeLabel);radio('sn_type',sn.type);
  $('#sn_ccy').innerHTML=p.ccys.map(c=>`<option>${c}</option>`).join('');$('#sn_ccy').value=sn.ccy;
  $('#sn_term').innerHTML=p.terms.map(m=>`<option value="${m}">${t('sav.months',{n:m})} · ${pctTxt(rateFor(p,sn.ccy,m,sn.rateType))}</option>`).join('');$('#sn_term').value=String(sn.term);
  $('#snFreqFld').hidden=!p.rentFreqs;
  if(p.rentFreqs){$('#sn_freq').innerHTML=p.rentFreqs.map(f=>`<option value="${esc(f)}">${esc(rentFreqLabel(f))}</option>`).join('');$('#sn_freq').value=sn.freq;}
  $('#snRateFs').hidden=p.rateTypes.length<2;$('#snRates').innerHTML=chips('sn_rate',p.rateTypes,v=>v==='fiksna'?t('savNew.fixedCap'):t('savNew.variableCap'));radio('sn_rate',sn.rateType);
  $('#snRateHint').textContent=sn.rateType==='promjenjiva'?t('savNew.hintVariable'):t('savNew.hintFixed');
  $('#sn_mat').value=sn.mat;$('#sn_mat_h').textContent=MAT_HINT[sn.mat];
  const opt=a=>`<option value="${a.id}">${esc(a.name)} · ${esc(a.iban)}</option>`;
  $('#sn_debit').innerHTML=l.length?l.map(opt).join(''):`<option value="">${t('savNew.noAccCcy',{ccy:sn.ccy})}</option>`;$('#sn_debit').value=sn.debit||'';
  $('#sn_payout').innerHTML=l.length?l.map(opt).join(''):`<option value="">${t('savNew.noAccCcy',{ccy:sn.ccy})}</option>`;$('#sn_payout').value=sn.payout||'';
  $('#sn_debit').disabled=$('#sn_payout').disabled=!l.length;
  const a=sn.debit&&acc(sn.debit);
  $('#sn_debit_h').textContent=a?t('savNew.avail',{amt:ccyAmt(balOf(a,sn.ccy),sn.ccy)}):'';
  renderSum();
}
function calc(){
  const p=prod(),amt=amount(),rate=rateFor(p,sn.ccy,+sn.term,sn.rateType);
  return{p,amt,rate,eks:eksOf(rate,+sn.term,sn.kind,sn.freq),interest:interestTo(amt,rate,+sn.term),maturity:addMonths(TODAY,+sn.term),rent:sn.kind==='renta'?rentPayout(amt,rate,sn.freq):0};
}
function sumRows(c){
  const a=sn.debit&&acc(sn.debit);
  return [[t('sav.product'),esc(c.p.name)],[t('sav.kind'),`${SAV_KIND[sn.kind]} · ${esc(savTypeLabel(sn.type))}`],[t('common.amount'),c.amt?`<b>${ccyAmt(c.amt,sn.ccy)}</b>`:'—'],[t('sav.term'),t('sav.months',{n:sn.term})],
    [t('sav.maturity'),dHR(c.maturity)+'.'],[t('sav.rate'),t('sav.ratePa',{rate:pctTxt(c.rate),type:rateTypeLabel(sn.rateType)})],[`<span data-term="EKS">${t('sav.eks')}</span>`,pctTxt(c.eks)],
    [t('savNew.estInterest'),c.amt?`${ccyAmt(c.interest,sn.ccy)} <span class="sub">${t('savNew.infoBeforeTax')}</span>`:'—'],
    ...(sn.kind==='renta'?[[t('sav.rentPay'),c.amt?`${esc(rentFreqLabel(sn.freq))}, ${ccyAmt(c.rent,sn.ccy)}`:esc(rentFreqLabel(sn.freq))]]:[]),
    [t('sav.onMaturity'),esc((MATURITY_OPTS.find(o=>o[0]===sn.mat)||[,''])[1])],[t('sav.debitAcc'),a?`${esc(a.name)}<div class="sub">${esc(a.iban)}</div>`:'—']];
}
const kv=rows=>rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('');
function renderSum(){$('#snSum').innerHTML=kv(sumRows(calc()));enhanceTerms($('#snSum'));}
function setErr(id,msg){const el=$('#'+id);$('#'+id+'_e').textContent=msg||'';if(msg)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');}
function validate(){
  const c=calc(),a=sn.debit&&acc(sn.debit);let first=null;
  const bad=(id,m)=>{setErr(id,m);if(!first)first=id;};
  ['sn_amt','sn_debit'].forEach(id=>setErr(id,''));
  if(!a)bad('sn_debit',sn.ccy==='EUR'?t('savNew.errNoEur'):t('savNew.errNoSub',{ccy:sn.ccy}));
  if(!c.amt)bad('sn_amt',t('savNew.errAmt'));
  else if(a&&c.amt>balOf(a,sn.ccy))bad('sn_amt',t('savNew.errShort',{amt:ccyAmt(balOf(a,sn.ccy),sn.ccy)}));
  if(first)$('#'+first).focus();
  return !first;
}
$('#snForm').addEventListener('change',e=>{
  const el=e.target;
  if(el.name==='sn_kind')sn.kind=el.value;else if(el.id==='sn_prod')sn.prod=el.value;else if(el.name==='sn_type')sn.type=el.value;
  else if(el.id==='sn_ccy'){sn.ccy=el.value;setErr('sn_amt','');setErr('sn_debit','');}
  else if(el.id==='sn_term')sn.term=+el.value;else if(el.id==='sn_freq')sn.freq=el.value;else if(el.name==='sn_rate')sn.rateType=el.value;
  else if(el.id==='sn_mat')sn.mat=el.value;else if(el.id==='sn_debit'){sn.debit=el.value;setErr('sn_debit','');}else if(el.id==='sn_payout')sn.payout=el.value;
  else return;
  renderForm();
});
$('#sn_amt').addEventListener('input',()=>{setErr('sn_amt','');renderSum();});
$('#snForm').addEventListener('submit',e=>{e.preventDefault();next();});

/* ---- Steps ---- */
function goStep(n){
  sn.step=n;
  [['snForm',1],['snReview',2],['snSign',3],['snDone',4]].forEach(([id,s])=>{$('#'+id).hidden=s!==n;});
  $('#snSide').hidden=n===4;$('#snActs').hidden=n!==1;
  document.querySelectorAll('#snSteps li').forEach((li,i)=>{li.className=i+1<n||n===4?'done':i+1===n?'active':'';if(i+1===n)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current');});
  announce(t('savNew.stepAnn',{n,step:STEPS[n-1]}));
  const h=$(['#snFormH','#snRevH','#snSignH','#snDoneH'][n-1]);if(h&&n>1)h.focus({preventScroll:true});
  window.scrollTo({top:0});
}
// Contract data of the current form (draft, without a number), or of the signed saving
const draft=()=>{const c=calc();return{no:null,owner:state.subj,product:sn.prod,kind:sn.kind,type:sn.type,amount:c.amt,ccy:sn.ccy,term:+sn.term,open:TODAY,rate:c.rate,rateType:sn.rateType,
  rentFreq:sn.kind==='renta'?sn.freq:undefined,onMaturity:sn.mat,debitAcc:sn.debit,payoutAcc:sn.payout,status:'active'};};
const kb=n=>`${Math.max(1,Math.round(n/1024))} kB`;
function docList(el,d,signed){
  const docs=savDocs(d);sn.blobs={};
  const signedTxt=signed?t('savNew.signedAt',{date:dHR(d.signedAt.slice(0,10)),time:d.signedAt.slice(11,16)}):'';
  el.innerHTML=docs.map(x=>`<li data-doc="${x.id}"><span><b>${esc(x.title)}</b><span class="sub">${esc(x.desc)}</span><span class="sub sn-meta" id="snMeta-${signed?'s':'d'}-${x.id}">${signedTxt}${t('savNew.pdfPreparing')}</span></span>
    <span class="sn-doc-act"><span class="badge b-ok sn-got" hidden><i class="ti ti-check" aria-hidden="true"></i>${t('savNew.downloaded')}</span><button type="button" class="btn" data-dldoc="${x.id}" aria-label="${t('savNew.dlPdfAria',{title:esc(x.title)})}"><i class="ti ti-download" aria-hidden="true"></i>${t('savNew.dlPdf')}</button></span></li>`).join('');
  docs.forEach(async x=>{
    const meta=$(`#snMeta-${signed?'s':'d'}-${x.id}`);
    if(!window.jspdf){meta.textContent=t('sav.noPdf');return;}
    const blob=(await x.build()).output('blob');sn.blobs[x.id]={blob,file:x.file};
    meta.textContent=`${signedTxt}PDF · ${kb(blob.size)}`;
  });
}
function onDocClick(e){
  const b=e.target.closest('[data-dldoc]');if(!b)return;
  const x=sn.blobs[b.dataset.dldoc];if(!x){announce(t('savNew.docNotReady'));return;}
  dl(x.blob,x.file);sn.got.add(b.dataset.dldoc);
  b.closest('li').querySelector('.sn-got').hidden=false;announce(t('sav.docDl'));
}
$('#snDocs').addEventListener('click',onDocClick);
$('#snDoneDocs').addEventListener('click',onDocClick);
function next(){
  if(!validate())return;
  sn.entered=sn.entered||nowTs();sn.got=new Set();
  $('#snAccept').checked=false;$('#snToSign').disabled=true;
  docList($('#snDocs'),savDocData(draft()),false);
  goStep(2);
}
$('#snNext').addEventListener('click',next);
$('#snCancel').addEventListener('click',()=>{
  const go=()=>{resetForm();location.hash='#/stednja';};
  if(amount())confirmAction(t('savNew.cancelTitle'),t('savNew.cancelText'),t('savNew.cancelBtn'),go);else go();
});
$('#snAccept').addEventListener('change',()=>{$('#snToSign').disabled=!$('#snAccept').checked;});
$('#snBack1').addEventListener('click',()=>goStep(1));
$('#snToSign').addEventListener('click',()=>{
  if(!$('#snAccept').checked)return;
  const c=calc(),a=acc(sn.debit);
  $('#snSignSum').innerHTML=`<b>${esc(c.p.name)} · ${ccyAmt(c.amt,sn.ccy)}</b><br>${t('savNew.signTerms',{term:sn.term,rate:pctTxt(c.rate),eks:pctTxt(c.eks),maturity:dHR(c.maturity)})}<br>${t('savNew.signDebit',{acc:`${esc(a.name)} · ${esc(a.iban)}`})}`;
  sn.ch=makeChallenge();showChallenge($('#snChal'),sn.ch,ch=>{sn.ch=ch;});
  $('#snResp').value='';$('#snResp').removeAttribute('aria-invalid');$('#snSignErr').textContent='';
  goStep(3);$('#snResp').focus();
});
bindResp($('#snResp'),$('#snSignErr'));
$('#snMock').addEventListener('click',()=>{if(sn.ch){$('#snResp').value=sn.ch.resp;$('#snResp').focus();}});
$('#snBack2').addEventListener('click',()=>{sn.ch=null;goStep(2);});
$('#snSignForm').addEventListener('submit',e=>{
  e.preventDefault();
  if(!sn.ch||!checkResp($('#snResp'),$('#snSignErr'),sn.ch))return;
  const c=calc(),a=acc(sn.debit);
  // Balance may have changed in another tab or flow since the form step
  if(c.amt>balOf(a,sn.ccy)){$('#snSignErr').textContent=t('savNew.errShortSign',{amt:ccyAmt(balOf(a,sn.ccy),sn.ccy)});return;}
  const no=nextSavingNo(),ts=nowTs(),id=Math.max(0,...getSavings().map(s=>s.id))+1;
  const audit=[{u:USER,a:'UNOS',ts:sn.entered},{u:USER,a:'POTPIS',ts}];
  const sv=Object.assign(draft(),{id,no,signedAt:ts,audit});
  const tx={id:nextTxId(),no:nextOrderNo(),d:TODAY,tm:nowHM(),t:`Oročenje sredstava · ugovor ${no}`,desc:`${c.p.name}, ${sv.term} mj., ${pctTxt(c.rate)}`,
    sub:`${SAV_KIND[sv.kind]} · ugovor ${no}`,cp:'Partner banka',kind:'Oročenje',amt:sv.ccy==='EUR'?-c.amt:0,st:'ok',acc:a.id,ic:'pig-money',fee:0,exec:'Instant',sav:id,
    audit:audit.map(x=>Object.assign({},x))};
  if(sv.ccy!=='EUR')tx.orig=`−${ccyAmt(c.amt,sv.ccy)}`;
  bookSaving(sv,tx);
  sn.ch=null;sn.done=sv;
  $('#snDoneRef').textContent=t('savNew.doneRef',{no,date:dHR(TODAY),time:ts.slice(11,16)});
  $('#snDoneSum').innerHTML=kv([[t('sav.contractNo'),`<span class="mono">${esc(no)}</span>`],...sumRows(c).slice(0,-1),[t('sav.debitAcc'),`${esc(a.name)} · ${esc(a.iban)}`],
    [t('savNew.newAvail'),ccyAmt(balOf(acc(a.id),sv.ccy),sv.ccy)]]);
  enhanceTerms($('#snDoneSum'));
  docList($('#snDoneDocs'),savDocData(sv),true);
  goStep(4);
  announce(t('savNew.doneAnn',{no,amt:ccyAmt(c.amt,sv.ccy)}),true);
});
$('#snShow').addEventListener('click',()=>{const id=sn.done&&sn.done.id;resetForm();location.hash=`#/stednja?ugovor=${id}`;});
$('#snAgain').addEventListener('click',()=>{resetForm();renderForm();goStep(1);$('#snFormH').focus();});
function resetForm(){
  Object.assign(sn,{step:1,kind:'orocenje',prod:null,type:'Standardna',ccy:'EUR',term:12,freq:'mjesečno',rateType:'fiksna',mat:'renew-all',debit:null,payout:null,blobs:{},got:new Set(),ch:null,done:null,entered:null});
  $('#sn_amt').value='';['sn_amt','sn_debit'].forEach(id=>setErr(id,''));
}
// Maturity options and the step list are static, built once
$('#sn_mat').innerHTML=MATURITY_OPTS.map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join('');
$('#snSteps').innerHTML=STEPS.map((s,i)=>`<li><span class="vh">${t('savNew.stepVh',{n:i+1})}</span>${s}</li>`).join('');
subscribe(ev=>{if(curView==='savNew'&&sn.step===1&&['account','tx','external','reset'].includes(ev.type))renderForm();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{if(curView!=='savNew')return;resetForm();renderForm();goStep(1);},0));
// Route #/stednja/nova (called by router.js); a finished flow starts over
export function showSavNew(){
  if(sn.step===4)resetForm();
  renderForm();goStep(sn.step);
}
