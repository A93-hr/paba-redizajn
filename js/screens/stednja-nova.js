/* Nova štednja (route #/stednja/nova): form and live summary, then the steps Pregled i dokumenti (three DEMO PDFs and acceptance),
   Potpis (challenge/response) and Rezultat. Signing stores the saving as Aktivna and books an "Oročenje" transaction on the debit account. */
import {MATURITY_OPTS,SAVINGS_PRODUCTS} from '../core/seed.js';
import {parseAmt} from '../core/nalog.js';
import {acc,bookSaving,getSavings,nextOrderNo,nextSavingNo,nextTxId,payAccounts,state,subscribe} from '../core/store.js';
import {SAV_KIND,addMonths,eksOf,interestTo,productOf,rateFor,rentPayout} from '../core/stednja.js';
import {$,TODAY,USER,nf,nowHM,nowTs} from '../core/util.js';
import {dHR,dl} from '../lib/docs.js';
import {savDocs} from '../lib/stednja-pdf.js';
import {curView} from '../router.js';
import {announce,bindResp,checkResp,confirmAction,esc,makeChallenge,showChallenge} from '../ui/common.js';
import {enhanceTerms} from '../ui/pojmovi.js';
import {savDocData} from './stednja.js';
export const SAV_NEW_HASH='#/stednja/nova';
const STEPS=['Podaci','Pregled i dokumenti','Potpis','Rezultat'];
const KIND_HINT={orocenje:'Oročenje: novac je vezan do dospijeća, kamata se isplaćuje na dospijeću. Ranije zatvaranje samo na zahtjev, uz nižu kamatu.',
  renta:'Renta: kamatu primate periodično (npr. mjesečno) na račun za prijenos, a glavnica ostaje oročena do dospijeća.'};
const MAT_HINT={'renew-all':'Glavnica i kamata ponovno se oroče na isti rok, po tada važećoj stopi.',
  'renew-principal':'Glavnica se ponovno oroči, kamata ide na račun za prijenos.','payout':'Glavnica i kamata idu na račun za prijenos, štednja se zatvara.'};
const sn={step:1,kind:'orocenje',prod:null,type:'Standardna',ccy:'EUR',term:12,freq:'mjesečno',rateType:'fiksna',mat:'renew-all',debit:null,payout:null,
  docs:null,blobs:{},got:new Set(),ch:null,done:null,entered:null};
const money=(n,c)=>`${nf.format(n)} ${c}`;
const pct=n=>`${Number(n).toFixed(2).replace('.',',')} %`;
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
  $('#snTypeFs').hidden=p.types.length<2;$('#snProdFld').classList.toggle('sn-span2',p.types.length<2);$('#snTypes').innerHTML=chips('sn_type',p.types);radio('sn_type',sn.type);
  $('#sn_ccy').innerHTML=p.ccys.map(c=>`<option>${c}</option>`).join('');$('#sn_ccy').value=sn.ccy;
  $('#sn_term').innerHTML=p.terms.map(t=>`<option value="${t}">${t} mj. · ${pct(rateFor(p,sn.ccy,t,sn.rateType))}</option>`).join('');$('#sn_term').value=String(sn.term);
  $('#snFreqFld').hidden=!p.rentFreqs;
  if(p.rentFreqs){$('#sn_freq').innerHTML=p.rentFreqs.map(f=>`<option>${f}</option>`).join('');$('#sn_freq').value=sn.freq;}
  $('#snRateFs').hidden=p.rateTypes.length<2;$('#snRates').innerHTML=chips('sn_rate',p.rateTypes,v=>v==='fiksna'?'Fiksna':'Promjenjiva');radio('sn_rate',sn.rateType);
  $('#snRateHint').textContent=sn.rateType==='promjenjiva'?'Mijenja se odlukom banke; početno 0,20 p.b. niža od fiksne.':'Ne mijenja se do dospijeća.';
  $('#sn_mat').value=sn.mat;$('#sn_mat_h').textContent=MAT_HINT[sn.mat];
  const opt=a=>`<option value="${a.id}">${esc(a.name)} · ${esc(a.iban)}</option>`;
  $('#sn_debit').innerHTML=l.length?l.map(opt).join(''):`<option value="">Nema računa s valutom ${sn.ccy}</option>`;$('#sn_debit').value=sn.debit||'';
  $('#sn_payout').innerHTML=l.length?l.map(opt).join(''):`<option value="">Nema računa s valutom ${sn.ccy}</option>`;$('#sn_payout').value=sn.payout||'';
  $('#sn_debit').disabled=$('#sn_payout').disabled=!l.length;
  const a=sn.debit&&acc(sn.debit);
  $('#sn_debit_h').textContent=a?`Raspoloživo ${money(balOf(a,sn.ccy),sn.ccy)}`:'';
  renderSum();
}
function calc(){
  const p=prod(),amt=amount(),rate=rateFor(p,sn.ccy,+sn.term,sn.rateType);
  return{p,amt,rate,eks:eksOf(rate,+sn.term,sn.kind,sn.freq),interest:interestTo(amt,rate,+sn.term),maturity:addMonths(TODAY,+sn.term),rent:sn.kind==='renta'?rentPayout(amt,rate,sn.freq):0};
}
function sumRows(c){
  const a=sn.debit&&acc(sn.debit);
  return [['Proizvod',esc(c.p.name)],['Vrsta',`${SAV_KIND[sn.kind]} · ${esc(sn.type)}`],['Iznos',c.amt?`<b>${money(c.amt,sn.ccy)}</b>`:'—'],['Ročnost',`${sn.term} mj.`],
    ['Dospijeće',dHR(c.maturity)+'.'],['Kamatna stopa',`${pct(c.rate)} godišnje, ${sn.rateType}`],['<span data-term="EKS">EKS</span>',pct(c.eks)],
    ['Procjena kamate',c.amt?`${money(c.interest,sn.ccy)} <span class="sub">informativno, prije poreza</span>`:'—'],
    ...(sn.kind==='renta'?[['Isplata rente',c.amt?`${esc(sn.freq)}, ${money(c.rent,sn.ccy)}`:esc(sn.freq)]]:[]),
    ['Na dospijeću',esc((MATURITY_OPTS.find(o=>o[0]===sn.mat)||[,''])[1])],['Račun terećenja',a?`${esc(a.name)}<div class="sub">${esc(a.iban)}</div>`:'—']];
}
const kv=rows=>rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('');
function renderSum(){$('#snSum').innerHTML=kv(sumRows(calc()));enhanceTerms($('#snSum'));}
function setErr(id,msg){const el=$('#'+id);$('#'+id+'_e').textContent=msg||'';if(msg)el.setAttribute('aria-invalid','true');else el.removeAttribute('aria-invalid');}
function validate(){
  const c=calc(),a=sn.debit&&acc(sn.debit);let first=null;
  const bad=(id,m)=>{setErr(id,m);if(!first)first=id;};
  ['sn_amt','sn_debit'].forEach(id=>setErr(id,''));
  if(!a)bad('sn_debit',`Nijedan račun nema ${sn.ccy==='EUR'?'raspoloživih sredstava u EUR':`devizni podračun u ${sn.ccy}`}. Odaberite drugu valutu.`);
  if(!c.amt)bad('sn_amt','Upišite iznos štednje.');
  else if(a&&c.amt>balOf(a,sn.ccy))bad('sn_amt',`Nedovoljno raspoloživih sredstava na računu terećenja (raspoloživo ${money(balOf(a,sn.ccy),sn.ccy)}).`);
  if(first)$('#'+first).focus();
  return !first;
}
$('#snForm').addEventListener('change',e=>{
  const t=e.target;
  if(t.name==='sn_kind')sn.kind=t.value;else if(t.id==='sn_prod')sn.prod=t.value;else if(t.name==='sn_type')sn.type=t.value;
  else if(t.id==='sn_ccy'){sn.ccy=t.value;setErr('sn_amt','');setErr('sn_debit','');}
  else if(t.id==='sn_term')sn.term=+t.value;else if(t.id==='sn_freq')sn.freq=t.value;else if(t.name==='sn_rate')sn.rateType=t.value;
  else if(t.id==='sn_mat')sn.mat=t.value;else if(t.id==='sn_debit'){sn.debit=t.value;setErr('sn_debit','');}else if(t.id==='sn_payout')sn.payout=t.value;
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
  announce(`Korak ${n} od 4: ${STEPS[n-1]}.`);
  const h=$(['#snFormH','#snRevH','#snSignH','#snDoneH'][n-1]);if(h&&n>1)h.focus({preventScroll:true});
  window.scrollTo({top:0});
}
// Contract data of the current form (draft, without a number), or of the signed saving
const draft=()=>{const c=calc();return{no:null,owner:state.subj,product:sn.prod,kind:sn.kind,type:sn.type,amount:c.amt,ccy:sn.ccy,term:+sn.term,open:TODAY,rate:c.rate,rateType:sn.rateType,
  rentFreq:sn.kind==='renta'?sn.freq:undefined,onMaturity:sn.mat,debitAcc:sn.debit,payoutAcc:sn.payout,status:'active'};};
const kb=n=>`${Math.max(1,Math.round(n/1024))} kB`;
function docList(el,d,signed){
  const docs=savDocs(d);sn.blobs={};
  el.innerHTML=docs.map(x=>`<li data-doc="${x.id}"><span><b>${esc(x.title)}</b><span class="sub">${esc(x.desc)}</span><span class="sub sn-meta" id="snMeta-${signed?'s':'d'}-${x.id}">${signed?`Potpisano ${dHR(d.signedAt.slice(0,10))}. u ${d.signedAt.slice(11,16)} · `:''}PDF · priprema…</span></span>
    <span class="sn-doc-act"><span class="badge b-ok sn-got" hidden><i class="ti ti-check" aria-hidden="true"></i>Preuzeto</span><button type="button" class="btn" data-dldoc="${x.id}" aria-label="Preuzmi PDF: ${esc(x.title)}"><i class="ti ti-download" aria-hidden="true"></i>Preuzmi PDF</button></span></li>`).join('');
  docs.forEach(async x=>{
    const meta=$(`#snMeta-${signed?'s':'d'}-${x.id}`);
    if(!window.jspdf){meta.textContent='PDF nije dostupan (jsPDF nije učitan).';return;}
    const blob=(await x.build()).output('blob');sn.blobs[x.id]={blob,file:x.file};
    meta.textContent=`${signed?`Potpisano ${dHR(d.signedAt.slice(0,10))}. u ${d.signedAt.slice(11,16)} · `:''}PDF · ${kb(blob.size)}`;
  });
}
function onDocClick(e){
  const b=e.target.closest('[data-dldoc]');if(!b)return;
  const x=sn.blobs[b.dataset.dldoc];if(!x){announce('Dokument još nije pripremljen.');return;}
  dl(x.blob,x.file);sn.got.add(b.dataset.dldoc);
  b.closest('li').querySelector('.sn-got').hidden=false;announce('Dokument je preuzet.');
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
  if(amount())confirmAction('Odustati od nove štednje?','Upisani podaci neće biti spremljeni.','Napusti',go);else go();
});
$('#snAccept').addEventListener('change',()=>{$('#snToSign').disabled=!$('#snAccept').checked;});
$('#snBack1').addEventListener('click',()=>goStep(1));
$('#snToSign').addEventListener('click',()=>{
  if(!$('#snAccept').checked)return;
  const c=calc(),a=acc(sn.debit);
  $('#snSignSum').innerHTML=`<b>${esc(c.p.name)} · ${money(c.amt,sn.ccy)}</b><br>${sn.term} mj., ${pct(c.rate)} godišnje (EKS ${pct(c.eks)}), dospijeće ${dHR(c.maturity)}.<br>Terećenje računa ${esc(a.name)} · ${esc(a.iban)}`;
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
  if(c.amt>balOf(a,sn.ccy)){$('#snSignErr').textContent=`Nedovoljno raspoloživih sredstava (raspoloživo ${money(balOf(a,sn.ccy),sn.ccy)}). Vratite se na podatke i promijenite iznos.`;return;}
  const no=nextSavingNo(),ts=nowTs(),id=Math.max(0,...getSavings().map(s=>s.id))+1;
  const audit=[{u:USER,a:'UNOS',ts:sn.entered},{u:USER,a:'POTPIS',ts}];
  const sv=Object.assign(draft(),{id,no,signedAt:ts,audit});
  const t={id:nextTxId(),no:nextOrderNo(),d:TODAY,tm:nowHM(),t:`Oročenje sredstava · ugovor ${no}`,desc:`${c.p.name}, ${sv.term} mj., ${pct(c.rate)}`,
    sub:`${SAV_KIND[sv.kind]} · ugovor ${no}`,cp:'Partner banka',kind:'Oročenje',amt:sv.ccy==='EUR'?-c.amt:0,st:'ok',acc:a.id,ic:'pig-money',fee:0,exec:'Instant',sav:id,
    audit:audit.map(x=>Object.assign({},x))};
  if(sv.ccy!=='EUR')t.orig=`−${money(c.amt,sv.ccy)}`;
  bookSaving(sv,t);
  sn.ch=null;sn.done=sv;
  $('#snDoneRef').textContent=`Ugovor ${no} · potpisano ${dHR(TODAY)}. u ${ts.slice(11,16)}`;
  $('#snDoneSum').innerHTML=kv([['Broj ugovora',`<span class="mono">${esc(no)}</span>`],...sumRows(c).filter(r=>r[0]!=='Račun terećenja'),['Račun terećenja',`${esc(a.name)} · ${esc(a.iban)}`],
    ['Novo raspoloživo',money(balOf(acc(a.id),sv.ccy),sv.ccy)]]);
  enhanceTerms($('#snDoneSum'));
  docList($('#snDoneDocs'),savDocData(sv),true);
  goStep(4);
  announce(`Štednja otvorena. Ugovor ${no}, ${money(c.amt,sv.ccy)}.`,true);
});
$('#snShow').addEventListener('click',()=>{const id=sn.done&&sn.done.id;resetForm();location.hash=`#/stednja?ugovor=${id}`;});
$('#snAgain').addEventListener('click',()=>{resetForm();renderForm();goStep(1);$('#snFormH').focus();});
function resetForm(){
  Object.assign(sn,{step:1,kind:'orocenje',prod:null,type:'Standardna',ccy:'EUR',term:12,freq:'mjesečno',rateType:'fiksna',mat:'renew-all',debit:null,payout:null,blobs:{},got:new Set(),ch:null,done:null,entered:null});
  $('#sn_amt').value='';['sn_amt','sn_debit'].forEach(id=>setErr(id,''));
}
// Maturity options and the step list are static, built once
$('#sn_mat').innerHTML=MATURITY_OPTS.map(([v,l])=>`<option value="${v}">${esc(l)}</option>`).join('');
$('#snSteps').innerHTML=STEPS.map((s,i)=>`<li><span class="vh">Korak ${i+1}: </span>${s}</li>`).join('');
subscribe(ev=>{if(curView==='savNew'&&sn.step===1&&['account','tx','external','reset'].includes(ev.type))renderForm();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{if(curView!=='savNew')return;resetForm();renderForm();goStep(1);},0));
// Route #/stednja/nova (called by router.js); a finished flow starts over
export function showSavNew(){
  if(sn.step===4)resetForm();
  renderForm();goStep(sn.step);
}
