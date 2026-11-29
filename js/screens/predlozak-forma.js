/* Novo plaćanje form in template mode: routes #/predlosci/novi and #/predlosci/<id> on index.html.
   Same fields and checks as an order (novo-placanje.js); the amount is a default and optional, no execution date, Hitno, Instant or signing.
   The template list is route #/predlosci (predlosci.js). */
import {TPL_MAX,tplFields,tplFind} from '../core/nalog.js';
import {acc,deleteTemplate,putTemplate} from '../core/store.js';
import {$,money,nf} from '../core/util.js';
import {dHR} from '../lib/docs.js';
import {askLeave} from '../router.js';
import {PAY_HASH,npAmounts,npCheck,npFill,npRefresh,npReset,npSetMode,npSnap,payDirty,pf} from './novo-placanje.js';
import {closeModal,esc,openModal,registerModal} from '../ui/common.js';
export const TPL_HASH='#/predlosci/';
const tplRouteId=()=>decodeURIComponent((location.hash.split('?')[0]).slice(TPL_HASH.length))||'novi';
const fmtUsed=s=>s?`${dHR(s.slice(0,10))}. ${s.slice(11)}`:'nikad';

// Predložak card: payer account, payee and usage (the name is a form field)
export function tplCardRefresh(d){
  const a=acc(pf.acc),t=pf.tplId?tplFind(pf.tplId):null,am=npAmounts(d);
  $('#tplInfo').innerHTML=`<dt>Račun platitelja</dt><dd>${a?`${esc(a.name)}<br><span class="sub">${a.iban}</span>`:'—'}</dd>
    <dt>Primatelj</dt><dd>${d.name?esc(d.name):'<span class="muted">nije upisan</span>'}${d.iban?`<br><span class="sub">${esc(d.iban)}</span>`:''}</dd>
    <dt>Zadani iznos</dt><dd>${am.n?(am.fx?`${nf.format(am.n)} ${d.cur}`:money(am.n)):'<span class="muted">bez iznosa</span>'}</dd>
    <dt>Zadnja upotreba</dt><dd>${t?fmtUsed(t.lastUsed):'—'}</dd>
    <dt>Broj upotreba</dt><dd>${t?t.uses||0:'—'}</dd>`;
  document.querySelectorAll('[data-tact="use"],[data-tact="del"]').forEach(b=>b.hidden=!t);
  $('#pbAmt').textContent=$('#np_tName').value.trim()||(t?t.name:'Novi predložak');
  $('#pbTo').textContent=d.name?`→ ${d.name}`:'Primatelj nije upisan';
}
function tplTitle(){
  const t=pf.tplId?tplFind(pf.tplId):null;
  $('#payTitle').textContent=t?`Uredi predložak · ${t.name}`:'Novi predložak';
  document.title=`Partner banka – ${t?'Uredi predložak':'Novi predložak'} (redizajn 2027)`;
}
// Opens the editor for the route; the loaded template is the form's initial (unchanged) state
export function openTplEditor(){
  const id=tplRouteId(),t=id==='novi'?null:tplFind(id);
  npSetMode('tpl');
  if(t){npFill(t,true);pf.tplId=t.id;$('#np_tName').value=t.name;}
  else{npReset(true);pf.tplId=null;}
  $('#tplMsg').className='pay-msg';
  $('#tplMsg').textContent=id!=='novi'&&!t?'Predložak nije pronađen; možete spremiti novi.':'';
  if(id!=='novi'&&!t)history.replaceState(null,'',TPL_HASH+'novi');
  tplTitle();npRefresh();pf.snap=npSnap();
}
function tplSaveForm(){
  const d=npCheck(false);if(!d)return;
  const old=pf.tplId?tplFind(pf.tplId):null;
  const t={id:old?old.id:Date.now(),name:$('#np_tName').value.trim(),acc:pf.acc,f:tplFields(d),uses:old?old.uses||0:0,lastUsed:old?old.lastUsed||null:null};
  putTemplate(t,TPL_MAX);
  pf.tplId=t.id;history.replaceState(null,'',TPL_HASH+encodeURIComponent(t.id));
  tplTitle();npRefresh();pf.snap=npSnap();
  $('#tplMsg').className='pay-msg ok';$('#tplMsg').textContent='Predložak je spremljen.';
}
const toList=()=>{location.hash='#/predlosci';};
function tplAct(a){
  if(a==='save')return tplSaveForm();
  if(a==='use'&&pf.tplId)return void(location.hash=`${PAY_HASH}?predlozak=${encodeURIComponent(pf.tplId)}`);
  if(a==='del'&&pf.tplId){const t=tplFind(pf.tplId);if(!t)return;$('#tplDelTitle').textContent=`Obrisati predložak „${t.name}”?`;return openModal('tplDelDlg','#tplDelNo');}
  if(a==='cancel'){if(payDirty())askLeave(toList);else toList();}
}
document.querySelectorAll('[data-tact]').forEach(b=>b.addEventListener('click',()=>tplAct(b.dataset.tact)));
$('#np_tName').addEventListener('input',()=>{$('#tplMsg').textContent='';npRefresh();});
$('#tplDelNo').addEventListener('click',()=>closeModal('tplDelDlg'));
$('#tplDelYes').addEventListener('click',()=>{const id=pf.tplId;closeModal('tplDelDlg');deleteTemplate(id);pf.snap=npSnap();toList();});
registerModal('tplDelDlg');
