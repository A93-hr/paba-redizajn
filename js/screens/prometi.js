/* Prometi (route #/prometi): booked items (status 8) of one account or one foreign sub-account, with filters (period, direction,
   search, amount range, currency, channel), summary, export, sorting and paging. Filter state is kept in the URL.
   The period picker and the details panel are the same elements as on Računi (router.js moves them here, mountShared);
   while Prometi is shown it has its own period (default the last 180 days) and Računi gets its period back on leaving. */
import {parseAmt} from '../core/nalog.js';
import {CHANNELS,channelKey} from '../core/seed.js';
import {TX,acc,ibanRaw,isVisible,state,subscribe,visible} from '../core/store.js';
import {$,TODAY,addDays,nf,plural,r2} from '../core/util.js';
import {dHR,makeCsv,makeXlsx,stmtCamtParts,stmtPdfParts,txNo} from '../lib/docs.js';
import {curView} from '../router.js';
import {select} from './detalji.js';
import {periodRange,periodText} from './promet.js';
import {updateRangeLbl} from './promet-razdoblje.js';
import {announce,esc,openModalId,setSeg} from '../ui/common.js';
import {searchSelect} from '../ui/searchselect.js';
export const TR_HASH='#/prometi';
const SIZES=[15,25,50,100];
const DEF={dir:'all',q:'',min:'',max:'',ch:'',sort:'date-desc',page:1,size:25};
const tr=Object.assign({acc:null,ccy:'EUR',stash:null,lastSel:null,pickIdx:0,pickItems:[]},DEF);
const DIR_LABEL={in:'Uplate',out:'Isplate'};
const fmt=(v,c)=>`${nf.format(Math.abs(v))} ${c}`;
const signed=(v,c)=>`${v<0?'−':''}${fmt(v,c)}`;
const num=v=>{const n=parseAmt(v);return v&&isFinite(n)?n:null;};
const curAcc=()=>acc(tr.acc);
const subBal=(a,c)=>c==='EUR'?a.bal:((a.fx||[]).find(x=>x[0]===c)||[0,0])[1];
// Link to Prometi (Izvodi "Prikaži u prometu"): account and one day or a period
export const prometiHash=o=>`${TR_HASH}?${new URLSearchParams(Object.assign({racun:o.acc},o.from?{od:o.from,do:o.to||o.from}:{})).toString()}`;

/* ---- Rows: amount in the chosen currency and the balance after each item ---- */
// Foreign sub-account movements: executed conversions and savings funded from the sub-account
function fxAmt(t,c){
  if(t.conv){let v=0;if(t.conv.from===c)v-=t.conv.sold;if(t.conv.to===c)v+=t.conv.bought;return r2(v);}
  if(t.orig&&(t.kind==='Konverzija'||t.kind==='Oročenje')){
    const m=t.orig.match(/^([+−-])?\s*([\d.,]+)\s+([A-Z]{3})$/);
    if(m&&m[3]===c)return (m[1]==='+'?1:-1)*parseAmt(m[2]);
  }
  return 0;
}
// All booked items of the account, newest first, as {t, amt, bal}
function accountRows(){
  const a=curAcc(),c=tr.ccy;if(!a)return[];
  const l=TX.filter(t=>t.acc===a.id&&t.st==='ok').map(t=>({t,amt:c==='EUR'?t.amt:fxAmt(t,c)})).filter(r=>r.amt!==0)
    .sort((x,y)=>(y.t.d+y.t.tm).localeCompare(x.t.d+x.t.tm)||y.t.id-x.t.id);
  let run=subBal(a,c);
  l.forEach(r=>{r.bal=c==='EUR'&&r.t.balAfter!=null?r.t.balAfter:r2(run);run-=r.amt;});
  return l;
}
const balOn=(all,date)=>r2(subBal(curAcc(),tr.ccy)-all.filter(r=>r.t.d>date).reduce((s,r)=>s+r.amt,0));
function filteredRows(all){
  const [f,t]=periodRange(),q=tr.q.trim().toLowerCase(),qn=q.replace(/\s/g,''),lo=num(tr.min),hi=num(tr.max);
  return all.filter(r=>{
    const x=r.t;
    if(x.d<f||x.d>t)return false;
    if(tr.dir==='in'&&r.amt<=0)return false;
    if(tr.dir==='out'&&r.amt>=0)return false;
    if(lo!=null&&Math.abs(r.amt)<lo)return false;
    if(hi!=null&&Math.abs(r.amt)>hi)return false;
    if(tr.ch&&channelKey(x)!==tr.ch)return false;
    if(q){
      const hay=`${x.t} ${x.desc||''} ${x.sub||''} ${x.cp}`.toLowerCase(),ib=(x.iban||'').replace(/\s/g,'').toLowerCase();
      if(!hay.includes(q)&&!(qn.length>2&&ib.includes(qn)))return false;
    }
    return true;
  });
}
function sortRows(l){
  const s=tr.sort,c=[...l];
  if(s==='date-asc')c.reverse();
  else if(s==='amt-desc')c.sort((a,b)=>Math.abs(b.amt)-Math.abs(a.amt));
  else if(s==='amt-asc')c.sort((a,b)=>Math.abs(a.amt)-Math.abs(b.amt));
  return c;
}

/* ---- URL ---- */
function writeUrl(){
  const p=new URLSearchParams({racun:tr.acc});
  if(tr.ccy!=='EUR')p.set('valuta',tr.ccy);
  if(state.period==='custom'){p.set('od',state.from);p.set('do',state.to);}else if(state.period!=='180')p.set('razdoblje',state.period);
  if(tr.dir!=='all')p.set('smjer',tr.dir==='in'?'uplate':'isplate');
  if(tr.q)p.set('q',tr.q);
  if(num(tr.min)!=null)p.set('iznosOd',String(num(tr.min)));
  if(num(tr.max)!=null)p.set('iznosDo',String(num(tr.max)));
  if(tr.ch)p.set('kanal',tr.ch);
  if(tr.sort!=='date-desc')p.set('sort',tr.sort);
  if(tr.page>1)p.set('str',String(tr.page));
  if(tr.size!==25)p.set('vel',String(tr.size));
  history.replaceState(null,'',`${TR_HASH}?${p.toString()}`);
}
function readUrl(){
  const p=new URLSearchParams(location.hash.split('?')[1]||''),iso=/^\d{4}-\d{2}-\d{2}$/;
  const want=p.get('racun'),def=state.acc!=='all'&&isVisible(state.acc)?state.acc:visible()[0].id;
  tr.acc=want&&isVisible(want)?want:tr.acc&&isVisible(tr.acc)&&!want?tr.acc:def;
  const fx=(curAcc().fx||[]).map(x=>x[0]),v=p.get('valuta');
  tr.ccy=v&&fx.includes(v)?v:'EUR';
  const od=p.get('od'),dd=p.get('do'),rz=p.get('razdoblje');
  if(od&&iso.test(od)){state.period='custom';state.from=od>TODAY?TODAY:od;state.to=dd&&iso.test(dd)&&dd>=od?(dd>TODAY?TODAY:dd):state.from;}
  else{state.period=['7','month','prev','180'].includes(rz)?rz:'180';state.from=state.to=null;}
  const sm=p.get('smjer');tr.dir=sm==='uplate'?'in':sm==='isplate'?'out':'all';
  tr.q=p.get('q')||'';
  const lo=+p.get('iznosOd'),hi=+p.get('iznosDo');
  tr.min=p.get('iznosOd')&&isFinite(lo)?lo:'';tr.max=p.get('iznosDo')&&isFinite(hi)?hi:'';
  tr.ch=CHANNELS[p.get('kanal')]?p.get('kanal'):'';
  tr.sort=['date-desc','date-asc','amt-desc','amt-asc'].includes(p.get('sort'))?p.get('sort'):'date-desc';
  tr.size=SIZES.includes(+p.get('vel'))?+p.get('vel'):25;
  tr.page=Math.max(1,parseInt(p.get('str'),10)||1);
}
// Pushes the filter state into the controls (after reading the URL or resetting)
function syncControls(){
  setSeg('#periodSeg',state.period);updateRangeLbl();setSeg('#trDir',tr.dir);
  $('#trQ').value=tr.q;$('#trMin').value=tr.min;$('#trMax').value=tr.max;$('#trCh').value=tr.ch;
}

/* ---- Rendering ---- */
function renderHead(){
  const a=curAcc(),c=tr.ccy,b=subBal(a,c);
  $('#trPick b').textContent=a.name+(c!=='EUR'?` · ${c}`:'');
  $('#trAccLine').textContent=`${a.name}${c!=='EUR'?` · devizni podračun ${c}`:''} · ${a.iban}`;
  $('#trBal').textContent=signed(b,c);$('#trBal').classList.toggle('neg',b<0);
  $('#trCcy').innerHTML=['EUR',...(a.fx||[]).map(x=>x[0])].map(x=>`<option${x===c?' selected':''}>${x}</option>`).join('');
  $('#trCcy').disabled=!(a.fx&&a.fx.length);
}
function chips(){
  const l=[];
  if(state.period!=='180')l.push(['period',`Razdoblje: ${periodText()}`]);
  if(tr.dir!=='all')l.push(['dir',`Smjer: ${DIR_LABEL[tr.dir]}`]);
  if(tr.q)l.push(['q',`Pretraga: „${tr.q}”`]);
  if(num(tr.min)!=null)l.push(['min',`Iznos od ${fmt(num(tr.min),tr.ccy)}`]);
  if(num(tr.max)!=null)l.push(['max',`Iznos do ${fmt(num(tr.max),tr.ccy)}`]);
  if(tr.ccy!=='EUR')l.push(['ccy',`Valuta: ${tr.ccy}`]);
  if(tr.ch)l.push(['ch',`Kanal: ${CHANNELS[tr.ch]}`]);
  return l;
}
const filterText=()=>chips().map(c=>c[1]).join(', ');
function thSort(key,label,cls){
  const on=tr.sort.startsWith(key),dir=on?tr.sort.split('-')[1]:null;
  const ic=dir==='desc'?'arrow-down':dir==='asc'?'arrow-up':'arrows-sort';
  return `<th scope="col" class="${cls||''}" aria-sort="${dir==='desc'?'descending':dir==='asc'?'ascending':'none'}"><button type="button" class="thsort" data-trsort="${key}" title="Sortiraj po ${key==='date'?'datumu':'iznosu'}">${label}<i class="ti ti-${ic}" aria-hidden="true"></i></button></th>`;
}
function render(){
  if(curView!=='prometi')return;
  const a=curAcc();if(!a)return;
  renderHead();
  const all=accountRows(),rows=sortRows(filteredRows(all)),c=tr.ccy,[f,t]=periodRange();
  const inS=r2(rows.filter(r=>r.amt>0).reduce((s,r)=>s+r.amt,0)),outS=r2(-rows.filter(r=>r.amt<0).reduce((s,r)=>s+r.amt,0));
  const ob=balOn(all,addDays(f,-1)),cb=balOn(all,t);
  const ch=chips(),more=['min','max','ccy','ch'].filter(k=>ch.some(x=>x[0]===k)).length;
  $('#trMoreCnt').hidden=!more;$('#trMoreCnt').textContent=more;
  $('#trChips').hidden=!ch.length;
  $('#trChips').innerHTML=ch.length?`<ul class="tr-chiplist" aria-label="Aktivni filteri">${ch.map(([k,l])=>`<li><span class="chip-flt">${esc(l)}<button type="button" class="ghost" data-trclr="${k}" aria-label="Ukloni filter: ${esc(l)}"><i class="ti ti-x" aria-hidden="true"></i></button></span></li>`).join('')}</ul><button type="button" class="linkbtn" data-trclr="all">Poništi sve</button>`:'';
  const tile=(l,v,cls)=>`<div class="tr-tile"><b class="${cls||''}">${v}</b><span>${l}</span></div>`;
  $('#trTiles').innerHTML=tile(`${plural(rows.length,'stavka','stavke','stavki')}`,String(rows.length))+tile('Ukupno uplate',fmt(inS,c),inS?'in':'')+tile('Ukupno isplate',fmt(outS,c))
    +tile(`Početno stanje ${dHR(f)}.`,signed(ob,c),ob<0?'neg':'')+tile(`Završno stanje ${dHR(t)}.`,signed(cb,c),cb<0?'neg':'');
  const pages=Math.max(1,Math.ceil(rows.length/tr.size));tr.page=Math.min(tr.page,pages);
  $('#trCount').textContent=`${rows.length} ${plural(rows.length,'stavka','stavke','stavki')} za odabrane filtere${rows.length?`, stranica ${tr.page} od ${pages}`:''}.`;
  if(!rows.length){
    $('#trList').innerHTML='<div class="empty"><i class="ti ti-search" aria-hidden="true"></i><p>Nema prometa za odabrane filtere.</p><button type="button" class="btn" data-trclr="all">Poništi filtere</button></div>';
    $('#trPager').hidden=true;$('#trExpBtn').disabled=true;writeUrl();return;
  }
  $('#trExpBtn').disabled=false;
  const page=rows.slice((tr.page-1)*tr.size,tr.page*tr.size);
  $('#trList').innerHTML=`<table class="stmt-table tr-table"><caption class="vh">Proknjiženi promet: ${esc(a.name)}${c!=='EUR'?' '+c:''}, ${esc(periodText())}. Stranica ${tr.page} od ${pages}.</caption>
    <colgroup><col class="c-date"><col><col><col class="c-amt"><col class="c-amt"><col class="c-amt"></colgroup>
    <thead><tr>${thSort('date','Datum')}<th scope="col">Platitelj/Primatelj</th><th scope="col">Opis</th>${thSort('amt','Isplata','r')}${thSort('amt','Uplata','r')}<th scope="col" class="r">Stanje nakon</th></tr></thead>
    <tbody>${page.map(({t:x,amt,bal})=>`<tr class="st-row${state.sel===x.id?' selected':''}" data-trid="${x.id}" tabindex="0" aria-label="${dHR(x.d)}., ${esc(x.cp)}, ${amt<0?'isplata':'uplata'} ${fmt(amt,c)}">
      <td><div>${dHR(x.d)}.</div>${x.vd&&x.vd!==x.d?`<div class="sub">Valuta ${dHR(x.vd)}.</div>`:''}<div class="sub mono">${txNo(x)}</div></td>
      <td class="tr-wrap"><div>${esc(x.cp)}</div>${x.city?`<div class="sub">${esc(x.city)}</div>`:''}${x.iban?`<div class="sub mono">${esc(x.iban)}</div>`:''}</td>
      <td class="tr-wrap"><div>${esc(x.t)}</div>${x.ref?`<div class="sub mono">${esc(x.ref)}</div>`:''}</td>
      <td class="r">${amt<0?fmt(amt,c):''}</td><td class="r tr-in">${amt>0?fmt(amt,c):''}</td><td class="r${bal<0?' neg':''}">${signed(bal,c)}</td></tr>`).join('')}</tbody></table>`;
  const btn=(go,ic,l,dis)=>`<button type="button" class="ghost ia" data-trpage="${go}" aria-label="${l}" title="${l}"${dis?' disabled':''}><i class="ti ti-${ic}" aria-hidden="true"></i></button>`;
  $('#trPager').hidden=false;
  $('#trPager').innerHTML=`<label class="tr-size">Stavki po stranici <select id="trSize">${SIZES.map(n=>`<option${n===tr.size?' selected':''}>${n}</option>`).join('')}</select></label>
    <span class="tr-pages">${btn(1,'chevrons-left','Prva stranica',tr.page===1)}${btn(tr.page-1,'chevron-left','Prethodna stranica',tr.page===1)}<span class="tr-pagelbl">stranica ${tr.page} od ${pages}</span>${btn(tr.page+1,'chevron-right','Sljedeća stranica',tr.page===pages)}${btn(pages,'chevrons-right','Zadnja stranica',tr.page===pages)}</span>`;
  writeUrl();
}
// Any filter change goes back to the first page
const changed=()=>{tr.page=1;render();};

/* ---- Account picker (accounts and foreign sub-accounts as separate currencies) ---- */
function drawPick(){
  const q=$('#trPickIn').value.trim().toLowerCase().replace(/\s/g,'');
  tr.pickItems=visible().flatMap(a=>[{a,c:'EUR'},...(a.fx||[]).map(x=>({a,c:x[0]}))])
    .filter(({a,c})=>!q||(a.name+ibanRaw(a)+a.type+c).toLowerCase().replace(/\s/g,'').includes(q));
  tr.pickIdx=Math.min(tr.pickIdx,Math.max(tr.pickItems.length-1,0));
  $('#trPickList').innerHTML=tr.pickItems.length?tr.pickItems.map(({a,c},k)=>`<li role="option" id="trPo${k}" aria-selected="${a.id===tr.acc&&c===tr.ccy}" class="${k===tr.pickIdx?'act':''}${c!=='EUR'?' tr-subacc':''}" data-i="${k}"><span class="tr-pickname"><span>${esc(a.name)}${c!=='EUR'?` · ${c}`:''}</span><span class="sub">${c!=='EUR'?'Devizni podračun':esc(a.iban)}</span></span><span class="r${subBal(a,c)<0?' neg':''}">${signed(subBal(a,c),c)}</span></li>`).join(''):'<li class="sub" role="presentation">Nema rezultata</li>';
  const act=$('#trPo'+tr.pickIdx);if(act){$('#trPickIn').setAttribute('aria-activedescendant',act.id);act.scrollIntoView({block:'nearest'});}else $('#trPickIn').removeAttribute('aria-activedescendant');
}
function openPick(){closeExp();$('#trPickPop').classList.add('open');$('#trPick').setAttribute('aria-expanded','true');$('#trPickIn').value='';tr.pickIdx=0;drawPick();tr.pickIdx=Math.max(0,tr.pickItems.findIndex(i=>i.a.id===tr.acc&&i.c===tr.ccy));drawPick();$('#trPickIn').focus();}
function closePick(){$('#trPickPop').classList.remove('open');$('#trPick').setAttribute('aria-expanded','false');}
function setAcc(id,c){tr.acc=id;tr.ccy=c||'EUR';if(state.sel)select(null);changed();}
function pickAt(k){const it=tr.pickItems[k];if(!it)return;setAcc(it.a.id,it.c);closePick();$('#trPick').focus();announce(`Račun: ${it.a.name}${it.c!=='EUR'?', podračun '+it.c:''}.`);}
$('#trPick').addEventListener('click',()=>$('#trPickPop').classList.contains('open')?closePick():openPick());
$('#trPickIn').addEventListener('input',()=>{tr.pickIdx=0;drawPick();});
$('#trPickIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();tr.pickIdx=Math.min(tr.pickIdx+1,tr.pickItems.length-1);drawPick();}
  else if(e.key==='ArrowUp'){e.preventDefault();tr.pickIdx=Math.max(tr.pickIdx-1,0);drawPick();}
  else if(e.key==='Enter'){e.preventDefault();pickAt(tr.pickIdx);}
  else if(e.key==='Escape'){e.stopPropagation();closePick();$('#trPick').focus();}
  else if(e.key==='Tab')closePick();
});
$('#trPickList').addEventListener('click',e=>{const li=e.target.closest('li[data-i]');if(li)pickAt(+li.dataset.i);});

/* ---- Export (all filtered items, not only the current page) ---- */
function closeExp(){$('#trExpMenu').classList.remove('open');$('#trExpBtn').setAttribute('aria-expanded','false');}
$('#trExpBtn').addEventListener('click',()=>{
  const m=$('#trExpMenu');if(m.classList.contains('open'))return closeExp();
  closePick();m.classList.add('open');$('#trExpBtn').setAttribute('aria-expanded','true');m.querySelector('button').focus();
});
$('#trExpMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();closeExp();$('#trExpBtn').focus();return;}
  if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();
  const bs=[...$('#trExpMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);
  bs[e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
$('#trExpMenu').addEventListener('click',async e=>{
  const b=e.target.closest('[data-exp]');if(!b)return;
  closeExp();$('#trExpBtn').focus();$('#trExpErr').textContent='';
  const a=curAcc(),c=tr.ccy,all=accountRows(),rows=sortRows(filteredRows(all)),[f,t]=periodRange();
  const map=new Map(rows.map(r=>[r.t.id,r])),list=rows.map(r=>r.t);
  const opts={ccy:c,amtOf:x=>map.get(x.id).amt,balOf:x=>map.get(x.id).bal,filters:filterText()};
  const ob=balOn(all,addDays(f,-1)),cb=balOn(all,t),base=`prometi_${ibanRaw(a)}${c!=='EUR'?'_'+c:''}_${f}_${t}`;
  try{
    if(b.dataset.exp==='csv')makeCsv(list,base+'.csv',opts);
    else if(b.dataset.exp==='xlsx'){
      const inS=r2(rows.filter(r=>r.amt>0).reduce((s,r)=>s+r.amt,0)),outS=r2(-rows.filter(r=>r.amt<0).reduce((s,r)=>s+r.amt,0));
      makeXlsx(list,f,t,[a],base+'.xlsx',Object.assign({summary:[[a.name+(c!=='EUR'?' · '+c:''),a.iban,ob,inS,outS,cb,rows.length]]},opts));
    }else if(b.dataset.exp==='camt')stmtCamtParts([Object.assign({a,f,t,rows:list,ob,cb},opts)],base+'.xml');
    else{
      if(!window.jspdf)throw new Error('Biblioteka za PDF nije učitana (provjerite internetsku vezu).');
      await stmtPdfParts([Object.assign({a,f,t,rows:list,title:'Pregled prometa',ob,cb},opts)],base+'.pdf');
    }
    announce(`Izvoz je preuzet: ${rows.length} ${plural(rows.length,'stavka','stavke','stavki')}.`);
  }catch(err){$('#trExpErr').textContent='Izvoz nije uspio: '+err.message;}
});

/* ---- Filters ---- */
// Channel: searchable select (shared component); the native select keeps the value
$('#trCh').innerHTML='<option value="">Svi kanali</option>'+Object.entries(CHANNELS).map(([k,l])=>`<option value="${k}">${l}</option>`).join('');
searchSelect($('#trCh'),{placeholder:'Svi kanali'});
function clearFilter(k){
  if(k==='all'){Object.assign(tr,DEF,{size:tr.size});tr.ccy='EUR';state.period='180';state.from=state.to=null;}
  else if(k==='period'){state.period='180';state.from=state.to=null;}
  else if(k==='dir')tr.dir='all';else if(k==='q')tr.q='';else if(k==='min')tr.min='';else if(k==='max')tr.max='';else if(k==='ccy')tr.ccy='EUR';else if(k==='ch')tr.ch='';
  $('#trMax_e').textContent='';$('#trMax').removeAttribute('aria-invalid');
  syncControls();changed();
}
$('#trDir').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;tr.dir=b.dataset.v;setSeg('#trDir',tr.dir);changed();});
let qt;$('#trQ').addEventListener('input',e=>{clearTimeout(qt);qt=setTimeout(()=>{tr.q=e.target.value;changed();},200);});
let at;
function amountInput(){
  clearTimeout(at);at=setTimeout(()=>{
    tr.min=$('#trMin').value;tr.max=$('#trMax').value;
    const lo=num(tr.min),hi=num(tr.max),bad=lo!=null&&hi!=null&&hi<lo;
    $('#trMax_e').textContent=bad?'Iznos do mora biti veći od iznosa od.':'';
    if(bad)$('#trMax').setAttribute('aria-invalid','true');else $('#trMax').removeAttribute('aria-invalid');
    changed();
  },250);
}
$('#trMin').addEventListener('input',amountInput);$('#trMax').addEventListener('input',amountInput);
$('#trCcy').addEventListener('change',e=>{tr.ccy=e.target.value;if(state.sel)select(null);changed();});
$('#trCh').addEventListener('change',e=>{tr.ch=e.target.value;changed();});
$('#trMoreBtn').addEventListener('click',()=>{const open=$('#trMore').hidden;$('#trMore').hidden=!open;$('#trMoreBtn').setAttribute('aria-expanded',String(open));if(open)$('#trMin').focus();});
$('#trView').addEventListener('click',e=>{
  const c=e.target.closest('[data-trclr]');
  if(c){clearFilter(c.dataset.trclr);const n=$('#trChips button')||$('#trQ');n.focus();return;}
  const s=e.target.closest('[data-trsort]');
  if(s){const k=s.dataset.trsort;tr.sort=k==='date'?(tr.sort==='date-desc'?'date-asc':'date-desc'):(tr.sort==='amt-desc'?'amt-asc':'amt-desc');changed();const f=$(`[data-trsort="${k}"]`);if(f)f.focus();return;}
  const p=e.target.closest('[data-trpage]');
  if(p&&!p.disabled){tr.page=+p.dataset.trpage;render();$('#trList').scrollIntoView({block:'nearest'});const f=$(`[data-trpage="${p.dataset.trpage}"]:not(:disabled)`)||$('#trPager .tr-pagelbl');if(f.focus)f.focus();return;}
  const r=e.target.closest('[data-trid]');
  if(r&&!e.target.closest('a,button,input,select'))openRow(+r.dataset.trid);
  if(!e.target.closest('.pickwrap'))closePick();
  if(!e.target.closest('.tr-exp'))closeExp();
});
$('#trView').addEventListener('change',e=>{if(e.target.id==='trSize'){tr.size=+e.target.value;changed();$('#trSize').focus();}});
$('#trList').addEventListener('keydown',e=>{
  const r=e.target.closest('[data-trid]');if(!r||e.target!==r)return;
  if(e.key==='Enter'){e.preventDefault();openRow(+r.dataset.trid);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=e.key==='ArrowDown'?r.nextElementSibling:r.previousElementSibling;if(n)n.focus();}
});
document.addEventListener('click',e=>{if(curView==='prometi'&&!e.target.closest('#trView')){closePick();closeExp();}});

/* ---- Details panel (same #aside as on Računi) ---- */
function openRow(id){tr.lastSel=id;select(id);}
document.addEventListener('selchange',()=>{
  if(curView!=='prometi')return;
  document.querySelectorAll('#trList [data-trid]').forEach(r=>r.classList.toggle('selected',+r.dataset.trid===state.sel));
  // Closing the panel returns focus to the row
  if(!state.sel&&tr.lastSel){const r=$(`#trList [data-trid="${tr.lastSel}"]`);tr.lastSel=null;if(r&&(document.activeElement===document.body||!document.activeElement))r.focus({preventScroll:true});}
});
document.addEventListener('keydown',e=>{
  if(curView!=='prometi'||e.key!=='Escape'||openModalId())return;
  if($('#rangePop').classList.contains('open'))return;
  if(state.sel){const id=state.sel;select(null);const r=$(`#trList [data-trid="${id}"]`);if(r)r.focus({preventScroll:true});}
});
document.addEventListener('filterchange',()=>{if(curView==='prometi')changed();});
subscribe(ev=>{if(curView==='prometi'&&['tx','account','external','reset'].includes(ev.type))render();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{if(curView!=='prometi')return;tr.acc=visible()[0].id;tr.ccy='EUR';changed();},0));

/* ---- Route (router.js) ---- */
// Entering Prometi: Računi's period is put aside and the 180-day quick choice is shown
export function prometiEnter(){
  tr.stash={period:state.period,from:state.from,to:state.to};
  $('#period180').hidden=false;
}
export function prometiLeave(){
  if(tr.stash)Object.assign(state,tr.stash);tr.stash=null;
  $('#period180').hidden=true;closePick();closeExp();
  setSeg('#periodSeg',state.period);updateRangeLbl();
}
export function showPrometi(){
  readUrl();syncControls();
  $('#trMore').hidden=!(num(tr.min)!=null||num(tr.max)!=null||tr.ccy!=='EUR'||tr.ch);
  $('#trMoreBtn').setAttribute('aria-expanded',String(!$('#trMore').hidden));
  render();
}
