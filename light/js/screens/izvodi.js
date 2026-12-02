/* Light Izvodi (route #/izvodi): daily statements of one account for the days with executed items in a period: quick choices
   (Ovaj mjesec, Prošli mjesec, Ova godina) or dates from–to. Summary tiles, a table with PDF and CAMT.053 per daily statement
   (plus the accessible view and "Prikaži u prometu"), all statements of the period as PDF or CAMT.053, statement delivery.
   No preview panel and no Mjeseci card (advanced only). Route: ?racun=&razdoblje=month|prev|year or ?od=&do=; the advanced
   link ?mjesec=yyyy-mm opens that month. The account is kept in the shared setting stmtAcc. */
import {acc,getSetting,setSetting,subscribe,visible} from '../core/store.js';
import {$,TODAY,addDays,fromIso,lastDay,money,nf,r2} from '../core/util.js';
import {balAt,booked,dHR,stmtCamtParts,stmtDays,stmtFile,stmtPdfParts,stmtSeq} from '../lib/docs.js';
import {openStatementHTML} from '../lib/docs-html.js';
import {DELIV_FMT,DELIV_FREQ,deliveryOf,openDelivery} from '../ui/dostava.js';
import {announce,esc,setSeg} from '../ui/common.js';
import {t,tp} from '../core/i18n.js';
const WEEKDAYS=t('izvodi.weekdays');
const sv={acc:null,per:'month',from:'',to:'',picked:new Set()};
const iso=/^\d{4}-\d{2}-\d{2}$/;
const dd=d=>dHR(d)+'.';
const amt=n=>n?nf.format(n):'';
const sums=l=>({inS:r2(l.filter(x=>x.amt>0).reduce((s,x)=>s+x.amt,0)),outS:r2(l.filter(x=>x.amt<0).reduce((s,x)=>s-x.amt,0))});
function range(){
  if(sv.per==='custom')return [sv.from,sv.to];
  if(sv.per==='year')return [TODAY.slice(0,4)+'-01-01',TODAY];
  if(sv.per==='prev'){const y=+TODAY.slice(0,4),m=+TODAY.slice(5,7)-1,py=m?y:y-1,pm=m?m-1:11;return [`${py}-${String(pm+1).padStart(2,'0')}-01`,lastDay(py,pm)];}
  return [TODAY.slice(0,8)+'01',TODAY];
}
function periodDays(a){
  const [f,to]=range(),by={};booked(a,f,to).forEach(x=>(by[x.d]=by[x.d]||[]).push(x));
  return Object.keys(by).sort().reverse().map(d=>Object.assign({d,n:by[d].length,cb:balAt(a,d),seq:stmtSeq(a,d)},sums(by[d])));
}
function readState(){
  const h=new URLSearchParams(location.hash.split('?')[1]||''),l=visible(),id=h.get('racun')||getSetting('stmtAcc');
  sv.acc=l.some(a=>a.id===id)?id:l[0].id;
  const ym=h.get('mjesec'),od=h.get('od'),dz=h.get('do'),rz=h.get('razdoblje');
  if(ym&&/^\d{4}-\d{2}$/.test(ym)&&ym<=TODAY.slice(0,7)){
    if(ym===TODAY.slice(0,7))sv.per='month';else{sv.per='custom';sv.from=ym+'-01';sv.to=lastDay(+ym.slice(0,4),+ym.slice(5,7)-1);}
  }else if(od&&iso.test(od)){sv.per='custom';sv.from=od>TODAY?TODAY:od;sv.to=dz&&iso.test(dz)&&dz>=od?(dz>TODAY?TODAY:dz):sv.from;}
  else sv.per=['month','prev','year'].includes(rz)?rz:'month';
}
function saveState(){
  setSetting('stmtAcc',sv.acc);if($('#stmtView').hidden)return;
  const p=new URLSearchParams({racun:sv.acc});
  if(sv.per==='custom'){p.set('od',sv.from);p.set('do',sv.to);}else if(sv.per!=='month')p.set('razdoblje',sv.per);
  history.replaceState(null,'',`#/izvodi?${p.toString()}`);
}
function syncControls(){
  const [f,to]=range();setSeg('#stPer',sv.per==='custom'?'':sv.per);
  $('#stFrom').value=f;$('#stTo').value=to;$('#stFrom').max=$('#stTo').max=TODAY;
  $('#stTo_e').textContent='';$('#stTo').removeAttribute('aria-invalid');
}
function render(){
  const a=acc(sv.acc),rows=periodDays(a),[f,to]=range();
  $('#stAcc').innerHTML=visible().map(x=>`<option value="${x.id}"${x.id===sv.acc?' selected':''}>${esc(x.name)} · ${x.iban}</option>`).join('');
  const b=booked(a,f,to),s=sums(b),ob=balAt(a,addDays(f,-1)),cb=balAt(a,to);
  const tile=(v,l,cls)=>`<div class="card l-tile"><b class="${cls||''}">${v}</b><span>${l}</span></div>`;
  $('#stTiles').innerHTML=tile(money(ob),t('izvodi.tileOpen',{d:dd(addDays(f,-1))}),ob<0?'neg':'')+tile(money(s.inS),t('izvodi.tileIn',{items:tp('izvodi.nItems',b.filter(x=>x.amt>0).length)}))
    +tile(money(s.outS),t('izvodi.tileOut',{items:tp('izvodi.nItems',b.filter(x=>x.amt<0).length)}))+tile(money(cb),t('izvodi.tileClose',{d:to===TODAY?t('izvodi.today'):dd(to)}),cb<0?'neg':'')
    +tile(String(rows.length),rows.length?t('izvodi.tileCount',{from:dd(rows[rows.length-1].d),to:dd(rows[0].d)}):t('izvodi.tileCountNone'));
  const d=deliveryOf(a.id);
  $('#stDelivInfo').textContent=`${t('izvodi.delivery')}: ${d.email||t('izvodi.notSet')} · ${DELIV_FMT[d.fmt]} · ${DELIV_FREQ[d.freq]}`;
  $('#stCount').textContent=`${dd(f)} – ${dd(to)} · ${tp('izvodi.nStmt',rows.length)}`;
  $('#stDlPdf').disabled=$('#stDlCamt').disabled=!rows.length;
  const ds=new Set(rows.map(r=>r.d));[...sv.picked].forEach(d=>{if(!ds.has(d))sv.picked.delete(d);});
  renderBulk();
  if(!rows.length){$('#stList').innerHTML=`<div class="empty"><p>${t('lt.stm.empty',{name:esc(a.name)})}</p></div>`;saveState();return;}
  const allPicked=rows.every(r=>sv.picked.has(r.d));
  const H={d:t('izvodi.colDate'),no:t('izvodi.colNo'),n:t('izvodi.colItems'),i:t('izvodi.colIn'),o:t('izvodi.colOut'),b:t('izvodi.colBal')};
  $('#stList').innerHTML=`<table class="l-table"><caption class="vh">${t('izvodi.tableLabel')} · ${esc(a.name)} · ${dd(f)} – ${dd(to)}</caption>
    <thead><tr><th scope="col" class="l-cb"><input type="checkbox" id="stAllCb" aria-label="${t('izvodi.pickAll')}" ${allPicked?'checked':''}></th><th scope="col">${H.d}</th><th scope="col">${H.no}</th><th scope="col" class="r">${H.n}</th><th scope="col" class="r">${H.i}</th><th scope="col" class="r">${H.o}</th><th scope="col" class="r">${H.b}</th><th scope="col" class="r">${t('izvodi.colAct')}</th></tr></thead>
    <tbody>${rows.map(r=>`<tr class="${sv.picked.has(r.d)?'picked':''}">
      <td class="l-cb"><input type="checkbox" data-pick="${r.d}" aria-label="${t('izvodi.pickRow',{d:dd(r.d)})}" ${sv.picked.has(r.d)?'checked':''}></td>
      <td class="l-tmain">${WEEKDAYS[fromIso(r.d).getDay()]} ${dd(r.d)}</td>
      <td data-label="${H.no}">${r.seq}/${r.d.slice(0,4)}</td><td data-label="${H.n}" class="r">${r.n}</td>
      <td data-label="${H.i}" class="r">${amt(r.inS)}</td><td data-label="${H.o}" class="r">${amt(r.outS)}</td>
      <td data-label="${H.b}" class="r${r.cb<0?' neg':''}">${(r.cb<0?'−':'')+nf.format(Math.abs(r.cb))}</td>
      <td data-label="${t('izvodi.colAct')}"><span class="l-tacts">
        <button type="button" class="btn l-dl" data-dl="${r.d}" data-fmt="pdf" aria-label="${t('izvodi.dlPdfRow',{d:dd(r.d)})}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i><span>PDF</span></button>
        <button type="button" class="btn l-dl" data-dl="${r.d}" data-fmt="camt" aria-label="${t('izvodi.dlCamtRow',{d:dd(r.d)})}"><i class="ti ti-file-code" aria-hidden="true"></i><span>CAMT.053</span></button>
        <button type="button" class="ghost ia" data-html="${r.d}" aria-label="${t('lt.stm.htmlRow',{d:dd(r.d)})}" title="${t('detail.accessible')}"><i class="ti ti-accessible" aria-hidden="true"></i></button>
        <a class="ghost ia" href="#/prometi?racun=${encodeURIComponent(a.id)}&od=${r.d}&do=${r.d}" aria-label="${t('lt.stm.txRow',{d:dd(r.d)})}" title="${t('izvodi.showInTx')}"><i class="ti ti-list-details" aria-hidden="true"></i></a>
      </span></td></tr>`).join('')}</tbody></table>`;
  saveState();
}
// Selected statements: download bar above the table (PDF, CAMT.053, clear)
function renderBulk(){
  const n=sv.picked.size,b=$('#stBulk');b.hidden=!n;if(!n){b.innerHTML='';return;}
  b.innerHTML=`<span>${t('izvodi.selected',{items:tp('izvodi.nStmt',n)})}</span>
    <button type="button" class="btn" data-bulk="pdf"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>PDF</button>
    <button type="button" class="btn" data-bulk="camt"><i class="ti ti-file-code" aria-hidden="true"></i>CAMT.053</button>
    <button type="button" class="btn" data-bulk="clear">${t('orders.clearSel')}</button>`;
}
const pickedDays=()=>[...sv.picked].sort().reverse();
async function download(days,fmt){
  const a=acc(sv.acc);$('#stErr').textContent='';
  const parts=stmtDays(a,days),f=days[days.length-1],to=days[0];
  try{
    if(fmt==='camt')stmtCamtParts(parts,stmtFile('camt053',[a],f,to,'xml'));
    else{if(!window.jspdf)throw new Error(t('prometi.pdfLib'));await stmtPdfParts(parts,stmtFile(t('docs.stmtFile'),[a],f,to,'pdf'));}
    announce(t('lt.stm.done',{items:tp('izvodi.nStmt',days.length)}));
  }catch(err){$('#stErr').textContent=t('promet.exportFail',{msg:err.message});}
}
$('#stAcc').addEventListener('change',e=>{sv.acc=e.target.value;sv.picked.clear();render();});
$('#stPer').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;sv.per=b.dataset.v;syncControls();render();});
function dateInput(){
  const f=$('#stFrom').value,to=$('#stTo').value;if(!f||!to)return;
  if(to<f){$('#stTo_e').textContent=t('period.errOrder');$('#stTo').setAttribute('aria-invalid','true');return;}
  sv.per='custom';sv.from=f>TODAY?TODAY:f;sv.to=to>TODAY?TODAY:to;syncControls();render();
}
$('#stFrom').addEventListener('change',dateInput);$('#stTo').addEventListener('change',dateInput);
$('#stDlPdf').addEventListener('click',()=>download(periodDays(acc(sv.acc)).map(r=>r.d),'pdf'));
$('#stDlCamt').addEventListener('click',()=>download(periodDays(acc(sv.acc)).map(r=>r.d),'camt'));
$('#stDeliv').addEventListener('click',()=>openDelivery(sv.acc,()=>{render();announce(t('promet.deliverySaved',{name:acc(sv.acc).name}));}));
$('#stList').addEventListener('change',e=>{
  if(e.target.id==='stAllCb'){periodDays(acc(sv.acc)).forEach(r=>e.target.checked?sv.picked.add(r.d):sv.picked.delete(r.d));render();$('#stAllCb').focus();announce(t('orders.pickedCnt',{n:sv.picked.size}));return;}
  const d=e.target.dataset.pick;if(!d)return;
  if(e.target.checked)sv.picked.add(d);else sv.picked.delete(d);
  e.target.closest('tr').classList.toggle('picked',e.target.checked);renderBulk();announce(t('orders.pickedCnt',{n:sv.picked.size}));
  const all=$('#stAllCb');if(all)all.checked=periodDays(acc(sv.acc)).every(r=>sv.picked.has(r.d));
});
$('#stBulk').addEventListener('click',e=>{
  const b=e.target.closest('[data-bulk]');if(!b)return;
  if(b.dataset.bulk==='clear'){sv.picked.clear();render();$('#stAcc').focus();}else download(pickedDays(),b.dataset.bulk);
});
$('#stList').addEventListener('click',e=>{
  const b=e.target.closest('[data-dl]');if(b){download([b.dataset.dl],b.dataset.fmt);return;}
  const h=e.target.closest('[data-html]');if(h){const a=acc(sv.acc);openStatementHTML(a,h.dataset.html,h.dataset.html,stmtSeq(a,h.dataset.html));}
});
subscribe(ev=>{if(!$('#stmtView').hidden&&['tx','account','executed','external','reset','delivery'].includes(ev.type))render();});
document.addEventListener('accountschange',()=>{if($('#stmtView').hidden)return;sv.acc=visible()[0].id;render();});
export function showStmts(){readState();syncControls();render();}
