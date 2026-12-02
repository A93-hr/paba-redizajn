/* ---------- Account cards ---------- */
import {acc,accN,depositOnly,ibanRaw,state,totalAvail,updateAccount,visible} from '../core/store.js';
import {$,money,nf} from '../core/util.js';
import {select} from './detalji.js';
import {depSel} from './interni.js';
import {closeNew} from './potpis.js';
import {filtersChanged,renderList} from './promet.js';
import {registerModal,scrollBehavior,trackOpen} from '../ui/common.js';
import {accountPicker} from '../ui/racun-pick.js';
import {accountMenu,depositAllowed,depositNote} from '../ui/racun-akcije.js';
import {dHR} from '../lib/docs.js';
import {openNewPayment} from '../router.js';
import {t} from '../core/i18n.js';
// Account types shown as a badge (data values stay Croatian)
const TYPE_KEY={'Štedni':'savings','Kredit':'loan','Namjenski':'dedicated'};
const typeLabel=v=>TYPE_KEY[v]?t('promet.accType.'+TYPE_KEY[v]):v;
// Menu ⋯: the shared account menu (ui/racun-akcije.js, ACCOUNT_ACTIONS); Uplata is also a visible button on savings and loan cards
export const menuHTML=a=>`<button class="ghost more" data-accmenu="${a.id}" aria-label="${t('promet.accOptions',{name:a.name})}" aria-haspopup="menu" aria-expanded="false"><i class="ti ti-dots" aria-hidden="true"></i></button>`;
export const depBtnHTML=a=>depositOnly(a)?`<button type="button" class="btn acc-dep" data-deposit="${a.id}"${depositAllowed(a)?'':` disabled title="${depositNote(a)}"`}><i class="ti ti-arrows-right-left" aria-hidden="true"></i>${t('acc.deposit')}</button>`:'';
export const ibanHTML=a=>`<div class="ibanrow"><span class="iban">${a.iban}</span><button class="ghost copy" data-copy="${ibanRaw(a)}" aria-label="${t('promet.copyIbanOf',{name:a.name})}" title="${t('promet.copyIban')}"><i class="ti ti-copy" aria-hidden="true"></i></button></div>`;
export function badgeHTML(a){
  if(a.blocked)return `<span class="badge b-rej">${t('promet.blocked')}</span>`;
  if(a.bal<0&&a.type!=='Kredit')return `<span class="badge b-rej">${t('promet.overdrawn')}</span>`;
  return a.type!=='Transakcijski'?`<span class="badge b-neu">${typeLabel(a.type)}</span>`:'';
}
export function barHTML(a){
  if(a.blocked)return '<div class="bar" aria-hidden="true"><span style="width:100%;background:var(--border-2)"></span></div>';
  if(a.type==='Kredit')return '<div class="bar" aria-hidden="true"></div>';
  if(a.bal<0){const u=Math.min(100,-a.bal/a.limit*100);return `<div class="bar" aria-hidden="true"><span style="width:${u}%;background:var(--danger)"></span><span style="width:${100-u}%;background:var(--border-2)"></span></div>`;}
  const lim=a.limit||0,res=a.res||0,T=a.bal+lim;
  if(!T)return '<div class="bar" aria-hidden="true"></div>';
  return `<div class="bar" aria-hidden="true"><span style="width:${a.bal/T*100}%;background:var(--text)"></span>${lim?`<span style="width:${Math.max(0,lim-res)/T*100}%;background:var(--border-2)"></span>`:''}${res?`<span style="width:${Math.min(res,T)/T*100}%;background:var(--warn)"></span>`:''}</div>`;
}
export function legendHTML(a){
  const it=(c,l)=>`<span title="${l}"><i style="background:${c}"></i>${l}</span>`,p=[];
  if(a.blocked){p.push(it('var(--border-2)',t('promet.legBal',{v:nf.format(a.bal)})));p.push(it('var(--danger)',t('promet.legUnavail')));}
  else if(a.type==='Kredit'&&a.loan){p.push(it('var(--text)',t('acc.debt',{v:money(-a.bal)})));p.push(it('var(--border-2)',t('acc.nextRate',{date:dHR(a.loan.next)+'.',amt:money(a.loan.rate)})));}
  else if(a.bal<0){p.push(it('var(--danger)',t('promet.legOverdrawn',{v:nf.format(-a.bal)})));p.push(it('var(--border-2)',t('promet.legLimit',{v:nf.format(a.limit)})));}
  else{p.push(it('var(--text)',t('promet.legBal',{v:nf.format(a.bal)})));if(a.limit)p.push(it('var(--border-2)',t('promet.legLimit',{v:nf.format(a.limit)})));if(a.res)p.push(it('var(--warn)',t('promet.legReserved',{v:nf.format(a.res)})));if(a.incoming)p.push(it('var(--ok)',t('promet.legIncoming',{v:nf.format(a.incoming)})));}
  return `<div class="legend">${p.join('')}</div>`;
}
// Main amount of a card: available, for a loan the due and unpaid amount (overdue instalments with late interest)
const isLoan=a=>a.type==='Kredit'&&!!a.loan;
const mainAmt=a=>isLoan(a)?(a.loan.due?a.loan.due.amt:0):a.avail;
const mainNeg=a=>isLoan(a)?mainAmt(a)>0:a.avail<0;
const mainCap=a=>t(isLoan(a)?'acc.dueUnpaid':'promet.available');
export function curHTML(a,cur){return a.fx?`<div class="curs" role="group" aria-label="${t('common.currency')}">${[['EUR']].concat(a.fx).map(f=>`<button type="button" data-cur="${f[0]}" aria-pressed="${cur===f[0]}">${f[0]}</button>`).join('')}</div>`:'';}
export function cardHTML(a){
  const cur=state.cur[a.id]||'EUR',f=cur!=='EUR'&&a.fx.find(x=>x[0]===cur);
  const big=f?`${nf.format(f[1])} ${cur}`:money(mainAmt(a));
  const body=f?`<div class="bar" aria-hidden="true"><span style="width:${f[1]?100:0}%;background:var(--text)"></span></div><div class="legend"><span><i style="background:var(--text)"></i>${t('promet.legBal',{v:`${nf.format(f[1])} ${cur}`})}</span><span>${t('promet.fxSub')}</span></div>`:barHTML(a)+legendHTML(a);
  return `<div class="card acc" data-acc="${a.id}"><div class="nm"><button class="acc-sel" aria-pressed="${state.acc===a.id}">${a.name}</button>${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${!f&&mainNeg(a)?'neg':''}">${big}</div><div class="cap">${f?t('promet.available'):mainCap(a)}${f?t('promet.capSub',{cur}):''}</div>${body}${curHTML(a,cur)}${depBtnHTML(a)}${menuHTML(a)}</div>`;
}
export function heroHTML(a){
  const fx=a.fx?`<div class="hero-fx"><div class="sub" style="margin-bottom:4px">${t('promet.fxSubs')}</div>${a.fx.map(f=>`<div class="fxr"><span>${f[0]}</span><span>${nf.format(f[1])}</span></div>`).join('')}<button type="button" class="btn" style="height:30px;margin-top:8px" data-fxacc="${a.id}"><i class="ti ti-arrows-exchange" aria-hidden="true"></i>${t('promet.convert')}</button></div>`:'';
  return `<div class="card hero ${a.fx?'':'nofx'}" data-acc="${a.id}"><div style="min-width:0"><div class="nm"><span>${a.name}</span>${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${mainNeg(a)?'neg':''}">${money(mainAmt(a))}</div><div class="cap">${mainCap(a)}</div>${barHTML(a)}${legendHTML(a)}${depBtnHTML(a)}</div>${fx}${menuHTML(a)}</div>`;
}

export function fits(){const w=$('#accs').clientWidth||900;return Math.max(1,Math.floor((w+12)/262));}
export const perView=()=>Math.min(3,fits(),accN());
export function step(){const tr=$('#track');return tr&&tr.firstElementChild?tr.firstElementChild.getBoundingClientRect().width+12:1;}
export let layoutKey='';
export function renderAccounts(){
  const vis=visible(),box=$('#accs'),per=perView(),over=vis.length>per;
  const prevLeft=$('#track')?$('#track').scrollLeft:0;
  layoutKey=(accN()===1?'single':'car')+':'+per;
  $('#carCtl').innerHTML=accN()===1?'':`<span class="sub">${t('promet.carSum',{n:vis.length,total:`<b style="color:var(--text)">${money(totalAvail())}</b>`})}</span>`+(over?`<span class="sub" id="carCount" style="margin-left:8px" aria-live="polite"></span><button class="ghost" id="carPrev" aria-label="${t('promet.carPrev')}"><i class="ti ti-chevron-left" aria-hidden="true"></i></button><button class="ghost" id="carNext" aria-label="${t('promet.carNext')}"><i class="ti ti-chevron-right" aria-hidden="true"></i></button>`:'');
  if(accN()===1)box.innerHTML=heroHTML(vis[0]);
  else{
    box.innerHTML=`<div class="track" id="track" style="--per:${per}" ${over?`tabindex="0" role="region" aria-label="${t('promet.trackLabel')}"`:''}>${vis.map(cardHTML).join('')}</div>`;
    $('#track').scrollLeft=prevLeft;updateCar();
  }
  const dep=depSel();
  $('#newWrap').hidden=dep;$('#actSlip').hidden=dep;$('#actDeposit').hidden=!dep;
  if(dep)closeNew();
  $('#actTransfer').hidden=accN()===1||dep;
  $('#pickWrap').hidden=accN()===1;
  $('#accPick b').textContent=state.acc==='all'?t('common.allAccounts'):acc(state.acc).name;
  $('#modeInfo').textContent=accN()===1?t('promet.modeSingle'):over?t('promet.modeRibbon',{per,n:vis.length}):t('promet.modeCards',{n:vis.length});
}
export function updateCar(){
  const tr=$('#track'),cnt=$('#carCount');if(!tr||!cnt)return;
  const per=perView(),i=Math.round(tr.scrollLeft/step());
  cnt.textContent=t('promet.carCount',{from:i+1,to:Math.min(i+per,accN()),n:accN()});
  $('#carPrev').setAttribute('aria-disabled',tr.scrollLeft<=2);
  $('#carNext').setAttribute('aria-disabled',tr.scrollLeft+tr.clientWidth>=tr.scrollWidth-2);
}
export function scrollToIdx(i){const tr=$('#track');if(!tr)return;const max=accN()-perView();tr.scrollTo({left:Math.max(0,Math.min(i,max))*step(),behavior:scrollBehavior()});}
export function curIdx(){const tr=$('#track');return tr?Math.round(tr.scrollLeft/step()):0;}
export function revealAcc(id){
  const tr=$('#track');if(!tr)return;
  const c=tr.querySelector(`[data-acc="${id}"]`);if(!c)return;
  const i=[...tr.children].indexOf(c),cur=curIdx();
  if(i<cur||i>=cur+perView())scrollToIdx(i);
}
export function setAcc(id){state.acc=id;renderAccounts();filtersChanged();if(id!=='all')revealAcc(id);}

export let drag=null,dragEnd=0;
document.addEventListener('pointerdown',e=>{
  const tr=e.target.closest('#track');
  if(!tr||e.pointerType!=='mouse'||e.button!==0||e.target.closest('.more,.acc-menu,.ibanrow,.curs'))return;
  drag={tr,x:e.clientX,left:tr.scrollLeft,moved:false};
});
window.addEventListener('pointermove',e=>{
  if(!drag)return;const dx=e.clientX-drag.x;
  if(!drag.moved&&Math.abs(dx)<6)return;
  if(!drag.moved){drag.moved=true;drag.tr.classList.add('dragging');closeAccMenus();}
  drag.tr.scrollLeft=drag.left-dx;
});
window.addEventListener('pointerup',()=>{
  if(!drag)return;const d=drag;drag=null;if(!d.moved)return;
  dragEnd=Date.now();const i=Math.round(d.tr.scrollLeft/step());
  d.tr.classList.remove('dragging');scrollToIdx(i);
});
document.addEventListener('click',e=>{if(Date.now()-dragEnd<80){e.stopPropagation();e.preventDefault();}},true);
document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('#track'))e.preventDefault();});
document.addEventListener('scroll',e=>{closeAccMenus();if(e.target.id==='track')updateCar();},true);
window.addEventListener('resize',closeAccMenus);


// Opens Mjenjačnica with the given account (card menu and the Konvertiraj button on the wide card)
export function openFx(id){location.hash='#/mjenjacnica?racun='+encodeURIComponent(id);}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fxacc]');if(b)openFx(b.dataset.fxacc);});

/* ---------- Account menu (shared component) and renaming ---------- */
// Uplata opens Novo plaćanje as a deposit to the savings or loan account
export const openDeposit=id=>openNewPayment({deposit:id});
export const accMenu=accountMenu({rename:id=>openRename(id),deposit:openDeposit});
export function closeAccMenus(){accMenu.close();}
export let renameId=null;
export function openRename(id){renameId=id;$('#renameIn').value=acc(id).name;$('#renameErr').textContent='';$('#renameDlg').classList.add('open');trackOpen('renameDlg');$('#renameIn').focus();$('#renameIn').select();}
export function closeRename(){
  if(!renameId)return;const id=renameId;renameId=null;$('#renameDlg').classList.remove('open');
  const m=document.querySelector(`[data-acc="${id}"] .more`);if(m)m.focus({preventScroll:true});
}
$('#renameForm').addEventListener('submit',e=>{
  e.preventDefault();const v=$('#renameIn').value.trim();
  if(!v){$('#renameErr').textContent=t('promet.renameEmpty');return;}
  const a=acc(renameId);
  if(v!==a.name){updateAccount(a.id,{name:v});renderAccounts();renderList();if(state.sel)select(state.sel);}
  closeRename();
});
$('#renameIn').addEventListener('input',()=>$('#renameErr').textContent='');
$('#renameCancel').onclick=closeRename;
// Backdrop click closes only if the name is unchanged
registerModal('renameDlg',{close:closeRename,backdrop:()=>!renameId||$('#renameIn').value.trim()===acc(renameId).name});

/* ---------- Account picker in the toolbar (also on Pregled naloga, where the router moves it) ---------- */
const accPicker=accountPicker({btn:$('#accPick'),pop:$('#pickPop'),input:$('#pickIn'),list:$('#pickList'),
  items:()=>[{id:'all',name:t('common.allAccounts'),search:t('promet.allSearch'),right:money(totalAvail())}].concat(visible().map(a=>({id:a.id,name:a.name,sub:a.iban+(a.blocked?t('promet.subBlocked'):''),search:ibanRaw(a)+a.type,right:money(a.avail)}))),
  selected:i=>state.acc===i.id,onPick:i=>setAcc(i.id)});
export const closePick=()=>accPicker.close();
