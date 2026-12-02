/* Light Predlošci (route #/predlosci): the templates of the current client. Search; per row Koristi (#/novo-placanje?predlozak=)
   and buttons Uredi (the Novo plaćanje form in template mode, #/predlosci/<id>), Dupliciraj and Obriši (confirmation). A row click
   opens editing (no summary panel). At most TPL_MAX templates: Novi predložak and Dupliciraj are then disabled with a note. */
import {TPL_MAX,parseAmt,tplAll} from '../core/nalog.js';
import {acc,deleteTemplate,putTemplate,state,subscribe} from '../core/store.js';
import {$,money,nf} from '../core/util.js';
import {dHR} from '../lib/docs.js';
import {curView} from '../router.js';
import {esc,registerModal,trackOpen,announce} from '../ui/common.js';
import {t} from '../core/i18n.js';
const tv={q:''};
const editHref=id=>`#/predlosci/${encodeURIComponent(id)}`;
const useHref=id=>`#/novo-placanje?predlozak=${encodeURIComponent(id)}`;
const fmtUsed=s=>s?`${dHR(s.slice(0,10))}. ${s.slice(11)}`:'';
function amtTxt(f){const n=parseAmt(f.amt||'');if(!(n>0))return '';return (f.cur||'EUR')==='EUR'?money(n):`${nf.format(n)} ${f.cur}`;}
const atLimit=()=>tplAll().length>=TPL_MAX;
const mine=()=>tplAll().filter(x=>{const a=acc(x.acc);return !a||a.owner===state.subj;});
function render(){
  if(curView!=='tplList')return;
  const all=mine(),q=tv.q.toLowerCase().replace(/\s/g,''),lim=atLimit();
  const l=q?all.filter(x=>(x.name+(x.f.name||'')+(x.f.iban||'')+(x.f.desc||'')).toLowerCase().replace(/\s/g,'').includes(q)):all;
  $('#tpNew').setAttribute('aria-disabled',String(lim));$('#tpNew').classList.toggle('l-off',lim);
  $('#tpLimit').textContent=lim?t('tplList.limit',{max:TPL_MAX}):'';
  $('#tpSum').textContent=t('tplList.sum',{n:tplAll().length,max:TPL_MAX});
  if(!all.length){$('#tpList').innerHTML=`<div class="empty"><p>${t('tplList.emptyIntro')}</p></div>`;return;}
  if(!l.length){$('#tpList').innerHTML=`<div class="empty"><p>${t('tplList.noMatch')}</p></div>`;return;}
  const H={n:t('tplList.thName'),p:t('tplForm.payee'),d:t('common.description'),a:t('common.amount'),acc:t('common.account'),u:t('lt.tpl.used')};
  $('#tpList').innerHTML=`<table class="l-table"><caption class="vh">${t('tplList.table')}</caption>
    <thead><tr><th scope="col">${H.n}</th><th scope="col">${H.p}</th><th scope="col">${H.d}</th><th scope="col" class="r">${H.a}</th><th scope="col">${H.acc}</th><th scope="col">${H.u}</th><th scope="col"><span class="vh">${t('lt.sgn.actions')}</span></th></tr></thead>
    <tbody>${l.map(x=>{const a=acc(x.acc);return `<tr data-tpl="${esc(String(x.id))}" data-open tabindex="0" aria-label="${t('tplList.rowAria',{name:esc(x.name)})}">
      <td class="l-tmain"><span>${esc(x.name)}</span></td>
      <td data-label="${H.p}">${esc(x.f.name||'')}${x.f.iban?`<span class="sub">${esc(x.f.iban)}</span>`:''}</td>
      <td data-label="${H.d}">${esc(x.f.desc||'')}</td>
      <td data-label="${H.a}" class="r">${amtTxt(x.f)}</td>
      <td data-label="${H.acc}">${a?esc(a.name):''}</td>
      <td data-label="${H.u}">${x.lastUsed?fmtUsed(x.lastUsed):`<span class="muted">${t('tplForm.never')}</span>`}</td>
      <td><span class="l-tacts"><a class="btn" href="${useHref(x.id)}" aria-label="${t('tplList.useAria',{name:esc(x.name)})}"><i class="ti ti-send" aria-hidden="true"></i><span>${t('tplList.use')}</span></a>
        <a class="ghost ia" href="${editHref(x.id)}" aria-label="${t('common.edit')}: ${esc(x.name)}" title="${t('common.edit')}"><i class="ti ti-pencil" aria-hidden="true"></i></a>
        <button type="button" class="ghost ia" data-dup="${esc(String(x.id))}" aria-label="${t('lt.tpl.dup')}: ${esc(x.name)}" title="${lim?t('tplList.limitShort',{max:TPL_MAX}):t('lt.tpl.dup')}"${lim?' disabled':''}><i class="ti ti-copy" aria-hidden="true"></i></button>
        <button type="button" class="ghost ia" data-del="${esc(String(x.id))}" aria-label="${t('common.delete')}: ${esc(x.name)}" title="${t('common.delete')}"><i class="ti ti-trash" aria-hidden="true"></i></button></span></td>
    </tr>`;}).join('')}</tbody></table>`;
}
function dupTpl(id){
  const x=tplAll().find(y=>String(y.id)===String(id));if(!x||atLimit())return;
  const names=new Set(tplAll().map(y=>y.name.toLowerCase()));
  let name=t('tplList.copy',{name:x.name}),i=2;
  while(names.has(name.toLowerCase()))name=t('tplList.copyN',{name:x.name,i:i++});
  const copy={id:Date.now(),name:name.slice(0,40),acc:x.acc,f:JSON.parse(JSON.stringify(x.f)),uses:0,lastUsed:null};
  putTemplate(copy,TPL_MAX);render();announce(t('lt.tpl.duped',{name:copy.name}));
  const r=$(`#tpList [data-tpl="${copy.id}"]`);if(r)r.focus();
}
// Confirmation before deleting (shared #confDlg)
let confCb=null,confBack=null;
function confirmDlg(title,txt,yes,cb){confCb=cb;confBack=document.activeElement;$('#confTitle').textContent=title;$('#confTxt').textContent=txt;$('#confYes').textContent=yes;$('#confDlg').classList.add('open');trackOpen('confDlg');setTimeout(()=>$('#confNo').focus(),0);}
function confClose(ok){$('#confDlg').classList.remove('open');const cb=confCb;confCb=null;if(ok&&cb)cb();else if(confBack&&confBack.focus)confBack.focus();}
$('#confNo').addEventListener('click',()=>confClose(false));
$('#confYes').addEventListener('click',()=>confClose(true));
registerModal('confDlg',{close:()=>confClose(false)});
function delTpl(id){
  const x=tplAll().find(y=>String(y.id)===String(id));if(!x)return;
  confirmDlg(t('tplForm.delTitle',{name:x.name}),t('tplList.delTxt'),t('common.delete'),()=>{deleteTemplate(id);render();$('#tpQ').focus();announce(t('lt.tpl.deleted',{name:x.name}));});
}
$('#tpNew').addEventListener('click',e=>{if(atLimit())e.preventDefault();});
let qT;$('#tpQ').addEventListener('input',e=>{clearTimeout(qT);qT=setTimeout(()=>{tv.q=e.target.value;render();},150);});
$('#tpList').addEventListener('click',e=>{
  const d=e.target.closest('[data-dup]');if(d){dupTpl(d.dataset.dup);return;}
  const x=e.target.closest('[data-del]');if(x){delTpl(x.dataset.del);return;}
  if(e.target.closest('a,button'))return;
  const r=e.target.closest('[data-tpl]');if(r)location.hash=editHref(r.dataset.tpl);
});
$('#tpList').addEventListener('keydown',e=>{
  const r=e.target.closest('[data-tpl]');if(!r||e.target!==r)return;
  if(e.key==='Enter'){e.preventDefault();location.hash=editHref(r.dataset.tpl);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const n=e.key==='ArrowDown'?r.nextElementSibling:r.previousElementSibling;if(n)n.focus();}
});
subscribe(ev=>{if(curView==='tplList'&&['templates','external','reset'].includes(ev.type))render();});
document.addEventListener('accountschange',render);
export function showTplList(){$('#tpQ').value=tv.q;render();}
