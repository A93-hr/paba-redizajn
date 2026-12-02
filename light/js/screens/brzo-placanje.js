/* Light copy of ../js/screens/brzo-placanje.js in the advanced version (same flow; links to advanced-only screens go through ./veze.js).
   Changes to the order form, signing or the order data are made in both versions (CLAUDE.md → Dvije verzije). */
/* ---------- Quick payment (Brzo plaćanje) ---------- */
import {KNOWN,fmtIban,ibanOk,parseAmt,vopLabel} from '../core/nalog.js';
import {CP,CP_CITY,feeForKind} from '../core/seed.js';
import {ACCOUNTS,TX,acc,ibanRaw,payAccounts,state,subscribe,updateTx} from '../core/store.js';
import {payEur,rateTxt} from '../core/tecaj.js';
import {$,money,nowTs,r2} from '../core/util.js';
import {resetSign,startSign} from './potpis.js';
import {closeModal,esc,norm,openModal} from '../ui/common.js';
import {isLegalIban,jrrLookup} from '../core/jrr.js';
import {t} from '../core/i18n.js';
// Fee for a new order from the mock tariff (FEE in core/seed.js); in the real app the core system returns it before signing
// Quick payment: EUR is SEPA instant, other currencies are foreign-currency orders
// Payee street and house number (ISO 20022 StrtNm, BldgNb) will become mandatory; set to true to require them
export const QP_ADDR_REQUIRED=true;
export const feeFor=cur=>feeForKind(cur==='EUR'?'SEPA Inst':'Devizni');
// Payee suggestions for every IBAN and name field: payees from the order history (newest first) plus the known counterparties
export function payeeSuggestions(){
  const own=new Set(ACCOUNTS.map(a=>a.iban.replace(/\s/g,''))),seen=new Map();
  [...TX].filter(x=>x.amt<0&&x.iban&&x.cp&&!/vlastiti/.test(x.cp)).sort((a,b)=>(b.d+b.tm).localeCompare(a.d+a.tm)).forEach(x=>{
    const k=x.iban.replace(/\s/g,'').toUpperCase();if(!own.has(k)&&!seen.has(k))seen.set(k,[x.cp,fmtIban(k)]);
  });
  KNOWN.forEach(([n,i])=>{const k=i.replace(/\s/g,'');if(!own.has(k)&&!seen.has(k))seen.set(k,[n,i]);});
  const l=[...seen.values()];
  $('#cpList').innerHTML=l.map(([n,i])=>`<option value="${esc(i)}" label="${esc(n)}"></option>`).join('');
  $('#cpNames').innerHTML=[...new Set(l.map(([n])=>n))].map(n=>`<option value="${esc(n)}"></option>`).join('');
}
payeeSuggestions();
subscribe(ev=>{if(['tx','reset','external'].includes(ev.type))payeeSuggestions();});

/* Payee verification (VoP), mock: known IBANs from CP */
export function vopFor(iban,name){
  const raw=(iban||'').replace(/\s/g,'').toUpperCase();
  if(raw.length<15)return null;
  const k=KNOWN.find(([,i])=>i.replace(/\s/g,'')===raw);
  if(!k)return{cls:'warn',tag:'Provjera nije dostupna',txt:t('quick.vopUnavailTxt')};
  if(!name)return null;
  const a=norm(k[0]),b=norm(name);
  if(a===b)return{cls:'ok',tag:'Potpuno podudaranje',txt:t('quick.vopOkTxt')};
  if(a.startsWith(b)||b.startsWith(a.split(' ')[0]))return{cls:'warn',tag:'Djelomično podudaranje',txt:t('quick.vopCloseTxt',{name:k[0]}),sugg:k[0]};
  return{cls:'bad',tag:'Ne podudara se',txt:t('quick.vopBadTxt')};
}
export const vopCls=tag=>tag==='Potpuno podudaranje'?'b-ok':tag==='Ne podudara se'?'b-rej':'b-pend';
export const vopBadge=(tag,title)=>`<span class="badge ${vopCls(tag)}"${title?` title="${esc(title)}"`:''}>${t('quick.vopBadge',{tag:tag?vopLabel(tag):t('quick.vopNone')})}</span>`;
// Payee verification for drafts (mock: computed from known counterparties)
TX.forEach(x=>{if(x.st==='draft'){const v=vopFor(x.iban,x.cp);if(v&&x.vop!==v.tag)updateTx(x.id,{vop:v.tag},{silent:true,noBalances:true});}});

export function vopCheck(){
  const el=$('#pVop'),r=vopFor($('#pIban').value,$('#pName').value.trim());
  el.className='vop';el.innerHTML='';
  if(!r)return null;
  el.className='vop '+r.cls;
  el.innerHTML=`<i class="ti ti-${r.cls==='ok'?'circle-check':r.cls==='bad'?'alert-triangle':'info-circle'}" aria-hidden="true" style="font-size:16px"></i><span>${esc(r.txt)}${r.sugg?` <button type="button" class="linkbtn" data-sugg="${esc(r.sugg)}">${t('quick.useExactName')}</button>`:''}</span>`;
  return r;
}
export function updFee(){
  const a=acc($('#pFrom').value),el=$('#pFee');if(!a)return;
  const cur=$('#pCur').value,amt=parseAmt($('#pAmt').value),fee=feeFor(cur),fx=cur!=='EUR';
  if(!(amt>0)){el.className='feeline';el.innerHTML=t(fx?'quick.feeIdleFx':'quick.feeIdle',{fee:money(fee),avail:money(a.avail)});return;}
  const eurAmt=payEur(amt,cur),tot=r2(eurAmt+fee),ap=fx?'≈ ':'',over=tot>a.avail;
  el.className='feeline'+(over?' bad':'');
  el.innerHTML=`${fx?`${ap}${money(eurAmt)} (${rateTxt(cur)}) · `:''}${t('quick.feeTot',{fee:money(fee),total:ap+money(tot)})}${over?t('quick.overAvail',{avail:money(a.avail)}):''}`;
}
export function openPay(){
  const accs=payAccounts();
  $('#pFrom').innerHTML=accs.map(a=>`<option value="${a.id}">${t('quick.accOpt',{name:a.name,iban:a.iban,avail:money(a.avail)})}</option>`).join('');
  if(accs.some(a=>a.id===state.acc))$('#pFrom').value=state.acc;
  ['#pAmt','#pIban','#pName','#pStreet','#pBno','#pCity','#pDesc'].forEach(s=>{$(s).value='';$(s).removeAttribute('aria-invalid');});
  qpReg=null;
  $('#pCur').value='EUR';$('#pCountry').value='HR';$('#pErr').textContent='';$('#pVop').className='vop';$('#pVop').innerHTML='';
  $('#payForm').hidden=false;$('#signForm').hidden=true;$('#doneStep').hidden=true;resetSign();
  updFee();
  if($('#payDlg').classList.contains('open'))$('#pAmt').focus();else openModal('payDlg','#pAmt');
}
// A valid business IBAN fills the payee from the (mock) Jedinstveni registar računa automatically; leaving it clears those fields
let qpReg=null;
export function qpRegistry(){
  const iban=$('#pIban').value.replace(/\s/g,'').toUpperCase();
  if(!isLegalIban(iban)||!ibanOk(iban)){if(qpReg){qpReg=null;['#pName','#pStreet','#pBno','#pCity'].forEach(s=>{$(s).value='';});vopCheck();}return;}
  if(qpReg===iban)return;
  qpReg=iban;
  jrrLookup(iban).then(r=>{
    if(qpReg!==iban||!r)return;
    $('#pName').value=r.name;$('#pStreet').value=r.street;$('#pBno').value=r.bno;$('#pCity').value=r.city;$('#pCountry').value=r.ctry;
    ['#pName','#pStreet','#pBno','#pCity'].forEach(s=>$(s).removeAttribute('aria-invalid'));
    vopCheck();
  });
}
export function fieldErr(sel,msg){$(sel).setAttribute('aria-invalid','true');$('#pErr').textContent=msg;$(sel).focus();return false;}
$('#pIban').addEventListener('change',()=>{
  const v=$('#pIban').value;if(v)$('#pIban').value=fmtIban(v);
  const k=KNOWN.find(([,i])=>i.replace(/\s/g,'')===v.replace(/\s/g,'').toUpperCase());
  if(k&&!$('#pName').value){$('#pName').value=k[0];if(CP_CITY[k[0]]&&!$('#pCity').value)$('#pCity').value=CP_CITY[k[0]];}
  vopCheck();
  qpRegistry();
});
$('#pName').addEventListener('change',()=>{
  const n=$('#pName').value.trim();
  if(CP[n]&&!$('#pIban').value)$('#pIban').value=CP[n];
  if(CP_CITY[n]&&!$('#pCity').value)$('#pCity').value=CP_CITY[n];
  vopCheck();
});
['#pAmt','#pIban','#pName','#pStreet','#pBno','#pCity','#pDesc'].forEach(s=>$(s).addEventListener('input',()=>{$(s).removeAttribute('aria-invalid');$('#pErr').textContent='';}));
$('#pAmt').addEventListener('input',updFee);
$('#pCur').addEventListener('change',updFee);
$('#pFrom').addEventListener('change',updFee);
$('#pVop').addEventListener('click',e=>{const b=e.target.closest('[data-sugg]');if(b){$('#pName').value=b.dataset.sugg;vopCheck();}});
$('#payForm').addEventListener('submit',e=>{
  e.preventDefault();
  const a=acc($('#pFrom').value),cur=$('#pCur').value,amt=parseAmt($('#pAmt').value),iban=fmtIban($('#pIban').value),name=$('#pName').value.trim(),desc=$('#pDesc').value.trim();
  if(!(amt>0))return fieldErr('#pAmt',t('quick.errAmt'));
  const eurAmt=payEur(amt,cur),fee=feeFor(cur);
  if(r2(eurAmt+fee)>a.avail)return fieldErr('#pAmt',t('quick.errFunds',{fee:money(fee),avail:money(a.avail)}));
  if(!ibanOk(iban))return fieldErr('#pIban',t('quick.errIban'));
  if(iban.replace(/\s/g,'')===ibanRaw(a))return fieldErr('#pIban',t('quick.errSameIban'));
  if(!name)return fieldErr('#pName',t('quick.errName'));
  const street=$('#pStreet').value.trim(),bno=$('#pBno').value.trim();
  if(QP_ADDR_REQUIRED&&!street)return fieldErr('#pStreet',t('quick.errStreet'));
  if(QP_ADDR_REQUIRED&&!bno)return fieldErr('#pBno',t('quick.errBno'));
  if(!desc)return fieldErr('#pDesc',t('quick.errDesc'));
  startSign([{tx:null,acc:a.id,cp:name,iban,street,bno,city:$('#pCity').value.trim(),ctry:$('#pCountry').value,desc,cur,amt,eur:eurAmt,kind:cur==='EUR'?'SEPA Inst':'Nacionalni',fee,vop:vopCheck(),entered:nowTs()}],'quick');
  $('#sResp').focus();
});
$('#pCancel').onclick=()=>closeModal('payDlg');
