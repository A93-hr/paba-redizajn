/* Štednja (route #/stednja): own savings and savings with an authorisation (read-only), filter Sve/Aktivne/Dospjele/Zatvorene,
   total of active savings by currency, details in the right column (drawer below 1280 px) with documents and history.
   "Zatraži prijevremeno zatvaranje" opens Zahtjevi with the type zatvaranje-depozita and the contract number in the message. */
import {SAVINGS_PRODUCTS} from '../core/seed.js';
import {acc,getRequestTypes,getSaving,getSavings,state,subscribe} from '../core/store.js';
import {SAV_KIND,SAV_STATUS,accruedToday,eksOf,interestTo,maturityOf,onMaturityLabel,productOf,rentPayout} from '../core/stednja.js';
import {$,nf,plural} from '../core/util.js';
import {dHR,dl,ownerOf} from '../lib/docs.js';
import {savDocs} from '../lib/stednja-pdf.js';
import {curView} from '../router.js';
import {announce,esc,openModalId} from '../ui/common.js';
export const SAV_HASH='#/stednja';
const sv={filter:'all',sel:null,menuId:null,menuBtn:null};
const money=(n,c)=>`${nf.format(n)} ${c}`;
const pct=n=>`${String(Number(n).toFixed(2)).replace('.',',')} %`;
const ownerSav=()=>getSavings().filter(s=>s.owner===state.subj);
const byFilter=s=>sv.filter==='all'||s.status===sv.filter;
const accLabel=id=>{const a=id&&acc(id);return a?`${a.name} · ${a.iban}`:'';};
// Contract data for the PDF documents (also used by the opening flow)
export function savDocData(s){
  const p=productOf(s.product)||{},a=acc(s.debitAcc),O=ownerOf(a||{owner:s.owner}),maturity=maturityOf(s),eks=eksOf(s.rate,s.term,s.kind,s.rentFreq);
  return{no:s.no,signedAt:s.signedAt||(s.no?s.open+' 09:00:00':''),open:s.open,maturity,ownerName:s.holder||O.name,ownerAddr:`${O.street} ${O.no}, ${O.zip} ${O.city}`,productName:p.name||s.product,
    kind:s.kind,kindLabel:SAV_KIND[s.kind],type:s.type,amount:s.amount,ccy:s.ccy,term:s.term,rate:s.rate,rateType:s.rateType,eks,interest:interestTo(s.amount,s.rate,s.term),
    rentFreq:s.rentFreq,rentPay:s.kind==='renta'?rentPayout(s.amount,s.rate,s.rentFreq):0,onMaturityLabel:onMaturityLabel(s.onMaturity),
    debitIban:a?a.iban:'',payoutIban:(acc(s.payoutAcc)||{}).iban||'',rateTable:Object.entries((p.rates||{})[s.ccy]||{}).map(([t,r])=>[t,r])};
}
// Downloads one of the three documents; returns false if jsPDF is unavailable
export async function downloadSavDoc(d,id){
  const doc=savDocs(d).find(x=>x.id===id);if(!doc||!window.jspdf)return false;
  const pdf=await doc.build();dl(pdf.output('blob'),doc.file);return true;
}
const totals=l=>{const t={};l.filter(s=>s.status==='active').forEach(s=>{t[s.ccy]=(t[s.ccy]||0)+s.amount;});return Object.entries(t).map(([c,v])=>money(v,c)).join(' · ')||money(0,'EUR');};

function table(l,own){
  return `<table class="stmt-table sav-table" aria-label="${own?'Moje štednje':'Štednje – ovlaštenja'}"><thead><tr><th scope="col">Broj ugovora</th><th scope="col">Proizvod</th><th scope="col" class="c-kind">Vrsta</th><th scope="col">Status</th><th scope="col" class="c-open">Otvoreno</th><th scope="col">Dospijeće</th><th scope="col" class="r c-rate">Kamatna stopa</th><th scope="col" class="r">Stanje</th>${own?'<th scope="col" class="c-act"><span class="vh">Akcije</span></th>':''}</tr></thead><tbody>${l.map(s=>{
    const p=productOf(s.product)||{},st=SAV_STATUS[s.status];
    return `<tr class="st-row${sv.sel===s.id?' selected':''}" data-sav="${s.id}" tabindex="0" aria-label="${esc(s.no)}, ${esc(p.name||'')}, ${st[0]}">
      <td class="mono">${esc(s.no)}</td><td class="tp-wrap">${esc(p.name||s.product)}${s.holder?`<div class="sub">${esc(s.holder)}</div>`:''}</td><td class="c-kind">${SAV_KIND[s.kind]}</td>
      <td><span class="badge ${st[1]}">${st[0]}</span></td><td class="c-open">${dHR(s.open)}.</td><td>${dHR(maturityOf(s))}.</td><td class="r c-rate">${pct(s.rate)}</td><td class="r"><b>${money(s.status==='closed'?0:s.amount,s.ccy)}</b></td>
      ${own?`<td class="c-act"><button type="button" class="ghost ia" data-savmenu="${s.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Akcije: ${esc(s.no)}" title="Akcije"><i class="ti ti-dots" aria-hidden="true"></i></button></td>`:''}</tr>`;}).join('')}</tbody></table>`;
}
function render(){
  closeRowMenu();
  const mine=ownerSav().filter(s=>!s.auth),auth=ownerSav().filter(s=>s.auth);
  $('#savTotal').textContent=`Ukupno aktivno: ${totals(mine)}`;
  const lm=mine.filter(byFilter),la=auth.filter(byFilter);
  $('#savMineSum').textContent=`Aktivno: ${totals(mine)}`;
  $('#savMine').innerHTML=!mine.length?'<div class="stmt-empty sav-empty"><p>Nemate otvorenih štednji.</p><a class="btn primary" href="#/stednja/nova"><i class="ti ti-plus" aria-hidden="true"></i>Nova štednja</a></div>'
    :lm.length?table(lm,true):'<div class="stmt-empty">Nema štednji za odabrani filter.</div>';
  $('#savAuthCard').hidden=!auth.length;
  $('#savAuthSum').textContent=auth.length?`Aktivno: ${totals(auth)}`:'';
  $('#savAuth').innerHTML=la.length?table(la,false):'<div class="stmt-empty">Nema štednji za odabrani filter.</div>';
  renderAside();
}

/* ---- Details (right column, drawer below 1280 px) ---- */
const drawerMq=matchMedia('(max-width:1280px)');
function syncDrawer(){const on=drawerMq.matches&&$('#savAside').classList.contains('open');document.documentElement.classList.toggle('drawer-lock',on);$('#savAsideBack').hidden=!on;}
drawerMq.addEventListener('change',()=>{if(!drawerMq.matches)$('#savAside').classList.remove('open');syncDrawer();});
const kvRows=rows=>`<dl class="kv kv-sec">${rows.filter(r=>r[1]!==null).map(([k,v])=>`<dt>${k}</dt><dd>${v||'<span class="muted">—</span>'}</dd>`).join('')}</dl>`;
function renderAside(){
  const as=$('#savAside'),s=sv.sel?getSaving(sv.sel):null;
  if(!s||s.owner!==state.subj){
    sv.sel=null;as.classList.remove('detail','open');
    const n=ownerSav().filter(x=>!x.auth&&x.status==='active').length;
    as.innerHTML=`<div class="card panel"><h3>Štednja</h3><p class="sav-side-p">${n?`Imate ${n} ${plural(n,'aktivnu štednju','aktivne štednje','aktivnih štednji')}. Kliknite štednju u tablici za detalje, dokumente i povijest.`:'Nemate aktivnih štednji.'}</p>
      <dl class="kv kv-sec"><dt><span data-term="EKS">EKS</span></dt><dd>efektivna kamatna stopa: godišnji prinos s uključenim načinom isplate kamate</dd><dt>Renta</dt><dd>kamata se isplaćuje periodično na vaš račun</dd></dl>
      <a class="btn primary" href="#/stednja/nova"><i class="ti ti-plus" aria-hidden="true"></i>Nova štednja</a></div>`;
    syncDrawer();return;
  }
  const p=productOf(s.product)||{},st=SAV_STATUS[s.status],eks=eksOf(s.rate,s.term,s.kind,s.rentFreq),own=!s.auth;
  const audit=s.audit||[{u:'MARKO HORVAT',a:'UNOS',ts:`${s.open} 09:00:12`},{u:'MARKO HORVAT',a:'POTPIS',ts:`${s.open} 09:01:40`}];
  as.classList.add('detail');
  as.innerHTML=`<div class="card panel">
    <h3 class="dhead"><span>Štednja ${esc(s.no)}</span><button type="button" class="ghost" id="savCloseD" aria-label="Zatvori detalje štednje"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="detail-amt">${money(s.status==='closed'?0:s.amount,s.ccy)}</div>
    <div class="dbadges"><span class="badge ${st[1]}">${st[0]}</span><span class="badge b-neu">${SAV_KIND[s.kind]}</span>${s.auth?'<span class="badge b-neu">Ovlaštenje</span>':''}</div>
    ${kvRows([['Broj ugovora',`<span class="mono">${esc(s.no)}</span>`],['Proizvod',esc(p.name||s.product)],['Vrsta',`${SAV_KIND[s.kind]} · ${esc(s.type)}`],s.holder?['Vlasnik',esc(s.holder)]:[0,null],
      ['Iznos i valuta',money(s.amount,s.ccy)],['Ročnost',`${s.term} mj.`],['Otvoreno',dHR(s.open)+'.'],['Dospijeće',dHR(maturityOf(s))+'.'],s.closed?['Zatvoreno',dHR(s.closed)+'.']:[0,null],
      ['Kamatna stopa',`${pct(s.rate)} godišnje, ${s.rateType}`],['EKS',pct(eks)],['Obračunata kamata',`${money(accruedToday(s),s.ccy)} <span class="sub">informativno, do ${s.status==='active'?'danas':'dospijeća'}</span>`],
      ['Na dospijeću',esc(onMaturityLabel(s.onMaturity))],s.kind==='renta'?['Isplata rente',`${esc(s.rentFreq)}, ${money(rentPayout(s.amount,s.rate,s.rentFreq),s.ccy)} po isplati`]:[0,null],
      own?['Račun terećenja',esc(accLabel(s.debitAcc))]:[0,null],own?['Račun za prijenos',esc(accLabel(s.payoutAcc))]:[0,null]])}
    ${own&&s.status==='active'?`<div class="dactions"><button type="button" class="btn" data-savclose="${s.id}"><i class="ti ti-message-2" aria-hidden="true"></i>Zatraži prijevremeno zatvaranje</button></div>`:''}
    ${own?`<div class="pv-head sub">Dokumenti</div><ul class="sav-docs">${savDocs(savDocData(s)).map(d=>`<li><span><b>${esc(d.title)}</b><span class="sub">${esc(d.desc)}</span></span><button type="button" class="btn" data-savdoc="${d.id}" data-sid="${s.id}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>Preuzmi</button></li>`).join('')}</ul>`:''}
    <div class="pv-head sub">Povijest</div>
    <table class="audit" aria-label="Povijest štednje"><thead><tr><th scope="col">Korisnik</th><th scope="col">Akcija</th><th scope="col">Vrijeme</th></tr></thead><tbody>${audit.map(x=>`<tr><td>${esc(x.u)}</td><td>${esc(x.a)}</td><td>${dHR(x.ts.slice(0,10))}. ${x.ts.slice(11,16)}</td></tr>`).join('')}</tbody></table>
  </div>`;
  syncDrawer();
}
function openSav(id,focusPanel){
  sv.sel=id;render();
  if(drawerMq.matches){$('#savAside').classList.add('open');syncDrawer();if(focusPanel)$('#savCloseD').focus();}
}
function closeSav(){const id=sv.sel;sv.sel=null;$('#savAside').classList.remove('open');render();const r=document.querySelector(`[data-sav="${id}"]`);if(r)r.focus({preventScroll:true});}
// Early closing: Zahtjevi with the closing request type (if it exists and is active) and the contract number in the message
export function requestEarlyClose(id){
  const s=getSaving(id);if(!s)return;
  const t=getRequestTypes().find(x=>x.id==='zatvaranje-depozita'&&x.active);
  location.hash=t?`#/zahtjevi?vrsta=${t.id}&poruka=${encodeURIComponent(`Molim prijevremeno zatvaranje depozita, ugovor ${s.no}.`)}`:'#/zahtjevi?fokus=vrsta';
}

/* ---- Row menu ⋯ ---- */
function openRowMenu(btn){
  closeRowMenu();
  const s=getSaving(+btn.dataset.savmenu);if(!s)return;
  const m=$('#savRowMenu'),r=btn.getBoundingClientRect();
  m.innerHTML=`<button type="button" role="menuitem" data-m="detail"><i class="ti ti-list-details" aria-hidden="true"></i>Detalji</button><button type="button" role="menuitem" data-m="doc"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>Preuzmi ugovor (PDF)</button>${s.status==='active'?'<button type="button" role="menuitem" data-m="close"><i class="ti ti-message-2" aria-hidden="true"></i>Zatraži prijevremeno zatvaranje</button>':''}`;
  sv.menuId=s.id;sv.menuBtn=btn;btn.setAttribute('aria-expanded','true');m.classList.add('open');
  m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+'px';m.style.left=Math.max(8,r.right-m.offsetWidth)+'px';
  m.querySelector('button').focus();
}
function closeRowMenu(){$('#savRowMenu').classList.remove('open');if(sv.menuBtn)sv.menuBtn.setAttribute('aria-expanded','false');sv.menuId=null;}
$('#savRowMenu').addEventListener('click',async e=>{
  const b=e.target.closest('[data-m]');if(!b)return;
  const id=sv.menuId,btn=sv.menuBtn;closeRowMenu();if(btn)btn.focus();
  if(b.dataset.m==='detail')openSav(id,true);
  else if(b.dataset.m==='doc'){const ok=await downloadSavDoc(savDocData(getSaving(id)),'ugovor');announce(ok?'Ugovor je preuzet.':'PDF nije dostupan (jsPDF nije učitan).');}
  else requestEarlyClose(id);
});
$('#savRowMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();const b=sv.menuBtn;closeRowMenu();if(b)b.focus();return;}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;e.preventDefault();
  const bs=[...$('#savRowMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});

/* ---- Events ---- */
$('#savFilter').addEventListener('click',e=>{const b=e.target.closest('[data-v]');if(!b)return;sv.filter=b.dataset.v;document.querySelectorAll('#savFilter [data-v]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render();});
['#savMine','#savAuth'].forEach(sel=>{
  $(sel).addEventListener('click',e=>{
    const mb=e.target.closest('[data-savmenu]');if(mb){e.stopPropagation();if(sv.menuBtn===mb&&$('#savRowMenu').classList.contains('open'))closeRowMenu();else openRowMenu(mb);return;}
    const r=e.target.closest('[data-sav]');if(r&&!e.target.closest('a,button'))openSav(+r.dataset.sav,true);
  });
  $(sel).addEventListener('keydown',e=>{const r=e.target.closest('[data-sav]');if(r&&e.target===r&&e.key==='Enter'){e.preventDefault();openSav(+r.dataset.sav,true);}});
});
$('#savAside').addEventListener('click',async e=>{
  if(e.target.closest('#savCloseD'))return closeSav();
  const c=e.target.closest('[data-savclose]');if(c)return requestEarlyClose(+c.dataset.savclose);
  const d=e.target.closest('[data-savdoc]');
  if(d){const ok=await downloadSavDoc(savDocData(getSaving(+d.dataset.sid)),d.dataset.savdoc);announce(ok?'Dokument je preuzet.':'PDF nije dostupan (jsPDF nije učitan).');}
});
$('#savAsideBack').addEventListener('click',closeSav);
document.addEventListener('keydown',e=>{if(curView==='sav'&&e.key==='Escape'&&sv.sel&&!openModalId())closeSav();});
document.addEventListener('click',e=>{if(curView==='sav'&&!e.target.closest('#savRowMenu')&&!e.target.closest('[data-savmenu]'))closeRowMenu();});
subscribe(ev=>{if(curView==='sav'&&['savings','external','reset'].includes(ev.type))render();});
document.addEventListener('subjectchange',()=>setTimeout(()=>{sv.sel=null;if(curView==='sav')render();},0));
// Route #/stednja (called by router.js); ?ugovor=<id> opens the saving's details
export function showSavings(){
  const id=+new URLSearchParams(location.hash.split('?')[1]||'').get('ugovor');
  if(id){history.replaceState(null,'',SAV_HASH);sv.filter='all';document.querySelectorAll('#savFilter [data-v]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.v==='all')));}
  render();
  if(id&&getSaving(id))openSav(id,false);
}
export const savProducts=()=>SAVINGS_PRODUCTS;
