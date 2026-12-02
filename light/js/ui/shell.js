/* Light shell: navigation (on desktop it can be collapsed to icons, setting railCollapsed; below 900 px a drawer opened by
   the burger button; the Dev group collapses, setting devNavOpen), top bar (burger, client, demo label,
   profile) and the profile menu: Prikaz Light / Advanced, Jezik, Tema (Sustav, Svijetla, Tamna), Broj računa (Dev), Prikaži Dev
   sekciju, Vrati demo podatke, Izjava o pristupačnosti, Odjava.
   The module renders the shell on import, so main.js imports it before the screens. */
import {LANGS,lang,setLang,t,tp} from '../core/i18n.js';
import {TX,accN,getSetting,countedAccounts,isVisible,loadN,nKey,resetDemo,setSetting,state,storeNewer,subscribe,unseenRejected,visible} from '../core/store.js';
import {$} from '../core/util.js';
import {registerModal,setSeg,trackOpen} from './common.js';
// The shared preference that remembers the chosen version (the advanced profile menu writes the same key)
export const VIEW_KEY='paba-view';
// Labels come from the dictionaries (nav.<id>); badge 'drafts' counts unsigned orders (neutral), 'rejected' rejected orders not opened yet on Pregled naloga
export const SHELL_NAV=[
  {id:'racuni',l:t('nav.promet'),i:'layout-dashboard',href:'#/'},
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
// Dev group (not translated, hidden with "Prikaži Dev sekciju"); its screens come in the Dev part of Light
export const SHELL_DEV={group:'Dev',gid:'navGrpDev',items:[
  {id:'devdocs',l:'Dokumentacija',i:'book-2',href:'#/dev/docs'},
  {id:'devstil',l:'Stilski vodič',i:'palette',href:'#/dev/stil'},
  {id:'deva11y',l:'Pristupačnost',i:'accessible',href:'#/dev/a11y'},
  {id:'devtests',l:'Testovi',i:'test-pipe',href:'#/dev/testovi'},
  {id:'devi18n',l:'Lokalizacija',i:'language',href:'#/dev/lokalizacija'},
  {id:'devpain',l:'Generator pain.001',i:'file-code',href:'#/dev/pain001'},
  {id:'devhub',l:'Generator HUB-3',i:'barcode',href:'#/dev/hub3'},
  {id:'devzahtjevi',l:'Administracija zahtjeva',i:'adjustments-cog',href:'#/dev/zahtjevi'}]};
const SUBJECTS=[['firma','Firma d.o.o.'],['osoba',t('shell.subjPersonal',{name:'Marko Horvat'})]];

const link=(n,sub)=>`<a href="${n.href}" data-nav="${n.id}" title="${n.l}"${sub?' class="sub"':''}><i class="ti ti-${n.i}" aria-hidden="true"></i><span class="lbl">${n.l}</span>${n.badge?`<span class="nav-badge${n.badge==='drafts'?' nb-info':''}" data-badge="${n.badge}" hidden></span>`:''}</a>`;
(function render(){
  $('#rail').innerHTML=`<div class="logo"><i class="ti ti-building-bank" aria-hidden="true"></i><span class="lbl">Partner banka</span><span class="badge b-neu l-tag">Light</span></div>
  <div class="rail-scroll" id="railScroll"><div class="nav">${SHELL_NAV.map(n=>n.group?`<nav class="nav-grp" aria-labelledby="${n.gid}"><div class="nav-gh" id="${n.gid}"><span class="lbl">${n.group}</span></div>${n.items.map(x=>link(x,true)).join('')}</nav>`:link(n,false)).join('')}</div>
    <div class="nav nav-dev" id="navDev"${SHELL_DEV.items.length?'':' hidden'}><nav class="nav-grp" aria-labelledby="${SHELL_DEV.gid}"><button type="button" class="nav-gh nav-gh-btn" id="${SHELL_DEV.gid}" aria-expanded="true" aria-controls="navDevItems" title="Sklopi ili proširi Dev sekciju"><span class="lbl">Dev</span><i class="ti ti-chevron-down nav-gh-ic" aria-hidden="true"></i></button><div id="navDevItems">${SHELL_DEV.items.map(x=>link(x,true)).join('')}</div></nav></div></div>
  <div class="foot"><a class="ghost rail-a11y" href="#/pristupacnost" data-nav="a11y"><i class="ti ti-accessible" aria-hidden="true"></i><span class="lbl">${t('shell.a11y')}</span></a><button type="button" class="ghost" id="collapse" aria-label="${t('shell.collapseMenu')}" aria-expanded="true"><i class="ti ti-layout-sidebar-left-collapse" aria-hidden="true"></i><span class="lbl">${t('shell.collapse')}</span></button></div>`;
  if(getSetting('railCollapsed')==='1')$('#rail').classList.add('collapsed');
  const subj=state.subj;
  $('#top').innerHTML=`<button type="button" class="ghost l-burger" id="burger" aria-expanded="false" aria-controls="rail" aria-label="${t('lt.shell.menu')}"><i class="ti ti-menu-2" style="font-size:22px" aria-hidden="true"></i></button>
    <select class="sel" id="subjSel" aria-label="${t('shell.subject')}">${SUBJECTS.map(([v,l])=>`<option value="${v}"${v===subj?' selected':''}>${l}</option>`).join('')}</select>
    <span class="demo-tag" title="${t('shell.demoTitle')}"><i class="ti ti-flask" aria-hidden="true"></i><span class="dt-long">${t('shell.demoLong')}</span><span class="dt-short" aria-hidden="true">Demo</span></span>
    <span class="notif-wrap" id="notifWrap"><button class="ghost msg-btn" id="notifBtn" aria-haspopup="dialog" aria-expanded="false" aria-controls="notifPop" aria-label="${t('shell.notifications')}" title="${t('shell.notifications')}"><i class="ti ti-bell" aria-hidden="true"></i><span class="nav-badge msg-badge" id="notifBadge" hidden></span></button></span>
    <button class="ghost msg-btn" id="noticeBtn" aria-haspopup="dialog" aria-label="${t('shell.notices')}" title="${t('shell.notices')}"><i class="ti ti-mail" aria-hidden="true"></i><span class="nav-badge msg-badge" id="noticeBadge" hidden></span></button>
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
      </div>
      <div class="menu-sec" role="group" aria-labelledby="mhDemo"><div class="menu-h" id="mhDemo" role="presentation">Demo</div>
        <div class="menu-l" id="mlN" role="presentation">${t('lt.shell.accCount')} <span class="badge b-neu dev-badge">Dev</span></div>
        <div class="seg small menu-seg" id="nSeg" role="group" aria-labelledby="mlN">${[1,2,3,4,5,6,7].map(n=>`<button type="button" role="menuitemradio" data-v="${n}">${n}</button>`).join('')}</div>
        <button type="button" class="menu-it menu-sw" id="devNavSw" role="menuitemcheckbox" aria-checked="true"><span class="sw" aria-hidden="true"></span><span class="menu-t">${t('shell.showDev')}</span></button>
        <button type="button" class="menu-it" id="resetDemoBtn" role="menuitem"><i class="ti ti-restore" aria-hidden="true"></i><span class="menu-t">${t('shell.resetDemo')}</span></button>
      </div>
      <a class="menu-it" href="#/pristupacnost" role="menuitem"><i class="ti ti-accessible" aria-hidden="true"></i><span class="menu-t">${t('shell.a11yStatement')}</span></a>
      <div class="menu-sep" role="separator"></div>
      <button type="button" class="menu-it" role="menuitem"><i class="ti ti-logout" aria-hidden="true"></i><span class="menu-t">${t('shell.logout')}</span></button>
    </div>`;
  if(storeNewer)$('#storeNewer').hidden=false;
})();

/* ---- Active item ---- */
export function shellActive(id){
  document.body.dataset.page=id;
  document.querySelectorAll('#rail a[data-nav]').forEach(a=>{const on=a.dataset.nav===id;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
}

/* ---- Navigation drawer below 900 px ---- */
const narrow=matchMedia('(max-width:900px)');
export function closeRail(focus){
  if(!$('#rail').classList.contains('open'))return;
  $('#rail').classList.remove('open');$('#railBack').hidden=true;$('#burger').setAttribute('aria-expanded','false');
  document.documentElement.classList.remove('drawer-lock');
  if(focus)$('#burger').focus();
}
function openRail(){
  $('#rail').classList.add('open');$('#railBack').hidden=false;$('#burger').setAttribute('aria-expanded','true');
  document.documentElement.classList.add('drawer-lock');
  const f=$('#rail a.on')||$('#rail a');if(f)f.focus();
}
$('#burger').addEventListener('click',()=>$('#rail').classList.contains('open')?closeRail(true):openRail());
$('#railBack').addEventListener('click',()=>closeRail(true));
$('#rail').addEventListener('click',e=>{if(e.target.closest('a')&&narrow.matches)closeRail(false);});
narrow.addEventListener('change',()=>closeRail(false));
// While the drawer is open, Tab stays in it and Escape closes it
document.addEventListener('keydown',e=>{
  if(!$('#rail').classList.contains('open'))return;
  if(e.key==='Escape'){e.preventDefault();closeRail(true);return;}
  if(e.key!=='Tab')return;
  const f=[...$('#rail').querySelectorAll('a[href],button')].filter(x=>x.offsetParent!==null);if(!f.length)return;
  const i=f.indexOf(document.activeElement);
  if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus();}else if(!e.shiftKey&&(i===-1||i===f.length-1)){e.preventDefault();f[0].focus();}
});

/* ---- Profile menu (role="menu": arrows, Home/End, Escape returns to the avatar, Tab closes) ---- */
const menuItems=()=>[...$('#menu').querySelectorAll('[role=menuitem],[role=menuitemradio],[role=menuitemcheckbox]')].filter(el=>el.offsetParent!==null);
export function closeMenu(){$('#menu').classList.remove('open');$('#avatarBtn').setAttribute('aria-expanded','false');}
function openMenu(last){
  $('#menuSubj').textContent=$('#subjSel').options[$('#subjSel').selectedIndex].text;
  $('#menu').classList.add('open');$('#avatarBtn').setAttribute('aria-expanded','true');
  const l=menuItems();l.forEach(el=>{el.tabIndex=-1;});
  const f=last?l[l.length-1]:($('#menu [role=menuitemradio][aria-checked=true]')||l[0]);if(f)f.focus();
}
$('#avatarBtn').addEventListener('click',()=>$('#menu').classList.contains('open')?closeMenu():openMenu(false));
$('#avatarBtn').addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();openMenu(e.key==='ArrowUp');}});
$('#menu').addEventListener('keydown',e=>{
  const l=menuItems(),i=l.indexOf(document.activeElement);
  if(['ArrowDown','ArrowRight'].includes(e.key)){e.preventDefault();l[(i+1)%l.length].focus();}
  else if(['ArrowUp','ArrowLeft'].includes(e.key)){e.preventDefault();l[(i-1+l.length)%l.length].focus();}
  else if(e.key==='Home'){e.preventDefault();l[0].focus();}
  else if(e.key==='End'){e.preventDefault();l[l.length-1].focus();}
  else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeMenu();$('#avatarBtn').focus();}
  else if(e.key==='Tab')closeMenu();
});
document.addEventListener('click',e=>{if(!e.target.closest('#menu')&&!e.target.closest('#avatarBtn'))closeMenu();});

// Prikaz: the choice is remembered (paba-view) and the other version opens (relative path, works on GitHub Pages)
setSeg('#viewSeg','light');
document.querySelectorAll('#viewSeg button').forEach(b=>b.addEventListener('click',()=>{
  if(b.dataset.v==='light')return closeMenu();
  try{localStorage.setItem(VIEW_KEY,'advanced');}catch(e){}
  location.href='../';
}));
try{localStorage.setItem(VIEW_KEY,'light');}catch(e){}
setSeg('#langSeg',lang);
document.querySelectorAll('#langSeg button').forEach(b=>b.addEventListener('click',()=>setLang(b.dataset.v)));
// Tema: Sustav follows the operating system; the setting is shared with the advanced version (same store)
export const darkMq=matchMedia('(prefers-color-scheme: dark)');
export function applyTheme(v){setSetting('theme',v);setSeg('#themeSeg',v);document.documentElement.dataset.theme=v==='system'?(darkMq.matches?'dark':'light'):v;}
darkMq.addEventListener('change',()=>{if((getSetting('theme')||'system')==='system')applyTheme('system');});
document.querySelectorAll('#themeSeg button').forEach(b=>b.addEventListener('click',()=>applyTheme(b.dataset.v)));
applyTheme(getSetting('theme')||'system');

// Broj računa (mock setting, per client); only as many choices as the client has accounts
export function syncAccCount(){
  const max=countedAccounts(state.subj).length;
  document.querySelectorAll('#nSeg button').forEach(b=>{b.hidden=+b.dataset.v>max;});
  setSeg('#nSeg',state.n);
}
document.querySelectorAll('#nSeg button').forEach(b=>b.addEventListener('click',()=>{
  const n=Math.min(+b.dataset.v,countedAccounts(state.subj).length);
  state.n=n;setSetting(nKey(state.subj),String(n));syncAccCount();
  if(state.acc!=='all'&&!isVisible(state.acc))state.acc=visible()[0].id;
  document.dispatchEvent(new CustomEvent('accountschange'));
}));
syncAccCount();

// Dev section switch (the same setting as in the advanced version)
export function applyDevNav(){
  const on=getSetting('devNav')!=='0',open=getSetting('devNavOpen')!=='0';
  $('#devNavSw').setAttribute('aria-checked',String(on));
  $('#navDev').hidden=!on||!SHELL_DEV.items.length;
  $('#navDevItems').hidden=!open;$('#'+SHELL_DEV.gid).setAttribute('aria-expanded',String(open));
}
$('#devNavSw').addEventListener('click',()=>{setSetting('devNav',getSetting('devNav')==='0'?'1':'0');applyDevNav();});
// The Dev heading collapses and expands its items (the same setting as in the advanced version)
$('#'+SHELL_DEV.gid).addEventListener('click',()=>{setSetting('devNavOpen',getSetting('devNavOpen')==='0'?'1':'0');applyDevNav();});

/* ---- Collapsing the navigation on desktop (icons only; the same setting as in the advanced version) ---- */
function syncCollapse(){
  const c=$('#rail').classList.contains('collapsed'),b=$('#collapse');
  b.setAttribute('aria-label',t(c?'shell.expandMenu':'shell.collapseMenu'));b.setAttribute('aria-expanded',String(!c));
  b.querySelector('i').className='ti ti-layout-sidebar-left-'+(c?'expand':'collapse');b.querySelector('.lbl').textContent=t(c?'shell.expand':'shell.collapse');
}
$('#collapse').addEventListener('click',()=>{setSetting('railCollapsed',$('#rail').classList.toggle('collapsed')?'1':'0');syncCollapse();});
syncCollapse();
applyDevNav();

/* ---- Client (subject) ---- */
$('#subjSel').addEventListener('change',e=>{
  state.subj=e.target.value==='osoba'?'osoba':'firma';setSetting('subject',state.subj);
  state.n=loadN(state.subj);state.acc=accN()>1?'all':visible()[0].id;syncAccCount();
  document.dispatchEvent(new CustomEvent('accountschange'));
  // The copied flows (form, signing) listen to the advanced event name
  document.dispatchEvent(new CustomEvent('subjectchange',{detail:state.subj}));
});

/* ---- Reset demo data (with confirmation) ---- */
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="resetDlg">
  <div class="card dlg" role="alertdialog" aria-modal="true" aria-labelledby="resetTitle" aria-describedby="resetTxt">
    <h3 id="resetTitle">${t('shell.resetTitle')}</h3>
    <p class="sub l-wrap" id="resetTxt">${t('shell.resetText')}</p>
    <div class="dlg-actions"><button type="button" class="btn" id="resetNo">${t('common.cancel')}</button><button type="button" class="btn primary" id="resetYes">${t('shell.resetDemo')}</button></div>
  </div></div>`);
const closeReset=()=>{$('#resetDlg').classList.remove('open');$('#avatarBtn').focus();};
$('#resetDemoBtn').addEventListener('click',()=>{closeMenu();$('#resetDlg').classList.add('open');trackOpen('resetDlg');setTimeout(()=>$('#resetNo').focus(),0);});
$('#resetNo').addEventListener('click',closeReset);
registerModal('resetDlg',{close:closeReset});
$('#resetYes').addEventListener('click',()=>{resetDemo();location.reload();});

/* ---- Counters (live): unsigned orders (informative) and rejected orders ---- */
function setBadge(key,n,word){document.querySelectorAll(`#rail [data-badge="${key}"]`).forEach(b=>{b.hidden=!n;b.innerHTML=n?`<span aria-hidden="true">${n}</span><span class="vh">, ${tp(word,n)}</span>`:'';});}
export function updateNavBadges(){
  const cnt=st=>TX.filter(x=>x.st===st&&x.amt<0&&isVisible(x.acc)).length;
  setBadge('drafts',cnt('draft'),'shell.badgeDrafts');setBadge('rejected',unseenRejected().length,'shell.badgeRejected');
}
subscribe(ev=>{if(['tx','executed','external','reset','rejSeen'].includes(ev.type))updateNavBadges();});
document.addEventListener('accountschange',updateNavBadges);
updateNavBadges();
// The real top bar height drives sticky offsets
new ResizeObserver(()=>document.documentElement.style.setProperty('--topbar-h',$('#top').offsetHeight+'px')).observe($('#top'));
