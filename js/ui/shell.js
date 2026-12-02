/* Shared shell of all pages: navigation rail, top bar (subject, notifications, bank notices, profile), theme and density.
   The page provides:
   - <nav class="rail" id="rail"> and <header class="top" id="top"> as empty slots filled here,
   - <body data-page="..."> (id of the active item from SHELL_NAV) and optionally data-search="text" for the search button (Ctrl K, id openPal),
   - <template id="menuExtra"> with profile menu items that apply only to that page.
   A subject change is saved in the store (setting 'subject') and dispatches 'subjectchange' (detail: 'firma' | 'osoba').
   The module runs on import and renders the shell at once, so the page entry module imports it before the screens. */
import {TX,getSetting,isVisible,resetDemo,setSetting,subscribe,unseenRejected} from '../core/store.js';
import {LANGS,lang,setLang,t,tp} from '../core/i18n.js';
import {registerModal,trackOpen} from './common.js';
// Menu items; a group (Plaćanja) is a label with indented sub-items and is always open; badge 'drafts' counts unsigned orders
// (informative, neutral .nb-info), 'rejected' rejected orders not opened yet on Pregled naloga (brand colour, needs attention)
// Labels are in the dictionaries under nav.<id> (group: nav.<gid>)
export const SHELL_NAV=[
  {id:'promet',l:t('nav.promet'),i:'layout-dashboard',href:'#/'},
  {id:'prometi',l:t('nav.prometi'),i:'list-details',href:'#/prometi'},
  {id:'izvodi',l:t('nav.izvodi'),i:'file-text',href:'#/izvodi'},
  {group:t('nav.navGrpPay'),gid:'navGrpPay',items:[
    {id:'placanja',l:t('nav.placanja'),i:'send',href:'#/novo-placanje'},
    {id:'potpis',l:t('nav.potpis'),i:'signature',href:'#/nalozi-za-potpis',badge:'drafts'},
    {id:'pregled',l:t('nav.pregled'),i:'list-check',href:'#/pregled-naloga',badge:'rejected'},
    {id:'datoteke',l:t('nav.datoteke'),i:'file-import',href:'#/nalozi-iz-datoteke'},
    {id:'predlosci',l:t('nav.predlosci'),i:'template',href:'#/predlosci'}]},
  {id:'zahtjevi',l:t('nav.zahtjevi'),i:'message-2',href:'#/zahtjevi'},
  {id:'kartice',l:t('nav.kartice'),i:'credit-card',href:'#/kartice'},
  {id:'stednja',l:t('nav.stednja'),i:'pig-money',href:'#/stednja'},
  {id:'krediti',l:t('nav.krediti'),i:'cash-banknote',href:'#/krediti'},
  {id:'mjenjacnica',l:t('nav.mjenjacnica'),i:'arrows-exchange',href:'#/mjenjacnica'}];
// Dev group (documentation and style guide) sits at the bottom of the rail, above Sklopi; setting 'devNav' (default on).
// The Dev section is not translated
export const SHELL_DEV={group:'Dev',gid:'navGrpDev',items:[
  {id:'devdocs',l:'Dokumentacija',i:'book-2',href:'#/dev/docs'},
  {id:'devstil',l:'Stilski vodič',i:'palette',href:'#/dev/stil'},
  {id:'deva11y',l:'Pristupačnost',i:'accessible',href:'#/dev/a11y'},
  {id:'devtests',l:'Testovi',i:'test-pipe',href:'#/dev/testovi'},
  {id:'devi18n',l:'Lokalizacija',i:'language',href:'#/dev/lokalizacija'},
  {id:'devpain',l:'Generator pain.001',i:'file-code',href:'#/dev/pain001'},
  {id:'devhub',l:'Generator HUB-3',i:'barcode',href:'#/dev/hub3'},
  {id:'devzahtjevi',l:'Administracija zahtjeva',i:'adjustments-cog',href:'#/dev/zahtjevi'}]};
export const SHELL_SUBJECTS=[['firma','Firma d.o.o.'],['osoba',t('shell.subjPersonal',{name:'Marko Horvat'})]];
// Shell settings are kept in store.js
export const shellGet=k=>{const v=getSetting(k);return v===undefined?null:v;};
export const shellSet=(k,v)=>setSetting(k,v);
export const shellSeg=(id,v)=>document.querySelectorAll(id+' button[data-v]').forEach(b=>b.setAttribute(b.getAttribute('role')==='menuitemradio'?'aria-checked':'aria-pressed',b.dataset.v===String(v)));
export const shellEl=id=>document.getElementById(id);

// Menu item; title also gives the label in the collapsed rail (icons only)
function navLink(n,page,sub){
  const on=n.id===page,cls=[sub?'sub':'',on?'on':'',n.href?'':'soon'].filter(Boolean).join(' ');
  return `<a href="${n.href||'#'}" data-nav="${n.id}" title="${n.href?n.l:t('shell.soon',{label:n.l})}"${cls?` class="${cls}"`:''}${on?' aria-current="page"':''}${n.href?'':' aria-disabled="true"'}><i class="ti ti-${n.i}" aria-hidden="true"></i><span class="lbl">${n.l}</span>${n.badge?`<span class="nav-badge${n.badge==='drafts'?' nb-info':''}" data-badge="${n.badge}" hidden></span>`:''}</a>`;
}
(function renderShell(){
  const B=document.body,page=B.dataset.page||'',search=B.dataset.search;
  const rail=shellEl('rail'),top=shellEl('top');
  // A collapsed rail on wide screens applies to all pages
  if(shellGet('railCollapsed')==='1')rail.classList.add('collapsed');
  rail.innerHTML=`<div class="logo"><i class="ti ti-building-bank" aria-hidden="true"></i><span class="lbl">Partner banka</span></div>
  <div class="rail-scroll" id="railScroll"><div class="nav">${SHELL_NAV.map(n=>n.group?`<nav class="nav-grp" aria-labelledby="${n.gid}"><div class="nav-gh" id="${n.gid}"><span class="lbl">${n.group}</span></div>${n.items.map(x=>navLink(x,page,true)).join('')}</nav>`:navLink(n,page,false)).join('')}</div>
  <div class="nav nav-dev" id="navDev"><nav class="nav-grp" aria-labelledby="${SHELL_DEV.gid}"><button type="button" class="nav-gh nav-gh-btn" id="${SHELL_DEV.gid}" aria-expanded="true" aria-controls="navDevItems" title="Sklopi ili proširi Dev sekciju"><span class="lbl">${SHELL_DEV.group}</span><i class="ti ti-chevron-down nav-gh-ic" aria-hidden="true"></i></button><div id="navDevItems">${SHELL_DEV.items.map(x=>navLink(x,page,true)).join('')}</div></nav></div></div>
  <div class="foot"><a class="ghost rail-a11y" href="#/pristupacnost" data-nav="a11y" title="${t('shell.a11yStatement')}"><i class="ti ti-accessible" aria-hidden="true"></i><span class="lbl">${t('shell.a11y')}</span></a><button class="ghost" id="collapse" aria-label="${t('shell.collapseMenu')}"><i class="ti ti-layout-sidebar-left-collapse" style="font-size:20px" aria-hidden="true"></i><span class="lbl">${t('shell.collapse')}</span></button></div>`;

  const subj=shellGet('subject')==='osoba'?'osoba':'firma';
  top.innerHTML=`${search?`<button class="search" id="openPal"><i class="ti ti-search" aria-hidden="true"></i><span class="t">${search}</span><kbd>Ctrl K</kbd></button>`:''}
    <select class="sel" id="subjSel" aria-label="${t('shell.subject')}">${SHELL_SUBJECTS.map(([v,l])=>`<option value="${v}"${v===subj?' selected':''}>${l}</option>`).join('')}</select>
    <span class="demo-tag" title="${t('shell.demoTitle')}">${'<i class="ti ti-flask" aria-hidden="true"></i>'}<span class="dt-long">${t('shell.demoLong')}</span><span class="dt-short" aria-hidden="true">Demo</span></span>
    <span class="notif-wrap" id="notifWrap"><button class="ghost msg-btn" id="notifBtn" aria-haspopup="dialog" aria-expanded="false" aria-controls="notifPop" aria-label="${t('shell.notifications')}" title="${t('shell.notifications')}"><i class="ti ti-bell" style="font-size:20px" aria-hidden="true"></i><span class="nav-badge msg-badge" id="notifBadge" hidden></span></button></span>
    <button class="ghost msg-btn" id="noticeBtn" aria-haspopup="dialog" aria-label="${t('shell.notices')}" title="${t('shell.notices')}"><i class="ti ti-mail" style="font-size:20px" aria-hidden="true"></i><span class="nav-badge msg-badge" id="noticeBadge" hidden></span></button>
    <button class="avatar" id="avatarBtn" aria-haspopup="menu" aria-expanded="false" aria-controls="menu" aria-label="${t('shell.profile')}">MH</button>
    <div class="menu card" id="menu" role="menu" aria-label="${t('shell.profile')}">
      <div class="menu-head" role="presentation"><b>Marko Horvat</b><span>${t('shell.role')}</span><span id="menuSubj"></span></div>
      <div class="menu-sec" role="group" aria-labelledby="mhView"><div class="menu-h" id="mhView" role="presentation">${t('shell.displaySettings')}</div>
        <div class="menu-l" id="mlVersion" role="presentation">${t('shell.view')}</div>
        <div class="seg menu-seg" id="viewSeg" role="group" aria-labelledby="mlVersion"><button type="button" role="menuitemradio" data-v="light">${t('shell.viewLight')}</button><button type="button" role="menuitemradio" data-v="advanced">${t('shell.viewAdvanced')}</button></div>
        <div class="menu-l" id="mlLang" role="presentation">${t('shell.language')}</div>
        <div class="seg menu-seg" id="langSeg" role="group" aria-labelledby="mlLang">${LANGS.map(([v,l])=>`<button type="button" role="menuitemradio" data-v="${v}" lang="${v}">${l}</button>`).join('')}</div>
        <div class="menu-l" id="mlTheme" role="presentation">${t('shell.theme')}</div>
        <div class="seg menu-seg" id="themeSeg" role="group" aria-labelledby="mlTheme"><button type="button" role="menuitemradio" data-v="system">${t('shell.themeSystem')}</button><button type="button" role="menuitemradio" data-v="light">${t('shell.themeLight')}</button><button type="button" role="menuitemradio" data-v="dark">${t('shell.themeDark')}</button></div>
        <div class="menu-l" id="mlDens" role="presentation">${t('shell.density')}</div>
        <div class="seg menu-seg" id="densSeg" role="group" aria-labelledby="mlDens"><button type="button" role="menuitemradio" data-v="comfortable">${t('shell.densComfortable')}</button><button type="button" role="menuitemradio" data-v="compact">${t('shell.densCompact')}</button></div>
        <div id="menuSlot"></div>
      </div>
      <div class="menu-sec" role="group" aria-labelledby="mhDemo"><div class="menu-h" id="mhDemo" role="presentation">Demo</div>
        <div id="menuSlotDemo"></div>
        <button type="button" class="menu-it menu-sw" id="devNavSw" role="menuitemcheckbox" aria-checked="true"><span class="sw" aria-hidden="true"></span><span class="menu-t">${t('shell.showDev')}</span></button>
        <button type="button" class="menu-it" id="resetDemoBtn" role="menuitem"><i class="ti ti-restore" aria-hidden="true"></i><span class="menu-t">${t('shell.resetDemo')}</span></button>
      </div>
      <a class="menu-it" href="#/pristupacnost" role="menuitem"><i class="ti ti-accessible" aria-hidden="true"></i><span class="menu-t">${t('shell.a11yStatement')}</span></a>
      <div class="menu-sep" role="separator"></div>
      <button type="button" class="menu-it" role="menuitem"><i class="ti ti-logout" aria-hidden="true"></i><span class="menu-t">${t('shell.logout')}</span></button>
    </div>`;
  // Page-specific menu items: display settings (menuExtra) and demo settings (menuExtraDemo)
  [['menuExtra','menuSlot'],['menuExtraDemo','menuSlotDemo']].forEach(([t,sl])=>{const tpl=shellEl(t),slot=shellEl(sl);if(tpl)slot.replaceWith(tpl.content.cloneNode(true));else slot.remove();});
  shellEl('devNavSw').addEventListener('click',()=>{shellSet('devNav',shellGet('devNav')==='0'?'1':'0');applyDevNav();});
  // The Dev group heading collapses and expands its items (setting 'devNavOpen', default expanded)
  shellEl(SHELL_DEV.gid).addEventListener('click',()=>{shellSet('devNavOpen',shellGet('devNavOpen')==='0'?'1':'0');applyDevNav();});
  applyDevNav();
  // Clicking an item that leads to the current address does nothing (e.g. the active Predlošci item while editing a template leads to the list)
  rail.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&(a.classList.contains('soon')||(a.getAttribute('aria-current')==='page'&&a.href===location.href)))e.preventDefault();});
})();

// The top bar's real height drives the sticky offsets (--topbar-h): table header, details panel, scroll padding
new ResizeObserver(()=>document.documentElement.style.setProperty('--topbar-h',shellEl('top').offsetHeight+'px')).observe(shellEl('top'));
export function applyDevNav(){
  const on=shellGet('devNav')!=='0',open=shellGet('devNavOpen')!=='0',sw=shellEl('devNavSw');
  shellEl('navDev').hidden=!on;if(sw)sw.setAttribute('aria-checked',String(on));
  shellEl('navDevItems').hidden=!open;shellEl(SHELL_DEV.gid).setAttribute('aria-expanded',String(open));
}
// A page with several routes (index.html) changes the active item
export function shellActive(id){
  document.body.dataset.page=id;
  document.querySelectorAll('#rail a[data-nav]').forEach(a=>{const on=a.dataset.nav===id;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
  // The active item stays visible in the scrolling part of the rail
  const act=document.querySelector('#railScroll a[aria-current="page"]');if(act&&!act.closest('[hidden]'))act.scrollIntoView({block:'nearest'});
}

/* ---- Rail: narrow below 900 px, Proširi opens it over the content (closes on outside click or Esc) ---- */
export const narrowRail=matchMedia('(max-width:900px)');
export const railOpen=()=>narrowRail.matches?shellEl('rail').classList.contains('expanded'):!shellEl('rail').classList.contains('collapsed');
export function syncRailBtn(){
  const o=railOpen(),b=shellEl('collapse');
  b.setAttribute('aria-label',t(o?'shell.collapseMenu':'shell.expandMenu'));b.setAttribute('aria-expanded',o);
  b.querySelector('i').className='ti ti-layout-sidebar-left-'+(o?'collapse':'expand');
  b.querySelector('.lbl').textContent=t(o?'shell.collapse':'shell.expand');
}
export function closeRail(){const r=shellEl('rail');if(r.classList.contains('expanded')){r.classList.remove('expanded');syncRailBtn();}}
shellEl('collapse').addEventListener('click',()=>{
  const r=shellEl('rail');
  if(narrowRail.matches)r.classList.toggle('expanded');
  else shellSet('railCollapsed',r.classList.toggle('collapsed')?'1':'0');
  syncRailBtn();
});
narrowRail.addEventListener('change',()=>{shellEl('rail').classList.remove('expanded');syncRailBtn();});
document.addEventListener('click',e=>{if(!e.target.closest('#rail'))closeRail();},true);
syncRailBtn();

/* ---- Profile: menu, theme and density ---- */
/* Profile menu: role="menu" with menuitem, menuitemradio and menuitemcheckbox items; arrows move through the visible items,
   Home/End jump, Escape closes and returns focus to the avatar, Tab closes */
const menuItems=()=>[...shellEl('menu').querySelectorAll('[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox]')].filter(el=>!el.hidden&&el.offsetParent!==null);
export function closeMenu(){shellEl('menu').classList.remove('open');shellEl('avatarBtn').setAttribute('aria-expanded','false');}
function openMenu(focusLast){
  const subj=shellEl('subjSel');shellEl('menuSubj').textContent=subj.options[subj.selectedIndex].text;
  shellEl('menu').classList.add('open');shellEl('avatarBtn').setAttribute('aria-expanded','true');
  const l=menuItems();l.forEach(el=>{el.tabIndex=-1;});
  const first=focusLast?l[l.length-1]:(shellEl('menu').querySelector('[role=menuitemradio][aria-checked=true]')||l[0]);if(first)first.focus();
}
shellEl('avatarBtn').addEventListener('click',()=>{if(shellEl('menu').classList.contains('open'))closeMenu();else openMenu(false);});
shellEl('avatarBtn').addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openMenu(e.key==='ArrowUp');}});
shellEl('menu').addEventListener('keydown',e=>{
  const l=menuItems(),i=l.indexOf(document.activeElement);
  if(['ArrowDown','ArrowRight'].includes(e.key)){e.preventDefault();l[(i+1)%l.length].focus();}
  else if(['ArrowUp','ArrowLeft'].includes(e.key)){e.preventDefault();l[(i-1+l.length)%l.length].focus();}
  else if(e.key==='Home'){e.preventDefault();l[0].focus();}
  else if(e.key==='End'){e.preventDefault();l[l.length-1].focus();}
  else if(e.key==='Tab')closeMenu();
});
document.addEventListener('click',e=>{if(!e.target.closest('#menu')&&!e.target.closest('#avatarBtn'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeRail();if(shellEl('menu').classList.contains('open')){closeMenu();shellEl('avatarBtn').focus();}}});
export const darkMq=matchMedia('(prefers-color-scheme: dark)');
export function applyTheme(v){shellSet('theme',v);shellSeg('#themeSeg',v);document.documentElement.dataset.theme=v==='system'?(darkMq.matches?'dark':'light'):v;}
export function applyDensity(v){shellSet('density',v);shellSeg('#densSeg',v);document.body.dataset.density=v;}
darkMq.addEventListener('change',()=>{if((shellGet('theme')||'system')==='system')applyTheme('system');});
document.querySelectorAll('#themeSeg button').forEach(b=>b.addEventListener('click',()=>applyTheme(b.dataset.v)));
document.querySelectorAll('#densSeg button').forEach(b=>b.addEventListener('click',()=>applyDensity(b.dataset.v)));
applyTheme(shellGet('theme')||'system');
// Prikaz: Light opens the simplified version in light/ (relative path, works on GitHub Pages); the choice is remembered
// in 'paba-view', which both versions share
shellSeg('#viewSeg','advanced');
document.querySelectorAll('#viewSeg button').forEach(b=>b.addEventListener('click',()=>{
  if(b.dataset.v==='advanced')return closeMenu();
  try{localStorage.setItem('paba-view','light');}catch(e){}
  location.href='light/';
}));
try{localStorage.setItem('paba-view','advanced');}catch(e){}
// Language: the dictionaries are loaded before the app starts, so a change reloads the page
shellSeg('#langSeg',lang);
document.querySelectorAll('#langSeg button').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.v)));
applyDensity(shellGet('density')||'comfortable');

/* ---- Subjekt ---- */
shellEl('subjSel').addEventListener('change',e=>{
  const v=e.target.value==='osoba'?'osoba':'firma';
  shellSet('subject',v);
  document.dispatchEvent(new CustomEvent('subjectchange',{detail:v}));
});

/* ---- Reset demo data (Vrati demo podatke, with confirmation) ---- */
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="resetDlg">
  <div class="card dlg" role="alertdialog" aria-modal="true" aria-labelledby="resetTitle" aria-describedby="resetTxt">
    <h3 id="resetTitle">${t('shell.resetTitle')}</h3>
    <p class="sub" id="resetTxt" style="white-space:normal;margin:0 0 14px">${t('shell.resetText')}</p>
    <div class="dlg-actions"><button type="button" class="btn" id="resetNo">${t('common.cancel')}</button><button type="button" class="btn primary" id="resetYes">${t('shell.resetDemo')}</button></div>
  </div>
</div>`);
export function closeReset(){shellEl('resetDlg').classList.remove('open');shellEl('avatarBtn').focus();}
shellEl('resetDemoBtn').addEventListener('click',()=>{closeMenu();shellEl('resetDlg').classList.add('open');trackOpen('resetDlg');setTimeout(()=>shellEl('resetNo').focus(),0);});
shellEl('resetNo').addEventListener('click',closeReset);
registerModal('resetDlg',{close:closeReset});
// Screens drop unsaved changes on the 'reset' notification; then the view reloads from the initial state
shellEl('resetYes').addEventListener('click',()=>{resetDemo();location.reload();});

/* ---- Counters in the rail (live): unsigned orders on Nalozi za potpis, rejected orders on Pregled naloga ---- */
function setBadge(key,n,words){
  document.querySelectorAll(`#rail [data-badge="${key}"]`).forEach(b=>{b.hidden=!n;b.innerHTML=n?`<span aria-hidden="true">${n}</span><span class="vh">, ${tp(words,n)}</span>`:'';});
}
function updateNavBadge(){
  const cnt=st=>TX.filter(t=>t.st===st&&t.amt<0&&isVisible(t.acc)).length;
  setBadge('drafts',cnt('draft'),'shell.badgeDrafts');
  setBadge('rejected',unseenRejected().length,'shell.badgeRejected');
}
subscribe(ev=>{if(['tx','executed','external','reset','rejSeen'].includes(ev.type))updateNavBadge();});
// postavke.js changes the subject (setSubject); the counter is computed after that
document.addEventListener('subjectchange',()=>setTimeout(updateNavBadge,0));
updateNavBadge();

