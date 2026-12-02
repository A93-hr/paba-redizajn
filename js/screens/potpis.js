/* ---------- Signing orders (quick payment and existing drafts) ---------- */
import {parseAmt} from '../core/nalog.js';
import {ST,feeOf} from '../core/seed.js';
import {applyLoanPayment} from '../core/kredit.js';
import {TX,acc,addOrder,emit,getTx,isVisible,nextOrderNo,nextTxId,state,subscribe,updateAccount,updateOrderStatus,updateTx} from '../core/store.js';
import {rateTxt} from '../core/tecaj.js';
import {$,TODAY,USER,money,nf,nowHM,nowTs,r2} from '../core/util.js';
import {t,tp} from '../core/i18n.js';
import {dHR,makeConfirmations,txNo} from '../lib/docs.js';
import {curView,goToPromet,openNewPayment} from '../router.js';
import {openPay,vopBadge,vopFor} from './brzo-placanje.js';
import {renderDetail,select} from './detalji.js';
import {payAfterSign,payFocusStart} from './novo-placanje.js';
import {openSignList} from './nalozi-potpis.js';
import {renderAccounts,revealAcc} from './promet-racuni.js';
import {updateRangeLbl} from './promet-razdoblje.js';
import {cmpDesc,focusTx,renderAsideDefault,renderList} from './promet.js';
import {renderSlipDone,slip} from './uplatnica.js';
import {imp,openImport,renderImpDone} from './uvoz-pain.js';
import {announce,bindResp,checkResp,closeModal,esc,makeChallenge,onModalClose,openModal,setSeg,showChallenge,toast} from '../ui/common.js';
// Signing modal state (orders to sign and the result screen)
export let sign=null,doneTxs=null,doneSrc=null;
export function resetSign(){sign=null;doneTxs=null;}
// An order with VoP "Ne podudara se" enters signing only with the user's explicit confirmation
export function startSign(orders,src){
  orders.forEach(o=>{o.on=!o.vop||o.vop.cls!=='bad';});
  sign={orders,src};doneTxs=null;
  const n=orders.length;
  $('#sTitle').textContent=n===1?t('sign.title'):t('sign.titleN',{n});
  $('#sBack').textContent=src==='quick'?t('common.back'):t('common.cancel');
  newChallenge();drawSign();
  $('#payForm').hidden=true;$('#doneStep').hidden=true;$('#signForm').hidden=false;
}
export function openSignDrafts(list){
  list=list.filter(x=>x.st==='draft'&&isVisible(x.acc)).sort(cmpDesc);
  if(!list.length)return toast(t('sign.noDrafts'));
  const orders=list.map(x=>{
    const v=vopFor(x.iban,x.cp);if(v&&x.vop!==v.tag)updateTx(x.id,{vop:v.tag},{silent:true,noBalances:true});
    const o=x.orig?x.orig.replace('+','').trim().split(' '):null;
    return{tx:x,acc:x.acc,cp:x.cp,iban:x.iban||'',desc:x.t,cur:o?o[1]:'EUR',amt:o?parseAmt(o[0]):-x.amt,eur:-x.amt,kind:x.kind,fee:x.fee??feeOf(x),vop:v};
  });
  startSign(orders,'drafts');
  if($('#payDlg').classList.contains('open'))$('#sResp').focus();else openModal('payDlg','#sResp');
}
export const signAll=()=>openSignDrafts(TX.filter(x=>x.st==='draft'));
export function newChallenge(){
  const c=makeChallenge();sign.ch=c;sign.chal=c.chal;sign.resp=c.resp;
  showChallenge($('#sChal'),c,n=>{sign.ch=n;sign.chal=n.chal;sign.resp=n.resp;});
  $('#sResp').value='';$('#sResp').removeAttribute('aria-invalid');$('#sErr').textContent='';
}
export const orderAmt=o=>o.cur==='EUR'?money(-o.amt):`−${nf.format(o.amt)} ${o.cur}`;
export function drawSign(){
  const os=sign.orders,multi=os.length>1,on=os.filter(o=>o.on),accIds=[...new Set(os.map(o=>o.acc))];
  const a0=acc(accIds[0]);
  $('#sSum').innerHTML=accIds.length===1?t('sign.fromAcc',{name:`<b style="color:var(--text)">${a0.name}</b>`,iban:a0.iban}):t('sign.fromAccs',{n:accIds.length});
  $('#sList').innerHTML=os.map((o,i)=>{
    const bad=o.vop&&o.vop.cls==='bad';
    return `<li class="so${o.on?'':' off'}">${multi?`<input type="checkbox" data-on="${i}" ${o.on?'checked':''} aria-label="${t('sign.includeAria',{name:esc(o.cp)})}">`:''}<div class="so-main">
      <div class="so-top"><span class="ttl">${esc(o.cp)}</span><span class="amt">${orderAmt(o)}</span></div>
      <div class="so-top sub"><span class="mono">${esc(o.iban)}</span>${o.cur!=='EUR'?`<span>≈ ${money(o.eur)}</span>`:''}</div>
      <div class="so-meta">${vopBadge(o.vop&&o.vop.tag,o.vop&&o.vop.txt)}<span>${esc(o.desc)}</span>${accIds.length>1?`<span>${acc(o.acc).name}</span>`:''}<span>${t('sign.fee',{fee:money(o.fee)})}</span></div>
      ${o.vop&&o.vop.cls==='warn'&&o.vop.sugg?`<div class="so-meta">${t('sign.nameOnAcc',{name:esc(o.vop.sugg)})}</div>`:''}
      ${bad?`<div class="so-warn"><i class="ti ti-alert-triangle" aria-hidden="true"></i><span>${t('sign.badWarn')}${multi?' '+t('sign.badWarnMulti'):''}</span></div>`:''}
      ${bad&&!multi?`<label class="so-ack"><input type="checkbox" data-on="${i}" ${o.on?'checked':''}>${t('sign.ack')}</label>`:''}
    </div></li>`;
  }).join('');
  const fx=on.some(o=>o.cur!=='EUR')?'≈ ':'';
  const sumE=r2(on.reduce((s,o)=>s+o.eur,0)),sumF=r2(on.reduce((s,o)=>s+o.fee,0));
  const short=accIds.map(id=>{const a=acc(id),need=r2(on.filter(o=>o.acc===id).reduce((s,o)=>s+o.eur+o.fee,0));return need&&(a.blocked||need>a.avail)?{a,need}:null;}).find(Boolean);
  const notes=[];
  notes.push(on.length===1&&on[0].note?on[0].note:on.length>1?t('sign.noteMulti'):t('sign.noteOne'));
  notes.push(t('sign.noteFee'));
  $('#sTot').innerHTML=`<div class="srow"><span>${multi?tp('sign.amountOf',os.length,{on:on.length}):t('sign.amount')}</span><b>${fx}${money(sumE)}</b></div>
    <div class="srow"><span>${t('sign.fees')}</span><b>${money(sumF)}</b></div>
    <div class="srow tot"><span>${t('sign.total')}</span><b>${fx}${money(r2(sumE+sumF))}</b></div>
    <div class="note">${notes.join(' ')}</div>
    ${short?`<div class="warnline">${short.a.blocked?t('sign.blocked',{name:short.a.name}):t('sign.short',{name:short.a.name,need:money(short.need),avail:money(short.a.avail)})}</div>`:''}`;
  sign.err=!on.length?(multi?t('sign.errPick'):t('sign.errAck')):short?(short.a.blocked?t('sign.blocked',{name:short.a.name}):t('sign.shortErr',{name:short.a.name})):'';
  $('#sGo span').textContent=multi?t('sign.signN',{n:on.length}):t('common.sign');
}
$('#sList').addEventListener('change',e=>{
  const i=e.target.dataset.on;if(i===undefined)return;
  sign.orders[+i].on=e.target.checked;
  newChallenge();drawSign();
  const c=$(`#sList [data-on="${i}"]`);if(c)c.focus();
});
$('#sMock').onclick=()=>{if(sign){$('#sResp').value=sign.resp;$('#sResp').focus();}};
$('#sBack').onclick=()=>{if(sign&&sign.src==='quick'){$('#signForm').hidden=true;$('#payForm').hidden=false;$('#pAmt').focus();}else closeModal('payDlg');};
bindResp($('#sResp'),$('#sErr'));
$('#signForm').addEventListener('submit',e=>{
  e.preventDefault();
  if(sign.err){$('#sErr').textContent=sign.err;return;}
  if(!checkResp($('#sResp'),$('#sErr'),sign.ch))return;
  completeSign();
});
export function completeSign(){
  const txs=sign.orders.filter(o=>o.on).map(o=>{
    const a=acc(o.acc);let x=o.tx;
    const signed={u:USER,a:'POTPIS',ts:nowTs()};
    if(x){const fut=x.reqDate&&x.reqDate>TODAY;updateTx(x.id,{st:fut?'sched':'pend',d:fut?x.reqDate:TODAY,tm:fut?'08:00':nowHM(),kind:o.kind,exec:o.kind==='SEPA Inst'?'Instant':o.kind==='Hitni'?'Hitno':'Standardno',fee:o.fee,vop:o.vop?o.vop.tag:x.vop,audit:(x.audit||[]).concat(signed)});}
    else if(o.build){x=addOrder(o.build(signed));}
    else{
      x={via:'quick',id:nextTxId(),no:nextOrderNo(),d:TODAY,tm:nowHM(),t:o.desc,cp:o.cp,iban:o.iban,street:o.street||undefined,bno:o.bno||undefined,city:o.city,ctry:o.ctry,kind:o.kind,amt:-o.eur,fee:o.fee,st:'pend',acc:o.acc,ic:'send',vop:o.vop?o.vop.tag:null,balAfter:null,
        exec:o.kind==='SEPA Inst'?'Instant':'Standardno',costOpt:o.cur!=='EUR'?'SHA':null,purpose:null,purposeCat:null,audit:[{u:USER,a:'UNOS',ts:o.entered},signed]};
      if(o.cur!=='EUR'){x.orig=`${nf.format(o.amt)} ${o.cur}`;x.fx=rateTxt(o.cur);}
      addOrder(x);
    }
    if(x.st==='pend')updateAccount(a.id,{avail:r2(a.avail-o.eur-o.fee),res:r2((a.res||0)+o.eur+o.fee)});
    return x;
  });
  const accIds=[...new Set(txs.map(x=>x.acc))];
  state.acc=accIds.length===1?accIds[0]:'all';state.period='month';state.type='all';state.q='';state.sort=null;$('#q').value='';
  setSeg('#periodSeg','month');setSeg('#typeSeg','all');updateRangeLbl();
  renderAccounts();if(accIds.length===1)revealAcc(accIds[0]);
  doneSrc=sign.src;
  select(doneSrc!=='adv'&&txs.length===1?txs[0].id:null);
  sign=null;doneTxs=txs;
  $('#signForm').hidden=true;$('#doneStep').hidden=false;renderDone();$('#dClose').focus();
  announce(`${$('#doneTitle').textContent}. ${$('#doneRef').textContent}`);
  // Presentation mock: every signed order executes as instant, one after another
  txs.filter(x=>x.st==='pend'&&!x.noAuto).forEach((x,i)=>scheduleExec(x,2500+i*700));
  if(doneSrc==='adv')payAfterSign(txs);
}
// Execution: debits amount and fee; the fee is booked as a separate item
export function execute(id){
  const x=getTx(id);if(!x||x.st!=='pend')return;
  const a=acc(x.acc),total=r2(-x.amt+(x.fee||0));
  updateAccount(a.id,{bal:r2(a.bal-total),res:r2(Math.max(0,(a.res||0)-total))},{silent:true});
  updateOrderStatus(x.id,'ok',{audit:(x.audit||[]).concat({u:USER,a:'IZVRŠENJE',ts:nowTs()}),autoExec:false});
  // Deposit to an own savings or loan account: the target is credited at once (savings balance up, loan debt down)
  const to=x.toAcc&&acc(x.toAcc);
  if(to){
    const v=-x.amt;
    // Loan: the debt drops and the payment covers the overdue debt, then the next instalment (core/kredit.js)
    updateAccount(to.id,Object.assign({bal:r2(to.bal+v)},to.type==='Kredit'?(to.loan&&to.loan.total?{loan:applyLoanPayment(to.loan,v)}:{}):{avail:r2(to.avail+v)}),{silent:true});
    addOrder({id:nextTxId(),d:x.d,tm:x.tm,t:x.t,cp:`${a.name} (vlastiti)`,iban:a.iban,kind:'Interni',amt:v,st:'ok',acc:to.id,ic:'arrows-right-left',fee:null,exec:'Instant',costOpt:null,purpose:null,purposeCat:null,audit:[]});
  }
  if(x.fee)addOrder({id:nextTxId(),d:x.d,tm:x.tm,t:'Naknada za nalog',sub:'Nalog '+txNo(x),cp:'Partner banka',kind:'Naknada',amt:-x.fee,st:'ok',acc:x.acc,ic:'receipt',fee:null,exec:null,costOpt:null,purpose:null,purposeCat:null,audit:[]});
  emit({type:'executed',id:x.id});
  announce(t('sign.executed',{no:txNo(x),cp:x.cp}));
}
// Presentation mock: a signed order executes after a few seconds; the autoExec flag continues execution after a page reload
export function scheduleExec(x,ms){if(!x.autoExec)updateTx(x.id,{autoExec:true},{silent:true,noBalances:true});setTimeout(()=>execute(x.id),ms);}
// Re-render after an order is executed (store notification)
subscribe(ev=>{
  if(ev.type!=='executed')return;
  const x=getTx(ev.id);if(!x)return;
  renderAccounts();renderList();if(state.sel===x.id)renderDetail(x);else if(!state.sel)renderAsideDefault();
  if(doneTxs&&doneTxs.includes(x))renderDone();
  if(imp&&imp.done&&imp.done.includes(x))renderImpDone();
  if(slip&&slip.done===x)renderSlipDone();
});
export function renderDone(){
  const ts=doneTxs;if(!ts)return;
  const multi=ts.length>1,ok=ts.every(x=>x.st==='ok'),t0=ts[0],sch=ts.every(x=>x.st==='sched'),man=!ok&&!sch&&ts.every(x=>x.st!=='pend'||x.noAuto);
  const sum=r2(ts.reduce((s,x)=>s-x.amt,0)),fees=r2(ts.reduce((s,x)=>s+(x.fee||0),0));
  const fx=ts.some(x=>x.orig)?'≈ ':'';
  $('#doneTitle').textContent=ok?(multi?t('sign.execMulti'):t('sign.execOne')):sch?(multi?t('sign.schedMulti'):t('sign.schedOne')):(multi?t('sign.signedMulti',{n:ts.length}):t('sign.signedOne'));
  $('#doneRef').innerHTML=multi?tp('sign.doneRefMulti',ts.length,{total:fx+money(r2(sum+fees))}):`${t('sign.ref',{no:txNo(t0)})} · <span class="badge ${ST[t0.st][1]}">${ST[t0.st][0]}</span>`;
  $('#doneSteps').innerHTML=`<li class="done"><i class="ti ti-check" aria-hidden="true"></i>${t('sign.stepSigned')}</li><li class="${ok?'done':'active'}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}${sch?t('sign.stepSched'):t('sign.stepPend')}</li><li class="${ok?'done':''}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}${t('sign.stepDone')}</li>`;
  $('#doneList').hidden=!multi;
  $('#doneList').innerHTML=multi?ts.map(x=>`<li class="so"><div class="so-main"><div class="so-top"><span class="ttl">${esc(x.cp)}</span><span class="amt">${x.orig?'−'+x.orig:money(x.amt)}</span></div><div class="so-meta"><span class="badge ${ST[x.st][1]}">${ST[x.st][0]}</span>${vopBadge(x.vop)}<span>${t('sign.refShort',{no:txNo(x)})}</span><span>${t('sign.fee',{fee:money(x.fee||0)})}</span></div></div></li>`).join(''):'';
  const status=ok?(multi?t('sign.allExec'):t('sign.atPayee')):sch?t('sign.schedAt',{date:dHR(t0.d)}):man?t('sign.manual'):(multi?t('sign.runningMulti'):t('sign.runningOne'));
  $('#doneSum').innerHTML=(multi?'':`<b>${t0.orig||money(-t0.amt)}</b> → <b>${esc(t0.cp)}</b><br>${esc(t0.iban)} · ${esc(t0.t)}<br>`)+`${t('sign.sumLine',{amt:fx+money(sum),fee:money(fees),total:fx+money(r2(sum+fees))})}<br>${status}`;
  $('#dPdf span').textContent=multi?t('sign.confs'):t('sign.conf');
}
// Prikaži u prometu (quick payment, bulk signing and Novo plaćanje): signed orders highlighted, details of the first
$('#dClose').onclick=()=>{const ids=(doneTxs||[]).map(x=>x.id);doneSrc=null;goToPromet({ids});};
$('#dNew').onclick=()=>{if(doneSrc==='adv')closeModal('payDlg');else openPay();};
$('#dPdf').onclick=()=>{if(doneTxs)makeConfirmations(doneTxs.map(x=>x.id),true);};
export function closeNew(){$('#newMenu').classList.remove('open');$('#newBtn').setAttribute('aria-expanded','false');}
$('#newBtn').onclick=()=>{const m=$('#newMenu'),o=!m.classList.contains('open');m.classList.toggle('open',o);$('#newBtn').setAttribute('aria-expanded',o);if(o)m.querySelector('button').focus();};
$('#newMenu').addEventListener('click',e=>{const b=e.target.closest('[data-new]');if(!b)return;closeNew();const k=b.dataset.new;k==='quick'?openPay():k==='adv'?openNewPayment():openImport();});
$('#bannerBtn').onclick=()=>openSignList();
$('#bannerSign').onclick=signAll;
// Closing the signing modal: after the result screen focus goes to the order in promet or to Novo plaćanje
onModalClose('payDlg',()=>{sign=null;if(doneTxs){const x=doneTxs[0];doneTxs=null;if(doneSrc==='adv'){doneSrc=null;payFocusStart();return true;}if(curView==='promet'){focusTx(x.id);return true;}}});
