/* ---------- Detalji transakcije ---------- */
import {KNOWN} from '../core/nalog.js';
import {PURPOSE,ST,ST_CODE,channelLabel,entryOf} from '../core/seed.js';
import {TX,acc,getSetting,setSetting,state} from '../core/store.js';
import {fmtCcy} from '../core/tecaj.js';
import {$,eur,fromIso,money,plural,r2} from '../core/util.js';
import {addrOf,bankOf,ctryName,dHR,parties,townOf,txNo} from '../lib/docs.js';
import {vopCls} from './brzo-placanje.js';
import {renderAsideDefault,renderList} from './promet.js';
import {esc} from '../ui/common.js';
export const VOP_INFO={'Potpuno podudaranje':['ok','circle-check','Naziv primatelja odgovara vlasniku IBAN-a.'],'Djelomično podudaranje':['warn','alert-circle','Naziv primatelja djelomično odgovara vlasniku IBAN-a.'],'Ne podudara se':['bad','alert-triangle','Naziv primatelja ne odgovara vlasniku IBAN-a. Plaćanje može završiti na pogrešnom računu.'],'Provjera nije dostupna':['warn','help-circle','Banka primatelja nije mogla provjeriti naziv. Provjerite podatke primatelja.']};
export const DSEC_KEYS=['payer','payee','amount','vop','exec','audit'];
export const NO_REUSE=['Naknada','Kamata','Konverzija','Interni','Kartica','Oročenje'];
export const canReuse=t=>t.amt<0&&!!t.iban&&!NO_REUSE.includes(t.kind)&&!/vlastiti/.test(t.cp);
export let openSecs=new Set();
openSecs=new Set(getSetting('detailSecs',[]));
export const saveSecs=()=>setSetting('detailSecs',[...openSecs]);
export const dash='<span class="muted">—</span>';
export const kvSec=rows=>`<dl class="kv kv-sec">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v===null||v===undefined||v===''?dash:v}</dd>`).join('')}</dl>`;
export const fmtTs=ts=>`${dHR(ts.slice(0,10))}. ${ts.slice(11)}`;
export const purposeTxt=c=>c?(PURPOSE[c]?`${c} · ${PURPOSE[c]}`:c):null;
export const partyTxt=p=>p&&(p.name||p.id)?esc([p.name,p.id].filter(Boolean).join(' · ')):null;
export function detailSections(t){
  const {payer,payee}=parties(t),bk=bankOf(payee.iban),out=t.amt<0,fx=!!t.orig;
  const ctry=c=>c?`${ctryName(c)} (${c})`:null;
  const secs=[];
  secs.push({k:'payer',title:'Platitelj',hint:payer.name,body:kvSec([['IBAN/račun',payer.iban],['Naziv',payer.name],['Adresa',addrOf(payer)],['Poštanski broj i grad',townOf(payer)],['Županija',payer.county],['Država',ctry(payer.ctry)],['Model i poziv na broj zaduženja',t.debtRef],['Stvarni platitelj',partyTxt(t.ultPayer)]])});
  secs.push({k:'payee',title:'Primatelj',hint:payee.name,body:kvSec([['IBAN/račun',payee.iban],['Naziv',payee.name],['Adresa',addrOf(payee)],['Grad',townOf(payee)],['Država',ctry(payee.ctry)],['SWIFT/BIC',t.bic||bk.bic],['Banka primatelja',t.bank||bk.name],['Model i poziv na broj odobrenja',t.ref],['Stvarni primatelj',partyTxt(t.ultPayee)]])});
  const cover=out?money(r2(-t.amt+(t.fee||0))):null,cv=t.conv;
  // Executed currency conversion: sold and bought amounts, applied rates, EUR equivalent and the rate list
  if(cv)secs.push({k:'amount',title:'Iznos i tečaj',hint:`${fmtCcy(cv.sold,cv.from)} → ${fmtCcy(cv.bought,cv.to)}`,body:kvSec([['Prodano',fmtCcy(cv.sold,cv.from)],['Kupljeno',fmtCcy(cv.bought,cv.to)],
    ['Primijenjeni tečaj',(cv.rates||[]).map(esc).join('<br>')],['Protuvrijednost',money(cv.eur)],['Naknada',money(0)],['Tečajna lista',cv.list]])});
  else secs.push({k:'amount',title:'Iznos i pokriće',hint:cover?'pokriće '+cover:money(Math.abs(t.amt)),body:kvSec([['Iznos naloga',money(Math.abs(t.amt))]].concat(fx?[['Originalni iznos i valuta',t.orig.replace('+','')]]:[],[['Tečaj',t.fx],['Naknada',t.fee!=null?money(t.fee):null],['Pokriće naloga',cover]]))
    +(t.st!=='ok'||fx?'<p class="dnote">Navedeni iznos pokrića transakcije je procjena u trenutku zadavanja naloga. Ovisno o raspoloživom pokriću u trenutku potpisa naloga, Banka će za pokriće teretiti transakcijski račun u skladu s odredbama Općih uvjeta.</p>':'')});
  if(t.vop){
    const vi=VOP_INFO[t.vop]||['warn','help-circle',''];
    const raw=(t.iban||'').replace(/\s/g,''),known=(KNOWN.find(([,i])=>i.replace(/\s/g,'')===raw)||[])[0];
    secs.push({k:'vop',title:'Provjera primatelja (VoP)',hint:t.vop,body:`<div class="vopres ${vi[0]}"><i class="ti ti-${vi[1]}" aria-hidden="true"></i><div><b>${t.vop}</b><div>${vi[2]}</div>${t.vop==='Djelomično podudaranje'&&known?`<div>Naziv na računu: ${esc(known)}</div>`:''}</div></div><p class="dnote">Provjera primatelja (VoP) uspoređuje upisano ime primatelja s imenom vlasnika računa u banci primatelja.</p>`});
  }
  const un=entryOf(t);
  secs.push({k:'exec',title:'Izvršenje i dodatni podaci',hint:`${ST[t.st][0]} (${ST_CODE[t.st]})`,body:kvSec([
    ['Status naloga',`${ST[t.st][0]} (${ST_CODE[t.st]})`],['Broj naloga (IB)',txNo(t)],['Datum unosa',un?fmtTs(un.ts):null],
    ['Datum valute',t.st==='draft'?null:dHR(t.vd||t.d)+'.'],['Datum knjiženja',t.st==='ok'?`${dHR(t.d)}. ${t.tm}`:null],
    ['Način izvršenja',t.exec],['Kanal',channelLabel(t)||null],['Troškovna opcija',t.costOpt],['Šifra namjene',purposeTxt(t.purpose)],['Kategorija namjene',purposeTxt(t.purposeCat)]
  ].concat((t.extra||[]).map(x=>[esc(x.type),esc(x.value)]),[['Oznaka posla',null]],t.st==='rej'?[['Razlog odbijanja',t.why]]:[]))});
  const au=t.audit||[];
  secs.push({k:'audit',title:'Povijest naloga',hint:au.length?`${au.length} ${plural(au.length,'akcija','akcije','akcija')}`:'',body:au.length
    ?`<table class="audit" aria-label="Povijest naloga"><thead><tr><th scope="col">Korisnik</th><th scope="col">Akcija</th><th scope="col">Vrijeme akcije</th></tr></thead><tbody>${au.map(x=>`<tr><td>${esc(x.u)}</td><td>${x.a}${x.file?`<div class="sub" style="white-space:normal">${esc(x.file)}</div>`:''}</td><td>${fmtTs(x.ts)}</td></tr>`).join('')}</tbody></table>`
    :`<div class="sub" style="white-space:normal">${t.amt>0?'Nalog je zadao platitelj; povijest naloga nije dostupna.':t.kind==='Kartica'?'Kartična transakcija; nalog nije zadan u internetskom bankarstvu.':'Stavku je knjižila Banka; povijest naloga nije dostupna.'}</div>`});
  return secs;
}
export function renderDetail(t){
  const a=acc(t.acc),dt=new Intl.DateTimeFormat('hr-HR',{dateStyle:'long'});
  const vi=t.vop&&VOP_INFO[t.vop];
  const secs=detailSections(t);
  $('#aside').innerHTML=`<div class="card panel">
    <h3 class="dhead"><span>Detalji transakcije</span><button class="ghost" id="closeD" aria-label="Zatvori detalje"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="detail-amt" style="color:${t.amt>0&&t.st==='ok'?'var(--ok)':'inherit'}">${eur(t.amt)}</div>${t.orig?`<div class="sub">${t.orig}</div>`:''}
    <div class="dbadges"><span class="badge ${ST[t.st][1]}">${ST[t.st][0]}</span><span class="badge b-neu">${t.kind}</span>${t.vop?`<span class="badge ${vopCls(t.vop)} vopchip" title="Provjera primatelja (VoP)"><i class="ti ti-${vi?vi[1]:'help-circle'}" aria-hidden="true"></i>VoP: ${t.vop}</span>`:''}</div>
    ${t.why?`<div class="banner" style="background:var(--danger-bg);color:var(--danger);margin:12px 0 0"><i class="ti ti-alert-triangle" aria-hidden="true"></i>${t.why}</div>`:''}
    <dl class="kv">
      <dt>Referencija</dt><dd>${txNo(t)}</dd>
      <dt>Opis</dt><dd>${esc(t.desc||t.t)}${t.sub?'<br><span class="sub">'+t.sub+'</span>':''}</dd>
      <dt>${t.amt>0?'Platitelj':'Primatelj'}</dt><dd>${esc(t.cp)}${t.iban?'<br><span class="sub">'+t.iban+'</span>':''}</dd>
      ${t.st==='sched'?`<dt>Datum izvršenja</dt><dd>${dt.format(fromIso(t.d))}</dd>`:`<dt>Datum knjiženja</dt><dd>${t.st==='ok'?dt.format(fromIso(t.d))+', '+t.tm:'—'}</dd><dt>Datum valute</dt><dd>${t.st==='draft'?'—':dt.format(fromIso(t.vd||t.d))}</dd>`}
      <dt>Račun</dt><dd>${a.name}<br><span class="sub">${a.iban}</span></dd>
      ${t.balAfter!=null?`<dt>Stanje nakon</dt><dd>${money(t.balAfter)}</dd>`:''}
    </dl>
    <div class="dactions">
      ${t.st==='draft'?`<button class="btn primary" data-sign="${t.id}"><i class="ti ti-signature" aria-hidden="true"></i>Potpiši</button>`:''}
      ${canReuse(t)?`<button class="btn" data-reuse="${t.id}"><i class="ti ti-copy" aria-hidden="true"></i>Novi iz postojećeg</button>`:''}
      <button class="btn" data-pdf="${t.id}"><i class="ti ti-file-type-pdf" aria-hidden="true"></i>Potvrda</button>
      <button class="btn" data-a11ydoc="${t.id}"><i class="ti ti-accessible" aria-hidden="true"></i>Pristupačni prikaz</button>
      <button class="btn btn-report" data-toast="Prijava problema (demo)" aria-label="Prijavi problem" title="Prijavi problem"><i class="ti ti-message-report" aria-hidden="true"></i><span class="lbl-r">Prijavi</span></button>
    </div>
    <div class="dsec-head"><span class="sub">Svi podaci naloga</span><button type="button" class="linkbtn" id="secAll"></button></div>
    <div class="dsecs">${secs.map(s=>`<details class="dsec" data-sec="${s.k}"${openSecs.has(s.k)?' open':''}><summary><span>${s.title}</span>${s.hint?`<span class="hint">${esc(s.hint)}</span>`:''}<i class="ti ti-chevron-down" aria-hidden="true"></i></summary><div class="dsec-body">${s.body}</div></details>`).join('')}</div>
  </div>`;
  $('#aside').classList.add('open','detail');
  if(lastDetail!==t.id){$('#aside').scrollTop=0;lastDetail=t.id;}
  syncSecAll();fitSticky();syncDrawer();
}
export let lastDetail=null;
// Drawer (up to 1280 px, panel not pinned): backdrop, page scroll locked
export const drawerMq=matchMedia('(max-width:1280px)');
export const drawerMode=()=>drawerMq.matches&&document.body.dataset.aside!=='pin';
export function syncDrawer(){
  const on=drawerMode()&&$('#aside').classList.contains('open');
  document.documentElement.classList.toggle('drawer-lock',on);
  $('#asideBack').hidden=!on;
}
drawerMq.addEventListener('change',syncDrawer);
export function closeDetail(){
  const id=state.sel;select(null);
  const r=id&&document.querySelector(`.trow[data-id="${id}"]`);if(r)r.focus({preventScroll:true});
}
export function syncSecAll(){
  const b=$('#secAll');if(!b)return;
  const ds=[...document.querySelectorAll('#aside details.dsec')],all=ds.length&&ds.every(d=>d.open);
  b.textContent=all?'Sažmi sve':'Proširi sve';b.setAttribute('aria-expanded',!!all);
}
// Sticky without its own scroll: if the panel is taller than the window, it sticks by its bottom edge
export function fitSticky(){
  const a=$('#aside');a.style.top='';
  if(!a.classList.contains('detail')||getComputedStyle(a).position!=='sticky')return;
  const h=a.offsetHeight,room=innerHeight-16;
  if(h+76>room)a.style.top=Math.min(76,room-h)+'px';
}
$('#aside').addEventListener('toggle',e=>{
  const d=e.target;if(!d.matches||!d.matches('details.dsec'))return;
  d.open?openSecs.add(d.dataset.sec):openSecs.delete(d.dataset.sec);
  saveSecs();syncSecAll();fitSticky();
},true);
window.addEventListener('resize',fitSticky);
export function toggleAllSecs(){
  const ds=[...document.querySelectorAll('#aside details.dsec')],open=!ds.every(d=>d.open);
  openSecs=new Set(open?DSEC_KEYS:[]);saveSecs();
  ds.forEach(d=>d.open=open);
}
export function select(id){
  const had=document.activeElement&&document.activeElement.classList.contains('trow');
  state.sel=id;
  const t=TX.find(x=>x.id===id);
  if(t)renderDetail(t);else{renderAsideDefault();$('#aside').classList.remove('open');lastDetail=null;}
  syncDrawer();
  renderList();
  if(had&&id){const r=document.querySelector(`.trow[data-id="${id}"]`);if(r)r.focus({preventScroll:true});}
  // Pregled naloga uses the same panel (marks the selected row)
  document.dispatchEvent(new Event('selchange'));
}
