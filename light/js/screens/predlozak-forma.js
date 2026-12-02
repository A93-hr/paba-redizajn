/* Light copy of ../js/screens/predlozak-forma.js in the advanced version (same flow; links to advanced-only screens go through ./veze.js).
   Changes to the order form, signing or the order data are made in both versions (CLAUDE.md → Dvije verzije). */
/* Novo plaćanje form in template mode: routes #/predlosci/novi and #/predlosci/<id> on index.html.
   Same fields and checks as an order (novo-placanje.js); the amount is a default and optional, no execution date, Instant or signing.
   The template list is route #/predlosci (predlosci.js). */
import {TPL_MAX,tplFields,tplFind} from '../core/nalog.js';
import {acc,deleteTemplate,putTemplate} from '../core/store.js';
import {$,money,nf} from '../core/util.js';
import {dHR} from '../lib/docs.js';
import {askLeave} from '../router.js';
import {PAY_HASH,npAmounts,npCheck,npFill,npRefresh,npReset,npSetMode,npSnap,payDirty,pf} from './novo-placanje.js';
import {closeModal,esc,openModal,registerModal} from '../ui/common.js';
import {t} from '../core/i18n.js';
export const TPL_HASH='#/predlosci/';
const tplRouteId=()=>decodeURIComponent((location.hash.split('?')[0]).slice(TPL_HASH.length))||'novi';
const fmtUsed=s=>s?`${dHR(s.slice(0,10))}. ${s.slice(11)}`:t('tplForm.never');

// Predložak card: payer account, payee and usage (the name is a form field)
export function tplCardRefresh(d){
  const a=acc(pf.acc),tpl=pf.tplId?tplFind(pf.tplId):null,am=npAmounts(d);
  $('#tplInfo').innerHTML=`<dt>${t('tplForm.payerAcc')}</dt><dd>${a?`${esc(a.name)}<br><span class="sub">${a.iban}</span>`:'—'}</dd>
    <dt>${t('tplForm.payee')}</dt><dd>${d.name?esc(d.name):`<span class="muted">${t('tplForm.notEntered')}</span>`}${d.iban?`<br><span class="sub">${esc(d.iban)}</span>`:''}</dd>
    <dt>${t('tplForm.defAmt')}</dt><dd>${am.n?(am.fx?`${nf.format(am.n)} ${d.cur}`:money(am.n)):`<span class="muted">${t('tplForm.noAmt')}</span>`}</dd>
    <dt>${t('tplForm.lastUsed')}</dt><dd>${tpl?fmtUsed(tpl.lastUsed):'—'}</dd>
    <dt>${t('tplForm.uses')}</dt><dd>${tpl?tpl.uses||0:'—'}</dd>`;
  document.querySelectorAll('[data-tact="use"],[data-tact="del"]').forEach(b=>b.hidden=!tpl);
  $('#pbAmt').textContent=$('#np_tName').value.trim()||(tpl?tpl.name:t('tplForm.newTpl'));
  $('#pbTo').textContent=d.name?`→ ${d.name}`:t('tplForm.noPayee');
}
function tplTitle(){
  const tpl=pf.tplId?tplFind(pf.tplId):null;
  $('#payTitle').textContent=tpl?t('tplForm.editTitle',{name:tpl.name}):t('tplForm.newTpl');
  document.title=t('titles.doc',{title:tpl?t('tplForm.edit'):t('tplForm.newTpl')});
}
// Opens the editor for the route; the loaded template is the form's initial (unchanged) state
export function openTplEditor(){
  const id=tplRouteId(),tpl=id==='novi'?null:tplFind(id);
  npSetMode('tpl');
  if(tpl){npFill(tpl,true);pf.tplId=tpl.id;$('#np_tName').value=tpl.name;}
  else{npReset(true);pf.tplId=null;}
  $('#tplMsg').className='pay-msg';
  $('#tplMsg').textContent=id!=='novi'&&!tpl?t('tplForm.notFound'):'';
  if(id!=='novi'&&!tpl)history.replaceState(null,'',TPL_HASH+'novi');
  tplTitle();npRefresh();pf.snap=npSnap();
}
function tplSaveForm(){
  const d=npCheck(false);if(!d)return;
  const old=pf.tplId?tplFind(pf.tplId):null;
  const tpl={id:old?old.id:Date.now(),name:$('#np_tName').value.trim(),acc:pf.acc,f:tplFields(d),uses:old?old.uses||0:0,lastUsed:old?old.lastUsed||null:null};
  putTemplate(tpl,TPL_MAX);
  pf.tplId=tpl.id;history.replaceState(null,'',TPL_HASH+encodeURIComponent(tpl.id));
  tplTitle();npRefresh();pf.snap=npSnap();
  $('#tplMsg').className='pay-msg ok';$('#tplMsg').textContent=t('tplForm.saved');
}
const toList=()=>{location.hash='#/predlosci';};
function tplAct(a){
  if(a==='save')return tplSaveForm();
  if(a==='use'&&pf.tplId)return void(location.hash=`${PAY_HASH}?predlozak=${encodeURIComponent(pf.tplId)}`);
  if(a==='del'&&pf.tplId){const tpl=tplFind(pf.tplId);if(!tpl)return;$('#tplDelTitle').textContent=t('tplForm.delTitle',{name:tpl.name});return openModal('tplDelDlg','#tplDelNo');}
  if(a==='cancel'){if(payDirty())askLeave(toList);else toList();}
}
document.querySelectorAll('[data-tact]').forEach(b=>b.addEventListener('click',()=>tplAct(b.dataset.tact)));
$('#np_tName').addEventListener('input',()=>{$('#tplMsg').textContent='';npRefresh();});
$('#tplDelNo').addEventListener('click',()=>closeModal('tplDelDlg'));
$('#tplDelYes').addEventListener('click',()=>{const id=pf.tplId;closeModal('tplDelDlg');deleteTemplate(id);pf.snap=npSnap();toList();});
registerModal('tplDelDlg');
