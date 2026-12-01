/* Mjenjačnica (route #/mjenjacnica, ?racun=<id>): conversion between an EUR account and its foreign-currency sub-accounts
   at the bank's rate list (rules in core/tecaj.js). Only accounts with sub-accounts are offered.
   The amount can be typed on either side; the other side is computed live. Signing uses the shared challenge/response
   in #fxDlg; the executed conversion is booked by bookConversion (EUR balance, sub-accounts and a Konverzija transaction). */
import {parseAmt} from '../core/nalog.js';
import {acc,bookConversion,getRateList,ibanRaw,nextOrderNo,nextTxId,queryTx,state,subscribe,visible} from '../core/store.js';
import {ccyName,convDesc,decOf,fmtCcy,fmtRate,fxLimit,fxLimitWho,fxQuote,hasRate,listLabel,quoteRates,roundAmt} from '../core/tecaj.js';
import {t,tp} from '../core/i18n.js';
import {$,TODAY,USER,money,nowHM,nowTs} from '../core/util.js';
import {dHR,makeConfirmations,txNo} from '../lib/docs.js';
import {curView,goToPromet} from '../router.js';
import {announce,bindResp,checkResp,closeModal,esc,makeChallenge,norm,onModalClose,openModal,registerModal,showChallenge} from '../ui/common.js';
import {setMoneyDec} from '../ui/iznos.js';
import {accountPicker} from '../ui/racun-pick.js';
const fx={acc:null,from:'EUR',to:null,side:'from',q:null,ch:null,done:null,cash:false};
export const fxAccounts=()=>visible().filter(a=>a.fx&&a.fx.length&&!a.blocked);
const ccysOf=a=>['EUR'].concat(a.fx.map(f=>f[0])).filter(hasRate);
const balOf=(a,c)=>c==='EUR'?a.avail:((a.fx.find(f=>f[0]===c)||[])[1]||0);
const inFmts={};
// Input values without grouping, so they parse back unchanged
const inFmt=(n,c)=>{const d=decOf(c);return (inFmts[d]||(inFmts[d]=new Intl.NumberFormat('hr-HR',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false}))).format(n);};
const inpOf=side=>$(side==='from'?'#fxAmtFrom':'#fxAmtTo');

/* ---- Rendering ---- */
function render(){
  curClose();
  const accs=fxAccounts(),none=!accs.length;
  $('#fxNone').hidden=!none;$('#fxConv').hidden=none;$('#fxHistCard').hidden=none;$('#fxCtl').hidden=none;
  if(!accs.some(a=>a.id===fx.acc))fx.acc=(accs.find(a=>a.id===state.acc)||accs[0]||{}).id||null;
  renderRates();
  if(none){$('#fxSubs').innerHTML=`<div class="sub">${t('fx.noSubs')}</div>`;return;}
  $('#fxPick b').textContent=acc(fx.acc).name;
  drawCurs();recalc();renderHist();renderSubs();
}
function drawCurs(){
  const cs=ccysOf(acc(fx.acc));
  if(!cs.includes(fx.from))fx.from='EUR';
  if(!cs.includes(fx.to)||fx.to===fx.from)fx.to=cs.find(c=>c!==fx.from);
  [['#fxCurFrom',fx.from,t('fx.curSell')],['#fxCurTo',fx.to,t('fx.curBuy')]].forEach(([sel,c,l])=>{
    $(sel+' b').textContent=c;$(sel).setAttribute('aria-label',`${l}: ${c}, ${ccyName(c)}`);
  });
  // Amount fields follow the currency's decimals (JPY and HUF without)
  setMoneyDec($('#fxAmtFrom'),decOf(fx.from));setMoneyDec($('#fxAmtTo'),decOf(fx.to));
}
// Recomputes the quote from the side the user typed into; the other side shows the result
function recalc(){
  const a=acc(fx.acc);if(!a)return;
  const cur=fx.side==='from'?fx.from:fx.to,raw=inpOf(fx.side).value.trim(),n=raw?roundAmt(parseAmt(raw),cur):NaN;
  const q=fx.q=n>0?fxQuote(fx.from,fx.to,n,fx.side):null;
  const other=inpOf(fx.side==='from'?'to':'from');
  other.value=q?inFmt(fx.side==='from'?q.bought:q.sold,fx.side==='from'?fx.to:fx.from):'';
  const avail=balOf(a,fx.from),short=q&&q.sold>avail;
  $('#fxFromBal').innerHTML=`${fx.from==='EUR'?t('fx.availAcc'):t('fx.subBal')}: <b class="${short?'neg':''}">${fmtCcy(avail,fx.from)}</b>${short?` · ${t('fx.short')}`:''}`;
  $('#fxToBal').innerHTML=`${fx.to==='EUR'?t('fx.availAcc'):t('fx.subBal')}: <b>${fmtCcy(balOf(a,fx.to),fx.to)}</b>`;
  const rq=q||fxQuote(fx.from,fx.to,1,'from');
  $('#fxCalc').innerHTML=`<dt>${t('fx.rate')}</dt><dd>${rq?quoteRates(rq).map(esc).join('<br>'):'—'}</dd>
    <dt>${t('fx.eurValue')}</dt><dd>${q?money(q.eur):'—'}</dd><dt>${t('fx.fee')}</dt><dd>${money(0)}</dd><dt>${t('fx.rateList')}</dt><dd>${esc(listLabel())}</dd>`;
  const over=!!q&&q.eur>fxLimit();
  $('#fxLimit').hidden=!over;
  if(over)$('#fxLimit').textContent=t('fx.limitNote',{eur:money(q.eur),limit:money(fxLimit()),who:fxLimitWho()});
  $('#fxSignBtn').disabled=over;
}
const rateCell=v=>v?fmtRate(v):'<span class="muted">—</span>';
function renderRates(){
  const l=getRateList(),a=fx.acc&&acc(fx.acc),own=a?ccysOf(a):[];
  $('#fxListLbl').textContent=`${l.bank} · ${listLabel()} · ${t('fx.ratesFor1')}`;
  $('#fxNote').textContent=l.note;
  // Middle rate (HNB) is a small grey line under the currency code, so devize columns fit the card; cash columns scroll inside it
  const cash=fx.cash,th=h=>`<th scope="col" class="num">${h}</th>`;
  $('#fxRates').innerHTML=`<table class="fx-rates${cash?' cash':''}" aria-label="${t('fx.ratesAria')}"><thead><tr><th scope="col">${t('fx.thCcy')}<br><span>${t('fx.thMid')}</span></th>${cash?th(`${t('fx.thBuy')}<br><span>${t('fx.thCash')}</span>`):''}${th(`${t('fx.thBuy')}<br><span>${t('fx.thDev')}</span>`)}${th(`${t('fx.thSell')}<br><span>${t('fx.thDev')}</span>`)}${cash?th(`${t('fx.thSell')}<br><span>${t('fx.thCash')}</span>`):''}</tr></thead><tbody>${l.rows.map(r=>{
    const on=own.includes(r.ccy)&&(fx.from===r.ccy||fx.to===r.ccy);
    const c=own.includes(r.ccy)?`<button type="button" class="linkbtn" data-ccy="${r.ccy}" aria-label="${t('fx.buyCcy',{ccy:r.ccy})}">${r.ccy}</button>`:`<span title="${t('fx.noSubCcy',{ccy:r.ccy})}">${r.ccy}</span>`;
    return `<tr${on?' class="on"':''}><th scope="row">${c}<span class="fx-mid">${rateCell(r.mid)}</span></th>${cash?`<td class="num">${rateCell(r.cashBuy)}</td>`:''}<td class="num">${rateCell(r.buy)}</td><td class="num">${rateCell(r.sell)}</td>${cash?`<td class="num">${rateCell(r.cashSell)}</td>`:''}</tr>`;}).join('')}</tbody></table>`;
}
function renderSubs(){
  const a=acc(fx.acc);
  $('#fxSubs').innerHTML=`<div class="sub" style="margin-bottom:6px">${esc(a.name)} · ${a.iban}</div><dl class="fx-subs"><dt>EUR <span class="sub">${t('fx.availLc')}</span></dt><dd>${money(a.avail)}</dd>${a.fx.map(([c,v])=>`<dt>${c}</dt><dd>${fmtCcy(v,c)}</dd>`).join('')}</dl>`;
}
// Last conversions on the account; older bookings without conv data are derived from orig and amount
function convOf(tx){
  if(tx.conv)return tx.conv;
  const o=(tx.orig||'').replace(/[+−-]/g,'').trim().split(' '),n=parseAmt(o[0]||''),c=o[1]||'EUR';
  return tx.amt<0?{from:'EUR',to:c,sold:-tx.amt,bought:n,rates:tx.fx?[tx.fx]:[]}:{from:c,to:'EUR',sold:n,bought:tx.amt,rates:tx.fx?[tx.fx]:[]};
}
const shortRate=s=>s.replace(/^.*?(1 EUR)/,'$1');
function renderHist(){
  const l=queryTx({acc:fx.acc,kind:'Konverzija',st:'ok'}).sort((x,y)=>(y.d+y.tm).localeCompare(x.d+x.tm)||y.id-x.id).slice(0,10);
  $('#fxHistSum').textContent=l.length?tp('fx.convCount',l.length):'';
  if(!l.length){$('#fxHist').innerHTML=`<div class="stmt-empty">${t('fx.noConv')}</div>`;return;}
  $('#fxHist').innerHTML=`<table class="stmt-table fx-hist" aria-label="${t('fx.lastConv')}"><thead><tr><th scope="col">${t('common.date')}</th><th scope="col" class="num">${t('fx.thSold')}</th><th scope="col" class="num">${t('fx.thBought')}</th><th scope="col" class="c-rate">${t('fx.rate')}</th><th scope="col">${t('fx.thRef')}</th></tr></thead><tbody>${l.map(x=>{const c=convOf(x);
    return `<tr class="st-row" data-fxtx="${x.id}" tabindex="0" aria-label="${t('fx.histRowAria',{from:c.from,to:c.to,no:txNo(x)})}"><td>${dHR(x.d)}. ${x.tm}</td><td class="num">${fmtCcy(c.sold,c.from)}</td><td class="num">${fmtCcy(c.bought,c.to)}</td><td class="c-rate tp-wrap">${(c.rates||[]).map(r=>esc(shortRate(r))).join('<br>')}</td><td class="mono">${txNo(x)}</td></tr>`;}).join('')}</tbody></table>`;
}

/* ---- Form ---- */
function clearErr(){$('#fxErr').textContent='';['#fxAmtFrom','#fxAmtTo'].forEach(s=>$(s).removeAttribute('aria-invalid'));}
['from','to'].forEach(side=>inpOf(side).addEventListener('input',()=>{fx.side=side;clearErr();recalc();}));

/* ---- Currency picker: one shared listbox for both sides (select-only combobox; the other side's currency is disabled) ---- */
const cp={side:null,list:[],act:-1,typed:'',typedAt:0};
const curBtn=side=>$(side==='from'?'#fxCurFrom':'#fxCurTo');
function curDraw(){
  const a=acc(fx.acc),mine=cp.side==='from'?fx.from:fx.to,other=cp.side==='from'?fx.to:fx.from;
  $('#fxCurPop').innerHTML=cp.list.map((c,i)=>`<li role="option" id="fxOpt${i}" data-i="${i}" aria-selected="${c===mine}"${c===other?` aria-disabled="true" title="${t('fx.otherSide')}"`:''} class="${i===cp.act?'act':''}"><b>${c}</b><span class="nm">${esc(ccyName(c))}</span><span class="bal">${fmtCcy(balOf(a,c),c)}</span></li>`).join('');
  const b=curBtn(cp.side),o=$('#fxOpt'+cp.act);
  if(o){b.setAttribute('aria-activedescendant',o.id);o.scrollIntoView({block:'nearest'});}else b.removeAttribute('aria-activedescendant');
}
function curOpen(side){
  if(cp.side&&cp.side!==side)curClose();
  const mine=side==='from'?fx.from:fx.to;
  cp.side=side;cp.list=ccysOf(acc(fx.acc));cp.act=Math.max(0,cp.list.indexOf(mine));
  const pop=$('#fxCurPop');curBtn(side).parentElement.appendChild(pop);
  pop.setAttribute('aria-label',side==='from'?t('fx.curSell'):t('fx.curBuy'));
  pop.hidden=false;curBtn(side).setAttribute('aria-expanded','true');curDraw();
}
function curClose(){
  if(!cp.side)return;
  const b=curBtn(cp.side);$('#fxCurPop').hidden=true;b.setAttribute('aria-expanded','false');b.removeAttribute('aria-activedescendant');cp.side=null;
}
const curOk=i=>{const c=cp.list[i],other=cp.side==='from'?fx.to:fx.from;return !!c&&c!==other;};
function curMove(d){for(let i=cp.act+d;i>=0&&i<cp.list.length;i+=d)if(curOk(i)){cp.act=i;break;}curDraw();}
function curPick(i){
  if(!curOk(i))return;
  const side=cp.side,c=cp.list[i];curClose();
  if(side==='from')fx.from=c;else fx.to=c;
  clearErr();drawCurs();recalc();renderRates();curBtn(side).focus();
}
// Typing letters jumps to the next currency whose code or name starts with them
function curType(ch){
  const now=Date.now();cp.typed=(now-cp.typedAt<700?cp.typed:'')+ch.toLowerCase();cp.typedAt=now;
  const n=cp.list.length,hit=k=>{const c=cp.list[k];return curOk(k)&&(c.toLowerCase().startsWith(cp.typed)||norm(ccyName(c)).startsWith(norm(cp.typed)));};
  const start=cp.typed.length>1?cp.act:cp.act+1;
  for(let j=0;j<n;j++){const k=(start+j)%n;if(hit(k)){cp.act=k;break;}}
  curDraw();
}
['from','to'].forEach(side=>{
  const b=curBtn(side);
  b.addEventListener('click',()=>{if(cp.side===side)curClose();else curOpen(side);});
  b.addEventListener('keydown',e=>{
    const open=cp.side===side;
    if(!open){
      if(['ArrowDown','ArrowUp','Enter',' '].includes(e.key)){e.preventDefault();curOpen(side);}
      else if(e.key.length===1&&/\S/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){curOpen(side);curType(e.key);}
      return;
    }
    if(e.key==='ArrowDown'){e.preventDefault();curMove(1);}
    else if(e.key==='ArrowUp'){e.preventDefault();curMove(-1);}
    else if(e.key==='Home'){e.preventDefault();cp.act=-1;curMove(1);}
    else if(e.key==='End'){e.preventDefault();cp.act=cp.list.length;curMove(-1);}
    else if(e.key==='Enter'||e.key===' '){e.preventDefault();curPick(cp.act);}
    else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();curClose();}
    else if(e.key==='Tab')curClose();
    else if(e.key.length===1&&/\S/.test(e.key)&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.preventDefault();curType(e.key);}
  });
});
// mousedown keeps focus on the button
$('#fxCurPop').addEventListener('mousedown',e=>e.preventDefault());
$('#fxCurPop').addEventListener('click',e=>{const li=e.target.closest('[data-i]');if(li)curPick(+li.dataset.i);});
document.addEventListener('click',e=>{if(curView==='fx'&&cp.side&&!e.target.closest('#fxCurPop')&&!e.target.closest('.fx-cur'))curClose();});
// Swap moves each currency with its typed amount to the other side
$('#fxSwap').addEventListener('click',()=>{
  const vf=$('#fxAmtFrom').value,vt=$('#fxAmtTo').value;
  [fx.from,fx.to]=[fx.to,fx.from];fx.side=fx.side==='from'?'to':'from';
  drawCurs();$('#fxAmtFrom').value=vt;$('#fxAmtTo').value=vf;clearErr();recalc();renderRates();
});
// Rate list: clicking a currency of the account sets up buying it for EUR
$('#fxRates').addEventListener('click',e=>{
  const b=e.target.closest('[data-ccy]');if(!b)return;
  fx.from='EUR';fx.to=b.dataset.ccy;drawCurs();clearErr();recalc();renderRates();inpOf(fx.side).focus();
});
$('#fxCash').addEventListener('change',()=>{fx.cash=$('#fxCash').checked;renderRates();});
function resetForm(){$('#fxAmtFrom').value='';$('#fxAmtTo').value='';fx.side='from';clearErr();recalc();}
$('#fxCancel').addEventListener('click',()=>{resetForm();$('#fxAmtFrom').focus();});
$('#fxForm').addEventListener('submit',e=>{
  e.preventDefault();recalc();
  const a=acc(fx.acc),q=fx.q,inp=inpOf(fx.side);
  const err=m=>{$('#fxErr').textContent=m;inp.setAttribute('aria-invalid','true');inp.focus();};
  if(!q)return err(t('fx.errAmt'));
  if(q.sold>balOf(a,q.from))return err(t('fx.errShort',{what:q.from==='EUR'?t('fx.availAccLc'):t('fx.subBalLc'),have:fmtCcy(balOf(a,q.from),q.from),need:fmtCcy(q.sold,q.from)}));
  if(q.eur>fxLimit())return err(t('fx.errLimit'));
  fx.ch=makeChallenge();fx.done=null;
  $('#fxSignSum').innerHTML=`<b>${t('fx.signHead',{sold:fmtCcy(q.sold,q.from),bought:fmtCcy(q.bought,q.to)})}</b><br>${esc(a.name)} · ${a.iban}<br>${quoteRates(q).map(esc).join('<br>')}<br>${t('fx.eurFee',{eur:money(q.eur),fee:money(0)})}<br>${esc(listLabel())}`;
  showChallenge($('#fxChal'),fx.ch,c=>{fx.ch=c;});$('#fxResp').value='';$('#fxResp').removeAttribute('aria-invalid');$('#fxSignErr').textContent='';
  $('#fxSign').hidden=false;$('#fxDone').hidden=true;
  openModal('fxDlg','#fxResp');
});

/* ---- Signing and result ---- */
registerModal('fxDlg',{backdrop:()=>!!fx.done});
onModalClose('fxDlg',()=>{fx.ch=null;if(curView!=='fx')return false;fx.done=null;$('#fxAmtFrom').focus();return true;});
bindResp($('#fxResp'),$('#fxSignErr'));
$('#fxMock').addEventListener('click',()=>{if(fx.ch){$('#fxResp').value=fx.ch.resp;$('#fxResp').focus();}});
$('#fxBack').addEventListener('click',()=>closeModal('fxDlg'));
$('#fxSign').addEventListener('submit',e=>{
  e.preventDefault();
  if(!fx.ch||!checkResp($('#fxResp'),$('#fxSignErr'),fx.ch))return;
  const a=acc(fx.acc),q=fx.q,rates=quoteRates(q),entered=nowTs();
  // EUR leg changes the account balance; foreign to foreign leaves it unchanged
  const amt=q.from==='EUR'?-q.sold:q.to==='EUR'?q.bought:0;
  const orig=q.to!=='EUR'?`+${fmtCcy(q.bought,q.to)}`:`−${fmtCcy(q.sold,q.from)}`;
  const tx=bookConversion({id:nextTxId(),no:nextOrderNo(),d:TODAY,tm:nowHM(),t:`Konverzija ${q.from} → ${q.to}`,desc:convDesc(q),
    sub:`Prodano ${fmtCcy(q.sold,q.from)} · kupljeno ${fmtCcy(q.bought,q.to)}`,cp:'Partner banka',kind:'Konverzija',amt,orig,st:'ok',acc:a.id,
    ic:'arrows-exchange',fx:rates.join(' · '),fee:0,exec:'Instant',conv:Object.assign({},q,{rates,list:listLabel()}),
    audit:[{u:USER,a:'UNOS',ts:entered},{u:USER,a:'POTPIS',ts:nowTs()}]});
  fx.done=tx;fx.ch=null;
  const b=acc(a.id);
  $('#fxDoneRef').textContent=t('fx.doneRef',{no:txNo(tx),date:`${dHR(tx.d)}. ${tx.tm}`});
  $('#fxDoneSum').innerHTML=`<b>${t('fx.doneHead',{sold:fmtCcy(q.sold,q.from),bought:fmtCcy(q.bought,q.to)})}</b><br>${rates.map(esc).join('<br>')}<br>${t('fx.eurFee',{eur:money(q.eur),fee:money(0)})}<br>${t('fx.newBal')}: ${[q.from,q.to].map(c=>`${c} ${fmtCcy(balOf(b,c),c).replace(' '+c,'')}`).join(' · ')}`;
  $('#fxSign').hidden=true;$('#fxDone').hidden=false;$('#fxShow').focus();
  announce(t('fx.doneAnn',{sold:fmtCcy(q.sold,q.from),bought:fmtCcy(q.bought,q.to)}));
  $('#fxAmtFrom').value='';$('#fxAmtTo').value='';fx.side='from';
  if(curView==='fx')render();
});
$('#fxNew').addEventListener('click',()=>closeModal('fxDlg'));
$('#fxPdf').addEventListener('click',()=>{if(fx.done)makeConfirmations([fx.done.id],true);});
$('#fxShow').addEventListener('click',()=>{const tx=fx.done;if(tx)goToPromet({ids:[tx.id]});});

/* ---- Account picker (as "Račun:" in promet, only accounts with sub-accounts) ---- */
const fxPicker=accountPicker({btn:$('#fxPick'),pop:$('#fxPickPop'),input:$('#fxPickIn'),list:$('#fxPickList'),
  items:()=>fxAccounts().map(a=>({id:a.id,name:a.name,sub:`${a.iban} · ${a.fx.map(f=>f[0]).join(', ')}`,search:ibanRaw(a)+a.type,right:money(a.avail)})),
  selected:i=>i.id===fx.acc,onPick:i=>setAcc(i.id)});
function setAcc(id){if(id!==fx.acc){fx.acc=id;resetForm();}render();}

/* ---- History rows open the transaction in promet ---- */
$('#fxHist').addEventListener('click',e=>{const r=e.target.closest('[data-fxtx]');if(r)goToPromet({ids:[+r.dataset.fxtx]});});
$('#fxHist').addEventListener('keydown',e=>{const r=e.target.closest('[data-fxtx]');if(r&&e.key==='Enter'){e.preventDefault();goToPromet({ids:[+r.dataset.fxtx]});}});
subscribe(ev=>{if(curView==='fx'&&['tx','account','external','reset'].includes(ev.type)&&!$('#fxDlg').classList.contains('open'))render();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{if(curView==='fx'){resetForm();render();}},0));

// Route #/mjenjacnica (called by router.js); ?racun=<id> selects the account
export function showFx(){
  const id=new URLSearchParams(location.hash.split('?')[1]||'').get('racun');
  if(id){history.replaceState(null,'','#/mjenjacnica');if(fxAccounts().some(a=>a.id===id)&&id!==fx.acc){fx.acc=id;resetForm();}}
  render();
}
