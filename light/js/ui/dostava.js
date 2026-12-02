/* Light copy of ../js/ui/dostava.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Statement delivery (mock): e-mail, format and frequency per account, saved in store.js (getDelivery, setDelivery).
   The same modal opens from the account card ("Promijeni e-mail za slanje izvadaka") and from Izvodi.
   The modal adds itself to the page when the module is imported. */
import {t} from '../core/i18n.js';
import {acc,getDelivery,setDelivery} from '../core/store.js';
import {registerModal,trackOpen} from './common.js';
export const DELIV_FMT={pdf:'PDF',camt:'CAMT.053'};
export const DELIV_FREQ={daily:t('delivery.daily'),monthly:t('delivery.monthly')};
export const deliveryOf=id=>Object.assign({email:'',fmt:'pdf',freq:'daily'},getDelivery(id));
export let delivCtx=null; // {id, onSave, back}

document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="delivDlg">
  <form class="card dlg" id="delivForm" role="dialog" aria-modal="true" aria-labelledby="delivTitle" style="width:min(460px,92vw)" novalidate>
    <h3 id="delivTitle">${t('delivery.title')}</h3>
    <div class="sub" id="delivAcc" style="white-space:normal;margin:-6px 0 12px"></div>
    <label class="fld">${t('delivery.email')}<input id="delivEmail" type="email" inputmode="email" autocomplete="email" spellcheck="false" aria-describedby="delivErr"></label>
    <fieldset class="dfs"><legend>${t('delivery.fmt')}</legend><div class="dopts">
      <label class="opt"><input type="radio" name="delivFmt" value="pdf"><span><b>PDF</b></span></label>
      <label class="opt"><input type="radio" name="delivFmt" value="camt"><span><b>CAMT.053</b></span></label>
    </div></fieldset>
    <fieldset class="dfs"><legend>${t('delivery.freq')}</legend><div class="dopts">
      <label class="opt"><input type="radio" name="delivFreq" value="daily"><span><b>${t('delivery.daily')}</b><span class="sub">${t('delivery.dailySub')}</span></span></label>
      <label class="opt"><input type="radio" name="delivFreq" value="monthly"><span><b>${t('delivery.monthly')}</b><span class="sub">${t('delivery.monthlySub')}</span></span></label>
    </div></fieldset>
    <div class="err" id="delivErr" role="alert"></div>
    <div class="dlg-actions"><button type="button" class="btn" id="delivCancel">${t('common.cancel')}</button><button type="submit" class="btn primary">${t('common.save')}</button></div>
  </form>
</div>`);

export function openDelivery(id,onSave){
  const a=acc(id),d=deliveryOf(id),q=s=>document.querySelector(s);
  delivCtx={id,onSave,back:document.activeElement};
  q('#delivAcc').textContent=`${a.name} · ${a.iban}`;
  q('#delivEmail').value=d.email;q('#delivEmail').removeAttribute('aria-invalid');q('#delivErr').textContent='';
  q(`#delivForm input[name=delivFmt][value=${d.fmt}]`).checked=true;
  q(`#delivForm input[name=delivFreq][value=${d.freq}]`).checked=true;
  q('#delivDlg').classList.add('open');trackOpen('delivDlg');delivCtx.snap=delivSnap();
  setTimeout(()=>q('#delivEmail').focus(),0);
}
export function closeDelivery(){
  const dlg=document.getElementById('delivDlg');if(!dlg.classList.contains('open'))return;
  dlg.classList.remove('open');
  const b=delivCtx&&delivCtx.back;delivCtx=null;if(b&&b.focus)b.focus();
}
document.getElementById('delivForm').addEventListener('submit',e=>{
  e.preventDefault();
  const q=s=>document.querySelector(s),inp=q('#delivEmail'),email=inp.value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)){inp.setAttribute('aria-invalid','true');q('#delivErr').textContent=email?t('delivery.badEmail'):t('delivery.noEmail');inp.focus();return;}
  setDelivery(delivCtx.id,{email,fmt:q('#delivForm input[name=delivFmt]:checked').value,freq:q('#delivForm input[name=delivFreq]:checked').value});
  const cb=delivCtx.onSave,id=delivCtx.id;
  closeDelivery();
  if(cb)cb(id);
});
document.getElementById('delivEmail').addEventListener('input',()=>{document.getElementById('delivEmail').removeAttribute('aria-invalid');document.getElementById('delivErr').textContent='';});
document.getElementById('delivCancel').addEventListener('click',closeDelivery);
// Form state on opening; a backdrop click closes only if nothing changed
function delivSnap(){const q=s=>document.querySelector(s);return [q('#delivEmail').value.trim(),(q('#delivForm input[name=delivFmt]:checked')||{}).value,(q('#delivForm input[name=delivFreq]:checked')||{}).value].join('|');}
registerModal('delivDlg',{close:closeDelivery,backdrop:()=>!delivCtx||delivSnap()===delivCtx.snap});
