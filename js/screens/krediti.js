/* Krediti (route #/krediti, ?kredit=<id>): the subject's loans (Kredit accounts, all of them, not only the shown accounts) and the
   loans the client guarantees for (GUARANTEES, read-only). Cards on top choose the loan; below the detail (status, next
   instalment, overdue debt, days late, overpayment) with the whole repayment plan as PDF, then the instalments around today with
   their due dates and status; on the right contract data, repayment progress and guarantors.
   Plati ratu / Plati dug opens Novo plaćanje as a deposit to the loan (npFillDeposit); rules in core/kredit.js. */
import {loanCredit,loanDueDate,loanLateDays,loanNextAmt,loanNextNo,loanSchedule} from '../core/kredit.js';
import {GUARANTEES} from '../core/seed.js';
import {acc,ownAccounts,state,subscribe} from '../core/store.js';
import {rateTypeLabel} from '../core/stednja.js';
import {t,tp} from '../core/i18n.js';
import {$,TODAY,money,pctTxt} from '../core/util.js';
import {dHR,ownerOf} from '../lib/docs.js';
import {loanPlanPdf} from '../lib/kredit-pdf.js';
import {curView,openNewPayment} from '../router.js';
import {announce,esc} from '../ui/common.js';
const HASH='#/krediti';
const kv={sel:null};
const d_=s=>s?dHR(s)+'.':'—';
const ownLoans=()=>ownAccounts(state.subj).filter(a=>a.type==='Kredit'&&a.loan&&a.loan.total);
const guarantees=()=>GUARANTEES.filter(g=>g.owner===state.subj);
// One shape for both: {id, own, name, l (contract), principal, holder, a (account, own loans only)}
function items(){
  return ownLoans().map(a=>({id:a.id,own:true,name:a.name,l:a.loan,principal:-a.bal,a}))
    .concat(guarantees().map(g=>({id:g.id,own:false,name:g.name,l:g,principal:g.principal,holder:g.holder})));
}
const cur=()=>{const l=items();return l.find(x=>x.id===kv.sel)||l[0]||null;};
function badge(x){
  if(!x.own)return `<span class="badge b-neu">${t('loans.guarantor')}</span>`;
  return x.l.due?`<span class="badge b-rej">${tp('loans.lateDays',loanLateDays(x.l))}</span>`:`<span class="badge b-ok">${t('loans.st.ok')}</span>`;
}
const partShort=x=>t('loans.partShort',{n:x.l.no.slice(-4)});

/* ---- Cards ---- */
function cardHTML(x,sel){
  return `<button type="button" class="card kr-card" data-loan="${x.id}" aria-pressed="${sel}">
    <span class="kr-card-top"><span class="kr-card-name">${esc(x.name)}</span>${badge(x)}</span>
    <span class="kr-card-sub"><span class="sub">${x.own?partShort(x):esc(t('loans.holderOf',{name:x.holder}))}</span><span class="kr-card-amt"><span class="sub">${t('loans.principalShort')}</span> <b>${money(x.principal)}</b></span></span></button>`;
}
function renderCards(sel){
  const own=items().filter(x=>x.own),g=items().filter(x=>!x.own),grp=(id,lbl,l)=>l.length?`<h2 class="kr-grp" id="${id}">${lbl}</h2><div class="kr-cards" role="group" aria-labelledby="${id}">${l.map(x=>cardHTML(x,x.id===sel.id)).join('')}</div>`:'';
  $('#krCards').innerHTML=grp('krMineH',t('loans.mine'),own)+grp('krGuarH',t('loans.guarantees'),g);
}

/* ---- Detail: head and tiles ---- */
function tiles(x){
  const l=x.l,nx=loanNextNo(l),late=loanLateDays(l),cr=loanCredit(l),tile=(lbl,v,note,cls)=>`<div class="card tile kr-tile${cls?' '+cls:''}"><div class="sub kr-tl">${lbl}</div><div class="tv">${v}</div><div class="sub">${note}</div></div>`;
  const out=[tile(t('loans.nextInst',{n:nx}),money(loanNextAmt(l)),cr?t('loans.dueReduced',{d:d_(l.next)}):t('loans.dueOn',{d:d_(l.next)}))];
  if(!x.own)out.push(tile(t('loans.repayStatus'),t('loans.st.ok'),t('loans.payingOnTime')));
  out.push(tile(t('loans.overdueDebt'),money(l.due?l.due.amt:0),l.due?tp('loans.overdueNote',l.due.nos.length):t('loans.allPaid'),l.due?'warn':''));
  out.push(tile(t('loans.daysLate'),String(late),l.due?t('loans.since',{d:d_(l.due.since)}):t('loans.noLate'),l.due?'warn':''));
  if(x.own){const op=l.overpay;out.push(tile(t('loans.overpay'),money(op?op.amt:0),op?t('loans.lowersNext'):t('loans.noOverpay'),op?'info':''));}
  return `<div class="st-tiles kr-tiles">${out.join('')}</div>`;
}
function detailHTML(x){
  const l=x.l,meta=x.own?[t('loans.partija',{no:l.no}),t('loans.contractOf',{d:d_(l.contract)})]:[t('loans.holder',{name:x.holder}),t('loans.partija',{no:l.no})];
  const pay=x.own?`<div class="kr-acts"><button type="button" class="btn primary" id="krPay"><i class="ti ti-send" aria-hidden="true"></i>${l.due?t('loans.payDebt',{amt:money(l.due.amt)}):t('loans.payInst')}</button><button type="button" class="btn" id="krPdf"><i class="ti ti-download" aria-hidden="true"></i>${t('loans.planPdf')}</button></div>`:'';
  return `<div class="kr-head"><div class="kr-title"><div class="kr-trow"><h2 id="krTitle">${esc(x.name)}</h2>${badge(x)}</div><div class="kr-meta">${meta.map(m=>`<span>${esc(m)}</span>`).join('')}</div></div>${pay}</div>
    ${x.own?'':`<p class="stinfo kr-note"><i class="ti ti-shield-check" aria-hidden="true"></i><span>${esc(t('loans.guarNote',{d:d_(l.since)}))}</span></p>`}
    ${tiles(x)}`;
}

/* ---- Instalments around today: two before and two after the next one ---- */
const ST_BADGE={paid:'b-ok',late:'b-rej',next:'b-pend',future:'b-neu'};
function stText(r,x){
  if(r.st==='paid')return t('loans.st.paidOn',{d:d_(r.date)});
  if(r.st==='late')return tp('loans.lateDays',Math.max(1,Math.round((new Date(TODAY)-new Date(r.date))/864e5)));
  if(r.st==='next')return loanCredit(x.l)?t('loans.st.nextPay',{amt:money(loanNextAmt(x.l))}):t('loans.st.next');
  return t('loans.st.future');
}
function planHTML(x){
  if(!x.own)return '';
  const nx=loanNextNo(x.l),rows=loanSchedule(x.l,x.principal).filter(r=>r.no>=nx-2&&r.no<=nx+2);
  return `<h3 class="kr-plan-h" id="krPlanH">${t('loans.instTitle')}</h3>
    <div class="kr-plan-wrap" tabindex="0" role="region" aria-labelledby="krPlanH"><table class="stmt-table kr-plan"><caption class="vh">${t('loans.planCaption')}</caption>
      <thead><tr><th scope="col">${t('loans.colNo')}</th><th scope="col">${t('loans.colDue')}</th><th scope="col" class="r">${t('loans.colPrin')}</th><th scope="col" class="r">${t('loans.colInt')}</th><th scope="col" class="r">${t('loans.colAmt')}</th><th scope="col">${t('loans.colSt')}</th></tr></thead>
      <tbody>${rows.map(r=>`<tr${r.st==='next'?' class="kr-next"':''}><td>${r.no}</td><td>${d_(r.date)}</td><td class="r">${money(r.principal)}</td><td class="r">${money(r.interest)}</td><td class="r"><b>${money(r.amount)}</b></td><td><span class="badge ${ST_BADGE[r.st]}">${esc(stText(r,x))}</span></td></tr>`).join('')}</tbody></table></div>`;
}

/* ---- Aside: contract data, progress, guarantors ---- */
function factsHTML(x){
  const l=x.l,dayTxt=l.day==='last'?t('loans.dayLast'):t('loans.dayN',{n:l.day}),pa=x.own&&acc(l.payAcc);
  const rows=x.own?[[t('loans.amount'),money(l.amount)],[t('loans.principal'),money(x.principal)],[t('loans.irate'),`${pctTxt(l.irate)} <span class="sub">${rateTypeLabel(l.rateType)}</span>`],[t('loans.eks'),pctTxt(l.eks)],
      [t('loans.instAmt'),`${money(l.rate)} <span class="sub">${dayTxt}</span>`],[t('loans.count'),`${l.total} <span class="sub">${tp('loans.nPaid',l.paid)}</span>`],[t('loans.payout'),d_(l.contract)],[t('loans.payAcc'),pa?`${esc(pa.name)}<span class="sub kr-iban">${pa.iban}</span>`:'—']]
    :[[t('loans.role'),`${esc(l.role)} <span class="sub">${t('loans.sinceShort',{d:d_(l.since)})}</span>`],[t('loans.amount'),money(l.amount)],[t('loans.principal'),money(x.principal)],[t('loans.instAmt'),`${money(l.rate)} <span class="sub">${dayTxt}</span>`],[t('loans.count'),`${l.total} <span class="sub">${tp('loans.nPaid',l.paid)}</span>`]];
  return `<section class="card panel" aria-labelledby="krFactsH"><h3 id="krFactsH">${t('loans.facts')}</h3><dl class="kv kv-sec kr-kv">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></section>`;
}
function progressHTML(x){
  const l=x.l,late=l.due?l.due.nos:[],nx=loanNextNo(l),left=l.total-l.paid-late.length;
  let ticks='';
  for(let k=1;k<=l.total;k++)ticks+=`<span class="kr-tick${late.includes(k)?' late':k<=l.paid?' paid':k===nx?' next':''}"></span>`;
  const label=t('loans.stripLabel',{paid:l.paid,late:late.length?' '+tp('loans.nLate',late.length)+'.':'',next:nx,left:tp('loans.nLeft',Math.max(0,left-1))});
  const leg=[['paid',t('loans.legPaid',{n:l.paid})]].concat(late.length?[['late',t('loans.legLate',{n:late.length})]]:[],[['next',t('loans.legNext')],['future',t('loans.legLeft',{n:Math.max(0,left-1)})]]);
  return `<section class="card panel" aria-labelledby="krProgH"><h3 id="krProgH">${t('loans.progress')}<span class="sub">${t('loans.paidOf',{paid:l.paid,total:l.total})}</span></h3>
    <div class="kr-strip${l.total>100?' dense':''}" role="img" aria-label="${esc(label)}">${ticks}</div>
    <div class="kr-ends sub"><span>${t('loans.firstInst',{d:d_(l.first)})}</span><span>${t('loans.lastInst',{d:d_(loanDueDate(l,l.total))})}</span></div>
    <div class="legend kr-legend">${leg.map(([c,s])=>`<span><i class="kr-sw ${c}" aria-hidden="true"></i>${s}</span>`).join('')}</div></section>`;
}
function peopleHTML(x){
  if(!x.own)return '';
  const p=x.l.people||[];
  return `<section class="card panel" aria-labelledby="krPeopleH"><h3 id="krPeopleH">${t('loans.people')}</h3>${p.length?`<ul class="kr-people">${p.map(o=>`<li><span class="kr-av" aria-hidden="true">${esc(o.name.split(' ').map(w=>w[0]).join(''))}</span><span><b>${esc(o.name)}</b><span class="sub">${esc(t('loans.personLine',{role:o.role,d:d_(o.since),oib:o.oib}))}</span></span></li>`).join('')}</ul>`:`<p class="sub">${t('loans.noPeople')}</p>`}</section>`;
}

/* ---- Rendering ---- */
function render(){
  if(curView!=='loans')return;
  const l=items(),x=cur();
  $('#krNone').hidden=!!x;$('#krCards').hidden=!x;$('#krDetail').hidden=!x;$('#krPlan').hidden=!x||!x.own;$('#krAside').hidden=!x;
  const tot=ownLoans().reduce((s,a)=>s-a.bal,0);
  $('#krLead').innerHTML=ownLoans().length?t('loans.lead',{amt:`<b>${money(tot)}</b>`}):'';
  if(!x)return;
  kv.sel=x.id;
  renderCards(x);
  $('#krDetail').innerHTML=detailHTML(x);
  $('#krPlan').innerHTML=planHTML(x);
  $('#krAside').innerHTML=factsHTML(x)+progressHTML(x)+peopleHTML(x);
  if(l.length>1)history.replaceState(null,'',`${HASH}?kredit=${encodeURIComponent(x.id)}`);
}
// Keeps focus on the same control when the screen is drawn again
function redraw(){
  const f=document.activeElement,id=f&&f.id,loan=f&&f.dataset&&f.dataset.loan;
  render();
  const g=id?document.getElementById(id):loan?document.querySelector(`#krCards [data-loan="${loan}"]`):null;
  if(g)g.focus({preventScroll:true});
}
export function showLoans(){
  const p=new URLSearchParams(location.hash.split('?')[1]||''),want=p.get('kredit');
  if(want)kv.sel=want;
  render();
}

/* ---- Events ---- */
$('#loansView').addEventListener('click',e=>{
  const c=e.target.closest('[data-loan]');if(c){kv.sel=c.dataset.loan;redraw();return;}
  const x=cur();if(!x)return;
  if(e.target.closest('#krPay')){openNewPayment({deposit:x.id});return;}
  if(e.target.closest('#krPdf')){loanPlanPdf({name:x.name,no:x.l.no,holder:x.own?ownerOf(x.a).name:x.holder,l:x.l,principal:x.principal}).catch(err=>announce(err.message,true));return;}
});
subscribe(ev=>{if(curView==='loans'&&['account','tx','executed','external','reset'].includes(ev.type))redraw();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{if(curView==='loans'){kv.sel=null;render();}},0));
