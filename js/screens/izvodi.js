/* Izvodi: dnevni izvodi po računu za dane s prometom (samo izvršene stavke).
   Raspored kao Računi i promet: glavni stupac i desni stupac (ispod 1280 px ladica). Desno su kartice Mjeseci i
   Dostava izvoda, a klik na izvod zamjenjuje ih pregledom izvoda.
   Ruta #/izvodi na index.html; račun i mjesec se pamte u ruti (#/izvodi?racun=A&mjesec=2026-11) i u postavkama (store.js). Preuzimanje PDF ili CAMT.053.001.08
   pojedinačno, za odabrane ili za cijeli mjesec (stmtPdfParts, stmtCamtParts i stmtDays iz docs.js). */
import {TX,acc,ibanRaw,isStmtSeen,loadN,markStmtSeen,state,subscribe,visible} from '../core/store.js';
import {$,TODAY,addDays,fromIso,lastDay,money,nf,pad,plural,r2} from '../core/util.js';
import {balAt,booked,dHR,stmtCamt,stmtCamtParts,stmtDays,stmtPdf,stmtPdfParts,stmtSeq} from '../lib/docs.js';
import {curView,goToPromet} from '../router.js';
import {esc,toast} from '../ui/common.js';
import {DELIV_FMT,DELIV_FREQ,deliveryOf,openDelivery} from '../ui/dostava.js';
import {shellGet,shellSet} from '../ui/shell.js';
const MONTHS=['Siječanj','Veljača','Ožujak','Travanj','Svibanj','Lipanj','Srpanj','Kolovoz','Rujan','Listopad','Studeni','Prosinac'];
const MONTHS_SHORT=['sij','velj','ožu','tra','svi','lip','srp','kol','ruj','lis','stu','pro'];
const MONTHS_IN=['siječnju','veljači','ožujku','travnju','svibnju','lipnju','srpnju','kolovozu','rujnu','listopadu','studenom','prosincu'];
const WEEKDAYS=['ned','pon','uto','sri','čet','pet','sub'];
const CUR_YM=TODAY.slice(0,7);
const sv={acc:null,ym:CUR_YM,picked:new Set(),sel:null,popY:+TODAY.slice(0,4),cardY:+TODAY.slice(0,4)};

const ymOf=(y,m)=>`${y}-${pad(m)}`;
const ymAdd=(ym,n)=>{const d=new Date(+ym.slice(0,4),+ym.slice(5,7)-1+n,1);return ymOf(d.getFullYear(),d.getMonth()+1);};
const ymLabel=ym=>`${MONTHS[+ym.slice(5,7)-1]} ${ym.slice(0,4)}.`;
// Zadnji dan mjeseca 'gggg-mm' (lastDay iz core/util.js prima godinu i mjesec od 0)
const ymEnd=ym=>lastDay(+ym.slice(0,4),+ym.slice(5,7)-1);
const dd=d=>dHR(d)+'.';
const amtCell=n=>n?nf.format(n):'';
const signed=n=>(n>0?'+':n<0?'−':'')+nf.format(Math.abs(n));
const nIzv=n=>`${n} ${plural(n,'izvod','izvoda','izvoda')}`;
const nStav=n=>`${n} ${plural(n,'stavka','stavke','stavki')}`;
const dateLong=new Intl.DateTimeFormat('hr-HR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});

/* ---- Preuzeti izvodi (oznaka "Novo") ---- */
// Mock povijest: izvodi stariji od 7 dana smatraju se već preuzetima
const SEEN_FROM=addDays(TODAY,-7);
const seenKey=(a,d)=>`${a.id}:${d}`;
const isNew=(a,d)=>d>=SEEN_FROM&&!isStmtSeen(seenKey(a,d));
const markSeen=(a,days)=>markStmtSeen(days.map(d=>seenKey(a,d)));

/* ---- Stanje prikaza: hash ima prednost pred spremljenim postavkama ---- */
function readState(){
  const h=new URLSearchParams(location.hash.split('?')[1]||''),l=visible();
  const accId=h.get('racun')||shellGet('stmtAcc'),ym=h.get('mjesec')||shellGet('stmtYm');
  sv.acc=l.some(a=>a.id===accId)?accId:l[0].id;
  sv.ym=/^\d{4}-\d{2}$/.test(ym||'')&&ym<=CUR_YM?ym:CUR_YM;
  sv.cardY=+sv.ym.slice(0,4);
}
function saveState(){
  shellSet('stmtAcc',sv.acc);shellSet('stmtYm',sv.ym);
  if(curView==='stmt')history.replaceState(null,'',`#/izvodi?racun=${encodeURIComponent(sv.acc)}&mjesec=${sv.ym}`);
}

/* ---- Podaci: iste funkcije kao PDF izvod (balAt, booked) ---- */
const sums=l=>({inS:r2(l.filter(x=>x.amt>0).reduce((s,x)=>s+x.amt,0)),outS:r2(l.filter(x=>x.amt<0).reduce((s,x)=>s-x.amt,0))});
function monthDays(a,ym){
  ym=ym||sv.ym;const by={};
  booked(a,ym+'-01',ymEnd(ym)).forEach(x=>(by[x.d]=by[x.d]||[]).push(x));
  return Object.keys(by).sort().reverse().map(d=>Object.assign({d,n:by[d].length,cb:balAt(a,d),seq:stmtSeq(a,d)},sums(by[d])));
}
const firstYear=a=>{const ds=TX.filter(t=>t.acc===a.id&&t.st==='ok').map(t=>t.d).sort();return +(ds[0]||TODAY).slice(0,4);};

/* ---- Glavni stupac ---- */
function renderHead(){
  const a=acc(sv.acc);
  $('#stPick b').textContent=a.name;
  $('#stMonthLbl').textContent=ymLabel(sv.ym);
  $('#stNext').disabled=sv.ym>=CUR_YM;
}
function renderTiles(a,rows){
  const f=sv.ym+'-01',end=sv.ym===CUR_YM?TODAY:ymEnd(sv.ym),b=booked(a,f,end),s=sums(b);
  const ob=balAt(a,addDays(f,-1)),cb=balAt(a,end);
  const tile=(v,l,cls)=>`<div class="card tile"><div class="tv ${cls||''}">${v}</div><div class="sub">${l}</div></div>`;
  $('#stTiles').innerHTML=tile(money(ob),`Početno stanje · ${dd(addDays(f,-1))}`,ob<0?'neg':'')
    +tile(money(s.inS),`Priljevi · ${nStav(b.filter(x=>x.amt>0).length)}`)
    +tile(money(s.outS),`Odljevi · ${nStav(b.filter(x=>x.amt<0).length)}`)
    +tile(money(cb),`Završno stanje · ${sv.ym===CUR_YM?'danas':dd(end)}`,cb<0?'neg':'')
    +tile(String(rows.length),rows.length?`Broj izvoda · ${dd(rows[rows.length-1].d)} – ${dd(rows[0].d)}`:'Broj izvoda · nema prometa');
}
function render(){
  const a=acc(sv.acc),rows=monthDays(a);
  renderHead();renderTiles(a,rows);
  $('#stSplit').querySelectorAll('button').forEach(b=>b.disabled=!rows.length);
  $('#stSum').textContent=rows.length?`${a.name} · ${nIzv(rows.length)}`:a.name;
  // Odabir i pregled vrijede samo za dane prikazanog mjeseca
  const ds=new Set(rows.map(r=>r.d));
  [...sv.picked].forEach(d=>{if(!ds.has(d))sv.picked.delete(d);});
  if(sv.sel&&!ds.has(sv.sel))sv.sel=null;
  if(!rows.length)$('#stList').innerHTML=`<div class="stmt-empty">U ${MONTHS_IN[+sv.ym.slice(5,7)-1]} ${sv.ym.slice(0,4)}. na računu ${esc(a.name)} nije bilo prometa.</div>`;
  else $('#stList').innerHTML=`<table class="stmt-table">
    <thead><tr><th scope="col" class="c-sel"><input type="checkbox" class="cb-all" id="stAll" aria-label="Odaberi sve izvode u mjesecu"></th><th scope="col">Datum</th><th scope="col">Izvod br.</th><th scope="col" class="r c-cnt">Stavki</th><th scope="col" class="r c-in">Priljevi (EUR)</th><th scope="col" class="r c-out">Odljevi (EUR)</th><th scope="col" class="r">Stanje na kraju dana (EUR)</th><th scope="col" class="c-act"><span class="vh">Akcije</span></th></tr></thead>
    <tbody>${rows.map(r=>{
      const pk=sv.picked.has(r.d),on=sv.sel===r.d;
      return `<tr class="st-row${pk?' picked':''}${on?' selected':''}" data-d="${r.d}" tabindex="0" aria-label="Izvod ${r.seq}/${r.d.slice(0,4)}, ${dd(r.d)}"${on?' aria-current="true"':''}>
        <td class="c-sel"><input type="checkbox" class="st-cb" data-d="${r.d}" aria-label="Odaberi izvod ${dd(r.d)}" ${pk?'checked':''}></td>
        <td><span class="wd">${WEEKDAYS[fromIso(r.d).getDay()]}</span> ${dd(r.d)}${isNew(a,r.d)?' <span class="badge b-new">Novo</span>':''}</td>
        <td>${r.seq}/${r.d.slice(0,4)}</td>
        <td class="r c-cnt">${r.n}</td>
        <td class="r c-in">${amtCell(r.inS)}</td>
        <td class="r c-out">${amtCell(r.outS)}</td>
        <td class="r"><b class="${r.cb<0?'neg':''}">${(r.cb<0?'−':'')+nf.format(Math.abs(r.cb))}</b></td>
        <td class="c-act"><span class="st-dl"><button type="button" class="btn" data-dl="${r.d}" data-fmt="pdf" aria-label="Preuzmi PDF izvod ${dd(r.d)}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i><span>PDF</span></button><button type="button" class="btn" data-dl="${r.d}" data-fmt="camt" aria-label="Preuzmi CAMT.053 izvod ${dd(r.d)}"><i class="ti ti-file-code" aria-hidden="true"></i><span>CAMT.053</span></button></span></td>
      </tr>`;}).join('')}</tbody></table>`;
  renderSel(rows);renderAside();
}
function renderSel(rows){
  const n=sv.picked.size;
  $('#stSelBar').hidden=!n;$('#stSum').hidden=!!n;
  $('#stSelTxt').textContent=n?`Odabrano: ${nIzv(n)}`:'';
  const all=$('#stAll');if(all){all.checked=rows.length>0&&n===rows.length;all.indeterminate=n>0&&n<rows.length;}
}
// Ponovno iscrtavanje uz povratak fokusa na isti element (id, redak ili gumb za preuzimanje u retku)
function rerender(){
  const el=document.activeElement,id=el&&el.id,dl=el&&el.dataset&&el.dataset.dl,fmt=dl&&el.dataset.fmt,row=el&&el.classList&&el.classList.contains('st-row')&&el.dataset.d;
  render();
  const t=id?document.getElementById(id):dl?document.querySelector(`[data-dl="${dl}"][data-fmt="${fmt}"]`):row?document.querySelector(`.st-row[data-d="${row}"]`):null;
  if(t)t.focus({preventScroll:true});
}

/* ---- Desni stupac: zadani sadržaj ili pregled izvoda ---- */
const drawerMq=matchMedia('(max-width:1280px)');
function syncDrawer(){
  const on=drawerMq.matches&&$('#stAside').classList.contains('open');
  document.documentElement.classList.toggle('drawer-lock',on);
  $('#stAsideBack').hidden=!on;
  $('#stSide').setAttribute('aria-expanded',String(on&&!sv.sel));
}
drawerMq.addEventListener('change',()=>{if(!drawerMq.matches)$('#stAside').classList.remove('open');syncDrawer();fitSticky();});
function monthsCard(a){
  const y=sv.cardY,y0=firstYear(a),cy=+TODAY.slice(0,4);
  const ms=MONTHS.map((n,i)=>{
    const ym=ymOf(y,i+1),fut=ym>CUR_YM,b=fut?[]:booked(a,ym+'-01',ymEnd(ym)),s=sums(b);
    return{n,ym,fut,days:new Set(b.map(x=>x.d)).size,net:r2(s.inS-s.outS),vol:r2(s.inS+s.outS)};
  });
  const max=Math.max(1,...ms.map(m=>m.vol));
  return `<div class="card panel">
    <h3><span>Mjeseci ${y}.</span><span class="yr"><button type="button" class="ghost" id="stCyPrev" aria-label="Prethodna godina" ${y<=y0?'disabled':''}><i class="ti ti-chevron-left" aria-hidden="true"></i></button><button type="button" class="ghost" id="stCyNext" aria-label="Sljedeća godina" ${y>=cy?'disabled':''}><i class="ti ti-chevron-right" aria-hidden="true"></i></button></span></h3>
    <ul class="mlist">${ms.map(m=>{const on=m.ym===sv.ym;return `<li><button type="button" class="mrow${on?' on':''}" data-ym="${m.ym}" ${m.fut?'disabled':''} ${on?'aria-current="true"':''} aria-label="${m.n} ${y}.${m.fut?'':`, ${nIzv(m.days)}, neto ${signed(m.net)} EUR`}">
      <span class="mn">${m.n}</span><span class="mc">${m.fut?'':m.days?nIzv(m.days):'—'}</span><span class="mv${m.net>0?' pos':''}">${m.vol?signed(m.net):''}</span>
      <span class="mbar" aria-hidden="true"><i style="width:${m.vol/max*100}%"></i></span></button></li>`;}).join('')}</ul>
  </div>`;
}
function deliveryCard(a){
  const d=deliveryOf(a.id);
  return `<div class="card panel">
    <h3><span>Dostava izvoda</span><button type="button" class="btn st-deliv" id="stDeliv">Promijeni</button></h3>
    <dl class="kv kv-tight">
      <dt>Račun</dt><dd>${esc(a.name)}</dd>
      <dt>E-mail</dt><dd>${d.email?esc(d.email):'<span class="sub">nije postavljen</span>'}</dd>
      <dt>Format</dt><dd>${DELIV_FMT[d.fmt]}</dd>
      <dt>Učestalost</dt><dd>${DELIV_FREQ[d.freq]}</dd>
    </dl>
  </div>`;
}
function previewHTML(a,d){
  const l=booked(a,d,d),s=sums(l),ob=balAt(a,addDays(d,-1)),cb=balAt(a,d),seq=stmtSeq(a,d);
  return `<div class="card panel">
    <h3 class="dhead"><span>Izvod ${seq}/${d.slice(0,4)}</span><button type="button" class="ghost" id="stCloseP" aria-label="Zatvori pregled izvoda"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="sub pv-date">${dateLong.format(fromIso(d))} · ${esc(a.name)}</div>
    <div class="pv-grid">
      <div><span class="sub">Početno stanje</span><b class="${ob<0?'neg':''}">${money(ob)}</b></div>
      <div><span class="sub">Završno stanje</span><b class="${cb<0?'neg':''}">${money(cb)}</b></div>
      <div><span class="sub">Priljevi</span><b class="${s.inS?'pos':''}">${money(s.inS)}</b></div>
      <div><span class="sub">Odljevi</span><b>${money(s.outS)}</b></div>
    </div>
    <div class="dactions pv-acts">
      <button type="button" class="btn" data-pv="pdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>Preuzmi PDF</button>
      <button type="button" class="btn" data-pv="camt"><i class="ti ti-file-code" aria-hidden="true"></i>Preuzmi CAMT.053</button>
      <button type="button" class="ghost" data-pv="promet"><i class="ti ti-list-details" aria-hidden="true"></i>Prikaži u prometu</button>
    </div>
    <div class="pv-head sub">Stavke · ${l.length}</div>
    <div class="pv-items">${l.map(x=>`<div class="li"><span class="ico"><i class="ti ti-${x.ic||'circle-dot'}" aria-hidden="true"></i></span>
      <span class="li-m"><span>${esc(x.desc||x.t)}</span><span class="sub">${x.tm} · ${esc(x.cp)}</span></span>
      <span class="r${x.amt>0?' pos':''}">${signed(x.amt)} EUR</span></div>`).join('')}</div>
  </div>`;
}
function renderAside(){
  const a=acc(sv.acc),as=$('#stAside');
  if(sv.sel){as.innerHTML=previewHTML(a,sv.sel);as.classList.add('detail');}
  else{
    as.innerHTML=`<div class="drawer-head"><b>Mjeseci i dostava</b><button type="button" class="ghost" id="stCloseD" aria-label="Zatvori"><i class="ti ti-x" aria-hidden="true"></i></button></div>${monthsCard(a)}${deliveryCard(a)}`;
    as.classList.remove('detail');
  }
  fitSticky();syncDrawer();
}
// Sticky bez vlastitog scrolla: ako je panel viši od prozora, lijepi se donjim rubom
function fitSticky(){
  const as=$('#stAside');as.style.top='';
  if(!as.classList.contains('detail')||getComputedStyle(as).position!=='sticky')return;
  const h=as.offsetHeight,room=innerHeight-16;
  if(h+76>room)as.style.top=Math.min(76,room-h)+'px';
}
addEventListener('resize',fitSticky);
function openPreview(d,focusPanel){
  const prev=sv.sel;sv.sel=d;
  document.querySelectorAll('.st-row').forEach(r=>{const on=r.dataset.d===d;r.classList.toggle('selected',on);if(on)r.setAttribute('aria-current','true');else r.removeAttribute('aria-current');});
  renderAside();
  if(prev!==d)$('#stAside').scrollTop=0;
  if(drawerMq.matches){$('#stAside').classList.add('open');syncDrawer();if(focusPanel)$('#stCloseP').focus();}
}
function closeAside(){
  const d=sv.sel,wasDrawer=$('#stAside').classList.contains('open');
  sv.sel=null;$('#stAside').classList.remove('open');
  document.querySelectorAll('.st-row.selected').forEach(r=>{r.classList.remove('selected');r.removeAttribute('aria-current');});
  renderAside();
  const back=d?document.querySelector(`.st-row[data-d="${d}"]`):wasDrawer?$('#stSide'):null;
  if(back)back.focus({preventScroll:true});
}
function openSideDrawer(){sv.sel=null;renderAside();$('#stAside').classList.add('open');syncDrawer();$('#stCloseD').focus();}
// Susjedni izvod u tablici (gore noviji, dolje stariji)
function stepRow(d,dir){const rs=[...document.querySelectorAll('.st-row')],i=rs.findIndex(r=>r.dataset.d===d);return i<0?null:rs[i+dir]||null;}

$('#stAside').addEventListener('click',e=>{
  if(e.target.closest('#stCloseP,#stCloseD'))return closeAside();
  const m=e.target.closest('.mrow');if(m&&!m.disabled){const ym=m.dataset.ym,open=$('#stAside').classList.contains('open');setYm(ym);if(open)openSideDrawer();const b=document.querySelector(`.mrow[data-ym="${ym}"]`);if(b)b.focus();return;}
  if(e.target.closest('#stCyPrev')){sv.cardY--;renderAside();$('#stCyPrev').focus();return;}
  if(e.target.closest('#stCyNext')){sv.cardY++;renderAside();$('#stCyNext').focus();return;}
  if(e.target.closest('#stDeliv'))return openDelivery(sv.acc,()=>renderAside());
  const pv=e.target.closest('[data-pv]');if(!pv)return;
  if(pv.dataset.pv==='promet')goToPromet({acc:sv.acc,from:sv.sel,to:sv.sel});else download(pv.dataset.pv,[sv.sel]);
});
$('#stAsideBack').addEventListener('click',closeAside);
$('#stSide').addEventListener('click',openSideDrawer);

/* ---- Preuzimanje ---- */
async function download(fmt,days,file){
  const a=acc(sv.acc);if(!days.length)return;
  days=[...days].sort();
  const parts=stmtDays(a,days),one=days.length===1;
  const name=file||(one?null:`${days[0]}_${days[days.length-1]}`);
  try{
    if(fmt==='camt'){
      if(one)stmtCamt([a],days[0],days[0],{seq:parts[0].seq});else stmtCamtParts(parts,`camt053_${ibanRaw(a)}_${name}.xml`);
      toast(one?'CAMT.053 preuzet':`CAMT.053 preuzet (${nIzv(days.length)})`);
    }else{
      toast('Pripremam PDF…');
      if(one)await stmtPdf([a],days[0],days[0],{seq:parts[0].seq});else await stmtPdfParts(parts,`izvodi_${ibanRaw(a)}_${name}.pdf`);
      toast(one?'PDF izvod preuzet':`PDF preuzet (${nIzv(days.length)})`);
    }
    markSeen(a,days);rerender();
  }catch(err){toast('Izvod nije generiran: '+err.message);}
}
const monthAll=()=>monthDays(acc(sv.acc)).map(r=>r.d);

/* ---- Odabir računa (kao "Račun:" u prometu, bez "Svi računi") ---- */
let pickIdx=0,pickItems=[];
function drawPick(){
  const q=$('#stPickIn').value.trim().toLowerCase().replace(/\s/g,'');
  pickItems=visible().filter(a=>!q||(a.name+ibanRaw(a)+a.type).toLowerCase().replace(/\s/g,'').includes(q));
  pickIdx=Math.min(pickIdx,Math.max(pickItems.length-1,0));
  $('#stPickList').innerHTML=pickItems.length?pickItems.map((a,k)=>`<li role="option" aria-selected="${a.id===sv.acc}" class="${k===pickIdx?'act':''}" data-i="${k}"><span style="min-width:0"><span style="display:block">${esc(a.name)}</span><span class="sub">${a.iban}${a.blocked?' · blokiran':''}</span></span><span class="r">${money(a.avail)}</span></li>`).join(''):'<li class="sub">Nema rezultata</li>';
}
function openPick(){closePops();$('#stPickPop').classList.add('open');$('#stPick').setAttribute('aria-expanded','true');$('#stPickIn').value='';pickIdx=Math.max(0,visible().findIndex(a=>a.id===sv.acc));drawPick();$('#stPickIn').focus();}
function closePick(){$('#stPickPop').classList.remove('open');$('#stPick').setAttribute('aria-expanded','false');}
function setAcc(id){sv.acc=id;sv.picked.clear();sv.sel=null;sv.cardY=+sv.ym.slice(0,4);$('#stAside').classList.remove('open');saveState();render();}
$('#stPick').addEventListener('click',()=>$('#stPickPop').classList.contains('open')?closePick():openPick());
$('#stPickIn').addEventListener('input',()=>{pickIdx=0;drawPick();});
$('#stPickIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();pickIdx=Math.min(pickIdx+1,pickItems.length-1);drawPick();}
  else if(e.key==='ArrowUp'){e.preventDefault();pickIdx=Math.max(pickIdx-1,0);drawPick();}
  else if(e.key==='Enter'){e.preventDefault();if(pickItems[pickIdx]){setAcc(pickItems[pickIdx].id);closePick();$('#stPick').focus();}}
  else if(e.key==='Escape'){e.stopPropagation();closePick();$('#stPick').focus();}
});
$('#stPickList').addEventListener('click',e=>{const li=e.target.closest('li[data-i]');if(!li)return;setAcc(pickItems[+li.dataset.i].id);closePick();$('#stPick').focus();});

/* ---- Korak po mjesecima i mreža mjeseci ---- */
function setYm(ym){if(ym>CUR_YM)return;sv.ym=ym;sv.cardY=+ym.slice(0,4);sv.picked.clear();sv.sel=null;$('#stAside').classList.remove('open');saveState();render();}
$('#stPrev').addEventListener('click',()=>setYm(ymAdd(sv.ym,-1)));
$('#stNext').addEventListener('click',()=>setYm(ymAdd(sv.ym,1)));
$('#stStep').addEventListener('keydown',e=>{
  if(e.target.closest('#stMonthPop')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();setYm(ymAdd(sv.ym,e.key==='ArrowLeft'?-1:1));
});
function drawMonths(){
  const y=sv.popY,cy=+TODAY.slice(0,4);
  $('#stYTitle').textContent=y+'.';$('#stYNext').disabled=y>=cy;
  $('#stMGrid').innerHTML=MONTHS_SHORT.map((m,i)=>{const ym=ymOf(y,i+1);return `<button type="button" data-ym="${ym}" class="${ym===sv.ym?'full':''}" ${ym>CUR_YM?'disabled':''} aria-pressed="${ym===sv.ym}" aria-label="${MONTHS[i]} ${y}.">${m}</button>`;}).join('');
}
function openMonths(){closePops();sv.popY=+sv.ym.slice(0,4);drawMonths();$('#stMonthPop').classList.add('open');$('#stMonthBtn').setAttribute('aria-expanded','true');$('#stMGrid .full').focus();}
function closeMonths(){$('#stMonthPop').classList.remove('open');$('#stMonthBtn').setAttribute('aria-expanded','false');}
$('#stMonthBtn').addEventListener('click',()=>$('#stMonthPop').classList.contains('open')?closeMonths():openMonths());
$('#stYPrev').addEventListener('click',()=>{sv.popY--;drawMonths();});
$('#stYNext').addEventListener('click',()=>{sv.popY++;drawMonths();});
$('#stMGrid').addEventListener('click',e=>{const b=e.target.closest('[data-ym]');if(!b||b.disabled)return;setYm(b.dataset.ym);closeMonths();$('#stMonthBtn').focus();});

/* ---- Preuzmi mjesec (split gumb) ---- */
function openDlMenu(){closePops();$('#stDlMenu').classList.add('open');$('#stDlMore').setAttribute('aria-expanded','true');$('#stDlMenu button').focus();}
function closeDlMenu(){$('#stDlMenu').classList.remove('open');$('#stDlMore').setAttribute('aria-expanded','false');}
$('#stDlMonth').addEventListener('click',()=>download('pdf',monthAll(),sv.ym));
$('#stDlMore').addEventListener('click',()=>$('#stDlMenu').classList.contains('open')?closeDlMenu():openDlMenu());
$('#stDlMenu').addEventListener('click',e=>{const b=e.target.closest('[data-month]');if(!b)return;closeDlMenu();$('#stDlMore').focus();download(b.dataset.month,monthAll(),sv.ym);});

// Strelice gore i dolje u izborniku Preuzmi mjesec
$('#stDlMenu').addEventListener('keydown',e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();e.stopPropagation();
  const bs=[...$('#stDlMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);
  bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});

/* ---- Tablica: odabir, pregled, preuzimanje ---- */
$('#stList').addEventListener('change',e=>{
  if(e.target.id==='stAll'){const ds=monthAll();if(e.target.checked)ds.forEach(d=>sv.picked.add(d));else sv.picked.clear();rerender();return;}
  const d=e.target.dataset.d;if(!d)return;
  if(e.target.checked)sv.picked.add(d);else sv.picked.delete(d);
  e.target.closest('tr').classList.toggle('picked',e.target.checked);renderSel(monthDays(acc(sv.acc)));
});
$('#stList').addEventListener('click',e=>{
  const dl=e.target.closest('[data-dl]');
  if(dl){download(dl.dataset.fmt,[dl.dataset.dl]);return;}
  if(e.target.closest('input'))return;
  const row=e.target.closest('.st-row');if(row)openPreview(row.dataset.d,true);
});
$('#stList').addEventListener('keydown',e=>{
  const row=e.target.closest('.st-row');if(!row||e.target!==row)return;
  if(e.key==='Enter'){e.preventDefault();openPreview(row.dataset.d,true);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();const n=stepRow(row.dataset.d,e.key==='ArrowDown'?1:-1);if(!n)return;
    n.focus();if(sv.sel)openPreview(n.dataset.d,false);
  }
});
$('#stSelBar').addEventListener('click',e=>{const b=e.target.closest('[data-sel]');if(b)download(b.dataset.sel,[...sv.picked]);});
$('#stSelClear').addEventListener('click',()=>{sv.picked.clear();rerender();});

/* ---- Zatvaranje skočnih elemenata i tipkovnica ---- */
function closePops(){closePick();closeMonths();closeDlMenu();}
document.addEventListener('click',e=>{
  if(curView!=='stmt')return;
  if(!e.target.closest('.pickwrap'))closePick();
  if(!e.target.closest('#stStep'))closeMonths();
  if(!e.target.closest('#stSplit'))closeDlMenu();
});
document.addEventListener('keydown',e=>{
  if(curView!=='stmt')return;
  // Strelice gore i dolje u pregledu izvoda mijenjaju prikazani izvod
  if(sv.sel&&(e.key==='ArrowDown'||e.key==='ArrowUp')&&e.target.closest&&e.target.closest('#stAside')){
    e.preventDefault();const n=stepRow(sv.sel,e.key==='ArrowDown'?1:-1);if(n)openPreview(n.dataset.d,false);return;
  }
  if(e.key!=='Escape')return;
  if($('#stMonthPop').classList.contains('open')){closeMonths();$('#stMonthBtn').focus();}
  else if($('#stDlMenu').classList.contains('open')){closeDlMenu();$('#stDlMore').focus();}
  else if(sv.sel||$('#stAside').classList.contains('open'))closeAside();
});
document.addEventListener('subjectchange',e=>{state.subj=e.detail;state.n=loadN(state.subj);shellSet('stmtAcc','');sv.sel=null;sv.picked.clear();$('#stAside').classList.remove('open');if(curView==='stmt'){history.replaceState(null,'','#/izvodi');readState();saveState();render();}});
subscribe(ev=>{if(ev.type==='external'&&curView==='stmt')render();});
// Prikaz rute #/izvodi (poziva router.js, i kad se promijene parametri u adresi)
export function showStmtView(){readState();sv.picked.clear();sv.sel=null;saveState();render();}
