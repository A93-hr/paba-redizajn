/* Zahtjevi (route #/zahtjevi): Novi zahtjev card and the table of sent requests.
   Request types are generic (store getRequestTypes; mock admin in zahtjevi-admin.js), so the UI assumes no categories or icons.
   Type is picked from a select (more than 10 types: searchable combobox), then info text and a message (required, max 2000 characters).
   A request is sent and stored only after signing (challenge/response in #reqDlg). A sent request keeps a copy of the title and info text. */
import {addRequest,getRequestTypes,getRequests,subscribe} from '../core/store.js';
import {$,USER,nowTs,plural} from '../core/util.js';
import {dHR} from '../lib/docs.js';
import {curView} from '../router.js';
import {bindResp,checkResp,closeModal,confirmAction,esc,infoHTML,makeChallenge,norm,onModalClose,openModal,openModalId,registerModal} from '../ui/common.js';
const REQ_MAX=2000,CBX_MIN=11;
// title and info are copied when the type is chosen and stored with the request
const rq={type:null,title:'',info:'',ch:null,done:null,sel:null,list:[],opts:[],act:-1};
const reqType=id=>getRequestTypes().find(t=>t.id===id);
// Title copied at send time; older records fall back to the current type
const sentTitle=r=>r.title||(reqType(r.type)||{}).title||r.type;
const fmtTs=ts=>`${dHR(ts.slice(0,10))}. ${ts.slice(11,16)}`;

// Active types in their set order
export const activeRequestTypes=()=>getRequestTypes().filter(t=>t.active);
const useCbx=()=>rq.list.length>=CBX_MIN;
const typeCtl=()=>useCbx()?$('#reqTypeIn'):$('#reqTypeSel');
export const reqDirty=()=>!!rq.type&&!!$('#reqMsg').value.trim();

/* ---- Type selection ---- */
function renderTypes(){
  const act=activeRequestTypes();
  // A type deactivated meanwhile stays selectable while a message is typed
  if(rq.type&&!act.some(t=>t.id===rq.type)){if(reqDirty())act.push({id:rq.type,title:rq.title});else applyType(null);}
  rq.list=act;
  $('#reqNone').hidden=!!act.length;$('#reqForm').hidden=!act.length;
  const cbx=useCbx();
  $('#reqTypeSel').hidden=cbx;$('#reqCbx').hidden=!cbx;
  $('#reqTypeL').htmlFor=cbx?'reqTypeIn':'reqTypeSel';
  if(cbx){cbxClose();$('#reqTypeIn').value=rq.type?rq.title:'';}
  else{
    $('#reqTypeSel').innerHTML='<option value="">Odaberite vrstu zahtjeva</option>'+act.map(t=>`<option value="${esc(t.id)}">${esc(t.title)}</option>`).join('');
    $('#reqTypeSel').value=rq.type||'';
  }
}
function syncCtl(){if(useCbx())$('#reqTypeIn').value=rq.type?rq.title:'';else $('#reqTypeSel').value=rq.type||'';}
function clearErr(id){const el=$('#'+(id==='reqType'?(useCbx()?'reqTypeIn':'reqTypeSel'):id));el.removeAttribute('aria-invalid');$('#'+id+'_e').textContent='';}
function reqCount(){const n=$('#reqMsg').value.length;$('#reqMsg_c').textContent=`${n}/${REQ_MAX}`;$('#reqMsg_c').classList.toggle('over',n>REQ_MAX);}
function applyType(id){
  const t=id?reqType(id):null;
  rq.type=t?t.id:null;rq.title=t?t.title:'';rq.info=t?t.info:'';
  $('#reqBody').hidden=!t;$('#reqInfo').innerHTML=t?infoHTML(t.info):'';
  $('#reqMsg').value='';['reqType','reqMsg'].forEach(clearErr);reqCount();
  syncCtl();
}
// Changing the type with a typed message asks for confirmation
function selectType(id,focusMsg){
  id=id||null;
  if(id===rq.type){syncCtl();if(focusMsg&&id)$('#reqMsg').focus();return;}
  const go=()=>{applyType(id);if(focusMsg&&rq.type)$('#reqMsg').focus();};
  if(reqDirty()){syncCtl();confirmAction('Promijeniti vrstu zahtjeva?','Upisana poruka bit će izgubljena.','Promijeni vrstu',go);}
  else go();
}
// Clears the form (after sending, leaving the screen or Odustani)
export function reqReset(){applyType(null);cbxClose();}

/* ---- Searchable combobox (more than 10 types) ---- */
function cbxRender(){
  const q=norm($('#reqTypeIn').value);
  // While the field shows the chosen type's title, list all types
  rq.opts=!q||(rq.type&&$('#reqTypeIn').value===rq.title)?rq.list:rq.list.filter(t=>norm(t.title).includes(q));
  if(rq.act>=rq.opts.length)rq.act=rq.opts.length-1;
  $('#reqTypeList').innerHTML=rq.opts.length?rq.opts.map((t,i)=>`<li role="option" id="reqOpt${i}" data-i="${i}" aria-selected="${t.id===rq.type}" class="${i===rq.act?'act':''}">${esc(t.title)}</li>`).join('')
    :'<li class="cbx-empty" role="presentation">Nijedna vrsta zahtjeva ne odgovara pretrazi.</li>';
  const a=rq.act>=0?$('#reqOpt'+rq.act):null;
  if(a){$('#reqTypeIn').setAttribute('aria-activedescendant',a.id);a.scrollIntoView({block:'nearest'});}else $('#reqTypeIn').removeAttribute('aria-activedescendant');
}
function cbxOpen(){if(!$('#reqCbx').classList.contains('open')){rq.act=Math.max(0,rq.list.findIndex(t=>t.id===rq.type));$('#reqCbx').classList.add('open');$('#reqTypeIn').setAttribute('aria-expanded','true');}cbxRender();}
function cbxClose(){$('#reqCbx').classList.remove('open');$('#reqTypeIn').setAttribute('aria-expanded','false');$('#reqTypeIn').removeAttribute('aria-activedescendant');rq.act=-1;}
const cbxIsOpen=()=>$('#reqCbx').classList.contains('open');
function cbxPick(i){const t=rq.opts[i];if(!t)return;cbxClose();selectType(t.id,true);}
$('#reqTypeIn').addEventListener('input',()=>{clearErr('reqType');rq.act=0;cbxOpen();});
$('#reqTypeIn').addEventListener('click',()=>{if(cbxIsOpen())cbxClose();else cbxOpen();});
$('#reqTypeIn').addEventListener('keydown',e=>{
  const open=cbxIsOpen();
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    if(!open){cbxOpen();return;}
    if(rq.opts.length){rq.act=(rq.act+(e.key==='ArrowDown'?1:-1)+rq.opts.length)%rq.opts.length;cbxRender();}
  }else if(e.key==='Enter'){if(open){e.preventDefault();if(rq.act>=0)cbxPick(rq.act);}}
  else if(e.key==='Escape'){if(open){e.preventDefault();e.stopPropagation();cbxClose();syncCtl();}}
  else if(e.key==='Tab'&&open)cbxClose();
});
// Leaving the field without picking restores the chosen title
$('#reqTypeIn').addEventListener('blur',()=>{cbxClose();syncCtl();});
// mousedown so the pick happens before blur
$('#reqTypeList').addEventListener('mousedown',e=>{e.preventDefault();const li=e.target.closest('[data-i]');if(li)cbxPick(+li.dataset.i);});

/* ---- Form ---- */
$('#reqTypeSel').addEventListener('change',()=>{clearErr('reqType');selectType($('#reqTypeSel').value,false);});
$('#reqMsg').addEventListener('input',()=>{clearErr('reqMsg');reqCount();});
$('#reqCancel').addEventListener('click',()=>{
  if(reqDirty())confirmAction('Odbaciti zahtjev?','Upisana poruka nije poslana i bit će izgubljena.','Odbaci zahtjev',()=>{reqReset();typeCtl().focus();});
  else{reqReset();typeCtl().focus();}
});
$('#reqForm').addEventListener('submit',e=>{
  e.preventDefault();
  const err=(id,ctl,m)=>{ctl.setAttribute('aria-invalid','true');$('#'+id+'_e').textContent=m;ctl.focus();};
  if(!rq.type)return err('reqType',typeCtl(),'Odaberite vrstu zahtjeva.');
  const msg=$('#reqMsg').value.trim();
  if(!msg)return err('reqMsg',$('#reqMsg'),'Upišite poruku zahtjeva.');
  if(msg.length>REQ_MAX)return err('reqMsg',$('#reqMsg'),`Poruka može imati najviše ${REQ_MAX} znakova.`);
  rq.ch=makeChallenge();rq.done=null;
  $('#reqSignSum').innerHTML=`<b>${esc(rq.title)}</b><br>${esc(msg.slice(0,160))}${msg.length>160?'…':''}<br>Zahtjev se šalje banci nakon potpisa.`;
  $('#reqChal').textContent=rq.ch.txt;$('#reqResp').value='';$('#reqResp').removeAttribute('aria-invalid');$('#reqErr').textContent='';
  reqShow('sign');openModal('reqDlg','#reqResp');
});

/* ---- Signing and result (modal) ---- */
function reqShow(step){$('#reqSign').hidden=step!=='sign';$('#reqDone').hidden=step!=='done';}
// Backdrop click does not close the modal while signing
registerModal('reqDlg',{backdrop:()=>!!rq.done});
// After sending, focus the (now empty) type control; otherwise back to the message
onModalClose('reqDlg',()=>{
  rq.ch=null;
  if(curView!=='req')return false;
  if(rq.done){rq.done=null;typeCtl().focus();}else $('#reqMsg').focus();
  return true;
});
bindResp($('#reqResp'),$('#reqErr'));
$('#reqMock').addEventListener('click',()=>{if(rq.ch){$('#reqResp').value=rq.ch.resp;$('#reqResp').focus();}});
$('#reqBack').addEventListener('click',()=>closeModal('reqDlg'));
$('#reqSign').addEventListener('submit',e=>{
  e.preventDefault();
  if(!rq.ch||!checkResp($('#reqResp'),$('#reqErr'),rq.ch.resp))return;
  const msg=$('#reqMsg').value.trim(),entered=nowTs();
  const r=addRequest({id:Date.now(),type:rq.type,title:rq.title,info:rq.info,msg,ts:entered,status:'Poslan',audit:[{u:USER,a:'UNOS',ts:entered},{u:USER,a:'POTPIS',ts:nowTs()}]});
  rq.done=r;rq.ch=null;
  $('#reqDoneRef').textContent=`Referencija ${r.ref}`;
  $('#reqDoneSum').innerHTML=`<b>${esc(r.title)}</b><br>Poslano ${fmtTs(r.ts)}. Status: ${esc(r.status)}. Zahtjev je vidljiv u popisu poslanih zahtjeva.`;
  reqReset();
  reqShow('done');$('#reqClose').focus();
  if(curView==='req')renderList();
});
$('#reqNew').addEventListener('click',()=>closeModal('reqDlg'));
$('#reqClose').addEventListener('click',()=>closeModal('reqDlg'));

/* ---- Sent requests ---- */
function renderList(){
  const l=getRequests();
  $('#reqSum').textContent=l.length?`${l.length} ${plural(l.length,'zahtjev','zahtjeva','zahtjeva')}`:'';
  if(!l.length){$('#reqList').innerHTML='<div class="stmt-empty">Još niste poslali nijedan zahtjev.</div>';renderAside();return;}
  $('#reqList').innerHTML=`<table class="stmt-table req-table"><thead><tr><th scope="col">Datum</th><th scope="col">Vrsta</th><th scope="col" class="c-desc">Poruka</th><th scope="col">Referencija</th><th scope="col">Status</th></tr></thead><tbody>${l.map(r=>{
    const on=rq.sel===r.id,start=r.msg.replace(/\s+/g,' ').slice(0,80);
    return `<tr class="st-row${on?' selected':''}" data-req="${r.id}" tabindex="0" aria-label="${esc(sentTitle(r))}, ${r.ref}"${on?' aria-current="true"':''}>
      <td>${fmtTs(r.ts)}</td><td class="tp-wrap">${esc(sentTitle(r))}</td><td class="c-desc tp-wrap">${esc(start)}${r.msg.length>80?'…':''}</td><td class="mono">${r.ref}</td><td><span class="badge b-ok">${esc(r.status)}</span></td></tr>`;}).join('')}</tbody></table>`;
  renderAside();
}
const reqDrawerMq=matchMedia('(max-width:1280px)');
function reqSyncDrawer(){const on=reqDrawerMq.matches&&$('#reqAside').classList.contains('open');document.documentElement.classList.toggle('drawer-lock',on);$('#reqAsideBack').hidden=!on;}
reqDrawerMq.addEventListener('change',()=>{if(!reqDrawerMq.matches)$('#reqAside').classList.remove('open');reqSyncDrawer();});
function renderAside(){
  const as=$('#reqAside'),r=rq.sel?getRequests().find(x=>x.id===rq.sel):null;
  if(!r){rq.sel=null;as.classList.remove('detail','open');as.innerHTML='<div class="card panel"><h3>Poruka zahtjeva</h3><div class="sub" style="white-space:normal">Odaberite poslani zahtjev za prikaz cijele poruke.</div></div>';reqSyncDrawer();return;}
  as.classList.add('detail');
  as.innerHTML=`<div class="card panel">
    <h3 class="dhead"><span>${esc(sentTitle(r))}</span><button type="button" class="ghost" id="reqCloseD" aria-label="Zatvori poruku zahtjeva"><i class="ti ti-x" aria-hidden="true"></i></button></h3>
    <div class="dbadges"><span class="badge b-ok">${esc(r.status)}</span></div>
    <dl class="kv kv-tight"><dt>Referencija</dt><dd class="mono">${r.ref}</dd><dt>Poslano</dt><dd>${fmtTs(r.ts)}</dd></dl>
    ${r.info?`<div class="pv-head sub">Uputa u trenutku slanja</div><div class="stinfo rt-info">${infoHTML(r.info)}</div>`:''}
    <div class="pv-head sub">Poruka</div>
    <div class="req-msg">${esc(r.msg)}</div>
    <div class="pv-head sub">Povijest</div>
    <table class="audit"><thead><tr><th scope="col">Korisnik</th><th scope="col">Akcija</th><th scope="col">Vrijeme</th></tr></thead><tbody>${(r.audit||[]).map(x=>`<tr><td>${esc(x.u)}</td><td>${x.a}</td><td>${fmtTs(x.ts)}</td></tr>`).join('')}</tbody></table>
  </div>`;
  reqSyncDrawer();
}
function openReq(id,focusPanel){
  rq.sel=id;renderList();
  if(reqDrawerMq.matches){$('#reqAside').classList.add('open');reqSyncDrawer();if(focusPanel)$('#reqCloseD').focus();}
}
function closeReqAside(){const id=rq.sel;rq.sel=null;$('#reqAside').classList.remove('open');renderList();const r=document.querySelector(`[data-req="${id}"]`);if(r)r.focus({preventScroll:true});}
$('#reqList').addEventListener('click',e=>{const r=e.target.closest('[data-req]');if(r)openReq(+r.dataset.req,true);});
$('#reqList').addEventListener('keydown',e=>{
  const r=e.target.closest('[data-req]');if(!r||e.target!==r)return;
  if(e.key==='Enter'){e.preventDefault();openReq(+r.dataset.req,true);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const rs=[...document.querySelectorAll('[data-req]')],n=rs[rs.indexOf(r)+(e.key==='ArrowDown'?1:-1)];if(n){n.focus();if(rq.sel)openReq(+n.dataset.req,false);}}
});
$('#reqAside').addEventListener('click',e=>{if(e.target.closest('#reqCloseD'))closeReqAside();});
$('#reqAsideBack').addEventListener('click',closeReqAside);
document.addEventListener('keydown',e=>{if(curView==='req'&&e.key==='Escape'&&rq.sel&&!openModalId())closeReqAside();});
subscribe(ev=>{
  if(ev.type==='reset')reqReset();
  if(curView!=='req')return;
  if(['requests','external','reset'].includes(ev.type))renderList();
  if(['requestTypes','external','reset'].includes(ev.type))renderTypes();
});

// Route #/zahtjevi (called by router.js): ?vrsta=<id> preselects a type, ?fokus=vrsta focuses the type control (Ctrl K)
export function showRequests(){
  const p=new URLSearchParams(location.hash.split('?')[1]||''),want=p.get('vrsta'),focus=p.get('fokus');
  if(want||focus)history.replaceState(null,'','#/zahtjevi');
  renderTypes();renderList();
  if(!rq.list.length)return;
  if(want&&rq.list.some(t=>t.id===want))selectType(want,true);
  else if(want||focus)typeCtl().focus();
}
