/* Predlošci: list, read-only summary, duplicating, deleting and using payment templates (store.js; see nalog.js).
   Route #/predlosci on index.html; new and edited templates (#/predlosci/novi, #/predlosci/<id>) use the Novo plaćanje form.
   Layout as Računi i promet: main column and a right column for the summary (drawer below 1280 px). */
import {CATEGORY_CODES,PURPOSE_CODES,SEPA_CC,TPL_MAX,parseAmt,tplAll} from '../core/nalog.js';
import {acc,deleteTemplate,loadN,putTemplate,state,subscribe} from '../core/store.js';
import {$,money,nf} from '../core/util.js';
import {ctryName,dHR} from '../lib/docs.js';
import {curView} from '../router.js';
import {esc,registerModal,trackOpen} from '../ui/common.js';
const tv={sel:null,q:'',menuId:null,menuBtn:null};
const editHref=id=>`#/predlosci/${encodeURIComponent(id)}`;
const useHref=id=>`#/novo-placanje?predlozak=${encodeURIComponent(id)}`;
const NEW_HREF='#/predlosci/novi';
const fmtUsed=s=>s?`${dHR(s.slice(0,10))}. ${s.slice(11)}`:'';
// Template default amount ("123,55" in the template currency) or empty
function amtTxt(f){const n=parseAmt(f.amt||'');if(!(n>0))return '';return (f.cur||'EUR')==='EUR'?money(n):`${nf.format(n)} ${f.cur}`;}
const atLimit=()=>tplAll().length>=TPL_MAX;

/* ---- Popis ---- */
// Templates of the current subject (and those without a payer account)
const mine=()=>tplAll().filter(t=>{const a=acc(t.acc);return !a||a.owner===state.subj;});
function renderHead(){
  const lim=atLimit();
  $('#tpNew').disabled=lim;
  $('#tpLimit').textContent=lim?`Dosegnut je najveći broj predložaka (${TPL_MAX}). Obrišite neki od postojećih.`:'';
}
function renderList(){
  const all=mine(),q=tv.q.toLowerCase().replace(/\s/g,'');
  const l=q?all.filter(t=>(t.name+(t.f.name||'')+(t.f.iban||'')+(t.f.desc||'')).toLowerCase().replace(/\s/g,'').includes(q)):all;
  renderHead();
  $('#tpSum').textContent=`${tplAll().length} od najviše ${TPL_MAX}`;
  if(!all.length){$('#tpList').innerHTML=`<div class="stmt-empty tp-empty"><p>Predložak sprema primatelja i sve podatke naloga, pa sljedeće plaćanje istom primatelju zadajete u nekoliko klikova. Predložak spremate ovdje ili u Novo plaćanje uključivanjem „Spremi kao predložak”.</p><button type="button" class="btn primary" data-new${atLimit()?' disabled':''}><i class="ti ti-plus" aria-hidden="true"></i>Novi predložak</button></div>`;return;}
  if(!l.length){$('#tpList').innerHTML='<div class="stmt-empty">Nijedan predložak ne odgovara pretrazi.</div>';return;}
  $('#tpList').innerHTML=`<table class="stmt-table tp-table" aria-label="Predlošci"><thead><tr><th scope="col">Naziv</th><th scope="col">Primatelj</th><th scope="col" class="c-desc">Opis</th><th scope="col" class="r c-amt">Zadani iznos</th><th scope="col" class="c-acc">Račun platitelja</th><th scope="col" class="c-used">Zadnja upotreba</th><th scope="col" class="c-act"><span class="vh">Akcije</span></th></tr></thead><tbody>${l.map(t=>{
    const a=acc(t.acc),on=String(tv.sel)===String(t.id);
    return `<tr class="st-row${on?' selected':''}" data-id="${t.id}" tabindex="0" aria-label="Predložak ${esc(t.name)}"${on?' aria-current="true"':''}>
      <td><b>${esc(t.name)}</b></td>
      <td class="tp-wrap">${esc(t.f.name||'')}${t.f.iban?`<div class="sub">${esc(t.f.iban)}</div>`:''}</td>
      <td class="c-desc tp-wrap">${esc(t.f.desc||'')}</td>
      <td class="r c-amt">${amtTxt(t.f)}</td>
      <td class="c-acc">${a?esc(a.name):''}</td>
      <td class="c-used">${t.lastUsed?fmtUsed(t.lastUsed):'<span class="muted">nikad</span>'}</td>
      <td class="c-act"><span class="tp-acts"><a class="btn" href="${useHref(t.id)}" aria-label="Koristi predložak ${esc(t.name)} u plaćanju"><i class="ti ti-send" aria-hidden="true"></i><span>Koristi</span></a><button type="button" class="ghost" data-menu="${t.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Više akcija: ${esc(t.name)}"><i class="ti ti-dots" aria-hidden="true"></i></button></span></td>
    </tr>`;}).join('')}</tbody></table>`;
}

/* ---- Right column: hint or template summary (read-only) ---- */
const ptDrawerMq=matchMedia('(max-width:1280px)');
function ptSyncDrawer(){
  const on=ptDrawerMq.matches&&$('#tpAside').classList.contains('open');
  document.documentElement.classList.toggle('drawer-lock',on);
  $('#tpAsideBack').hidden=!on;
}
ptDrawerMq.addEventListener('change',()=>{if(!ptDrawerMq.matches)$('#tpAside').classList.remove('open');ptSyncDrawer();});
// Group of summary rows; empty fields are not shown and a group without fields is left out
function group(title,rows){
  const r=rows.filter(([,v])=>v!==undefined&&v!==null&&v!=='');
  return r.length?`<div class="tp-grp"><h4>${title}</h4><dl class="kv kv-sec">${r.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`:'';
}
const refTxt=(m,r)=>m&&m!=='HR99'?esc(`${m} ${r||''}`.trim()):'';
const purpTxt=(c,map)=>c?esc(`${c}${map[c]?' · '+map[c]:''}`):'';
function summaryHTML(t){
  const f=t.f,a=acc(t.acc),party=(n,i)=>esc([n,i].filter(Boolean).join(' · '));
  const sepa=SEPA_CC.has(((f.iban||'').replace(/\s/g,'').slice(0,2))||f.ctry)&&(f.cur||'EUR')==='EUR';
  return `<div class="card panel">
    <h3 class="dhead"><span>${esc(t.name)}</span><button type="button" class="ghost" id="tpClose" aria-label="Zatvori sažetak predloška"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    ${group('Platitelj',[['Račun',a?`${esc(a.name)}<br><span class="sub">${a.iban}</span>`:''],['Model i poziv na broj zaduženja',refTxt(f.dmodel,f.dref)]])}
    ${group('Primatelj',[['Naziv',esc(f.name)],['IBAN/račun',esc(f.iban)],['Ulica',esc(f.street||f.addr)],['Kućni broj',esc(f.bno)],['Grad',esc(f.city)],['Država',f.ctry?esc(`${ctryName(f.ctry)} (${f.ctry})`):''],['SWIFT/BIC',esc(f.bic)],['Banka primatelja',esc(f.bank)],['Model i poziv na broj odobrenja',refTxt(f.cmodel,f.cref)]])}
    ${group('Iznos i opis',[['Zadani iznos',amtTxt(f)],['Valuta',amtTxt(f)?'':esc(f.cur&&f.cur!=='EUR'?f.cur:'')],['Opis plaćanja',esc(f.desc)]])}
    ${group('Dodatne opcije',[['Stvarni platitelj',party(f.upname,f.upid)],['Stvarni primatelj',party(f.uename,f.ueid)],['Troškovna opcija',!sepa&&f.cost?esc(f.cost):''],['Šifra namjene',purpTxt(f.purp,PURPOSE_CODES)],['Kategorija namjene',purpTxt(f.cat,CATEGORY_CODES)]])}
    ${group('Dodatni podaci naloga',(f.extra||[]).map(x=>[esc(x.type),esc(x.value)]))}
    ${group('Upotreba',[['Broj upotreba',String(t.uses||0)],['Zadnja upotreba',t.lastUsed?fmtUsed(t.lastUsed):'nikad']])}
    <div class="dactions pv-acts"><a class="btn primary" href="${useHref(t.id)}"><i class="ti ti-send" aria-hidden="true"></i>Koristi</a><a class="btn" href="${editHref(t.id)}"><i class="ti ti-pencil" aria-hidden="true"></i>Uredi</a><button type="button" class="btn" data-del="${t.id}"><i class="ti ti-trash" aria-hidden="true"></i>Obriši</button></div>
  </div>`;
}
function renderAside(){
  const as=$('#tpAside'),t=tv.sel?tplAll().find(x=>String(x.id)===String(tv.sel)):null;
  if(!t){
    tv.sel=null;as.classList.remove('detail','open');
    as.innerHTML=`<div class="card panel"><h3>Sažetak predloška</h3><div class="sub" style="white-space:normal">Odaberite predložak u popisu za pregled svih podataka. Iznos predloška je zadani iznos i može se promijeniti pri plaćanju.</div></div>`;
  }else{as.innerHTML=summaryHTML(t);as.classList.add('detail');}
  ptSyncDrawer();
}
function openSummary(id,focusPanel){
  tv.sel=id;renderList();renderAside();
  if(ptDrawerMq.matches){$('#tpAside').classList.add('open');ptSyncDrawer();if(focusPanel)$('#tpClose').focus();}
  else{const r=document.querySelector(`.st-row[data-id="${id}"]`);if(r)r.focus({preventScroll:true});}
}
function closeSummary(){
  const id=tv.sel;tv.sel=null;$('#tpAside').classList.remove('open');renderList();renderAside();
  const r=id&&document.querySelector(`.st-row[data-id="${id}"]`);if(r)r.focus({preventScroll:true});
}

/* ---- Duplicating and deleting ---- */
function dupTpl(id){
  const t=tplAll().find(x=>String(x.id)===String(id));if(!t||atLimit())return;
  const names=new Set(tplAll().map(x=>x.name.toLowerCase()));
  let name=`${t.name} (kopija)`,i=2;
  while(names.has(name.toLowerCase()))name=`${t.name} (kopija ${i++})`;
  const copy={id:Date.now(),name:name.slice(0,40),acc:t.acc,f:JSON.parse(JSON.stringify(t.f)),uses:0,lastUsed:null};
  putTemplate(copy,TPL_MAX);
  openSummary(copy.id,true);
}
let confCb=null,confBack=null;
function confirmDlg(title,txt,yes,cb){
  confCb=cb;confBack=document.activeElement;
  $('#confTitle').textContent=title;$('#confTxt').textContent=txt;$('#confYes').textContent=yes;
  $('#confDlg').classList.add('open');trackOpen('confDlg');setTimeout(()=>$('#confNo').focus(),0);
}
function confClose(ok){
  $('#confDlg').classList.remove('open');const cb=confCb;confCb=null;
  if(ok&&cb)cb();else if(confBack&&confBack.focus)confBack.focus();
}
$('#confNo').addEventListener('click',()=>confClose(false));
$('#confYes').addEventListener('click',()=>confClose(true));
registerModal('confDlg',{close:()=>confClose(false)});
function delTpl(id){
  const t=tplAll().find(x=>String(x.id)===String(id));if(!t)return;
  confirmDlg(`Obrisati predložak „${t.name}”?`,'Predložak će biti trajno obrisan.','Obriši',()=>{
    deleteTemplate(id);
    if(String(tv.sel)===String(id)){tv.sel=null;$('#tpAside').classList.remove('open');}
    renderList();renderAside();$('#tpNew').disabled?$('#tpQ').focus():$('#tpNew').focus();
  });
}

/* ---- Row menu ⋯ ---- */
function openRowMenu(btn){
  closeRowMenu();
  const m=$('#tpRowMenu'),r=btn.getBoundingClientRect();
  tv.menuId=btn.dataset.menu;tv.menuBtn=btn;btn.setAttribute('aria-expanded','true');
  m.querySelector('[data-m="dup"]').disabled=atLimit();
  m.querySelector('[data-m="dup"]').title=atLimit()?`Dosegnut je najveći broj predložaka (${TPL_MAX}).`:'';
  m.classList.add('open');
  m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+'px';m.style.left=Math.max(8,r.right-m.offsetWidth)+'px';
  m.querySelector('button:not([disabled])').focus();
}
function closeRowMenu(){$('#tpRowMenu').classList.remove('open');if(tv.menuBtn)tv.menuBtn.setAttribute('aria-expanded','false');}
$('#tpRowMenu').addEventListener('click',e=>{
  const b=e.target.closest('[data-m]');if(!b||b.disabled)return;
  const id=tv.menuId,btn=tv.menuBtn;closeRowMenu();
  if(b.dataset.m==='edit')location.href=editHref(id);
  else if(b.dataset.m==='dup')dupTpl(id);
  else{if(btn)btn.focus();delTpl(id);}
});
$('#tpRowMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();const b=tv.menuBtn;closeRowMenu();if(b)b.focus();return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();
  const bs=[...$('#tpRowMenu').querySelectorAll('button:not([disabled])')],i=bs.indexOf(document.activeElement);
  bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
addEventListener('scroll',closeRowMenu,true);
addEventListener('resize',closeRowMenu);

/* ---- Events ---- */
const goNew=()=>{if(!atLimit())location.href=NEW_HREF;};
$('#tpNew').addEventListener('click',goNew);
let qT;$('#tpQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{tv.q=e.target.value;renderList();},150);});
$('#tpList').addEventListener('click',e=>{
  if(e.target.closest('[data-new]'))return goNew();
  const mb=e.target.closest('[data-menu]');if(mb){e.stopPropagation();$('#tpRowMenu').classList.contains('open')&&tv.menuBtn===mb?closeRowMenu():openRowMenu(mb);return;}
  if(e.target.closest('a'))return;
  const row=e.target.closest('.st-row');if(row)openSummary(row.dataset.id,true);
});
$('#tpList').addEventListener('keydown',e=>{
  const row=e.target.closest('.st-row');if(!row||e.target!==row)return;
  if(e.key==='Enter'){e.preventDefault();openSummary(row.dataset.id,true);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();const rs=[...document.querySelectorAll('.st-row')],n=rs[rs.indexOf(row)+(e.key==='ArrowDown'?1:-1)];
    if(n){n.focus();if(tv.sel)openSummary(n.dataset.id,false);}
  }
});
$('#tpAside').addEventListener('click',e=>{
  if(e.target.closest('#tpClose'))return closeSummary();
  const del=e.target.closest('[data-del]');if(del)delTpl(del.dataset.del);
});
$('#tpAsideBack').addEventListener('click',closeSummary);
document.addEventListener('click',e=>{if(curView==='tplList'&&!e.target.closest('#tpRowMenu')&&!e.target.closest('[data-menu]'))closeRowMenu();});
document.addEventListener('keydown',e=>{if(curView==='tplList'&&e.key==='Escape'&&tv.sel&&!$('#tpRowMenu').classList.contains('open'))closeSummary();});
document.addEventListener('subjectchange',e=>{state.subj=e.detail;state.n=loadN(state.subj);tv.sel=null;$('#tpAside').classList.remove('open');renderList();renderAside();});
subscribe(ev=>{if(curView==='tplList'&&(ev.type==='external'||ev.type==='templates')){renderList();renderAside();}});
// Route #/predlosci (called by router.js)
export function showTplList(){renderList();renderAside();}
