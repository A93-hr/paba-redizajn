/* Light Prometi (route #/prometi): booked items (status 7) of one account or one foreign sub-account. Filters: period (quick
   choices 7 dana, Ovaj mjesec, Prošli mjesec, 180 dana, or dates from–to), direction, search, sort; "Više filtera": amount
   from–to and processing channel. Summary tiles, export of all filtered items (Excel, CSV, PDF, CAMT.053), paging. The URL
   keeps the filters with the same parameters as the advanced version, so links work in both. Native controls only. */
import {parseAmt} from '../core/nalog.js';
import {CHANNELS,channelKey} from '../core/seed.js';
import {TX,acc,ibanRaw,isVisible,state,subscribe,visible} from '../core/store.js';
import {$,TODAY,addDays,lastDay,nf,r2} from '../core/util.js';
import {dHR,makeCsv,makeXlsx,stmtCamtParts,stmtPdfParts,txNo} from '../lib/docs.js';
import {detailId,openDetail} from './detalji.js';
import {announce,esc,setSeg} from '../ui/common.js';
// Namespace import: t is the transaction variable in this module
import * as i18n from '../core/i18n.js';
const T=(k,p)=>i18n.t(k,p);
const HASH='#/prometi',SIZES=[15,25,50,100];
const DEF={per:'180',from:'',to:'',dir:'all',q:'',min:'',max:'',ch:'',sort:'date-desc',page:1,size:25};
const tx=Object.assign({acc:null,ccy:'EUR'},DEF);
const fmt=(v,c)=>`${nf.format(Math.abs(v))} ${c}`;
const signed=(v,c)=>`${v<0?'−':''}${fmt(v,c)}`;
const num=v=>{const n=parseAmt(String(v));return v!==''&&isFinite(n)?n:null;};
const curAcc=()=>acc(tx.acc);
const subBal=(a,c)=>c==='EUR'?a.bal:((a.fx||[]).find(x=>x[0]===c)||[0,0])[1];
const items=n=>i18n.tp('prometi.items',n);

/* ---- Period ---- */
export function periodRange(){
  if(tx.per==='custom')return [tx.from,tx.to];
  if(tx.per==='7')return [addDays(TODAY,-6),TODAY];
  if(tx.per==='month')return [TODAY.slice(0,8)+'01',TODAY];
  if(tx.per==='prev'){const y=+TODAY.slice(0,4),m=+TODAY.slice(5,7)-1,py=m?y:y-1,pm=m?m-1:11;return [`${py}-${String(pm+1).padStart(2,'0')}-01`,lastDay(py,pm)];}
  return [addDays(TODAY,-179),TODAY];
}

/* ---- Rows: amount in the chosen currency and the balance after each item ---- */
function fxAmt(x,c){
  if(x.conv){let v=0;if(x.conv.from===c)v-=x.conv.sold;if(x.conv.to===c)v+=x.conv.bought;return r2(v);}
  if(x.orig&&(x.kind==='Konverzija'||x.kind==='Oročenje')){const m=x.orig.match(/^([+−-])?\s*([\d.,]+)\s+([A-Z]{3})$/);if(m&&m[3]===c)return (m[1]==='+'?1:-1)*parseAmt(m[2]);}
  return 0;
}
function accountRows(){
  const a=curAcc(),c=tx.ccy;if(!a)return[];
  const l=TX.filter(x=>x.acc===a.id&&x.st==='ok').map(x=>({x,amt:c==='EUR'?x.amt:fxAmt(x,c)})).filter(r=>r.amt!==0).sort((p,q)=>(q.x.d+q.x.tm).localeCompare(p.x.d+p.x.tm)||q.x.id-p.x.id);
  let run=subBal(a,c);l.forEach(r=>{r.bal=c==='EUR'&&r.x.balAfter!=null?r.x.balAfter:r2(run);run-=r.amt;});
  return l;
}
const balOn=(all,date)=>r2(subBal(curAcc(),tx.ccy)-all.filter(r=>r.x.d>date).reduce((s,r)=>s+r.amt,0));
function filtered(all){
  const [f,to]=periodRange(),q=tx.q.trim().toLowerCase(),qn=q.replace(/\s/g,''),lo=num(tx.min),hi=num(tx.max);
  const l=all.filter(({x,amt})=>{
    if(x.d<f||x.d>to)return false;
    if(tx.dir==='in'&&amt<=0||tx.dir==='out'&&amt>=0)return false;
    if(lo!=null&&Math.abs(amt)<lo||hi!=null&&Math.abs(amt)>hi)return false;
    if(tx.ch&&channelKey(x)!==tx.ch)return false;
    if(q){const hay=`${x.t} ${x.desc||''} ${x.sub||''} ${x.cp}`.toLowerCase(),ib=(x.iban||'').replace(/\s/g,'').toLowerCase();if(!hay.includes(q)&&!(qn.length>2&&ib.includes(qn)))return false;}
    return true;
  });
  if(tx.sort==='date-asc')l.reverse();else if(tx.sort==='amt-desc')l.sort((a,b)=>Math.abs(b.amt)-Math.abs(a.amt));else if(tx.sort==='amt-asc')l.sort((a,b)=>Math.abs(a.amt)-Math.abs(b.amt));
  return l;
}

/* ---- URL (same parameters as the advanced Prometi) ---- */
function writeUrl(){
  const p=new URLSearchParams({racun:tx.acc});
  if(tx.ccy!=='EUR')p.set('valuta',tx.ccy);
  if(tx.per==='custom'){p.set('od',tx.from);p.set('do',tx.to);}else if(tx.per!=='180')p.set('razdoblje',tx.per);
  if(tx.dir!=='all')p.set('smjer',tx.dir==='in'?'uplate':'isplate');
  if(tx.q)p.set('q',tx.q);
  if(num(tx.min)!=null)p.set('iznosOd',String(num(tx.min)));if(num(tx.max)!=null)p.set('iznosDo',String(num(tx.max)));
  if(tx.ch)p.set('kanal',tx.ch);if(tx.sort!=='date-desc')p.set('sort',tx.sort);
  if(tx.page>1)p.set('str',String(tx.page));if(tx.size!==25)p.set('vel',String(tx.size));
  history.replaceState(null,'',`${HASH}?${p.toString()}`);
}
function readUrl(){
  const p=new URLSearchParams(location.hash.split('?')[1]||''),iso=/^\d{4}-\d{2}-\d{2}$/,want=p.get('racun');
  tx.acc=want&&isVisible(want)?want:tx.acc&&isVisible(tx.acc)?tx.acc:(state.acc!=='all'&&isVisible(state.acc)?state.acc:visible()[0].id);
  const fx=(curAcc().fx||[]).map(x=>x[0]),v=p.get('valuta');tx.ccy=v&&fx.includes(v)?v:'EUR';
  const od=p.get('od'),dd=p.get('do'),rz=p.get('razdoblje');
  if(od&&iso.test(od)){tx.per='custom';tx.from=od>TODAY?TODAY:od;tx.to=dd&&iso.test(dd)&&dd>=od?(dd>TODAY?TODAY:dd):tx.from;}
  else{tx.per=['7','month','prev','180'].includes(rz)?rz:'180';tx.from=tx.to='';}
  const sm=p.get('smjer');tx.dir=sm==='uplate'?'in':sm==='isplate'?'out':'all';
  tx.q=p.get('q')||'';
  tx.min=p.get('iznosOd')&&isFinite(+p.get('iznosOd'))?p.get('iznosOd'):'';tx.max=p.get('iznosDo')&&isFinite(+p.get('iznosDo'))?p.get('iznosDo'):'';
  tx.ch=CHANNELS[p.get('kanal')]?p.get('kanal'):'';
  tx.sort=['date-desc','date-asc','amt-desc','amt-asc'].includes(p.get('sort'))?p.get('sort'):'date-desc';
  tx.size=SIZES.includes(+p.get('vel'))?+p.get('vel'):25;tx.page=Math.max(1,parseInt(p.get('str'),10)||1);
}
function syncControls(){
  const [f,to]=periodRange();
  $('#txAcc').innerHTML=visible().map(a=>[`<option value="${a.id}|EUR">${esc(a.name)} · ${a.iban}</option>`].concat((a.fx||[]).map(([c])=>`<option value="${a.id}|${c}">${esc(a.name)} · ${T('lt.tx.subOpt',{c})}</option>`)).join('')).join('');
  $('#txAcc').value=`${tx.acc}|${tx.ccy}`;
  setSeg('#txPer',tx.per);$('#txFrom').value=f;$('#txTo').value=to;$('#txFrom').max=$('#txTo').max=TODAY;
  setSeg('#txDir',tx.dir);$('#txQ').value=tx.q;$('#txSort').value=tx.sort;
  $('#txMin').value=tx.min;$('#txMax').value=tx.max;$('#txCh').value=tx.ch;
  $('#txMore').open=!!(tx.min||tx.max||tx.ch);
}

/* ---- Rendering ---- */
function render(){
  if($('#txView').hidden)return;
  const a=curAcc();if(!a)return;
  const c=tx.ccy,b=subBal(a,c);
  $('#txBal').textContent=signed(b,c);$('#txBal').classList.toggle('neg',b<0);
  const all=accountRows(),rows=filtered(all),[f,to]=periodRange();
  const inS=r2(rows.filter(r=>r.amt>0).reduce((s,r)=>s+r.amt,0)),outS=r2(-rows.filter(r=>r.amt<0).reduce((s,r)=>s+r.amt,0));
  const ob=balOn(all,addDays(f,-1)),cb=balOn(all,to);
  const tile=(l,v,cls)=>`<div class="card l-tile"><b class="${cls||''}">${v}</b><span>${l}</span></div>`;
  $('#txTiles').innerHTML=tile(i18n.tp('prometi.itemsWord',rows.length),String(rows.length))+tile(T('prometi.totalIn'),fmt(inS,c),inS?'in':'')+tile(T('prometi.totalOut'),fmt(outS,c))
    +tile(T('prometi.openBal',{d:dHR(f)}),signed(ob,c),ob<0?'neg':'')+tile(T('prometi.closeBal',{d:dHR(to)}),signed(cb,c),cb<0?'neg':'');
  const pages=Math.max(1,Math.ceil(rows.length/tx.size));tx.page=Math.min(Math.max(1,tx.page|0),pages);
  $('#txCount').textContent=T('prometi.count',{items:items(rows.length),page:rows.length?T('prometi.pageOf',{p:tx.page,pages}):''});
  $('#txExpBtn').disabled=!rows.length;
  if(!rows.length){$('#txList').innerHTML=`<div class="empty"><p>${T('prometi.empty')}</p></div>`;$('#txPager').hidden=true;writeUrl();return;}
  const page=rows.slice((tx.page-1)*tx.size,tx.page*tx.size),sel=detailId();
  const L={d:T('prometi.colDate'),cp:T('prometi.colCp'),o:T('prometi.colOut'),i:T('prometi.colIn'),b:T('prometi.colBal')};
  $('#txList').innerHTML=`<table class="l-table"><caption class="vh">${T('prometi.caption',{name:esc(a.name)+(c!=='EUR'?' '+c:''),period:`${dHR(f)}. – ${dHR(to)}.`,p:tx.page,pages})}</caption>
    <thead><tr><th scope="col">${L.d}</th><th scope="col">${L.cp}</th><th scope="col">${T('prometi.colDesc')}</th><th scope="col" class="r">${L.o}</th><th scope="col" class="r">${L.i}</th><th scope="col" class="r">${L.b}</th></tr></thead>
    <tbody>${page.map(({x,amt,bal})=>`<tr data-open="${x.id}" tabindex="0"${sel===x.id?' class="selected"':''} aria-label="${dHR(x.d)}., ${esc(x.cp)}, ${T(amt<0?'prometi.rowDebit':'prometi.rowCredit')} ${fmt(amt,c)}">
      <td data-label="${L.d}">${dHR(x.d)}.${x.vd&&x.vd!==x.d?`<span class="sub">${T('prometi.valueDate',{d:dHR(x.vd)})}</span>`:''}<span class="sub mono">${txNo(x)}</span></td>
      <td class="l-tmain"><span>${esc(x.cp)}</span>${x.city?`<span class="sub">${esc(x.city)}</span>`:''}${x.iban?`<span class="sub mono">${esc(x.iban)}</span>`:''}</td>
      <td data-label="${T('prometi.colDesc')}">${esc(x.t)}${x.ref?`<span class="sub mono">${esc(x.ref)}</span>`:''}</td>
      <td data-label="${L.o}" class="r">${amt<0?fmt(amt,c):''}</td><td data-label="${L.i}" class="r in">${amt>0?fmt(amt,c):''}</td><td data-label="${L.b}" class="r${bal<0?' neg':''}">${signed(bal,c)}</td></tr>`).join('')}</tbody></table>`;
  const btn=(go,ic,l,dis)=>`<button type="button" class="ghost ia" data-page="${go}" aria-label="${l}" title="${l}"${dis?' disabled':''}><i class="ti ti-${ic}" aria-hidden="true"></i></button>`;
  $('#txPager').hidden=false;
  $('#txPager').innerHTML=`<label class="l-size">${T('prometi.perPage')} <select id="txSize">${SIZES.map(n=>`<option${n===tx.size?' selected':''}>${n}</option>`).join('')}</select></label>
    <span class="l-pages">${btn(1,'chevrons-left',T('prometi.first'),tx.page===1)}${btn(tx.page-1,'chevron-left',T('prometi.prev'),tx.page===1)}<span class="l-pagelbl">${T('prometi.pageLbl',{p:tx.page,pages})}</span>${btn(tx.page+1,'chevron-right',T('prometi.next'),tx.page===pages)}${btn(pages,'chevrons-right',T('prometi.last'),tx.page===pages)}</span>`;
  writeUrl();
}
const changed=()=>{tx.page=1;render();};

/* ---- Filters ---- */
$('#txCh').innerHTML=`<option value="">${T('prometi.allChannels')}</option>`+Object.entries(CHANNELS).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
$('#txAcc').addEventListener('change',e=>{const [id,c]=e.target.value.split('|');tx.acc=id;tx.ccy=c;changed();announce(T('prometi.annAcc',{name:acc(id).name,sub:c!=='EUR'?T('prometi.annSub',{c}):''}));});
$('#txPer').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;tx.per=b.dataset.v;const [f,to]=periodRange();tx.from=f;tx.to=to;setSeg('#txPer',tx.per);$('#txFrom').value=f;$('#txTo').value=to;clearDateErr();changed();});
function clearDateErr(){$('#txTo_e').textContent='';$('#txTo').removeAttribute('aria-invalid');}
function dateInput(){
  const f=$('#txFrom').value,to=$('#txTo').value;
  if(!f||!to)return;
  if(to<f){$('#txTo_e').textContent=T('period.errOrder');$('#txTo').setAttribute('aria-invalid','true');return;}
  clearDateErr();tx.per='custom';tx.from=f>TODAY?TODAY:f;tx.to=to>TODAY?TODAY:to;setSeg('#txPer','');changed();
}
$('#txFrom').addEventListener('change',dateInput);$('#txTo').addEventListener('change',dateInput);
$('#txDir').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;tx.dir=b.dataset.v;setSeg('#txDir',tx.dir);changed();});
let qt;$('#txQ').addEventListener('input',e=>{clearTimeout(qt);qt=setTimeout(()=>{tx.q=e.target.value;changed();},200);});
$('#txSort').addEventListener('change',e=>{tx.sort=e.target.value;changed();});
let at;
function amountInput(){
  clearTimeout(at);at=setTimeout(()=>{
    tx.min=$('#txMin').value.trim();tx.max=$('#txMax').value.trim();
    const lo=num(tx.min),hi=num(tx.max),bad=lo!=null&&hi!=null&&hi<lo;
    $('#txMax_e').textContent=bad?T('prometi.errMax'):'';if(bad)$('#txMax').setAttribute('aria-invalid','true');else $('#txMax').removeAttribute('aria-invalid');
    changed();
  },250);
}
$('#txMin').addEventListener('input',amountInput);$('#txMax').addEventListener('input',amountInput);
$('#txCh').addEventListener('change',e=>{tx.ch=e.target.value;changed();});
$('#txReset').addEventListener('click',()=>{Object.assign(tx,DEF,{size:tx.size});tx.ccy='EUR';clearDateErr();syncControls();changed();announce(T('lt.tx.resetDone'));});

/* ---- Table, paging, details ---- */
$('#txView').addEventListener('click',e=>{
  // Only the pager's buttons: <body> also has a data-page attribute (active navigation item)
  const p=e.target.closest('#txPager [data-page]');
  if(p&&!p.disabled){tx.page=+p.dataset.page;render();$('#txList').scrollIntoView({block:'nearest'});const f=$(`#txPager [data-page="${p.dataset.page}"]:not(:disabled)`)||$('#txPager .l-pagelbl');if(f&&f.focus)f.focus();return;}
  const r=e.target.closest('[data-open]');if(r)openDetail(+r.dataset.open);
});
$('#txView').addEventListener('change',e=>{if(e.target.id==='txSize'){tx.size=+e.target.value;changed();$('#txSize').focus();}});
$('#txList').addEventListener('keydown',e=>{
  const r=e.target.closest('[data-open]');if(!r||e.target!==r)return;
  if(e.key==='Enter'){e.preventDefault();openDetail(+r.dataset.open);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=e.key==='ArrowDown'?r.nextElementSibling:r.previousElementSibling;if(n)n.focus();}
});
document.addEventListener('detailchange',e=>{if(!$('#txView').hidden)document.querySelectorAll('#txList [data-open]').forEach(r=>r.classList.toggle('selected',+r.dataset.open===e.detail));});

/* ---- Export: all filtered items, not only the current page ---- */
const expMenu=$('#txExpMenu');
function closeExp(focus){if(!expMenu.classList.contains('open'))return;expMenu.classList.remove('open');$('#txExpBtn').setAttribute('aria-expanded','false');if(focus)$('#txExpBtn').focus();}
$('#txExpBtn').addEventListener('click',()=>{if(expMenu.classList.contains('open'))return closeExp();expMenu.classList.add('open');$('#txExpBtn').setAttribute('aria-expanded','true');expMenu.querySelector('button').focus();});
expMenu.addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();closeExp(true);return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();
  const bs=[...expMenu.querySelectorAll('button')],i=bs.indexOf(document.activeElement);
  bs[e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
document.addEventListener('click',e=>{if(!e.target.closest('#txExpMenu')&&!e.target.closest('#txExpBtn'))closeExp();});
expMenu.addEventListener('click',async e=>{
  const b=e.target.closest('[data-exp]');if(!b)return;
  closeExp(true);$('#txExpErr').textContent='';
  const a=curAcc(),c=tx.ccy,all=accountRows(),rows=filtered(all),[f,to]=periodRange();
  const map=new Map(rows.map(r=>[r.x.id,r])),list=rows.map(r=>r.x);
  const opts={ccy:c,amtOf:x=>map.get(x.id).amt,balOf:x=>map.get(x.id).bal,filters:''};
  const ob=balOn(all,addDays(f,-1)),cb=balOn(all,to),base=`prometi_${ibanRaw(a)}${c!=='EUR'?'_'+c:''}_${f}_${to}`;
  try{
    if(b.dataset.exp==='csv')makeCsv(list,base+'.csv',opts);
    else if(b.dataset.exp==='xlsx'){const inS=r2(rows.filter(r=>r.amt>0).reduce((s,r)=>s+r.amt,0)),outS=r2(-rows.filter(r=>r.amt<0).reduce((s,r)=>s+r.amt,0));makeXlsx(list,f,to,[a],base+'.xlsx',Object.assign({summary:[[a.name+(c!=='EUR'?' · '+c:''),a.iban,ob,inS,outS,cb,rows.length]]},opts));}
    else if(b.dataset.exp==='camt')stmtCamtParts([Object.assign({a,f,t:to,rows:list,ob,cb},opts)],base+'.xml');
    else{if(!window.jspdf)throw new Error(T('prometi.pdfLib'));await stmtPdfParts([Object.assign({a,f,t:to,rows:list,title:T('prometi.pdfTitle'),ob,cb},opts)],base+'.pdf');}
    announce(T('prometi.exported',{items:items(rows.length)}));
  }catch(err){$('#txExpErr').textContent=T('promet.exportFail',{msg:err.message});}
});

subscribe(ev=>{if(!$('#txView').hidden&&['tx','account','executed','external','reset'].includes(ev.type))render();});
document.addEventListener('accountschange',()=>{if($('#txView').hidden)return;tx.acc=visible()[0].id;tx.ccy='EUR';syncControls();changed();});
export function showTx(){readUrl();syncControls();render();}
