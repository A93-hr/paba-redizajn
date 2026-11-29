/* Bank notices (Poruke banke): title, date and text from the store (getNotices, mock API).
   On login (first app start in the browser session) unread notices open one by one in a modal with
   "Označi kao pročitano" and "Iziđi" (intentional spelling). The mail icon in the top bar (#noticeBtn, unread badge) opens the list for later reading.
   The modal adds itself to the page when the module is imported. */
import {getNotices,isNoticeRead,markNoticeRead,markNoticesShown,noticesShownThisSession,subscribe} from '../core/store.js';
import {$,plural} from '../core/util.js';
import {dHR} from '../lib/docs.js';
import {closeModal,esc,infoHTML,onModalClose,openModal,openModalId,registerModal} from './common.js';

document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="noticeDlg">
  <div class="card dlg notice-dlg" role="dialog" aria-modal="true" aria-labelledby="noticeTitle">
    <h3 id="noticeTitle" tabindex="-1"></h3>
    <div id="noticeListView" hidden><ul class="notice-list" id="noticeList"></ul></div>
    <div id="noticeOneView" hidden>
      <div class="sub notice-meta" id="noticeMeta"></div>
      <div class="notice-body" id="noticeBody"></div>
    </div>
    <div class="dlg-actions notice-acts">
      <button type="button" class="btn notice-back" id="noticeBack" hidden><i class="ti ti-arrow-left" aria-hidden="true"></i>Sve poruke</button>
      <button type="button" class="btn primary" id="noticeRead"><i class="ti ti-check" aria-hidden="true"></i>Označi kao pročitano</button>
      <button type="button" class="btn" id="noticeExit">Iziđi</button>
    </div>
  </div>
</div>`);

// mode 'login': unread notices one after another; mode 'list': list with details on click
const nt={mode:null,id:null};
const unread=()=>getNotices().filter(n=>!isNoticeRead(n.id));
function showList(){
  nt.id=null;
  const l=getNotices(),u=unread().length;
  $('#noticeTitle').textContent='Poruke banke';
  $('#noticeListView').hidden=false;$('#noticeOneView').hidden=true;$('#noticeBack').hidden=true;$('#noticeRead').hidden=true;
  $('#noticeList').innerHTML=l.length?l.map(n=>{const r=isNoticeRead(n.id);
    return `<li><button type="button" class="notice-it${r?'':' unread'}" data-notice="${esc(n.id)}"><span class="notice-dot" aria-hidden="true"></span><span class="notice-it-m"><b>${esc(n.title)}</b><span class="sub">${dHR(n.date)}. · ${esc(n.text.split('\n')[0])}</span></span>${r?'':'<span class="vh">, nepročitano</span>'}</button></li>`;}).join('')
    :'<li class="stmt-empty">Nema poruka banke.</li>';
  $('#noticeListView').setAttribute('aria-label',u?`${u} ${plural(u,'nepročitana poruka','nepročitane poruke','nepročitanih poruka')}`:'Sve poruke su pročitane');
}
function showOne(id){
  const n=getNotices().find(x=>x.id===id);if(!n)return showList();
  nt.id=id;
  const read=isNoticeRead(id),u=unread(),pos=u.findIndex(x=>x.id===id);
  $('#noticeTitle').textContent=n.title;
  $('#noticeMeta').textContent=`Partner banka · ${dHR(n.date)}.${nt.mode==='login'&&u.length>1&&pos>=0?` · poruka ${pos+1} od ${u.length} nepročitanih`:''}${read?' · pročitano':''}`;
  $('#noticeBody').innerHTML=infoHTML(n.text);
  $('#noticeListView').hidden=true;$('#noticeOneView').hidden=false;
  $('#noticeBack').hidden=nt.mode!=='list';$('#noticeRead').hidden=read;
}
function renderBadge(){
  const n=unread().length,b=$('#noticeBadge');
  b.hidden=!n;b.innerHTML=n?`<span aria-hidden="true">${n}</span>`:'';
  $('#noticeBtn').setAttribute('aria-label',n?`Poruke banke, ${n} ${plural(n,'nepročitana','nepročitane','nepročitanih')}`:'Poruke banke');
}
// Opens the list of notices (top bar icon, Ctrl K)
export function openNotices(){nt.mode='list';showList();openModal('noticeDlg','#noticeList button, #noticeExit');}
// Login popup: first unread notice, once per browser session, not over another modal
export function showNoticesOnLogin(){
  if(noticesShownThisSession())return;
  const u=unread();if(!u.length||openModalId())return;
  markNoticesShown();nt.mode='login';showOne(u[0].id);openModal('noticeDlg','#noticeTitle');
}
registerModal('noticeDlg');
onModalClose('noticeDlg',()=>{nt.mode=null;nt.id=null;});
$('#noticeBtn').addEventListener('click',openNotices);
$('#noticeExit').addEventListener('click',()=>closeModal('noticeDlg'));
$('#noticeBack').addEventListener('click',()=>{showList();const b=$('#noticeList button');if(b)b.focus();});
$('#noticeList').addEventListener('click',e=>{const b=e.target.closest('[data-notice]');if(b){showOne(b.dataset.notice);$('#noticeTitle').focus();}});
// Mark as read: login flow moves to the next unread notice (or closes), list flow returns to the list
$('#noticeRead').addEventListener('click',()=>{
  if(!nt.id)return;
  const id=nt.id;markNoticeRead(id);
  if(nt.mode==='list'){showList();const b=$(`#noticeList [data-notice="${CSS.escape(id)}"]`);if(b)b.focus();return;}
  const next=unread()[0];
  if(next){showOne(next.id);$('#noticeTitle').focus();}else closeModal('noticeDlg');
});
subscribe(ev=>{if(['notices','reset','external'].includes(ev.type))renderBadge();});
renderBadge();
