/* Izvodi: daily statements per account for days with transactions (executed items only).
   Layout as Računi i promet: main column and right column (drawer below 1280 px). On the right are the Mjeseci and
   Dostava izvoda cards; clicking a statement replaces them with the statement preview.
   Route #/izvodi on index.html; account and month are kept in the route (#/izvodi?racun=A&mjesec=2026-11) and in settings (store.js). Download PDF or CAMT.053.001.08
   one by one, for the selected ones or for the whole month (stmtPdfParts, stmtCamtParts and stmtDays from docs.js). */
import {TX,acc,ibanRaw,loadN,state,subscribe,visible} from '../core/store.js';
import {$,TODAY,addDays,fromIso,lastDay,money,nf,pad,r2} from '../core/util.js';
import {balAt,booked,dHR,stmtCamt,stmtCamtParts,stmtDays,stmtPdf,stmtPdfParts,stmtSeq} from '../lib/docs.js';
import {openStatementHTML} from '../lib/docs-html.js';
import {curView} from '../router.js';
import {prometiHash} from './prometi.js';
import {esc,toast} from '../ui/common.js';
import {accountPicker} from '../ui/racun-pick.js';
import {sideDrawer} from '../ui/ladica.js';
import {DELIV_FMT,DELIV_FREQ,deliveryOf,openDelivery} from '../ui/dostava.js';
import {shellGet,shellSet} from '../ui/shell.js';
import {LOCALE,lang,t,tp} from '../core/i18n.js';
const MONTHS=t('izvodi.months');
const MONTHS_SHORT=t('izvodi.monthsShort');
const WEEKDAYS=t('izvodi.weekdays');
const CUR_YM=TODAY.slice(0,7);
const sv={acc:null,ym:CUR_YM,picked:new Set(),sel:null,popY:+TODAY.slice(0,4),cardY:+TODAY.slice(0,4)};

const ymOf=(y,m)=>`${y}-${pad(m)}`;
const ymAdd=(ym,n)=>{const d=new Date(+ym.slice(0,4),+ym.slice(5,7)-1+n,1);return ymOf(d.getFullYear(),d.getMonth()+1);};
// Croatian writes a dot after the year (Studeni 2026.), English does not
const ymLabel=ym=>`${MONTHS[+ym.slice(5,7)-1]} ${ym.slice(0,4)}${lang==='hr'?'.':''}`;
// Last day of month 'yyyy-mm' (lastDay from core/util.js takes the year and a zero-based month)
const ymEnd=ym=>lastDay(+ym.slice(0,4),+ym.slice(5,7)-1);
const dd=d=>dHR(d)+'.';
const amtCell=n=>n?nf.format(n):'';
const signed=n=>(n>0?'+':n<0?'−':'')+nf.format(Math.abs(n));
const nIzv=n=>tp('izvodi.nStmt',n);
const nStav=n=>tp('izvodi.nItems',n);
const dateLong=new Intl.DateTimeFormat(LOCALE,{weekday:'long',day:'numeric',month:'long',year:'numeric'});


/* ---- View state: the hash takes precedence over saved settings ---- */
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

/* ---- Data: same functions as the PDF statement (balAt, booked) ---- */
const sums=l=>({inS:r2(l.filter(x=>x.amt>0).reduce((s,x)=>s+x.amt,0)),outS:r2(l.filter(x=>x.amt<0).reduce((s,x)=>s-x.amt,0))});
function monthDays(a,ym){
  ym=ym||sv.ym;const by={};
  booked(a,ym+'-01',ymEnd(ym)).forEach(x=>(by[x.d]=by[x.d]||[]).push(x));
  return Object.keys(by).sort().reverse().map(d=>Object.assign({d,n:by[d].length,cb:balAt(a,d),seq:stmtSeq(a,d)},sums(by[d])));
}
const firstYear=a=>{const ds=TX.filter(x=>x.acc===a.id&&x.st==='ok').map(x=>x.d).sort();return +(ds[0]||TODAY).slice(0,4);};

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
  $('#stTiles').innerHTML=tile(money(ob),t('izvodi.tileOpen',{d:dd(addDays(f,-1))}),ob<0?'neg':'')
    +tile(money(s.inS),t('izvodi.tileIn',{items:nStav(b.filter(x=>x.amt>0).length)}))
    +tile(money(s.outS),t('izvodi.tileOut',{items:nStav(b.filter(x=>x.amt<0).length)}))
    +tile(money(cb),t('izvodi.tileClose',{d:sv.ym===CUR_YM?t('izvodi.today'):dd(end)}),cb<0?'neg':'')
    +tile(String(rows.length),rows.length?t('izvodi.tileCount',{from:dd(rows[rows.length-1].d),to:dd(rows[0].d)}):t('izvodi.tileCountNone'));
}
function render(){
  const a=acc(sv.acc),rows=monthDays(a);
  renderHead();renderTiles(a,rows);
  $('#stSplit').querySelectorAll('button').forEach(b=>b.disabled=!rows.length);
  $('#stSum').textContent=rows.length?`${a.name} · ${nIzv(rows.length)}`:a.name;
  // Selection and preview apply only to days of the shown month
  const ds=new Set(rows.map(r=>r.d));
  [...sv.picked].forEach(d=>{if(!ds.has(d))sv.picked.delete(d);});
  if(sv.sel&&!ds.has(sv.sel))sv.sel=null;
  if(!rows.length)$('#stList').innerHTML=`<div class="stmt-empty">${t('izvodi.empty',{month:t('izvodi.monthsIn')[+sv.ym.slice(5,7)-1],y:sv.ym.slice(0,4),name:esc(a.name)})}</div>`;
  else $('#stList').innerHTML=`<table class="stmt-table" aria-label="${t('izvodi.tableLabel')}">
    <thead><tr><th scope="col" class="c-sel"><input type="checkbox" class="cb-all" id="stAll" aria-label="${t('izvodi.pickAll')}"></th><th scope="col">${t('izvodi.colDate')}</th><th scope="col">${t('izvodi.colNo')}</th><th scope="col" class="r c-cnt">${t('izvodi.colItems')}</th><th scope="col" class="r c-in">${t('izvodi.colIn')}</th><th scope="col" class="r c-out">${t('izvodi.colOut')}</th><th scope="col" class="r">${t('izvodi.colBal')}</th><th scope="col" class="c-act"><span class="vh">${t('izvodi.colAct')}</span></th></tr></thead>
    <tbody>${rows.map(r=>{
      const pk=sv.picked.has(r.d),on=sv.sel===r.d;
      return `<tr class="st-row${pk?' picked':''}${on?' selected':''}" data-d="${r.d}" tabindex="0" aria-label="${t('izvodi.rowLabel',{no:`${r.seq}/${r.d.slice(0,4)}`,d:dd(r.d)})}"${on?' aria-current="true"':''}>
        <td class="c-sel"><input type="checkbox" class="st-cb" data-d="${r.d}" aria-label="${t('izvodi.pickRow',{d:dd(r.d)})}" ${pk?'checked':''}></td>
        <td><span class="wd">${WEEKDAYS[fromIso(r.d).getDay()]}</span> ${dd(r.d)}</td>
        <td>${r.seq}/${r.d.slice(0,4)}</td>
        <td class="r c-cnt">${r.n}</td>
        <td class="r c-in">${amtCell(r.inS)}</td>
        <td class="r c-out">${amtCell(r.outS)}</td>
        <td class="r"><b class="${r.cb<0?'neg':''}">${(r.cb<0?'−':'')+nf.format(Math.abs(r.cb))}</b></td>
        <td class="c-act"><span class="st-dl"><button type="button" class="btn" data-dl="${r.d}" data-fmt="pdf" aria-label="${t('izvodi.dlPdfRow',{d:dd(r.d)})}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i><span>PDF</span></button><button type="button" class="btn" data-dl="${r.d}" data-fmt="camt" aria-label="${t('izvodi.dlCamtRow',{d:dd(r.d)})}"><i class="ti ti-file-code" aria-hidden="true"></i><span>CAMT.053</span></button></span></td>
      </tr>`;}).join('')}</tbody></table>`;
  renderSel(rows);renderAside();
}
function renderSel(rows){
  const n=sv.picked.size;
  $('#stSelBar').hidden=!n;$('#stSum').hidden=!!n;
  $('#stSelTxt').textContent=n?t('izvodi.selected',{items:nIzv(n)}):'';
  const all=$('#stAll');if(all){all.checked=rows.length>0&&n===rows.length;all.indeterminate=n>0&&n<rows.length;}
}
// Re-render and return focus to the same element (id, row or a download button in the row)
function rerender(){
  const el=document.activeElement,id=el&&el.id,dl=el&&el.dataset&&el.dataset.dl,fmt=dl&&el.dataset.fmt,row=el&&el.classList&&el.classList.contains('st-row')&&el.dataset.d;
  render();
  const el2=id?document.getElementById(id):dl?document.querySelector(`[data-dl="${dl}"][data-fmt="${fmt}"]`):row?document.querySelector(`.st-row[data-d="${row}"]`):null;
  if(el2)el2.focus({preventScroll:true});
}

/* ---- Right column: default content or statement preview ---- */
const drawer=sideDrawer($('#stAside'),$('#stAsideBack'),{onChange:()=>fitSticky()});
function monthsCard(a){
  const y=sv.cardY,y0=firstYear(a),cy=+TODAY.slice(0,4);
  const ms=MONTHS.map((n,i)=>{
    const ym=ymOf(y,i+1),fut=ym>CUR_YM,b=fut?[]:booked(a,ym+'-01',ymEnd(ym)),s=sums(b);
    return{n,ym,fut,days:new Set(b.map(x=>x.d)).size,net:r2(s.inS-s.outS),vol:r2(s.inS+s.outS)};
  });
  const max=Math.max(1,...ms.map(m=>m.vol));
  return `<div class="card panel">
    <h3><span>${t('izvodi.monthsTitle',{y})}</span><span class="yr"><button type="button" class="ghost" id="stCyPrev" aria-label="${t('izvodi.prevYear')}" ${y<=y0?'disabled':''}><i class="ti ti-chevron-left" aria-hidden="true"></i></button><button type="button" class="ghost" id="stCyNext" aria-label="${t('izvodi.nextYear')}" ${y>=cy?'disabled':''}><i class="ti ti-chevron-right" aria-hidden="true"></i></button></span></h3>
    <ul class="mlist">${ms.map(m=>{const on=m.ym===sv.ym;return `<li><button type="button" class="mrow${on?' on':''}" data-ym="${m.ym}" ${m.fut?'disabled':''} ${on?'aria-current="true"':''} aria-label="${m.n} ${y}.${m.fut?'':t('izvodi.monthAria',{items:nIzv(m.days),net:signed(m.net)})}">
      <span class="mn">${m.n}</span><span class="mc">${m.fut?'':m.days?nIzv(m.days):'—'}</span><span class="mv${m.net>0?' pos':''}">${m.vol?signed(m.net):''}</span>
      <span class="mbar" aria-hidden="true"><i style="width:${m.vol/max*100}%"></i></span></button></li>`;}).join('')}</ul>
  </div>`;
}
function deliveryCard(a){
  const d=deliveryOf(a.id);
  return `<div class="card panel">
    <h3><span>${t('izvodi.delivery')}</span><button type="button" class="btn st-deliv" id="stDeliv">${t('izvodi.change')}</button></h3>
    <dl class="kv kv-tight">
      <dt>${t('common.account')}</dt><dd>${esc(a.name)}</dd>
      <dt>${t('izvodi.email')}</dt><dd>${d.email?esc(d.email):`<span class="sub">${t('izvodi.notSet')}</span>`}</dd>
      <dt>${t('izvodi.format')}</dt><dd>${DELIV_FMT[d.fmt]}</dd>
      <dt>${t('izvodi.freq')}</dt><dd>${DELIV_FREQ[d.freq]}</dd>
    </dl>
  </div>`;
}
function previewHTML(a,d){
  const l=booked(a,d,d),s=sums(l),ob=balAt(a,addDays(d,-1)),cb=balAt(a,d),seq=stmtSeq(a,d);
  return `<div class="card panel">
    <h3 class="dhead"><span>${t('izvodi.stmtNo',{no:`${seq}/${d.slice(0,4)}`})}</span><button type="button" class="ghost" id="stCloseP" aria-label="${t('izvodi.closePreview')}"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="sub pv-date">${dateLong.format(fromIso(d))} · ${esc(a.name)}</div>
    <div class="pv-grid">
      <div><span class="sub">${t('izvodi.openBal')}</span><b class="${ob<0?'neg':''}">${money(ob)}</b></div>
      <div><span class="sub">${t('izvodi.closeBal')}</span><b class="${cb<0?'neg':''}">${money(cb)}</b></div>
      <div><span class="sub">${t('izvodi.inflows')}</span><b class="${s.inS?'pos':''}">${money(s.inS)}</b></div>
      <div><span class="sub">${t('izvodi.outflows')}</span><b>${money(s.outS)}</b></div>
    </div>
    <div class="dactions pv-acts">
      <button type="button" class="btn" data-pv="pdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>${t('izvodi.dlPdf')}</button>
      <button type="button" class="btn" data-pv="camt"><i class="ti ti-file-code" aria-hidden="true"></i>${t('izvodi.dlCamt')}</button>
      <button type="button" class="btn" data-pv="html"><i class="ti ti-accessible" aria-hidden="true"></i>${t('detail.accessible')}</button>
      <button type="button" class="ghost" data-pv="promet"><i class="ti ti-list-details" aria-hidden="true"></i>${t('izvodi.showInTx')}</button>
    </div>
    <div class="pv-head sub">${t('izvodi.itemsHead',{n:l.length})}</div>
    <div class="pv-items">${l.map(x=>`<div class="li"><span class="ico"><i class="ti ti-${x.ic||'circle-dot'}" aria-hidden="true"></i></span>
      <span class="li-m"><span>${esc(x.desc||x.t)}</span><span class="sub">${x.tm} · ${esc(x.cp)}</span></span>
      <span class="r${x.amt>0?' pos':''}">${signed(x.amt)} EUR</span></div>`).join('')}</div>
  </div>`;
}
function renderAside(){
  const a=acc(sv.acc),as=$('#stAside');
  if(sv.sel){as.innerHTML=previewHTML(a,sv.sel);as.classList.add('detail');}
  else{
    as.innerHTML=`<div class="drawer-head"><b>${t('izvodi.drawerTitle')}</b><button type="button" class="ghost" id="stCloseD" aria-label="${t('common.close')}"><i class="ti ti-x" aria-hidden="true"></i></button></div>${monthsCard(a)}${deliveryCard(a)}`;
    as.classList.remove('detail');
  }
  fitSticky();drawer.sync();
}
// Sticky without its own scroll: if the panel is taller than the window, it sticks by its bottom edge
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
  if(drawer.active){$('#stAside').classList.add('open');drawer.sync();if(focusPanel)$('#stCloseP').focus();}
}
function closeAside(){
  const d=sv.sel,wasDrawer=$('#stAside').classList.contains('open');
  sv.sel=null;$('#stAside').classList.remove('open');
  document.querySelectorAll('.st-row.selected').forEach(r=>{r.classList.remove('selected');r.removeAttribute('aria-current');});
  renderAside();
  const back=d?document.querySelector(`.st-row[data-d="${d}"]`):wasDrawer?$('#stSide'):null;
  if(back)back.focus({preventScroll:true});
}
function openSideDrawer(){sv.sel=null;renderAside();$('#stAside').classList.add('open');drawer.sync();$('#stCloseD').focus();}
// Neighbouring statement in the table (up newer, down older)
function stepRow(d,dir){const rs=[...document.querySelectorAll('.st-row')],i=rs.findIndex(r=>r.dataset.d===d);return i<0?null:rs[i+dir]||null;}

$('#stAside').addEventListener('click',e=>{
  if(e.target.closest('#stCloseP,#stCloseD'))return closeAside();
  const m=e.target.closest('.mrow');if(m&&!m.disabled){const ym=m.dataset.ym,open=$('#stAside').classList.contains('open');setYm(ym);if(open)openSideDrawer();const b=document.querySelector(`.mrow[data-ym="${ym}"]`);if(b)b.focus();return;}
  if(e.target.closest('#stCyPrev')){sv.cardY--;renderAside();$('#stCyPrev').focus();return;}
  if(e.target.closest('#stCyNext')){sv.cardY++;renderAside();$('#stCyNext').focus();return;}
  if(e.target.closest('#stDeliv'))return openDelivery(sv.acc,()=>renderAside());
  const pv=e.target.closest('[data-pv]');if(!pv)return;
  if(pv.dataset.pv==='promet')location.hash=prometiHash({acc:sv.acc,from:sv.sel,to:sv.sel});
  else if(pv.dataset.pv==='html')openStatementHTML(acc(sv.acc),sv.sel,sv.sel);
  else download(pv.dataset.pv,[sv.sel]);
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
      toast(one?t('promet.camtDone'):t('izvodi.camtMany',{items:nIzv(days.length)}));
    }else{
      toast(t('izvodi.preparingPdf'));
      if(one)await stmtPdf([a],days[0],days[0],{seq:parts[0].seq});else await stmtPdfParts(parts,`izvodi_${ibanRaw(a)}_${name}.pdf`);
      toast(one?t('promet.pdfDone'):t('izvodi.pdfMany',{items:nIzv(days.length)}));
    }
  }catch(err){toast(t('promet.stmtFail',{msg:err.message}));}
}
const monthAll=()=>monthDays(acc(sv.acc)).map(r=>r.d);

/* ---- Account picker (as "Račun:" in promet, without "Svi računi") ---- */
const stPicker=accountPicker({btn:$('#stPick'),pop:$('#stPickPop'),input:$('#stPickIn'),list:$('#stPickList'),onOpen:()=>{closeMonths();closeDlMenu();},
  items:()=>visible().map(a=>({id:a.id,name:a.name,sub:a.iban+(a.blocked?t('promet.subBlocked'):''),search:ibanRaw(a)+a.type,right:money(a.avail)})),
  selected:i=>i.id===sv.acc,onPick:i=>setAcc(i.id)});
const closePick=()=>stPicker.close();
function setAcc(id){sv.acc=id;sv.picked.clear();sv.sel=null;sv.cardY=+sv.ym.slice(0,4);$('#stAside').classList.remove('open');saveState();render();}

/* ---- Month stepper and month grid ---- */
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

/* ---- Preuzmi mjesec (split button) ---- */
function openDlMenu(){closePops();$('#stDlMenu').classList.add('open');$('#stDlMore').setAttribute('aria-expanded','true');$('#stDlMenu button').focus();}
function closeDlMenu(){$('#stDlMenu').classList.remove('open');$('#stDlMore').setAttribute('aria-expanded','false');}
$('#stDlMonth').addEventListener('click',()=>download('pdf',monthAll(),sv.ym));
$('#stDlMore').addEventListener('click',()=>$('#stDlMenu').classList.contains('open')?closeDlMenu():openDlMenu());
$('#stDlMenu').addEventListener('click',e=>{const b=e.target.closest('[data-month]');if(!b)return;closeDlMenu();$('#stDlMore').focus();download(b.dataset.month,monthAll(),sv.ym);});

// Up and down arrows in the Preuzmi mjesec menu
$('#stDlMenu').addEventListener('keydown',e=>{
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();e.stopPropagation();
  const bs=[...$('#stDlMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);
  bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});

/* ---- Table: selection, preview, download ---- */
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

/* ---- Closing popups and keyboard ---- */
function closePops(){closePick();closeMonths();closeDlMenu();}
document.addEventListener('click',e=>{
  if(curView!=='stmt')return;
  if(!e.target.closest('#stStep'))closeMonths();
  if(!e.target.closest('#stSplit'))closeDlMenu();
});
document.addEventListener('keydown',e=>{
  if(curView!=='stmt')return;
  // Up and down arrows in the statement preview change the shown statement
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
// Route #/izvodi (called by router.js, also when the address parameters change)
export function showStmtView(){readState();sv.picked.clear();sv.sel=null;saveState();render();}
