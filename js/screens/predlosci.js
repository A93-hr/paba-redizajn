/* Predlošci: list, read-only summary, duplicating, deleting and using payment templates (store.js; see nalog.js).
   Route #/predlosci on index.html; new and edited templates (#/predlosci/novi, #/predlosci/<id>) use the Novo plaćanje form.
   Layout as Računi i promet: main column and a right column for the summary (drawer below 1280 px). */
import {CATEGORY_CODES,PURPOSE_CODES,SEPA_CC,TPL_MAX,parseAmt,tplAll,xLabel} from '../core/nalog.js';
import {acc,deleteTemplate,loadN,putTemplate,state,subscribe} from '../core/store.js';
import {$,money,nf} from '../core/util.js';
import {ctryName,dHR} from '../lib/docs.js';
import {curView} from '../router.js';
import {sideDrawer} from '../ui/ladica.js';
import {rowMenu} from '../ui/rowmenu.js';
import {esc,registerModal,trackOpen} from '../ui/common.js';
import {t} from '../core/i18n.js';
const tv={sel:null,q:''};
const editHref=id=>`#/predlosci/${encodeURIComponent(id)}`;
const useHref=id=>`#/novo-placanje?predlozak=${encodeURIComponent(id)}`;
const NEW_HREF='#/predlosci/novi';
const fmtUsed=s=>s?`${dHR(s.slice(0,10))}. ${s.slice(11)}`:'';
// Template default amount ("123,55" in the template currency) or empty
function amtTxt(f){const n=parseAmt(f.amt||'');if(!(n>0))return '';return (f.cur||'EUR')==='EUR'?money(n):`${nf.format(n)} ${f.cur}`;}
const atLimit=()=>tplAll().length>=TPL_MAX;

/* ---- Popis ---- */
// Templates of the current subject (and those without a payer account)
const mine=()=>tplAll().filter(tpl=>{const a=acc(tpl.acc);return !a||a.owner===state.subj;});
function renderHead(){
  const lim=atLimit();
  $('#tpNew').disabled=lim;
  $('#tpLimit').textContent=lim?t('tplList.limit',{max:TPL_MAX}):'';
}
function renderList(){
  const all=mine(),q=tv.q.toLowerCase().replace(/\s/g,'');
  const l=q?all.filter(tpl=>(tpl.name+(tpl.f.name||'')+(tpl.f.iban||'')+(tpl.f.desc||'')).toLowerCase().replace(/\s/g,'').includes(q)):all;
  renderHead();
  $('#tpSum').textContent=t('tplList.sum',{n:tplAll().length,max:TPL_MAX});
  if(!all.length){$('#tpList').innerHTML=`<div class="stmt-empty tp-empty"><p>${t('tplList.emptyIntro')}</p><button type="button" class="btn primary" data-new${atLimit()?' disabled':''}><i class="ti ti-plus" aria-hidden="true"></i>${t('tplForm.newTpl')}</button></div>`;return;}
  if(!l.length){$('#tpList').innerHTML=`<div class="stmt-empty">${t('tplList.noMatch')}</div>`;return;}
  $('#tpList').innerHTML=`<table class="stmt-table tp-table" aria-label="${t('tplList.table')}"><thead><tr><th scope="col">${t('tplList.thName')}</th><th scope="col">${t('tplForm.payee')}</th><th scope="col" class="c-desc">${t('common.description')}</th><th scope="col" class="r c-amt">${t('tplForm.defAmt')}</th><th scope="col" class="c-acc">${t('tplForm.payerAcc')}</th><th scope="col" class="c-used">${t('tplForm.lastUsed')}</th><th scope="col" class="c-act"><span class="vh">${t('tplList.thActions')}</span></th></tr></thead><tbody>${l.map(tpl=>{
    const a=acc(tpl.acc),on=String(tv.sel)===String(tpl.id);
    return `<tr class="st-row${on?' selected':''}" data-id="${tpl.id}" tabindex="0" aria-label="${t('tplList.rowAria',{name:esc(tpl.name)})}"${on?' aria-current="true"':''}>
      <td><b>${esc(tpl.name)}</b></td>
      <td class="tp-wrap">${esc(tpl.f.name||'')}${tpl.f.iban?`<div class="sub">${esc(tpl.f.iban)}</div>`:''}</td>
      <td class="c-desc tp-wrap">${esc(tpl.f.desc||'')}</td>
      <td class="r c-amt">${amtTxt(tpl.f)}</td>
      <td class="c-acc">${a?esc(a.name):''}</td>
      <td class="c-used">${tpl.lastUsed?fmtUsed(tpl.lastUsed):`<span class="muted">${t('tplForm.never')}</span>`}</td>
      <td class="c-act"><span class="tp-acts"><a class="btn" href="${useHref(tpl.id)}" aria-label="${t('tplList.useAria',{name:esc(tpl.name)})}"><i class="ti ti-send" aria-hidden="true"></i><span>${t('tplList.use')}</span></a><button type="button" class="ghost" data-menu="${tpl.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${t('tplList.moreAria',{name:esc(tpl.name)})}"><i class="ti ti-dots" aria-hidden="true"></i></button></span></td>
    </tr>`;}).join('')}</tbody></table>`;
}

/* ---- Right column: hint or template summary (read-only) ---- */
const drawer=sideDrawer($('#tpAside'),$('#tpAsideBack'));
// Group of summary rows; empty fields are not shown and a group without fields is left out
function group(title,rows){
  const r=rows.filter(([,v])=>v!==undefined&&v!==null&&v!=='');
  return r.length?`<div class="tp-grp"><h4>${title}</h4><dl class="kv kv-sec">${r.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl></div>`:'';
}
const refTxt=(m,r)=>m&&m!=='HR99'?esc(`${m} ${r||''}`.trim()):'';
const purpTxt=(c,map)=>c?esc(`${c}${map[c]?' · '+map[c]:''}`):'';
function summaryHTML(tpl){
  const f=tpl.f,a=acc(tpl.acc),party=(n,i)=>esc([n,i].filter(Boolean).join(' · '));
  const sepa=SEPA_CC.has(((f.iban||'').replace(/\s/g,'').slice(0,2))||f.ctry)&&(f.cur||'EUR')==='EUR';
  return `<div class="card panel">
    <h3 class="dhead"><span>${esc(tpl.name)}</span><button type="button" class="ghost" id="tpClose" aria-label="${t('tplList.closeAria')}"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    ${group(t('tplList.gPayer'),[[t('common.account'),a?`${esc(a.name)}<br><span class="sub">${a.iban}</span>`:''],[t('tplList.debitRef'),refTxt(f.dmodel,f.dref)]])}
    ${group(t('tplForm.payee'),[[t('tplList.name'),esc(f.name)],[t('tplList.ibanAcc'),esc(f.iban)],[t('tplList.street'),esc(f.street||f.addr)],[t('tplList.bno'),esc(f.bno)],[t('tplList.city'),esc(f.city)],[t('tplList.country'),f.ctry?esc(`${ctryName(f.ctry)} (${f.ctry})`):''],['SWIFT/BIC',esc(f.bic)],[t('tplList.bank'),esc(f.bank)],[t('tplList.creditRef'),refTxt(f.cmodel,f.cref)]])}
    ${group(t('tplList.gAmount'),[[t('tplForm.defAmt'),amtTxt(f)],[t('common.currency'),amtTxt(f)?'':esc(f.cur&&f.cur!=='EUR'?f.cur:'')],[t('tplList.payDesc'),esc(f.desc)]])}
    ${group(t('tplList.gMore'),[[t('tplList.ultPayer'),party(f.upname,f.upid)],[t('tplList.ultPayee'),party(f.uename,f.ueid)],[t('tplList.costOpt'),!sepa&&f.cost?esc(f.cost):''],[t('tplList.purpose'),purpTxt(f.purp,PURPOSE_CODES)],[t('tplList.purposeCat'),purpTxt(f.cat,CATEGORY_CODES)]])}
    ${group(t('tplList.gExtra'),(f.extra||[]).map(x=>[esc(xLabel(x.type)),esc(x.value)]))}
    ${group(t('tplList.gUsage'),[[t('tplForm.uses'),String(tpl.uses||0)],[t('tplForm.lastUsed'),tpl.lastUsed?fmtUsed(tpl.lastUsed):t('tplForm.never')]])}
    <div class="dactions pv-acts"><a class="btn primary" href="${useHref(tpl.id)}"><i class="ti ti-send" aria-hidden="true"></i>${t('tplList.use')}</a><a class="btn" href="${editHref(tpl.id)}"><i class="ti ti-pencil" aria-hidden="true"></i>${t('common.edit')}</a><button type="button" class="btn" data-del="${tpl.id}"><i class="ti ti-trash" aria-hidden="true"></i>${t('common.delete')}</button></div>
  </div>`;
}
function renderAside(){
  const as=$('#tpAside'),tpl=tv.sel?tplAll().find(x=>String(x.id)===String(tv.sel)):null;
  if(!tpl){
    tv.sel=null;as.classList.remove('detail','open');
    as.innerHTML=`<div class="card panel"><h3>${t('tplList.asideTitle')}</h3><div class="sub" style="white-space:normal">${t('tplList.asideHint')}</div></div>`;
  }else{as.innerHTML=summaryHTML(tpl);as.classList.add('detail');}
  drawer.sync();
}
function openSummary(id,focusPanel){
  tv.sel=id;renderList();renderAside();
  if(drawer.active){$('#tpAside').classList.add('open');drawer.sync();if(focusPanel)$('#tpClose').focus();}
  else{const r=document.querySelector(`.st-row[data-id="${id}"]`);if(r)r.focus({preventScroll:true});}
}
function closeSummary(){
  const id=tv.sel;tv.sel=null;$('#tpAside').classList.remove('open');renderList();renderAside();
  const r=id&&document.querySelector(`.st-row[data-id="${id}"]`);if(r)r.focus({preventScroll:true});
}

/* ---- Duplicating and deleting ---- */
function dupTpl(id){
  const tpl=tplAll().find(x=>String(x.id)===String(id));if(!tpl||atLimit())return;
  const names=new Set(tplAll().map(x=>x.name.toLowerCase()));
  let name=t('tplList.copy',{name:tpl.name}),i=2;
  while(names.has(name.toLowerCase()))name=t('tplList.copyN',{name:tpl.name,i:i++});
  const copy={id:Date.now(),name:name.slice(0,40),acc:tpl.acc,f:JSON.parse(JSON.stringify(tpl.f)),uses:0,lastUsed:null};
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
  const tpl=tplAll().find(x=>String(x.id)===String(id));if(!tpl)return;
  confirmDlg(t('tplForm.delTitle',{name:tpl.name}),t('tplList.delTxt'),t('common.delete'),()=>{
    deleteTemplate(id);
    if(String(tv.sel)===String(id)){tv.sel=null;$('#tpAside').classList.remove('open');}
    renderList();renderAside();$('#tpNew').disabled?$('#tpQ').focus():$('#tpNew').focus();
  });
}

/* ---- Row menu ⋯ ---- */
const menu=rowMenu($('#tpRowMenu'),{isActive:()=>curView==='tplList',
  prepare:(id,m)=>{const d=m.querySelector('[data-m="dup"]');d.disabled=atLimit();d.title=atLimit()?t('tplList.limitShort',{max:TPL_MAX}):'';},
  onAct:(a,id)=>{if(a==='edit')location.href=editHref(id);else if(a==='dup')dupTpl(id);else delTpl(id);}});

/* ---- Events ---- */
const goNew=()=>{if(!atLimit())location.href=NEW_HREF;};
$('#tpNew').addEventListener('click',goNew);
let qT;$('#tpQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{tv.q=e.target.value;renderList();},150);});
$('#tpList').addEventListener('click',e=>{
  if(e.target.closest('[data-new]'))return goNew();
  const mb=e.target.closest('[data-menu]');if(mb){e.stopPropagation();menu.toggle(mb,mb.dataset.menu);return;}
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
document.addEventListener('keydown',e=>{if(curView==='tplList'&&e.key==='Escape'&&tv.sel&&!menu.isOpen())closeSummary();});
document.addEventListener('subjectchange',e=>{state.subj=e.detail;state.n=loadN(state.subj);tv.sel=null;$('#tpAside').classList.remove('open');renderList();renderAside();});
subscribe(ev=>{if(curView==='tplList'&&(ev.type==='external'||ev.type==='templates')){renderList();renderAside();}});
// Route #/predlosci (called by router.js)
export function showTplList(){renderList();renderAside();}
