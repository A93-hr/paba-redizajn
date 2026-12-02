/* Light copy of ../js/ui/dogadaji.js in the advanced version (same notifications; orders open on the Light screens through goToPromet). */
/* Activity notifications (bell in the top bar): derived live from the store, not stored as a log.
   Sources (visible accounts of the current subject, last 7 days): executed and rejected orders, executed conversions,
   drafts waiting for signature (one aggregated item), the latest daily statement per account, sent requests.
   Only read keys are stored (markNotifRead); items from before today count as read (mock history).
   The panel is a non-modal popup under the bell: Escape or an outside click closes it and focus returns to the bell. */
import {isOrder} from '../core/seed.js';
import {TX,acc,getRequests,isNotifRead,isVisible,markNotifRead,subscribe,visible} from '../core/store.js';
import {t as tr,tp} from '../core/i18n.js';
import {$,TODAY,addDays,money,nowTs} from '../core/util.js';
import {dHR} from '../lib/docs.js';
import {goToPromet} from '../router.js';
import {openSignList} from '../screens/nalozi-potpis.js';
import {esc} from './common.js';
const NOTIF_DAYS=7,NOTIF_MAX=30;

$('#notifWrap').insertAdjacentHTML('beforeend',`<div class="card notif-pop" id="notifPop" role="dialog" aria-labelledby="notifTitle" hidden>
  <div class="notif-head"><h3 id="notifTitle">${tr('shell.notifications')}</h3><button type="button" class="linkbtn" id="notifAll">${tr('notif.markAll')}</button></div>
  <ul class="notice-list notif-list" id="notifList"></ul>
</div>`);

const auditTs=(t,acts)=>{const a=(t.audit||[]).filter(x=>acts.includes(x.a)).pop();return a?a.ts:`${t.d} ${t.tm}:00`;};
const amtOf=t=>t.orig?t.orig.replace(/^[+−-]/,''):money(Math.abs(t.amt));
// All current notifications, newest first: {key, ts, icon, title, text, go}
function notifications(){
  const from=addDays(TODAY,-NOTIF_DAYS),now=nowTs(),l=[];
  TX.forEach(t=>{
    if(!isVisible(t.acc)||t.d<from)return;
    const a=acc(t.acc);
    if(t.kind==='Konverzija'&&t.st==='ok')l.push({key:`ok:${t.id}`,ts:auditTs(t,['POTPIS']),icon:'arrows-exchange',title:tr('notif.convDone'),text:`${t.sub||t.t} · ${a.name}`,go:()=>goToPromet({ids:[t.id]})});
    else if(isOrder(t)&&t.st==='ok')l.push({key:`ok:${t.id}`,ts:auditTs(t,['IZVRŠENJE']),icon:'circle-check',title:tr('notif.orderDone'),text:`${t.cp} · ${amtOf(t)} · ${a.name}`,go:()=>goToPromet({ids:[t.id]})});
    else if(isOrder(t)&&t.st==='rej')l.push({key:`rej:${t.id}`,ts:auditTs(t,['ODBIJANJE','OPOZIV']),icon:'circle-x',title:tr('notif.orderRej'),text:`${t.cp} · ${amtOf(t)}${t.why?' · '+t.why:''}`,go:()=>goToPromet({ids:[t.id]})});
  });
  const drafts=TX.filter(t=>t.st==='draft'&&isVisible(t.acc));
  if(drafts.length){
    const sum=drafts.reduce((s,t)=>s-t.amt,0),last=drafts.map(t=>auditTs(t,['UNOS','UVOZ DATOTEKE','UNOS S UPLATNICE (PDF417)'])).sort().pop();
    l.push({key:`drafts:${drafts.map(t=>t.id).sort((a,b)=>a-b).join('.')}`,ts:last,icon:'signature',title:tp('notif.drafts',drafts.length),text:tr('notif.total',{amount:money(sum)}),go:()=>openSignList()});
  }
  // Latest daily statement per account (available the next morning at 06:00)
  visible().forEach(a=>{
    const d=TX.filter(t=>t.acc===a.id&&t.st==='ok'&&t.d>=from&&t.d<TODAY).map(t=>t.d).sort().pop();if(!d)return;
    const ts=`${addDays(d,1)} 06:00:00`;if(ts>now)return;
    l.push({key:`stmt:${a.id}:${d}`,ts,icon:'file-text',title:tr('notif.stmt'),text:`${a.name} · ${dHR(d)}.`,go:()=>{location.hash=`#/izvodi?racun=${encodeURIComponent(a.id)}&mjesec=${d.slice(0,7)}`;}});
  });
  getRequests().filter(r=>r.ts.slice(0,10)>=from).forEach(r=>l.push({key:`req:${r.id}`,ts:r.ts,icon:'message-2',title:tr('notif.req'),text:`${r.title} · ${r.ref}`,go:()=>{location.hash='#/zahtjevi';}}));
  return l.filter(n=>n.ts<=now).sort((a,b)=>b.ts.localeCompare(a.ts)).slice(0,NOTIF_MAX).map(n=>Object.assign(n,{read:n.ts.slice(0,10)<TODAY||isNotifRead(n.key)}));
}
const whenTxt=ts=>{const d=ts.slice(0,10),hm=ts.slice(11,16);return d===TODAY?tr('notif.today',{hm}):d===addDays(TODAY,-1)?tr('notif.yesterday',{hm}):`${dHR(d).slice(0,6)} ${hm}`;};

let cur=[];
function renderBadge(){
  const n=notifications().filter(x=>!x.read).length,b=$('#notifBadge');
  b.hidden=!n;b.innerHTML=n?`<span aria-hidden="true">${n>9?'9+':n}</span>`:'';
  $('#notifBtn').setAttribute('aria-label',n?tp('notif.badge',n):tr('shell.notifications'));
}
function renderList(){
  cur=notifications();
  $('#notifAll').disabled=!cur.some(n=>!n.read);
  $('#notifList').innerHTML=cur.length?cur.map((n,i)=>`<li><button type="button" class="notice-it notif-it${n.read?'':' unread'}" data-i="${i}"><span class="notice-dot" aria-hidden="true"></span><i class="ti ti-${n.icon} notif-ic" aria-hidden="true"></i><span class="notice-it-m"><b>${esc(n.title)}</b><span class="sub">${esc(n.text)}</span><span class="notif-when">${whenTxt(n.ts)}</span></span>${n.read?'':`<span class="vh">${tr('ui.unreadVh')}</span>`}</button></li>`).join('')
    :`<li class="stmt-empty">${tr('notif.empty',{days:NOTIF_DAYS})}</li>`;
}
const isOpen=()=>!$('#notifPop').hidden;
function openNotif(){renderList();$('#notifPop').hidden=false;$('#notifBtn').setAttribute('aria-expanded','true');const b=$('#notifList button')||$('#notifAll');if(b)b.focus();}
export function closeNotif(focusBtn){if(!isOpen())return;$('#notifPop').hidden=true;$('#notifBtn').setAttribute('aria-expanded','false');if(focusBtn)$('#notifBtn').focus();}
$('#notifBtn').addEventListener('click',()=>isOpen()?closeNotif(false):openNotif());
$('#notifAll').addEventListener('click',()=>{markNotifRead(cur.filter(n=>!n.read).map(n=>n.key));renderList();renderBadge();const b=$('#notifList button');if(b)b.focus();});
$('#notifList').addEventListener('click',e=>{
  const b=e.target.closest('[data-i]');if(!b)return;
  const n=cur[+b.dataset.i];if(!n)return;
  markNotifRead([n.key]);closeNotif(false);n.go();
});
$('#notifPop').addEventListener('keydown',e=>{
  if(e.key==='Escape'){e.stopPropagation();closeNotif(true);return;}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const bs=[...$('#notifPop').querySelectorAll('button:not([disabled])')],i=bs.indexOf(document.activeElement);if(!bs.length)return;
  e.preventDefault();bs[(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
});
document.addEventListener('click',e=>{if(isOpen()&&!e.target.closest('#notifWrap'))closeNotif(false);});
$('#notifBtn').addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen()){e.stopPropagation();closeNotif(true);}});
subscribe(ev=>{if(['tx','executed','requests','notifRead','external','reset'].includes(ev.type)){renderBadge();if(isOpen())renderList();}});
document.addEventListener('subjectchange',()=>setTimeout(()=>{renderBadge();if(isOpen())renderList();},0));
renderBadge();
