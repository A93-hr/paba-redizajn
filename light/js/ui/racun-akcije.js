/* Light copy of ../js/ui/racun-akcije.js in the advanced version (the account menu must be the same in both versions). */
/* Account actions: the menu ⋯ on the account cards (both versions). ACCOUNT_ACTIONS is the one definition of
   its items, in this order: Uplata (savings and loan accounts), Prometi, Izvodi, Kopiraj IBAN, line, Promijeni naziv računa,
   Promijeni e-mail za slanje izvadaka, Limiti, Mjenjačnica (pokriće naloga) (accounts with foreign sub-accounts). A blocked account
   keeps only Prometi, Izvodi and Kopiraj IBAN (the rest disabled, "Račun je blokiran"); savings and loan accounts have no Limiti
   and no Mjenjačnica. One floating menu (rowMenu: placed under ⋯, arrows, Home/End, Escape back to ⋯). The screen gives the
   rename and deposit handlers (accountMenu). Limiti: modal with the daily and per-order payment limit, changed with a signature. */
import {parseAmt} from '../core/nalog.js';
import {acc,depositOnly,ibanRaw,updateAccount} from '../core/store.js';
import {t} from '../core/i18n.js';
import {money} from '../core/util.js';
import {openDelivery} from './dostava.js';
import {moneyInput} from './iznos.js';
import {rowMenu} from './rowmenu.js';
import {announce,bindResp,checkResp,closeModal,copyWithFeedback,esc,makeChallenge,onModalClose,openModal,registerModal,showChallenge} from './common.js';
export const ACCOUNT_ACTIONS=[
  {a:'deposit',i:'arrows-right-left',l:t('acc.deposit'),only:a=>depositOnly(a)},
  {a:'tx',i:'list-details',l:t('nav.prometi'),always:true},
  {a:'stmt',i:'file-text',l:t('nav.izvodi'),always:true},
  {a:'copy',i:'copy',l:t('promet.copyIban'),always:true},
  {sep:true},
  {a:'rename',i:'pencil',l:t('promet.actRename')},
  {a:'email',i:'mail',l:t('promet.actEmail')},
  {a:'limits',i:'gauge',l:t('promet.actLimits'),only:a=>!depositOnly(a)},
  {a:'fx',i:'arrows-exchange',l:t('promet.actFx'),only:a=>!depositOnly(a)&&!!(a.fx&&a.fx.length)}];
// Savings products may forbid extra deposits (mock: noDeposits on the account; every mock savings account allows them)
export const depositAllowed=a=>depositOnly(a)&&!a.blocked&&!a.noDeposits;
export const depositNote=a=>a.blocked?t('acc.blocked'):a.noDeposits?t('acc.noDeposits'):'';
function itemsHTML(a){
  return ACCOUNT_ACTIONS.filter(x=>x.sep||!x.only||x.only(a)).map(x=>{
    if(x.sep)return '<div class="acc-sep" role="separator"></div>';
    const off=x.a==='deposit'?!depositAllowed(a):a.blocked&&!x.always,why=x.a==='deposit'?depositNote(a):t('acc.blocked');
    return `<button type="button" role="menuitem" data-m="${x.a}"${off?' disabled':''}><i class="ti ti-${x.i}" aria-hidden="true"></i><span>${x.l}${off&&why?`<span class="sub acc-why">${esc(why)}</span>`:''}</span></button>`;
  }).join('');
}
const menuEl=document.createElement('div');menuEl.className='card acc-menu ord-menu';menuEl.setAttribute('role','menu');document.body.appendChild(menuEl);
let handlers={};
const menu=rowMenu(menuEl,{
  render:id=>{const a=acc(id);if(!a)return '';menuEl.setAttribute('aria-label',t('promet.accOptions',{name:a.name}));return itemsHTML(a);},
  onAct:(m,id,btn)=>runAction(m,id,btn)});
// h: {rename(id), deposit(id)} from the screen; returns the menu (toggle(btn, id), close())
export function accountMenu(h){handlers=Object.assign({},handlers,h);return menu;}
export function runAction(m,id,btn){
  const a=acc(id);if(!a)return;
  if(m==='deposit'){if(depositAllowed(a)&&handlers.deposit)handlers.deposit(id);}
  else if(m==='tx')location.hash='#/prometi?racun='+encodeURIComponent(id);
  else if(m==='stmt')location.hash='#/izvodi?racun='+encodeURIComponent(id);
  else if(m==='copy'){copyWithFeedback(btn,ibanRaw(a),true);announce(t('acc.copied',{name:a.name}));}
  else if(a.blocked)return;
  else if(m==='rename'&&handlers.rename)handlers.rename(id);
  else if(m==='email')openDelivery(id,()=>announce(t('promet.deliverySaved',{name:a.name})));
  else if(m==='limits')openLimits(id);
  else if(m==='fx')location.hash='#/mjenjacnica?racun='+encodeURIComponent(id);
}

/* ---- Limiti: daily and per-order payment limit (mock, saved on the account), changed with challenge/response ---- */
const LIMIT_MAX=1000000;
export const limitsOf=a=>Object.assign(a.owner==='osoba'?{daily:10000,single:5000}:{daily:50000,single:20000},a.limits||{});
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="limDlg">
  <form class="card dlg" id="limForm" role="dialog" aria-modal="true" aria-labelledby="limTitle" novalidate>
    <h3 id="limTitle">${t('limits.title')}</h3>
    <p class="sub lim-acc" id="limAcc"></p>
    <div id="limEdit">
      <p class="sub" id="limCur"></p>
      <label class="fld">${t('limits.daily')}<input id="limDaily" class="amtin" inputmode="numeric" autocomplete="off" aria-describedby="limDaily_e"><span class="ferr" id="limDaily_e"></span></label>
      <label class="fld">${t('limits.single')}<input id="limSingle" class="amtin" inputmode="numeric" autocomplete="off" aria-describedby="limSingle_e"><span class="ferr" id="limSingle_e"></span></label>
      <div class="chal"><span class="sub">${t('limits.chal')}</span><b id="limChal"></b></div>
      <label class="fld">${t('limits.resp')}<input id="limResp" inputmode="numeric" autocomplete="one-time-code" aria-describedby="limErr"></label>
      <button type="button" class="linkbtn" id="limMock">${t('limits.mock')}<span class="badge b-neu dev-badge">Dev</span></button>
      <div class="err" id="limErr" role="alert"></div>
      <div class="dlg-actions"><button type="button" class="btn" id="limCancel">${t('common.cancel')}</button><button type="submit" class="btn primary"><i class="ti ti-signature" aria-hidden="true"></i>${t('limits.save')}</button></div>
    </div>
    <div id="limDone" hidden><div class="stinfo" id="limDoneTxt" role="status"></div><div class="dlg-actions"><button type="button" class="btn primary" id="limClose">${t('common.close')}</button></div></div>
  </form></div>`);
const q=s=>document.querySelector(s);
let lim=null; // {id, ch, done}
moneyInput(q('#limDaily'));moneyInput(q('#limSingle'));
bindResp(q('#limResp'),q('#limErr'));
export function openLimits(id){
  const a=acc(id);if(!a||a.blocked||depositOnly(a))return;
  const L=limitsOf(a);lim={id,ch:makeChallenge(),done:false};
  q('#limAcc').textContent=`${a.name} · ${a.iban}`;
  q('#limCur').textContent=t('limits.current',{d:money(L.daily),s:money(L.single)});
  q('#limDaily').value=money(L.daily).replace(' EUR','');q('#limSingle').value=money(L.single).replace(' EUR','');
  ['#limDaily','#limSingle'].forEach(s=>{q(s).removeAttribute('aria-invalid');q(s+'_e').textContent='';});
  q('#limResp').value='';q('#limResp').removeAttribute('aria-invalid');q('#limErr').textContent='';
  showChallenge(q('#limChal'),lim.ch,c=>{if(lim)lim.ch=c;});
  q('#limEdit').hidden=false;q('#limDone').hidden=true;
  openModal('limDlg','#limDaily');
}
q('#limMock').addEventListener('click',()=>{if(lim){q('#limResp').value=lim.ch.resp;q('#limResp').focus();}});
q('#limCancel').addEventListener('click',()=>closeModal('limDlg'));
q('#limClose').addEventListener('click',()=>closeModal('limDlg'));
q('#limForm').addEventListener('submit',e=>{
  e.preventDefault();if(!lim||lim.done)return;
  const d=parseAmt(q('#limDaily').value),s=parseAmt(q('#limSingle').value),err={};
  if(!(d>0))err.limDaily=t('limits.errAmt');else if(d>LIMIT_MAX)err.limDaily=t('limits.errMax',{max:money(LIMIT_MAX)});
  if(!(s>0))err.limSingle=t('limits.errAmt');else if(d>0&&s>d)err.limSingle=t('limits.errSingle');
  ['limDaily','limSingle'].forEach(k=>{const i=q('#'+k);if(err[k])i.setAttribute('aria-invalid','true');else i.removeAttribute('aria-invalid');q(`#${k}_e`).textContent=err[k]||'';});
  const first=Object.keys(err)[0];if(first){q('#'+first).focus();return;}
  if(!checkResp(q('#limResp'),q('#limErr'),lim.ch))return;
  const a=acc(lim.id);updateAccount(a.id,{limits:{daily:d,single:s}});lim.done=true;
  q('#limDoneTxt').textContent=t('limits.done',{name:a.name,d:money(d),s:money(s)});
  q('#limEdit').hidden=true;q('#limDone').hidden=false;q('#limClose').focus();
  announce(q('#limDoneTxt').textContent);
});
registerModal('limDlg',{backdrop:()=>!lim||lim.done});
onModalClose('limDlg',()=>{lim=null;return false;});
