/* Light copy of ../js/ui/common.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Shared UI helpers: text, segmented controls, toast, modals, challenge/response for signing, copying. */
import {t} from '../core/i18n.js';
import {$} from '../core/util.js';
export const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const norm=s=>s.toLowerCase().replace(/đ/g,'d').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
export function setSeg(id,v){document.querySelectorAll(id+' button[data-v]').forEach(b=>b.setAttribute(b.getAttribute('role')==='menuitemradio'?'aria-checked':'aria-pressed',b.dataset.v===String(v)));}
export function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),2600);}
// Challenge/response for signing (mock token: response digit = (7 * challenge digit + 3) mod 10). A challenge is valid for 1 minute.
export const CHAL_TTL=60000,CHAL_WARN=30000;
export function makeChallenge(){
  const chal=Array.from({length:8},()=>Math.floor(Math.random()*10)).join('');
  return{chal,resp:chal.split('').map(d=>(+d*7+3)%10).join(''),txt:chal.slice(0,4)+' '+chal.slice(4),exp:Date.now()+CHAL_TTL};
}
/* Shows a challenge in its .chal box: screen readers get the digits one by one, a countdown runs, 30 s before expiry a polite
   announcement and "Produlji vrijeme" appear; after expiry the button becomes "Novi challenge". onRenew(newCh) stores a new challenge. */
export function showChallenge(el,ch,onRenew){
  el.innerHTML=`<span aria-hidden="true">${ch.txt}</span><span class="vh">${ch.chal.split('').join(' ')}</span>`;
  const box=el.closest('.chal')||el.parentElement;
  let tm=box.querySelector('.chal-time');
  if(!tm){
    box.insertAdjacentHTML('beforeend','<div class="chal-time"><span class="chal-left" aria-hidden="true"></span><button type="button" class="linkbtn chal-ext" hidden></button><span class="vh chal-live" aria-live="polite"></span></div>');
    tm=box.querySelector('.chal-time');
  }
  const left=tm.querySelector('.chal-left'),btn=tm.querySelector('.chal-ext'),live=tm.querySelector('.chal-live');
  clearInterval(box._chalT);let warned=false;
  live.textContent='';btn.hidden=true;tm.classList.remove('warn','expired');
  btn.onclick=()=>{
    if(ch.expired){const n=makeChallenge();if(onRenew)onRenew(n);showChallenge(el,n,onRenew);live.textContent=t('ui.chalReady');return;}
    ch.exp=Date.now()+CHAL_TTL;warned=false;btn.hidden=true;tm.classList.remove('warn');live.textContent=t('ui.chalExtended');tick();
  };
  const tick=()=>{
    const ms=ch.exp-Date.now(),sec=Math.max(0,Math.ceil(ms/1000));
    if(ms<=0){
      ch.expired=true;clearInterval(box._chalT);tm.classList.add('expired');tm.classList.remove('warn');
      left.textContent=t('ui.chalExpired');btn.textContent=t('ui.chalNew');btn.hidden=false;
      live.textContent=t('ui.chalExpiredLive');return;
    }
    left.textContent=t('ui.chalLeft',{time:`${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}`});
    if(ms<=CHAL_WARN&&!warned){warned=true;tm.classList.add('warn');btn.textContent=t('ui.chalExtend');btn.hidden=false;live.textContent=t('ui.chalWarn');}
  };
  tick();box._chalT=setInterval(tick,1000);
}
// expected: the challenge object (checks expiry) or the expected response string
export function checkResp(inp,err,expected){
  const ch=expected&&typeof expected==='object'?expected:null,resp=ch?ch.resp:expected;
  const bad=m=>{inp.setAttribute('aria-invalid','true');err.textContent=m;inp.focus();return false;};
  if(ch&&(ch.expired||Date.now()>ch.exp))return bad(t('ui.respExpired'));
  if(inp.value.length!==8)return bad(t('ui.respLen'));
  if(inp.value!==resp)return bad(t('ui.respBad'));
  return true;
}
// Response field: digits only (pasting "1234 5678" or "1234-5678" works), at most 8
export function bindResp(inp,err){
  inp.setAttribute('autocomplete','one-time-code');inp.removeAttribute('maxlength');
  inp.addEventListener('input',()=>{inp.value=inp.value.replace(/\D/g,'').slice(0,8);err.textContent='';inp.removeAttribute('aria-invalid');});
}

// Info text without HTML: a blank line separates paragraphs, lines starting with "- " are a list; all text is escaped
export function infoHTML(text){
  return String(text||'').replace(/\r/g,'').split(/\n\s*\n/).map(b=>{
    let out='',para=[],list=[];
    const fp=()=>{if(para.length){out+=`<p>${para.map(esc).join('<br>')}</p>`;para=[];}};
    const fl=()=>{if(list.length){out+=`<ul>${list.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;list=[];}};
    b.split('\n').filter(l=>l.trim()).forEach(l=>{if(/^\s*-\s+/.test(l)){fp();list.push(l.replace(/^\s*-\s+/,'').trim());}else{fl();para.push(l.trim());}});
    fp();fl();return out;
  }).join('');
}

/* ---------- Modali ---------- */
const lastFocus={};
// Order decides which modal Escape closes when two are open (generator above import)
export const MODALS=['askDlg','revokeDlg','reqDlg','leaveDlg','stmtDlg','expDlg','payDlg','depDlg','slipDlg'];
const closeHooks={};
// A screen registers cleanup for closing its modal; the hook returns true if it set focus itself
export function onModalClose(id,fn){closeHooks[id]=fn;}
export function openModal(id,focusSel){lastFocus[id]=document.activeElement;$('#'+id).classList.add('open');trackOpen(id);setTimeout(()=>{const f=(focusSel&&$(focusSel))||focusables($('#'+id))[0];if(f)f.focus();},0);}
export function closeModal(id){
  $('#'+id).classList.remove('open');
  if(closeHooks[id]&&closeHooks[id]()===true)return;
  const f=lastFocus[id];
  if(f&&f.isConnected&&f.focus)f.focus();
  // The element that opened the modal was re-rendered: focus the heading of the shown screen
  else{const h=document.querySelector('.content:not([hidden]) h1');if(h){if(!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');h.focus();}}
}
export const openModalId=()=>MODALS.find(id=>{const el=$('#'+id);return el&&el.classList.contains('open');});

/* ---------- Shared behaviour of all modals: ×, Escape, backdrop click, focus trap ---------- */
const modalReg=new Map(); // id -> {close, backdrop}
let openSeq=0;
const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
export const focusables=root=>root?[...root.querySelectorAll(FOCUSABLE)].filter(el=>el.getClientRects().length&&!el.closest('[hidden]')):[];
// Records the opening order; Escape and focus apply to the last opened modal
export function trackOpen(id){const ov=document.getElementById(id);if(ov)ov.dataset.openSeq=String(++openSeq);}
// close: close function (default closeModal); backdrop: true, false or a function telling whether a backdrop click may close the modal
export function registerModal(id,opts={}){
  const ov=document.getElementById(id);if(!ov)return;
  const reg={close:opts.close||(()=>closeModal(id)),backdrop:opts.backdrop===undefined?true:opts.backdrop};
  modalReg.set(id,reg);
  if(ov.dataset.dlgx)return;ov.dataset.dlgx='1';
  const dlg=ov.querySelector('[role=dialog],[role=alertdialog]')||ov.firstElementChild;
  dlg.insertAdjacentHTML('afterbegin',`<button type="button" class="ghost dlg-x" aria-label="${esc(t('common.close'))}"><i class="ti ti-x" aria-hidden="true"></i></button>`);
  dlg.querySelector('.dlg-x').addEventListener('click',()=>modalReg.get(id).close());
  ov.addEventListener('click',e=>{
    if(e.target!==ov)return;
    const r=modalReg.get(id),ok=typeof r.backdrop==='function'?r.backdrop():r.backdrop;
    if(ok)r.close();
  });
}
function topModal(){
  let best=null;
  modalReg.forEach((reg,id)=>{const ov=document.getElementById(id);if(ov&&ov.classList.contains('open')&&(!best||+(ov.dataset.openSeq||0)>+(best.ov.dataset.openSeq||0)))best={id,ov,reg};});
  return best;
}
document.addEventListener('keydown',e=>{
  const m=topModal();if(!m)return;
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();m.reg.close();return;}
  if(e.key!=='Tab')return;
  const f=focusables(m.ov);if(!f.length){e.preventDefault();return;}
  const i=f.indexOf(document.activeElement);
  if(e.shiftKey&&(i<=0)){e.preventDefault();f[f.length-1].focus();}
  else if(!e.shiftKey&&(i===-1||i===f.length-1)){e.preventDefault();f[0].focus();}
},true);
document.addEventListener('focusin',e=>{
  const m=topModal();if(!m||m.ov.contains(e.target))return;
  const f=focusables(m.ov);(f[0]||m.ov).focus();
});
// Modals of the Računi i promet page; a backdrop click does not close a modal while signing or when the form has entered data
const blank=sels=>sels.every(s=>{const el=$(s);return !el||!el.value.trim();});
const shown=s=>{const el=$(s);return !!el&&!el.hidden;};
const MODAL_BACKDROP={
  payDlg:()=>shown('#doneStep')||(shown('#payForm')&&blank(['#pAmt','#pIban','#pName','#pCity','#pDesc'])),
  revokeDlg:false,
  slipDlg:()=>shown('#slipStep1')||shown('#slipStep4'),
  depDlg:()=>blank(['#depAmt'])
};
MODALS.forEach(id=>registerModal(id,{backdrop:MODAL_BACKDROP[id]}));
// Closes all open modals (with their close functions and cleanup); e.g. before going to another screen
export function closeAllModals(){modalReg.forEach((reg,id)=>{const ov=document.getElementById(id);if(ov&&ov.classList.contains('open'))reg.close();});}
// Shared confirmation (e.g. deleting an order): title, text, button label and the action after confirming
let askCb=null;
export function confirmAction(title,text,yes,cb){askCb=cb;$('#askTitle').textContent=title;$('#askTxt').textContent=text;$('#askYes').textContent=yes;openModal('askDlg','#askNo');}
$('#askNo').addEventListener('click',()=>closeModal('askDlg'));
$('#askYes').addEventListener('click',()=>{const cb=askCb;askCb=null;closeModal('askDlg');if(cb)cb();});
onModalClose('askDlg',()=>{askCb=null;});
// Copies text and shows the result in the button itself ("Kopirano ✓"), no toast; falls back to execCommand outside secure contexts.
// icon: icon-only button; the icon turns into a check and the accessible name says the result
export async function copyWithFeedback(btn,text,icon){
  let ok=false;
  try{await navigator.clipboard.writeText(text);ok=true;}
  catch(e){const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{ok=document.execCommand('copy');}catch(e2){}ta.remove();}
  if(!btn)return ok;
  if(btn._copyT)clearTimeout(btn._copyT);else{btn._copyHtml=btn.innerHTML;btn._copyLabel=btn.getAttribute('aria-label');btn._copyTitle=btn.getAttribute('title');}
  const msg=ok?t('ui.copiedShort'):t('ui.copyFailed');
  if(icon){btn.innerHTML=`<i class="ti ti-${ok?'check':'alert-triangle'}" aria-hidden="true"></i>`;btn.setAttribute('aria-label',msg);btn.title=msg;btn.classList.add('copied');}
  else btn.textContent=ok?t('common.copied'):msg;
  btn._copyT=setTimeout(()=>{
    btn.innerHTML=btn._copyHtml;btn._copyT=null;btn.classList.remove('copied');
    if(btn._copyLabel!==null)btn.setAttribute('aria-label',btn._copyLabel);
    if(btn._copyTitle!==null)btn.setAttribute('title',btn._copyTitle);
  },1800);
  return ok;
}

// Screen reader announcements: polite for status changes (orders, signing, files, downloads), assertive for errors
export function announce(msg,assertive){
  const el=$(assertive?'#srAlert':'#srLive');if(!el)return;
  el.textContent='';setTimeout(()=>{el.textContent=msg;},60);
}
// Smooth scrolling only when the user has not asked for reduced motion
export const scrollBehavior=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth';
