/* ---------- Signing orders (quick payment and existing drafts) ---------- */
import {parseAmt} from '../core/nalog.js';
import {ST,feeOf} from '../core/seed.js';
import {TX,acc,addOrder,emit,getTx,isVisible,nextOrderNo,nextTxId,state,subscribe,updateAccount,updateOrderStatus,updateTx} from '../core/store.js';
import {rateTxt} from '../core/tecaj.js';
import {$,TODAY,USER,money,nf,nowHM,nowTs,plural,r2} from '../core/util.js';
import {dHR,makeConfirmations,txNo} from '../lib/docs.js';
import {curView,goToPromet,openNewPayment} from '../router.js';
import {openPay,vopBadge,vopFor} from './brzo-placanje.js';
import {renderDetail,select} from './detalji.js';
import {payAfterSign,payFocusStart} from './novo-placanje.js';
import {openOrders} from './pregled-naloga.js';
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
  $('#sTitle').textContent=n===1?'Potpis naloga':`Potpis naloga (${n})`;
  $('#sBack').textContent=src==='quick'?'Natrag':'Odustani';
  newChallenge();drawSign();
  $('#payForm').hidden=true;$('#doneStep').hidden=true;$('#signForm').hidden=false;
}
export function openSignDrafts(list){
  list=list.filter(t=>t.st==='draft'&&isVisible(t.acc)).sort(cmpDesc);
  if(!list.length)return toast('Nema nepotpisanih naloga');
  const orders=list.map(t=>{
    const v=vopFor(t.iban,t.cp);if(v&&t.vop!==v.tag)updateTx(t.id,{vop:v.tag},{silent:true,noBalances:true});
    const o=t.orig?t.orig.replace('+','').trim().split(' '):null;
    return{tx:t,acc:t.acc,cp:t.cp,iban:t.iban||'',desc:t.t,cur:o?o[1]:'EUR',amt:o?parseAmt(o[0]):-t.amt,eur:-t.amt,kind:t.kind,fee:t.fee??feeOf(t),vop:v};
  });
  startSign(orders,'drafts');
  if($('#payDlg').classList.contains('open'))$('#sResp').focus();else openModal('payDlg','#sResp');
}
export const signAll=()=>openSignDrafts(TX.filter(t=>t.st==='draft'));
export function newChallenge(){
  const c=makeChallenge();sign.ch=c;sign.chal=c.chal;sign.resp=c.resp;
  showChallenge($('#sChal'),c,n=>{sign.ch=n;sign.chal=n.chal;sign.resp=n.resp;});
  $('#sResp').value='';$('#sResp').removeAttribute('aria-invalid');$('#sErr').textContent='';
}
export const orderAmt=o=>o.cur==='EUR'?money(-o.amt):`−${nf.format(o.amt)} ${o.cur}`;
export function drawSign(){
  const os=sign.orders,multi=os.length>1,on=os.filter(o=>o.on),accIds=[...new Set(os.map(o=>o.acc))];
  const a0=acc(accIds[0]);
  $('#sSum').innerHTML=accIds.length===1?`S računa <b style="color:var(--text)">${a0.name}</b> · ${a0.iban}`:`Nalozi s ${accIds.length} računa`;
  $('#sList').innerHTML=os.map((o,i)=>{
    const bad=o.vop&&o.vop.cls==='bad';
    return `<li class="so${o.on?'':' off'}">${multi?`<input type="checkbox" data-on="${i}" ${o.on?'checked':''} aria-label="Uključi u potpis: ${esc(o.cp)}">`:''}<div class="so-main">
      <div class="so-top"><span class="ttl">${esc(o.cp)}</span><span class="amt">${orderAmt(o)}</span></div>
      <div class="so-top sub"><span class="mono">${esc(o.iban)}</span>${o.cur!=='EUR'?`<span>≈ ${money(o.eur)}</span>`:''}</div>
      <div class="so-meta">${vopBadge(o.vop&&o.vop.tag,o.vop&&o.vop.txt)}<span>${esc(o.desc)}</span>${accIds.length>1?`<span>${acc(o.acc).name}</span>`:''}<span>Naknada ${money(o.fee)}</span></div>
      ${o.vop&&o.vop.cls==='warn'&&o.vop.sugg?`<div class="so-meta">Naziv na računu: ${esc(o.vop.sugg)}</div>`:''}
      ${bad?`<div class="so-warn"><i class="ti ti-alert-triangle" aria-hidden="true"></i><span>Naziv primatelja ne podudara se s IBAN-om. Plaćanje može završiti na pogrešnom računu.${multi?' Nalog je isključen; uključite ga samo ako ste sigurni.':''}</span></div>`:''}
      ${bad&&!multi?`<label class="so-ack"><input type="checkbox" data-on="${i}" ${o.on?'checked':''}>Razumijem rizik i želim potpisati unatoč neusklađenom nazivu</label>`:''}
    </div></li>`;
  }).join('');
  const fx=on.some(o=>o.cur!=='EUR')?'≈ ':'';
  const sumE=r2(on.reduce((s,o)=>s+o.eur,0)),sumF=r2(on.reduce((s,o)=>s+o.fee,0));
  const short=accIds.map(id=>{const a=acc(id),need=r2(on.filter(o=>o.acc===id).reduce((s,o)=>s+o.eur+o.fee,0));return need&&(a.blocked||need>a.avail)?{a,need}:null;}).find(Boolean);
  const notes=[];
  notes.push(on.length===1&&on[0].note?on[0].note:on.length>1?'Nalozi se izvršavaju odmah nakon potpisa, u nekoliko sekundi.':'Nalog se izvršava odmah nakon potpisa, u nekoliko sekundi.');
  notes.push('Naknada se naplaćuje pri izvršenju naloga.');
  $('#sTot').innerHTML=`<div class="srow"><span>Iznos${multi?` · ${on.length} od ${os.length} ${plural(os.length,'naloga','naloga','naloga')}`:''}</span><b>${fx}${money(sumE)}</b></div>
    <div class="srow"><span>Naknade</span><b>${money(sumF)}</b></div>
    <div class="srow tot"><span>Ukupno terećenje</span><b>${fx}${money(r2(sumE+sumF))}</b></div>
    <div class="note">${notes.join(' ')}</div>
    ${short?`<div class="warnline">${short.a.blocked?`Račun ${short.a.name} je blokiran.`:`Nedovoljno raspoloživih sredstava na računu ${short.a.name}: potrebno ${money(short.need)}, raspoloživo ${money(short.a.avail)}.`}</div>`:''}`;
  sign.err=!on.length?(multi?'Odaberite barem jedan nalog.':'Potvrdite da želite potpisati nalog unatoč neusklađenom nazivu primatelja.'):short?(short.a.blocked?`Račun ${short.a.name} je blokiran.`:`Nedovoljno raspoloživih sredstava na računu ${short.a.name}.`):'';
  $('#sGo span').textContent=multi?`Potpiši (${on.length})`:'Potpiši';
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
    const a=acc(o.acc);let t=o.tx;
    const signed={u:USER,a:'POTPIS',ts:nowTs()};
    if(t){const fut=t.reqDate&&t.reqDate>TODAY;updateTx(t.id,{st:fut?'sched':'pend',d:fut?t.reqDate:TODAY,tm:fut?'08:00':nowHM(),kind:o.kind,exec:o.kind==='SEPA Inst'?'Instant':o.kind==='Hitni'?'Hitno':'Standardno',fee:o.fee,vop:o.vop?o.vop.tag:t.vop,audit:(t.audit||[]).concat(signed)});}
    else if(o.build){t=addOrder(o.build(signed));}
    else{
      t={via:'quick',id:nextTxId(),no:nextOrderNo(),d:TODAY,tm:nowHM(),t:o.desc,cp:o.cp,iban:o.iban,street:o.street||undefined,bno:o.bno||undefined,city:o.city,ctry:o.ctry,kind:o.kind,amt:-o.eur,fee:o.fee,st:'pend',acc:o.acc,ic:'send',vop:o.vop?o.vop.tag:null,balAfter:null,
        exec:o.kind==='SEPA Inst'?'Instant':'Standardno',costOpt:o.cur!=='EUR'?'SHA':null,purpose:null,purposeCat:null,audit:[{u:USER,a:'UNOS',ts:o.entered},signed]};
      if(o.cur!=='EUR'){t.orig=`${nf.format(o.amt)} ${o.cur}`;t.fx=rateTxt(o.cur);}
      addOrder(t);
    }
    if(t.st==='pend')updateAccount(a.id,{avail:r2(a.avail-o.eur-o.fee),res:r2((a.res||0)+o.eur+o.fee)});
    return t;
  });
  const accIds=[...new Set(txs.map(t=>t.acc))];
  state.acc=accIds.length===1?accIds[0]:'all';state.period='month';state.type='all';state.q='';state.sort=null;$('#q').value='';
  setSeg('#periodSeg','month');setSeg('#typeSeg','all');updateRangeLbl();
  renderAccounts();if(accIds.length===1)revealAcc(accIds[0]);
  doneSrc=sign.src;
  select(doneSrc!=='adv'&&txs.length===1?txs[0].id:null);
  sign=null;doneTxs=txs;
  $('#signForm').hidden=true;$('#doneStep').hidden=false;renderDone();$('#dClose').focus();
  announce(`${$('#doneTitle').textContent}. ${$('#doneRef').textContent}`);
  // Presentation mock: every signed order executes as instant, one after another
  txs.filter(t=>t.st==='pend'&&!t.noAuto).forEach((t,i)=>scheduleExec(t,2500+i*700));
  if(doneSrc==='adv')payAfterSign(txs);
}
// Execution: debits amount and fee; the fee is booked as a separate item
export function execute(id){
  const t=getTx(id);if(!t||t.st!=='pend')return;
  const a=acc(t.acc),total=r2(-t.amt+(t.fee||0));
  updateAccount(a.id,{bal:r2(a.bal-total),res:r2(Math.max(0,(a.res||0)-total))},{silent:true});
  updateOrderStatus(t.id,'ok',{audit:(t.audit||[]).concat({u:USER,a:'IZVRŠENJE',ts:nowTs()}),autoExec:false});
  if(t.fee)addOrder({id:nextTxId(),d:t.d,tm:t.tm,t:'Naknada za nalog',sub:'Nalog '+txNo(t),cp:'Partner banka',kind:'Naknada',amt:-t.fee,st:'ok',acc:t.acc,ic:'receipt',fee:null,exec:null,costOpt:null,purpose:null,purposeCat:null,audit:[]});
  emit({type:'executed',id:t.id});
  announce(`Nalog ${txNo(t)} za ${t.cp} je izvršen.`);
}
// Presentation mock: a signed order executes after a few seconds; the autoExec flag continues execution after a page reload
export function scheduleExec(t,ms){if(!t.autoExec)updateTx(t.id,{autoExec:true},{silent:true,noBalances:true});setTimeout(()=>execute(t.id),ms);}
// Re-render after an order is executed (store notification)
subscribe(ev=>{
  if(ev.type!=='executed')return;
  const t=getTx(ev.id);if(!t)return;
  renderAccounts();renderList();if(state.sel===t.id)renderDetail(t);else if(!state.sel)renderAsideDefault();
  if(doneTxs&&doneTxs.includes(t))renderDone();
  if(imp&&imp.done&&imp.done.includes(t))renderImpDone();
  if(slip&&slip.done===t)renderSlipDone();
});
export function renderDone(){
  const ts=doneTxs;if(!ts)return;
  const multi=ts.length>1,ok=ts.every(t=>t.st==='ok'),t0=ts[0],sch=ts.every(t=>t.st==='sched'),man=!ok&&!sch&&ts.every(t=>t.st!=='pend'||t.noAuto);
  const sum=r2(ts.reduce((s,t)=>s-t.amt,0)),fees=r2(ts.reduce((s,t)=>s+(t.fee||0),0));
  const fx=ts.some(t=>t.orig)?'≈ ':'';
  $('#doneTitle').textContent=ok?(multi?'Nalozi izvršeni':'Plaćanje izvršeno'):sch?(multi?'Nalozi u najavi':'Nalog u najavi'):(multi?`Potpisani nalozi: ${ts.length}`:'Nalog potpisan');
  $('#doneRef').innerHTML=multi?`${ts.length} ${plural(ts.length,'nalog','naloga','naloga')} · ukupno terećenje ${fx}${money(r2(sum+fees))}`:`Referencija ${txNo(t0)} · <span class="badge ${ST[t0.st][1]}">${ST[t0.st][0]}</span>`;
  $('#doneSteps').innerHTML=`<li class="done"><i class="ti ti-check" aria-hidden="true"></i>Potpisan</li><li class="${ok?'done':'active'}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}${sch?'U najavi':'U obradi'}</li><li class="${ok?'done':''}">${ok?'<i class="ti ti-check" aria-hidden="true"></i>':''}Izvršen</li>`;
  $('#doneList').hidden=!multi;
  $('#doneList').innerHTML=multi?ts.map(t=>`<li class="so"><div class="so-main"><div class="so-top"><span class="ttl">${esc(t.cp)}</span><span class="amt">${t.orig?'−'+t.orig:money(t.amt)}</span></div><div class="so-meta"><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span>${vopBadge(t.vop)}<span>Ref. ${txNo(t)}</span><span>Naknada ${money(t.fee||0)}</span></div></div></li>`).join(''):'';
  const status=ok?(multi?'Svi nalozi su izvršeni.':'Sredstva su na računu primatelja.'):sch?`Izvršenje ${dHR(t0.d)}. (filter Neizvršeni).`:man?'Nalog je u obradi; non SEPA nalozi izvršavaju se u standardnom roku.':(multi?'Izvršenje u tijeku, nalozi se izvršavaju jedan za drugim…':'Izvršenje za nekoliko sekundi…');
  $('#doneSum').innerHTML=(multi?'':`<b>${t0.orig||money(-t0.amt)}</b> → <b>${esc(t0.cp)}</b><br>${esc(t0.iban)} · ${esc(t0.t)}<br>`)+`Iznos ${fx}${money(sum)} · naknada ${money(fees)} · ukupno terećenje <b>${fx}${money(r2(sum+fees))}</b><br>${status}`;
  $('#dPdf span').textContent=multi?'Potvrde':'Potvrda';
}
// Prikaži u prometu (quick payment, bulk signing and Novo plaćanje): signed orders highlighted, details of the first
$('#dClose').onclick=()=>{const ids=(doneTxs||[]).map(t=>t.id);doneSrc=null;goToPromet({ids});};
$('#dNew').onclick=()=>{if(doneSrc==='adv')closeModal('payDlg');else openPay();};
$('#dPdf').onclick=()=>{if(doneTxs)makeConfirmations(doneTxs.map(t=>t.id),true);};
export function closeNew(){$('#newMenu').classList.remove('open');$('#newBtn').setAttribute('aria-expanded','false');}
$('#newBtn').onclick=()=>{const m=$('#newMenu'),o=!m.classList.contains('open');m.classList.toggle('open',o);$('#newBtn').setAttribute('aria-expanded',o);if(o)m.querySelector('button').focus();};
$('#newMenu').addEventListener('click',e=>{const b=e.target.closest('[data-new]');if(!b)return;closeNew();const k=b.dataset.new;k==='quick'?openPay():k==='adv'?openNewPayment():openImport();});
$('#bannerBtn').onclick=()=>openOrders('draft');
$('#bannerSign').onclick=signAll;
// Closing the signing modal: after the result screen focus goes to the order in promet or to Novo plaćanje
onModalClose('payDlg',()=>{sign=null;if(doneTxs){const t=doneTxs[0];doneTxs=null;if(doneSrc==='adv'){doneSrc=null;payFocusStart();return true;}if(curView==='promet'){focusTx(t.id);return true;}}});
