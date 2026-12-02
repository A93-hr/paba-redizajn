/* Light copy of ../js/screens/interni.js in the advanced version (same flow; links to advanced-only screens go through ./veze.js).
   Changes to the order form, signing or the order data are made in both versions (CLAUDE.md → Dvije verzije). */
/* ---------- Internal orders: payment to savings or a loan, and transfers between own accounts ---------- */
import {parseAmt} from '../core/nalog.js';
import {acc,addOrder,depositOnly,nextOrderNo,nextTxId,partija,payAccounts,state,updateAccount,visible} from '../core/store.js';
import {$,TODAY,USER,money,nowHM,nowTs,r2} from '../core/util.js';
import {select} from './veze.js';
import {renderAccounts} from './veze.js';
import {updateRangeLbl} from './veze.js';
import {focusTx} from './veze.js';
import {closeModal,esc,openModal,setSeg} from '../ui/common.js';
import {t} from '../core/i18n.js';
// No signature or fee, executed at once; books an outflow on the source and an inflow on the target account
export const depSel=()=>state.acc!=='all'&&depositOnly(acc(state.acc));
export const accOpt=a=>`<option value="${a.id}">${t('quick.accOpt',{name:esc(a.name),iban:a.iban,avail:money(a.avail)})}</option>`;
export const intTargets=fromId=>visible().filter(a=>!a.blocked&&a.id!==fromId);
export let intMode=null,depTo=null;
// mode 'dep': payment to the selected savings or loan account; 'tr': transfer from the selected account
export function openInternal(mode){
  if(mode==='dep'&&!depSel())return;
  const src=payAccounts(),to=mode==='dep'?acc(state.acc):null;
  intMode=mode;depTo=to;
  $('#depTitle').textContent=mode==='tr'?t('transfer.titleTr'):to.type==='Kredit'?t('transfer.titleLoan'):t('transfer.titleSav');
  $('#depInfo').innerHTML=(to?`${t('transfer.toAcc',{name:`<b>${esc(to.name)}</b>`,iban:to.iban})}<br>`:'')+t('transfer.info');
  $('#depFrom').innerHTML=src.map(accOpt).join('');
  if(mode==='tr'&&src.some(a=>a.id===state.acc))$('#depFrom').value=state.acc;
  $('#depToWrap').hidden=mode!=='tr';
  $('#depTo').innerHTML='';if(mode==='tr')fillTargets();
  const ok=src.length&&(mode!=='tr'||$('#depTo').options.length);
  $('#depFrom').disabled=$('#depTo').disabled=$('#depGo').disabled=!ok;
  $('#depAmt').value='';$('#depAmt').removeAttribute('aria-invalid');
  $('#depErr').textContent=ok?'':mode==='tr'?t('transfer.noTr'):t('transfer.noDep');
  updDep();
  openModal('depDlg','#depAmt');
}
export function fillTargets(){
  const keep=$('#depTo').value,l=intTargets($('#depFrom').value);
  $('#depTo').innerHTML=l.map(accOpt).join('');
  if(l.some(a=>a.id===keep))$('#depTo').value=keep;
}
export function updDep(){
  const a=acc($('#depFrom').value),el=$('#depFee');
  el.hidden=!a;if(!a)return;
  const over=parseAmt($('#depAmt').value)>a.avail;
  el.className='feeline'+(over?' bad':'');
  el.innerHTML=t('transfer.fee',{fee:money(0),avail:money(a.avail)})+(over?t('transfer.over'):'');
}
$('#depAmt').addEventListener('input',()=>{$('#depAmt').removeAttribute('aria-invalid');$('#depErr').textContent='';updDep();});
$('#depFrom').addEventListener('change',()=>{if(intMode==='tr')fillTargets();updDep();});
$('#depForm').addEventListener('submit',e=>{
  e.preventDefault();
  const from=acc($('#depFrom').value),to=intMode==='tr'?acc($('#depTo').value):depTo,amt=parseAmt($('#depAmt').value),inp=$('#depAmt');
  const bad=m=>{inp.setAttribute('aria-invalid','true');$('#depErr').textContent=m;inp.focus();};
  if(!from||!to||from===to)return;
  if(!(amt>0))return bad(t('quick.errAmt'));
  if(amt>from.avail)return bad(t('transfer.errFunds',{avail:money(from.avail)}));
  const desc=`${depositOnly(to)?'Uplata':'Prijenos'} na ${to.name} - ${partija(to)}`;
  const ts=nowTs(),base={d:TODAY,tm:nowHM(),t:desc,kind:'Interni',st:'ok',ic:'arrows-right-left',exec:'Instant',costOpt:null,balAfter:null};
  const out=Object.assign({via:'transfer',id:nextTxId(),no:nextOrderNo(),acc:from.id,amt:-amt,cp:`${to.name} (vlastiti)`,iban:to.iban,fee:0,purpose:'INTC',purposeCat:'INTC',audit:[{u:USER,a:'UNOS',ts},{u:USER,a:'IZVRŠENJE',ts}]},base);
  const inc=Object.assign({id:nextTxId(),acc:to.id,amt,cp:`${from.name} (vlastiti)`,iban:from.iban,fee:null,purpose:null,purposeCat:null,audit:[]},base);
  updateAccount(from.id,{bal:r2(from.bal-amt),avail:r2(from.avail-amt)},{silent:true});updateAccount(to.id,{bal:r2(to.bal+amt),avail:r2(to.avail+amt)},{silent:true});
  addOrder(out,inc);
  state.period='month';state.type='all';state.q='';state.sort=null;
  setSeg('#periodSeg','month');setSeg('#typeSeg','all');updateRangeLbl();
  closeModal('depDlg');
  // Details open the item of the selected account: the inflow on the target, otherwise the outflow
  const show=state.acc===to.id?inc:out;
  renderAccounts();select(show.id);focusTx(show.id);
});
$('#depCancel').onclick=()=>closeModal('depDlg');
// Light: Računi opens the modal (Prijenos button, Uplata on a savings or loan card), main.js registers the actions
