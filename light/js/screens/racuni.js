/* Light Računi (route #/): the account cards as in advanced (copied from js/screens/promet-racuni.js: cardHTML, heroHTML, badge, bar,
   legend, currency chips, ribbon with arrows and dragging; at most 3 cards in a row, one account is a wide card). The account name is a
   link over the whole card that opens Prometi of the account (Light has no account selection on Računi). Uplata (savings and loan
   accounts) and the shared menu ⋯ (ui/racun-akcije.js). Below: banner for unsigned orders and this month's transactions. Transfer and
   payment slip are flows registered by main.js (setAccAction); Uplata opens Novo plaćanje as a deposit. */
import {ST} from '../core/seed.js';
import {TX,acc,depositOnly,ibanRaw,isVisible,state,subscribe,totalAvail,updateAccount,visible} from '../core/store.js';
import {$,TODAY,eur,lastDay,money,nf,r2} from '../core/util.js';
import {dHR,makeConfirmations,txNo} from '../lib/docs.js';
import {openNewPayment} from '../router.js';
import {canReuse,openDetail} from './detalji.js';
import {accountMenu,depositAllowed,depositNote} from '../ui/racun-akcije.js';
import {copyWithFeedback,esc,registerModal,scrollBehavior,trackOpen} from '../ui/common.js';
// Namespace import, so t() is never confused with a transaction variable
import * as i18n from '../core/i18n.js';
const T=(k,p)=>i18n.t(k,p);
let shown=false;
// Flows registered by main.js: transfer (from), payment slip
const flows={transfer:null,slip:null};
export function setAccAction(k,fn){flows[k]=fn;if(shown)render();}

/* ---- Card markup (as advanced) ---- */
const TYPE_KEY={'Štedni':'savings','Kredit':'loan','Namjenski':'dedicated'};
const typeLabel=v=>TYPE_KEY[v]?T('promet.accType.'+TYPE_KEY[v]):v;
const menuHTML=a=>`<button type="button" class="ghost more" data-accmenu="${a.id}" aria-label="${T('promet.accOptions',{name:esc(a.name)})}" aria-haspopup="menu" aria-expanded="false"><i class="ti ti-dots" aria-hidden="true"></i></button>`;
const depBtnHTML=a=>depositOnly(a)?`<button type="button" class="btn acc-dep" data-deposit="${a.id}"${depositAllowed(a)?'':` disabled title="${esc(depositNote(a))}"`}><i class="ti ti-arrows-right-left" aria-hidden="true"></i>${T('acc.deposit')}</button>`:'';
const ibanHTML=a=>`<div class="ibanrow"><span class="iban">${a.iban}</span><button type="button" class="ghost copy" data-copy="${a.id}" aria-label="${T('promet.copyIbanOf',{name:esc(a.name)})}" title="${T('promet.copyIban')}"><i class="ti ti-copy" aria-hidden="true"></i></button></div>`;
const nameHTML=a=>`<a class="acc-sel" href="#/prometi?racun=${encodeURIComponent(a.id)}" aria-label="${T('lt.acc.openTx',{name:esc(a.name)})}">${esc(a.name)}</a>`;
function badgeHTML(a){
  if(a.blocked)return `<span class="badge b-rej">${T('promet.blocked')}</span>`;
  if(a.bal<0&&a.type!=='Kredit')return `<span class="badge b-rej">${T('promet.overdrawn')}</span>`;
  return a.type!=='Transakcijski'?`<span class="badge b-neu">${typeLabel(a.type)}</span>`:'';
}
function barHTML(a){
  if(a.blocked)return '<div class="bar" aria-hidden="true"><span style="width:100%;background:var(--border-2)"></span></div>';
  if(a.type==='Kredit')return '<div class="bar" aria-hidden="true"></div>';
  if(a.bal<0){const u=Math.min(100,-a.bal/a.limit*100);return `<div class="bar" aria-hidden="true"><span style="width:${u}%;background:var(--danger)"></span><span style="width:${100-u}%;background:var(--border-2)"></span></div>`;}
  const lim=a.limit||0,res=a.res||0,tot=a.bal+lim;
  if(!tot)return '<div class="bar" aria-hidden="true"></div>';
  return `<div class="bar" aria-hidden="true"><span style="width:${a.bal/tot*100}%;background:var(--text)"></span>${lim?`<span style="width:${Math.max(0,lim-res)/tot*100}%;background:var(--border-2)"></span>`:''}${res?`<span style="width:${Math.min(res,tot)/tot*100}%;background:var(--warn)"></span>`:''}</div>`;
}
function legendHTML(a){
  const it=(c,l)=>`<span title="${l}"><i style="background:${c}"></i>${l}</span>`,p=[];
  if(a.blocked){p.push(it('var(--border-2)',T('promet.legBal',{v:nf.format(a.bal)})));p.push(it('var(--danger)',T('promet.legUnavail')));}
  else if(a.type==='Kredit'&&a.loan){p.push(it('var(--text)',T('acc.debt',{v:money(-a.bal)})));p.push(it('var(--border-2)',T('acc.nextRate',{date:dHR(a.loan.next)+'.',amt:money(a.loan.rate)})));}
  else if(a.bal<0){p.push(it('var(--danger)',T('promet.legOverdrawn',{v:nf.format(-a.bal)})));p.push(it('var(--border-2)',T('promet.legLimit',{v:nf.format(a.limit)})));}
  else{p.push(it('var(--text)',T('promet.legBal',{v:nf.format(a.bal)})));if(a.limit)p.push(it('var(--border-2)',T('promet.legLimit',{v:nf.format(a.limit)})));if(a.res)p.push(it('var(--warn)',T('promet.legReserved',{v:nf.format(a.res)})));if(a.incoming)p.push(it('var(--ok)',T('promet.legIncoming',{v:nf.format(a.incoming)})));}
  return `<div class="legend">${p.join('')}</div>`;
}
// Main amount of a card: available, for a loan the due and unpaid amount (overdue instalments with late interest)
const isLoan=a=>a.type==='Kredit'&&!!a.loan;
const mainAmt=a=>isLoan(a)?(a.loan.due?a.loan.due.amt:0):a.avail;
const mainNeg=a=>isLoan(a)?mainAmt(a)>0:a.avail<0;
const mainCap=a=>T(isLoan(a)?'acc.dueUnpaid':'promet.available');
const curHTML=(a,cur)=>a.fx?`<div class="curs" role="group" aria-label="${T('common.currency')}">${[['EUR']].concat(a.fx).map(f=>`<button type="button" data-cur="${f[0]}" data-curacc="${a.id}" aria-pressed="${cur===f[0]}">${f[0]}</button>`).join('')}</div>`:'';
function cardHTML(a){
  const cur=state.cur[a.id]||'EUR',f=cur!=='EUR'&&a.fx.find(x=>x[0]===cur);
  const big=f?`${nf.format(f[1])} ${cur}`:money(mainAmt(a));
  const body=f?`<div class="bar" aria-hidden="true"><span style="width:${f[1]?100:0}%;background:var(--text)"></span></div><div class="legend"><span><i style="background:var(--text)"></i>${T('promet.legBal',{v:`${nf.format(f[1])} ${cur}`})}</span><span>${T('promet.fxSub')}</span></div>`:barHTML(a)+legendHTML(a);
  return `<div class="card acc" data-acc="${a.id}"><div class="nm">${nameHTML(a)}${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${!f&&mainNeg(a)?'neg':''}">${big}</div><div class="cap">${f?T('promet.available'):mainCap(a)}${f?T('promet.capSub',{cur}):''}</div>${body}${curHTML(a,cur)}${depBtnHTML(a)}${menuHTML(a)}</div>`;
}
function heroHTML(a){
  const fx=a.fx?`<div class="hero-fx"><div class="sub l-hero-fxh">${T('promet.fxSubs')}</div>${a.fx.map(f=>`<div class="fxr${f[1]?'':' l-zero'}"><span>${f[0]}</span><span>${nf.format(f[1])}</span></div>`).join('')}<button type="button" class="btn l-hero-conv" data-fxacc="${a.id}"><i class="ti ti-arrows-exchange" aria-hidden="true"></i>${T('promet.convert')}</button></div>`:'';
  return `<div class="card hero acc-hero ${a.fx?'':'nofx'}" data-acc="${a.id}"><div class="l-hero-main"><div class="nm">${nameHTML(a)}${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${mainNeg(a)?'neg':''}">${money(mainAmt(a))}</div><div class="cap">${mainCap(a)}</div>${barHTML(a)}${legendHTML(a)}${depBtnHTML(a)}</div>${fx}${menuHTML(a)}</div>`;
}

/* ---- Ribbon: at most 3 cards in a row, more accounts scroll with arrows or by dragging (as advanced) ---- */
const fits=()=>{const w=$('#accs').clientWidth||900;return Math.max(1,Math.floor((w+12)/262));};
const perView=()=>Math.min(3,fits(),visible().length);
const step=()=>{const tr=$('#track');return tr&&tr.firstElementChild?tr.firstElementChild.getBoundingClientRect().width+12:1;};
function renderCards(){
  const vis=visible(),n=vis.length,box=$('#accs'),per=perView(),over=n>per;
  const prevLeft=$('#track')?$('#track').scrollLeft:0;
  $('#carCtl').innerHTML=(n?`<span class="sub">${T('promet.carSum',{n,total:`<b class="l-total">${money(totalAvail())}</b>`})}</span>`:'')+(over?`<span class="sub" id="carCount" aria-live="polite"></span><button type="button" class="ghost" id="carPrev" aria-label="${T('promet.carPrev')}"><i class="ti ti-chevron-left" aria-hidden="true"></i></button><button type="button" class="ghost" id="carNext" aria-label="${T('promet.carNext')}"><i class="ti ti-chevron-right" aria-hidden="true"></i></button>`:'');
  if(n===1){box.innerHTML=heroHTML(vis[0]);return;}
  box.innerHTML=`<div class="track" id="track" style="--per:${per}" ${over?`tabindex="0" role="region" aria-label="${T('promet.trackLabel')}"`:''}>${vis.map(cardHTML).join('')}</div>`;
  $('#track').scrollLeft=prevLeft;updateCar();
}
function updateCar(){
  const tr=$('#track'),cnt=$('#carCount');if(!tr||!cnt)return;
  const n=visible().length,per=perView(),i=Math.round(tr.scrollLeft/step());
  cnt.textContent=T('promet.carCount',{from:i+1,to:Math.min(i+per,n),n});
  $('#carPrev').setAttribute('aria-disabled',tr.scrollLeft<=2);
  $('#carNext').setAttribute('aria-disabled',tr.scrollLeft+tr.clientWidth>=tr.scrollWidth-2);
}
function scrollToIdx(i){const tr=$('#track');if(!tr)return;const max=visible().length-perView();tr.scrollTo({left:Math.max(0,Math.min(i,max))*step(),behavior:scrollBehavior()});}
const curIdx=()=>{const tr=$('#track');return tr?Math.round(tr.scrollLeft/step()):0;};
let drag=null,dragEnd=0;
document.addEventListener('pointerdown',e=>{
  const tr=e.target.closest('#accView #track');
  if(!tr||e.pointerType!=='mouse'||e.button!==0||e.target.closest('.more,.ibanrow,.curs,.acc-dep'))return;
  drag={tr,x:e.clientX,left:tr.scrollLeft,moved:false};
});
window.addEventListener('pointermove',e=>{
  if(!drag)return;const dx=e.clientX-drag.x;
  if(!drag.moved&&Math.abs(dx)<6)return;
  if(!drag.moved){drag.moved=true;drag.tr.classList.add('dragging');menu.close();}
  drag.tr.scrollLeft=drag.left-dx;
});
window.addEventListener('pointerup',()=>{
  if(!drag)return;const d=drag;drag=null;if(!d.moved)return;
  dragEnd=Date.now();d.tr.classList.remove('dragging');scrollToIdx(Math.round(d.tr.scrollLeft/step()));
});
// A drag must not end as a click on the card link
document.addEventListener('click',e=>{if(Date.now()-dragEnd<80){e.stopPropagation();e.preventDefault();}},true);
document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('#track'))e.preventDefault();});
document.addEventListener('scroll',e=>{if(e.target.id==='track'){menu.close();updateCar();}},true);
let resizeT=0;
window.addEventListener('resize',()=>{clearTimeout(resizeT);resizeT=setTimeout(()=>{if(shown&&!$('#accView').hidden&&$('#track')&&+$('#track').style.getPropertyValue('--per')!==perView())renderCards();},120);});

function bannerHTML(){
  const drafts=TX.filter(x=>x.st==='draft'&&x.amt<0&&isVisible(x.acc));
  if(!drafts.length)return '';
  return `<i class="ti ti-signature" aria-hidden="true"></i><span>${T('promet.banner',{orders:i18n.tp('promet.orders',drafts.length),verb:T(drafts.length===1?'promet.waitsOne':'promet.waitsMany'),sum:money(r2(drafts.reduce((s,x)=>s-x.amt,0))),fee:money(r2(drafts.reduce((s,x)=>s+(x.fee||0),0)))})}</span><a class="btn" href="#/nalozi-za-potpis">${T('lt.acc.review')}</a>`;
}
function recentHTML(){
  const f=TODAY.slice(0,8)+'01',to=lastDay(+TODAY.slice(0,4),+TODAY.slice(5,7)-1);
  $('#accRecentSub').textContent=`${dHR(f)}. – ${dHR(to)}.`;
  const l=TX.filter(x=>isVisible(x.acc)&&x.st!=='draft'&&x.d>=f&&x.d<=to).sort((a,b)=>(b.d+b.tm).localeCompare(a.d+a.tm)||b.id-a.id);
  if(!l.length)return `<div class="empty"><p>${T('lt.acc.noTx')}</p></div>`;
  const H={no:T('promet.colNo'),d:T('promet.colTime'),ds:T('promet.colDesc'),cp:T('promet.colCp'),ref:T('promet.colRef'),a:T('promet.colAmt')},many=visible().length>1;
  return `<table class="l-table"><caption class="vh">${T('lt.acc.recent')}</caption>
    <thead><tr><th scope="col">${H.no}</th><th scope="col">${H.d}</th><th scope="col">${H.ds}</th><th scope="col">${H.cp}</th><th scope="col">${H.ref}</th><th scope="col" class="r">${H.a}</th><th scope="col"><span class="vh">${T('promet.colAct')}</span></th></tr></thead>
    <tbody>${l.map(x=>{const inflow=x.amt>0,inst=x.kind==='SEPA Inst'||x.exec==='Instant',sub=[x.sub,many?acc(x.acc).name:''].filter(Boolean).join(' · ');
      return `<tr data-open="${x.id}" tabindex="0" aria-label="${dHR(x.d)}., ${esc(x.cp)}, ${eur(x.amt)}, ${ST[x.st][0]}">
      <td data-label="${H.no}" class="mono">${txNo(x)}</td>
      <td data-label="${H.d}">${dHR(x.d)}.<span class="sub">${x.tm}</span></td>
      <td class="l-tmain"><div class="dwrap"><span class="ico ${inflow?'in':'out'}" role="img" aria-label="${T(inflow?'promet.credit':'promet.debit')}"><i class="ti ti-arrow-${inflow?'down':'up'}" aria-hidden="true"></i></span><div class="dtxt"><div class="dtop"><span class="ttl">${esc(x.t)}</span>${inst?'<span class="badge b-inst"><i class="ti ti-bolt" aria-hidden="true"></i>Instant</span>':''}${x.st!=='ok'?`<span class="badge ${ST[x.st][1]}">${ST[x.st][0]}</span>`:''}</div>${sub?`<div class="sub">${esc(sub)}</div>`:''}</div></div></td>
      <td data-label="${H.cp}">${esc(x.cp)}${x.iban?`<span class="sub mono">${esc(x.iban)}</span>`:''}</td>
      <td data-label="${H.ref}" class="mono">${x.ref?esc(x.ref):'<span class="muted">—</span>'}</td>
      <td data-label="${H.a}" class="r"><div class="amt ${x.st==='rej'?'rej':x.st==='sched'?'soft':inflow?'in':''}">${eur(x.amt)}</div>${x.orig?`<span class="sub">${esc(x.orig)}</span>`:''}</td>
      <td><span class="l-tacts">${canReuse(x)?`<button type="button" class="ghost ia" data-reuse="${x.id}" aria-label="${T('promet.newFromExisting')}: ${esc(x.cp)}" title="${T('promet.newFromExisting')}"><i class="ti ti-copy" aria-hidden="true"></i></button>`:''}<button type="button" class="ghost ia" data-pdf="${x.id}" aria-label="${T('promet.confPdfAria')}: ${esc(x.cp)}" title="${T('promet.confPdf')}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i></button></span></td></tr>`;}).join('')}</tbody></table>`;
}
function render(){
  const vis=visible();
  renderCards();
  const b=bannerHTML();$('#accBanner').hidden=!b;$('#accBanner').innerHTML=b;
  $('#accRecent').innerHTML=recentHTML();
  const pay=vis.some(a=>!a.blocked&&!depositOnly(a));
  $('#accTransfer').hidden=!flows.transfer||vis.length<2;$('#accSlip').hidden=!flows.slip||!pay;
}
export function showAccounts(){shown=true;render();}

/* ---- Menu ⋯ (the shared account menu) and Uplata ---- */
const openDeposit=id=>openNewPayment({deposit:id});
const menu=accountMenu({rename:id=>openRename(id),deposit:openDeposit});
$('#accView').addEventListener('click',e=>{
  const m=e.target.closest('[data-accmenu]');if(m){menu.toggle(m,m.dataset.accmenu);return;}
  const c=e.target.closest('[data-copy]');if(c){copyWithFeedback(c,ibanRaw(acc(c.dataset.copy)),true);return;}
  const d=e.target.closest('[data-deposit]');if(d){openDeposit(d.dataset.deposit);return;}
  const cb=e.target.closest('[data-cur]');if(cb){const id=cb.dataset.curacc;state.cur[id]=cb.dataset.cur;renderCards();const f=$(`#accs [data-curacc="${id}"][data-cur="${cb.dataset.cur}"]`);if(f)f.focus();return;}
  const fb=e.target.closest('[data-fxacc]');if(fb){location.hash='#/mjenjacnica?racun='+encodeURIComponent(fb.dataset.fxacc);return;}
  if(e.target.closest('#carPrev')){scrollToIdx(curIdx()-perView());return;}
  if(e.target.closest('#carNext')){scrollToIdx(curIdx()+perView());return;}
  const rb=e.target.closest('[data-reuse]');if(rb){openNewPayment(TX.find(x=>x.id===+rb.dataset.reuse));return;}
  const pb=e.target.closest('[data-pdf]');if(pb){makeConfirmations([+pb.dataset.pdf],true);return;}
  const r=e.target.closest('[data-open]');if(r)openDetail(+r.dataset.open);
});
$('#accs').addEventListener('keydown',e=>{
  const tr=e.target.closest('#track');if(!tr||e.target!==tr||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();scrollToIdx(curIdx()+(e.key==='ArrowRight'?1:-1));
});
$('#accRecent').addEventListener('keydown',e=>{const r=e.target.closest('[data-open]');if(r&&e.target===r&&e.key==='Enter'){e.preventDefault();openDetail(+r.dataset.open);}});
$('#accTransfer').addEventListener('click',()=>{if(flows.transfer)flows.transfer(state.acc!=='all'&&isVisible(state.acc)?state.acc:visible()[0].id);});
$('#accSlip').addEventListener('click',()=>{if(flows.slip)flows.slip();});

/* ---- Rename ---- */
let renameId=null;
function openRename(id){renameId=id;$('#renameIn').value=acc(id).name;$('#renameErr').textContent='';$('#renameIn').removeAttribute('aria-invalid');$('#renameDlg').classList.add('open');trackOpen('renameDlg');$('#renameIn').focus();$('#renameIn').select();}
function closeRename(){$('#renameDlg').classList.remove('open');const b=renameId&&$(`[data-accmenu="${renameId}"]`);renameId=null;if(b)b.focus();}
$('#renameForm').addEventListener('submit',e=>{
  e.preventDefault();const v=$('#renameIn').value.trim();
  if(!v){$('#renameErr').textContent=T('promet.renameEmpty');$('#renameIn').setAttribute('aria-invalid','true');$('#renameIn').focus();return;}
  updateAccount(renameId,{name:v});closeRename();
});
$('#renameIn').addEventListener('input',()=>{$('#renameErr').textContent='';$('#renameIn').removeAttribute('aria-invalid');});
$('#renameCancel').addEventListener('click',closeRename);
registerModal('renameDlg',{close:closeRename,backdrop:()=>!renameId||$('#renameIn').value.trim()===acc(renameId).name});

subscribe(ev=>{if(shown&&!$('#accView').hidden&&['tx','account','executed','external','reset'].includes(ev.type))render();});
document.addEventListener('accountschange',()=>{if(!$('#accView').hidden)render();});
