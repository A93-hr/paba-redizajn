/* Zajedničke pomoćne funkcije sučelja: tekst, segmenti, toast, modali, challenge/response za potpis. */
import {$} from '../core/util.js';
export const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
export const norm=s=>s.toLowerCase().replace(/đ/g,'d').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[–—]/g,'-').replace(/\s+/g,' ').trim();
export function setSeg(id,v){document.querySelectorAll(id+' button[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)));}
export function toast(m){const e=$('#toast');e.textContent=m;e.classList.add('show');clearTimeout(e._t);e._t=setTimeout(()=>e.classList.remove('show'),2600);}
export function makeChallenge(){
  const chal=Array.from({length:8},()=>Math.floor(Math.random()*10)).join('');
  return{chal,resp:chal.split('').map(d=>(+d*7+3)%10).join(''),txt:chal.slice(0,4)+' '+chal.slice(4)};
}
export function checkResp(inp,err,expected){
  const bad=m=>{inp.setAttribute('aria-invalid','true');err.textContent=m;inp.focus();return false;};
  if(inp.value.length!==8)return bad('Odgovor tokena ima 8 znamenki.');
  if(inp.value!==expected)return bad('Neispravan odgovor tokena. Provjerite challenge i pokušajte ponovno.');
  return true;
}
export function bindResp(inp,err){inp.addEventListener('input',()=>{inp.value=inp.value.replace(/\D/g,'');err.textContent='';inp.removeAttribute('aria-invalid');});}

// Info tekst bez HTML-a: prazan redak dijeli odlomke, retci koji počinju s "- " su popis; sav tekst se escapea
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
// Redoslijed određuje koji modal zatvara Escape kad su dva otvorena (generator iznad uvoza)
export const MODALS=['askDlg','revokeDlg','reqDlg','leaveDlg','hubDlg','setDlg','stmtDlg','expDlg','payDlg','depDlg','slipDlg'];
const closeHooks={};
// Ekran registrira čišćenje pri zatvaranju svog modala; hook vraća true ako je sam postavio fokus
export function onModalClose(id,fn){closeHooks[id]=fn;}
export function openModal(id,focusSel){lastFocus[id]=document.activeElement;$('#'+id).classList.add('open');trackOpen(id);setTimeout(()=>{const f=(focusSel&&$(focusSel))||focusables($('#'+id))[0];if(f)f.focus();},0);}
export function closeModal(id){
  $('#'+id).classList.remove('open');
  if(closeHooks[id]&&closeHooks[id]()===true)return;
  const f=lastFocus[id];
  if(f&&f.isConnected&&f.focus)f.focus();
  // Element koji je otvorio modal iscrtan je iznova: fokus na naslov prikazanog ekrana
  else{const h=document.querySelector('.content:not([hidden]) h1');if(h){if(!h.hasAttribute('tabindex'))h.setAttribute('tabindex','-1');h.focus();}}
}
export const openModalId=()=>MODALS.find(id=>{const el=$('#'+id);return el&&el.classList.contains('open');});

/* ---------- Zajedničko ponašanje svih modala: ×, Escape, klik na pozadinu, zarobljen fokus ---------- */
const modalReg=new Map(); // id -> {close, backdrop}
let openSeq=0;
const FOCUSABLE='a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
export const focusables=root=>root?[...root.querySelectorAll(FOCUSABLE)].filter(el=>el.getClientRects().length&&!el.closest('[hidden]')):[];
// Bilježi redoslijed otvaranja; Escape i fokus vrijede za zadnji otvoreni modal
export function trackOpen(id){const ov=document.getElementById(id);if(ov)ov.dataset.openSeq=String(++openSeq);}
// close: funkcija zatvaranja (zadano closeModal); backdrop: true, false ili funkcija koja kaže smije li klik na pozadinu zatvoriti modal
export function registerModal(id,opts={}){
  const ov=document.getElementById(id);if(!ov)return;
  const reg={close:opts.close||(()=>closeModal(id)),backdrop:opts.backdrop===undefined?true:opts.backdrop};
  modalReg.set(id,reg);
  if(ov.dataset.dlgx)return;ov.dataset.dlgx='1';
  const dlg=ov.querySelector('[role=dialog],[role=alertdialog]')||ov.firstElementChild;
  dlg.insertAdjacentHTML('afterbegin','<button type="button" class="ghost dlg-x" aria-label="Zatvori"><i class="ti ti-x" aria-hidden="true"></i></button>');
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
// Modali stranice Računi i promet; klik na pozadinu ne zatvara modal tijekom potpisa ni kad su u formi uneseni podaci
const blank=sels=>sels.every(s=>{const el=$(s);return !el||!el.value.trim();});
const shown=s=>{const el=$(s);return !!el&&!el.hidden;};
const MODAL_BACKDROP={
  payDlg:()=>shown('#doneStep')||(shown('#payForm')&&blank(['#pAmt','#pIban','#pName','#pCity','#pDesc'])),
  revokeDlg:false,
  slipDlg:()=>shown('#slipStep1')||shown('#slipStep4'),
  depDlg:()=>blank(['#depAmt'])
};
MODALS.forEach(id=>registerModal(id,{backdrop:MODAL_BACKDROP[id]}));
// Zatvara sve otvorene modale (njihovim funkcijama zatvaranja, s čišćenjem); npr. prije prijelaza na drugi ekran
export function closeAllModals(){modalReg.forEach((reg,id)=>{const ov=document.getElementById(id);if(ov&&ov.classList.contains('open'))reg.close();});}
// Zajednička potvrda (npr. brisanje naloga): naslov, tekst, oznaka gumba i radnja nakon potvrde
let askCb=null;
export function confirmAction(title,text,yes,cb){askCb=cb;$('#askTitle').textContent=title;$('#askTxt').textContent=text;$('#askYes').textContent=yes;openModal('askDlg','#askNo');}
$('#askNo').addEventListener('click',()=>closeModal('askDlg'));
$('#askYes').addEventListener('click',()=>{const cb=askCb;askCb=null;closeModal('askDlg');if(cb)cb();});
onModalClose('askDlg',()=>{askCb=null;});
// Copies text and shows the result in the button itself ("Kopirano ✓"), no toast; falls back to execCommand outside secure contexts
export async function copyWithFeedback(btn,text){
  let ok=false;
  try{await navigator.clipboard.writeText(text);ok=true;}
  catch(e){const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{ok=document.execCommand('copy');}catch(e2){}ta.remove();}
  if(!btn)return ok;
  if(btn._copyT)clearTimeout(btn._copyT);else btn._copyHtml=btn.innerHTML;
  btn.textContent=ok?'Kopirano ✓':'Kopiranje nije uspjelo';
  btn._copyT=setTimeout(()=>{btn.innerHTML=btn._copyHtml;btn._copyT=null;},1800);
  return ok;
}
