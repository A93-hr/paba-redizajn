/* Administracija zahtjeva (demo, route #/administracija-zahtjeva): simulated bank interface for the request types in the store.
   Table (order, title, active, last change, ⋯ Edit/Duplicate/Delete) and a form with a live preview of the user's Novi zahtjev card.
   Types are generic: no category or icon.
   A type with sent requests cannot be deleted (deactivation is offered). Changes show on Zahtjevi immediately. */
import {deleteRequestType,getRequestTypes,getRequests,orderRequestTypes,putRequestType,subscribe} from '../core/store.js';
import {$,plural} from '../core/util.js';
import {dHR} from '../lib/docs.js';
import {curView} from '../router.js';
import {closeModal,confirmAction,esc,infoHTML,openModal,registerModal} from '../ui/common.js';
const RT_NAME_MAX=80,RT_INFO_MAX=1000;
const ra={edit:null,snap:'',menuId:null,menuBtn:null};
const fmtUpd=s=>s?`${dHR(s.slice(0,10))}. ${s.slice(11,16)}`:'';
const usedCount=id=>getRequests().filter(r=>r.type===id).length;

/* ---- Tablica vrsta ---- */
function renderList(){
  const l=getRequestTypes();
  $('#raSum').textContent=`${l.length} ${plural(l.length,'vrsta','vrste','vrsta')} · aktivnih ${l.filter(t=>t.active).length}`;
  if(!l.length){$('#raList').innerHTML='<div class="stmt-empty">Nema vrsta zahtjeva. Dodajte prvu gumbom Nova vrsta zahtjeva.</div>';return;}
  $('#raList').innerHTML=`<table class="stmt-table ra-table" aria-label="Vrste zahtjeva"><thead><tr><th scope="col">Redoslijed</th><th scope="col">Naslov</th><th scope="col">Aktivna</th><th scope="col" class="c-upd">Zadnja izmjena</th><th scope="col" class="c-act"><span class="vh">Akcije</span></th></tr></thead><tbody>${l.map((t,i)=>`<tr data-rt="${esc(t.id)}">
    <td class="ra-ord"><button type="button" class="ghost" data-up="${esc(t.id)}" aria-label="Pomakni gore: ${esc(t.title)}" ${i?'':'disabled'}><i class="ti ti-arrow-up" aria-hidden="true"></i></button><button type="button" class="ghost" data-down="${esc(t.id)}" aria-label="Pomakni dolje: ${esc(t.title)}" ${i<l.length-1?'':'disabled'}><i class="ti ti-arrow-down" aria-hidden="true"></i></button></td>
    <td class="tp-wrap"><b>${esc(t.title)}</b></td>
    <td><label class="switch ra-sw"><input type="checkbox" data-active="${esc(t.id)}" ${t.active?'checked':''} aria-label="Aktivna: ${esc(t.title)}"><span class="sw" aria-hidden="true"></span></label></td>
    <td class="c-upd">${fmtUpd(t.updated)}</td>
    <td class="c-act"><button type="button" class="ghost" data-menu="${esc(t.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="Akcije: ${esc(t.title)}"><i class="ti ti-dots" aria-hidden="true"></i></button></td>
  </tr>`).join('')}</tbody></table>`;
}
function move(id,dir){
  const ids=getRequestTypes().map(t=>t.id),i=ids.indexOf(id),j=i+dir;if(i<0||j<0||j>=ids.length)return;
  [ids[i],ids[j]]=[ids[j],ids[i]];orderRequestTypes(ids);
  renderList();const b=$(`[data-${dir<0?'up':'down'}="${CSS.escape(id)}"]`);(b&&!b.disabled?b:$(`[data-menu="${CSS.escape(id)}"]`)).focus();
}

/* ---- Type form (new or edit) with live preview ---- */
const rtData=()=>({title:$('#rtName').value.trim(),info:$('#rtInfo').value.replace(/\s+$/,''),active:$('#rtActive').checked});
const rtSnap=()=>JSON.stringify(rtData());
function rtPreview(){
  const d=rtData();
  $('#rtName_c').textContent=`${$('#rtName').value.length}/${RT_NAME_MAX}`;
  const n=$('#rtInfo').value.length;$('#rtInfo_c').textContent=`${n}/${RT_INFO_MAX}`;$('#rtInfo_c').classList.toggle('over',n>RT_INFO_MAX);
  $('#rtPrevTitle').textContent=d.title||'Naslov zahtjeva';
  $('#rtPrevInfo').innerHTML=d.info?infoHTML(d.info):'<span class="muted">Info tekst s uputom što korisnik treba navesti.</span>';
}
function openEditor(t,copy){
  ra.edit=t&&!copy?t.id:null;
  $('#rtTitle').textContent=ra.edit?'Uredi vrstu zahtjeva':'Nova vrsta zahtjeva';
  $('#rtName').value=t?(copy?`${t.title} (kopija)`.slice(0,RT_NAME_MAX):t.title):'';
  $('#rtInfo').value=t?t.info||'':'';$('#rtActive').checked=t?!!t.active:true;
  ['rtName','rtInfo'].forEach(id=>{$('#'+id).removeAttribute('aria-invalid');$('#'+id+'_e').textContent='';});$('#rtErr').textContent='';
  rtPreview();ra.snap=copy?'':rtSnap();
  openModal('rtDlg','#rtName');
}
const rtDirty=()=>rtSnap()!==ra.snap;
function rtTryClose(){if(rtDirty())confirmAction('Odbaciti izmjene?','Izmjene vrste zahtjeva nisu spremljene.','Odbaci izmjene',()=>closeModal('rtDlg'));else closeModal('rtDlg');}
registerModal('rtDlg',{close:rtTryClose,backdrop:()=>!rtDirty()});
$('#rtForm').addEventListener('input',e=>{
  if(e.target.id&&$('#'+e.target.id+'_e')){e.target.removeAttribute('aria-invalid');$('#'+e.target.id+'_e').textContent='';}
  rtPreview();
});
$('#rtCancel').addEventListener('click',rtTryClose);
$('#rtForm').addEventListener('submit',e=>{
  e.preventDefault();
  const d=rtData(),errs={};
  if(!d.title)errs.rtName='Upišite naslov vrste zahtjeva.';else if(d.title.length>RT_NAME_MAX)errs.rtName=`Najviše ${RT_NAME_MAX} znakova.`;
  else if(getRequestTypes().some(t=>t.id!==ra.edit&&t.title.toLowerCase()===d.title.toLowerCase()))errs.rtName='Vrsta s tim naslovom već postoji.';
  if(!d.info.trim())errs.rtInfo='Upišite info tekst s uputom za korisnika.';else if(d.info.length>RT_INFO_MAX)errs.rtInfo=`Najviše ${RT_INFO_MAX} znakova.`;
  ['rtName','rtInfo'].forEach(id=>{const m=errs[id]||'';$('#'+id+'_e').textContent=m;if(m)$('#'+id).setAttribute('aria-invalid','true');else $('#'+id).removeAttribute('aria-invalid');});
  const first=['rtName','rtInfo'].find(id=>errs[id]);if(first){$('#'+first).focus();return;}
  const old=ra.edit?getRequestTypes().find(t=>t.id===ra.edit):null,all=getRequestTypes();
  putRequestType(Object.assign({},old||{id:`rt-${Date.now()}`,order:all.length?Math.max(...all.map(t=>t.order))+1:1},d));
  ra.snap=rtSnap();closeModal('rtDlg');renderList();
});

/* ---- Row menu ⋯ ---- */
function openRowMenu(btn){
  closeRowMenu();
  const m=$('#raRowMenu'),r=btn.getBoundingClientRect();
  ra.menuId=btn.dataset.menu;ra.menuBtn=btn;btn.setAttribute('aria-expanded','true');
  m.classList.add('open');
  m.style.top=Math.min(r.bottom+4,innerHeight-m.offsetHeight-8)+'px';m.style.left=Math.max(8,r.right-m.offsetWidth)+'px';
  m.querySelector('button').focus();
}
function closeRowMenu(){$('#raRowMenu').classList.remove('open');if(ra.menuBtn)ra.menuBtn.setAttribute('aria-expanded','false');}
function delType(t){
  const n=usedCount(t.id);
  if(n){
    if(!t.active)return confirmAction('Vrsta se ne može obrisati',`Za vrstu „${t.title}” postoji ${n} ${plural(n,'poslan zahtjev','poslana zahtjeva','poslanih zahtjeva')}, pa se ne može obrisati. Već je neaktivna.`,'U redu',()=>{});
    return confirmAction('Vrsta se ne može obrisati',`Za vrstu „${t.title}” postoji ${n} ${plural(n,'poslan zahtjev','poslana zahtjeva','poslanih zahtjeva')}, pa se ne može obrisati. Možete je deaktivirati: korisnici je više neće vidjeti, a povijest zahtjeva ostaje.`,'Deaktiviraj',()=>{putRequestType(Object.assign({},t,{active:false}));renderList();});
  }
  confirmAction(`Obrisati vrstu „${t.title}”?`,'Vrsta zahtjeva bit će trajno obrisana.','Obriši',()=>{deleteRequestType(t.id);renderList();$('#raNew').focus();});
}
$('#raRowMenu').addEventListener('click',e=>{
  const b=e.target.closest('[data-m]');if(!b)return;
  const t=getRequestTypes().find(x=>x.id===ra.menuId),btn=ra.menuBtn;closeRowMenu();if(!t)return;
  if(btn)btn.focus();
  if(b.dataset.m==='edit')openEditor(t,false);else if(b.dataset.m==='dup')openEditor(t,true);else delType(t);
});
$('#raRowMenu').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();const b=ra.menuBtn;closeRowMenu();if(b)b.focus();return;}
  if(!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();
  const bs=[...$('#raRowMenu').querySelectorAll('button')],i=bs.indexOf(document.activeElement);bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});

/* ---- Events ---- */
$('#raNew').addEventListener('click',()=>openEditor(null,false));
$('#raList').addEventListener('click',e=>{
  const up=e.target.closest('[data-up]');if(up)return move(up.dataset.up,-1);
  const dn=e.target.closest('[data-down]');if(dn)return move(dn.dataset.down,1);
  const mb=e.target.closest('[data-menu]');if(mb){e.stopPropagation();$('#raRowMenu').classList.contains('open')&&ra.menuBtn===mb?closeRowMenu():openRowMenu(mb);}
});
$('#raList').addEventListener('change',e=>{
  const id=e.target.dataset.active;if(!id)return;
  const t=getRequestTypes().find(x=>x.id===id);if(!t)return;
  putRequestType(Object.assign({},t,{active:e.target.checked}));
  renderList();const c=$(`[data-active="${CSS.escape(id)}"]`);if(c)c.focus();
});
document.addEventListener('click',e=>{if(curView==='reqAdmin'&&!e.target.closest('#raRowMenu')&&!e.target.closest('[data-menu]'))closeRowMenu();});
addEventListener('scroll',closeRowMenu,true);
subscribe(ev=>{if(curView==='reqAdmin'&&['requestTypes','external','reset'].includes(ev.type))renderList();});

// Route render (called by router.js)
export function showReqAdmin(){renderList();}
