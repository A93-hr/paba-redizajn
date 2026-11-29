/* Zajednička ljuska svih stranica: navigacijska traka (rail), gornja traka (subjekt, obavijesti, profil), tema i gustoća prikaza.
   Stranica zadaje:
   - <nav class="rail" id="rail"> i <header class="top" id="top"> kao prazna mjesta koja se ovdje popunjavaju,
   - <body data-page="..."> (id aktivne stavke iz SHELL_NAV) i po želji data-search="tekst" za gumb pretrage (Ctrl K, id openPal),
   - <template id="menuExtra"> sa stavkama izbornika profila koje vrijede samo za tu stranicu.
   Promjena subjekta sprema se u store (postavka 'subject') i šalje događaj 'subjectchange' (detail: 'firma' | 'osoba').
   Modul se izvršava pri uvozu i odmah iscrtava ljusku, pa ga ulazni modul stranice uvozi prije ekrana. */
import {TX,getSetting,isVisible,resetDemo,setSetting,subscribe} from '../core/store.js';
import {plural} from '../core/util.js';
import {registerModal,trackOpen} from './common.js';
// Stavke izbornika; grupa (Plaćanja) je oznaka s uvučenim podstavkama i uvijek je otvorena; badge 'drafts' broji nepotpisane naloge
export const SHELL_NAV=[
  {id:'promet',l:'Računi i promet',i:'layout-dashboard',href:'#/'},
  {id:'izvodi',l:'Izvodi',i:'file-text',href:'#/izvodi'},
  {group:'Plaćanja',gid:'navGrpPay',items:[
    {id:'placanja',l:'Novo plaćanje',i:'send',href:'#/novo-placanje'},
    {id:'pregled',l:'Pregled naloga',i:'list-check',href:'#/pregled-naloga',badge:'drafts'},
    {id:'datoteke',l:'Nalozi iz datoteke',i:'file-import',href:'#/nalozi-iz-datoteke'},
    {id:'predlosci',l:'Predlošci',i:'template',href:'#/predlosci'}]},
  {id:'zahtjevi',l:'Zahtjevi',i:'message-2',href:'#/zahtjevi'},
  {id:'kartice',l:'Kartice',i:'credit-card'},
  {id:'stednja',l:'Štednja',i:'pig-money'},
  {id:'krediti',l:'Krediti',i:'cash-banknote'},
  {id:'mjenjacnica',l:'Mjenjačnica',i:'arrows-exchange',href:'#/mjenjacnica'}];
// Dev group (documentation and style guide) sits at the bottom of the rail, above Sklopi; setting 'devNav' (default on)
export const SHELL_DEV={group:'Dev',gid:'navGrpDev',items:[
  {id:'devdocs',l:'Dokumentacija',i:'book-2',href:'#/dev/docs'},
  {id:'devstil',l:'Stilski vodič',i:'palette',href:'#/dev/stil'}]};
export const SHELL_SUBJECTS=[['firma','Firma d.o.o.'],['osoba','Marko Horvat (osobno)']];
// Postavke ljuske čuvaju se u store.js
export const shellGet=k=>{const v=getSetting(k);return v===undefined?null:v;};
export const shellSet=(k,v)=>setSetting(k,v);
export const shellSeg=(id,v)=>document.querySelectorAll(id+' button[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)));
export const shellEl=id=>document.getElementById(id);

// Stavka izbornika; title daje oznaku i u sklopljenom izborniku (samo ikone)
function navLink(n,page,sub){
  const on=n.id===page,cls=[sub?'sub':'',on?'on':'',n.href?'':'soon'].filter(Boolean).join(' ');
  return `<a href="${n.href||'#'}" data-nav="${n.id}" title="${n.href?n.l:n.l+' (u izradi)'}"${cls?` class="${cls}"`:''}${on?' aria-current="page"':''}${n.href?'':' aria-disabled="true"'}><i class="ti ti-${n.i}" aria-hidden="true"></i><span class="lbl">${n.l}</span>${n.badge?`<span class="nav-badge" data-badge="${n.badge}" hidden></span>`:''}</a>`;
}
(function renderShell(){
  const B=document.body,page=B.dataset.page||'',search=B.dataset.search;
  const rail=shellEl('rail'),top=shellEl('top');
  // Sklopljen navbar na širokom ekranu vrijedi za sve stranice
  if(shellGet('railCollapsed')==='1')rail.classList.add('collapsed');
  rail.innerHTML=`<div class="logo"><i class="ti ti-building-bank" aria-hidden="true"></i><span class="lbl">Partner banka</span></div>
  <div class="nav">${SHELL_NAV.map(n=>n.group?`<nav class="nav-grp" aria-labelledby="${n.gid}"><div class="nav-gh" id="${n.gid}"><span class="lbl">${n.group}</span></div>${n.items.map(x=>navLink(x,page,true)).join('')}</nav>`:navLink(n,page,false)).join('')}</div>
  <div class="nav nav-dev" id="navDev"><nav class="nav-grp" aria-labelledby="${SHELL_DEV.gid}"><div class="nav-gh" id="${SHELL_DEV.gid}"><span class="lbl">${SHELL_DEV.group}</span></div>${SHELL_DEV.items.map(x=>navLink(x,page,true)).join('')}</nav></div>
  <div class="foot"><button class="ghost" id="collapse" aria-label="Sklopi izbornik"><i class="ti ti-layout-sidebar-left-collapse" style="font-size:20px" aria-hidden="true"></i><span class="lbl">Sklopi</span></button></div>`;

  const subj=shellGet('subject')==='osoba'?'osoba':'firma';
  top.innerHTML=`${search?`<button class="search" id="openPal"><i class="ti ti-search" aria-hidden="true"></i><span class="t">${search}</span><kbd>Ctrl K</kbd></button>`:''}
    <select class="sel" id="subjSel" aria-label="Subjekt">${SHELL_SUBJECTS.map(([v,l])=>`<option value="${v}"${v===subj?' selected':''}>${l}</option>`).join('')}</select>
    <span class="demo-tag" title="Demo prototip: svi računi, osobe i iznosi su izmišljeni">${'<i class="ti ti-flask" aria-hidden="true"></i>'}<span class="dt-long">Demo prototip · izmišljeni podaci</span><span class="dt-short" aria-hidden="true">Demo</span></span>
    <button class="ghost dot" aria-label="Obavijesti (3 nove)" style="margin-left:auto"><i class="ti ti-bell" style="font-size:20px" aria-hidden="true"></i></button>
    <button class="ghost msg-btn" id="noticeBtn" aria-haspopup="dialog" aria-label="Poruke banke" title="Poruke banke"><i class="ti ti-mail" style="font-size:20px" aria-hidden="true"></i><span class="nav-badge msg-badge" id="noticeBadge" hidden></span></button>
    <button class="avatar" id="avatarBtn" aria-haspopup="true" aria-expanded="false" aria-label="Profil i postavke">MH</button>
    <div class="menu card" id="menu" role="menu">
      <div style="font-weight:600">Marko Horvat</div>
      <div style="font-size:12px;color:var(--text-3)">Ovlaštena osoba · 2 potpisa</div>
      <label>Tema</label>
      <div class="seg" id="themeSeg"><button data-v="system">Sustav</button><button data-v="light">Svijetla</button><button data-v="dark">Tamna</button></div>
      <label>Gustoća prikaza</label>
      <div class="seg" id="densSeg"><button data-v="comfortable">Udobno</button><button data-v="compact">Kompaktno</button></div>
      <div id="menuSlot"></div>
      <div style="border-top:1px solid var(--border);margin:12px 0 6px"></div>
      <a class="ghost" href="#/administracija-zahtjeva" id="reqAdminLink" style="width:100%;justify-content:flex-start"><i class="ti ti-adjustments-cog" aria-hidden="true"></i>Administracija zahtjeva (demo)</a>
      <button class="ghost" id="resetDemoBtn" style="width:100%;justify-content:flex-start"><i class="ti ti-restore" aria-hidden="true"></i>Vrati demo podatke</button>
      <button class="ghost" style="width:100%;justify-content:flex-start"><i class="ti ti-logout" aria-hidden="true"></i>Odjava</button>
    </div>`;
  const extra=shellEl('menuExtra'),slot=shellEl('menuSlot');
  if(extra)slot.replaceWith(extra.content.cloneNode(true));else slot.remove();
  const dsw=shellEl('devNavSw');
  if(dsw)dsw.addEventListener('change',()=>{shellSet('devNav',dsw.checked?'1':'0');applyDevNav();});
  applyDevNav();
  // Klik na stavku koja vodi na trenutnu adresu ne radi ništa (npr. aktivna stavka Predlošci na uređivanju predloška vodi na popis)
  rail.addEventListener('click',e=>{const a=e.target.closest('a');if(a&&(a.classList.contains('soon')||(a.getAttribute('aria-current')==='page'&&a.href===location.href)))e.preventDefault();});
})();

export function applyDevNav(){const on=shellGet('devNav')!=='0',sw=shellEl('devNavSw');shellEl('navDev').hidden=!on;if(sw)sw.checked=on;}
// Stranica s više ruta (index.html: promet i novo plaćanje) mijenja aktivnu stavku
export function shellActive(id){
  document.body.dataset.page=id;
  document.querySelectorAll('#rail a[data-nav]').forEach(a=>{const on=a.dataset.nav===id;a.classList.toggle('on',on);if(on)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
}

/* ---- Navbar: ispod 900 px je uzak, Proširi ga otvara preko sadržaja (zatvara se klikom izvan ili Esc) ---- */
export const narrowRail=matchMedia('(max-width:900px)');
export const railOpen=()=>narrowRail.matches?shellEl('rail').classList.contains('expanded'):!shellEl('rail').classList.contains('collapsed');
export function syncRailBtn(){
  const o=railOpen(),b=shellEl('collapse');
  b.setAttribute('aria-label',o?'Sklopi izbornik':'Proširi izbornik');b.setAttribute('aria-expanded',o);
  b.querySelector('i').className='ti ti-layout-sidebar-left-'+(o?'collapse':'expand');
  b.querySelector('.lbl').textContent=o?'Sklopi':'Proširi';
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

/* ---- Profil: izbornik, tema i gustoća ---- */
export function closeMenu(){shellEl('menu').classList.remove('open');shellEl('avatarBtn').setAttribute('aria-expanded','false');}
shellEl('avatarBtn').addEventListener('click',()=>{const o=shellEl('menu').classList.toggle('open');shellEl('avatarBtn').setAttribute('aria-expanded',o);});
document.addEventListener('click',e=>{if(!e.target.closest('#menu')&&!e.target.closest('#avatarBtn'))closeMenu();});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeRail();if(shellEl('menu').classList.contains('open')){closeMenu();shellEl('avatarBtn').focus();}}});
export const darkMq=matchMedia('(prefers-color-scheme: dark)');
export function applyTheme(v){shellSet('theme',v);shellSeg('#themeSeg',v);document.documentElement.dataset.theme=v==='system'?(darkMq.matches?'dark':'light'):v;}
export function applyDensity(v){shellSet('density',v);shellSeg('#densSeg',v);document.body.dataset.density=v;}
darkMq.addEventListener('change',()=>{if((shellGet('theme')||'system')==='system')applyTheme('system');});
document.querySelectorAll('#themeSeg button').forEach(b=>b.addEventListener('click',()=>applyTheme(b.dataset.v)));
document.querySelectorAll('#densSeg button').forEach(b=>b.addEventListener('click',()=>applyDensity(b.dataset.v)));
applyTheme(shellGet('theme')||'system');
applyDensity(shellGet('density')||'comfortable');

/* ---- Subjekt ---- */
shellEl('subjSel').addEventListener('change',e=>{
  const v=e.target.value==='osoba'?'osoba':'firma';
  shellSet('subject',v);
  document.dispatchEvent(new CustomEvent('subjectchange',{detail:v}));
});

/* ---- Vrati demo podatke (s potvrdom) ---- */
document.body.insertAdjacentHTML('beforeend',`<div class="overlay" id="resetDlg">
  <div class="card dlg" role="alertdialog" aria-modal="true" aria-labelledby="resetTitle" aria-describedby="resetTxt">
    <h3 id="resetTitle">Vratiti demo podatke?</h3>
    <p class="sub" id="resetTxt" style="white-space:normal;margin:0 0 14px">Računi, promet i nalozi vraćaju se na početno stanje. Brišu se spremljeni predlošci, postavke dostave izvoda i oznake preuzetih izvoda. Postavke prikaza ostaju.</p>
    <div class="dlg-actions"><button type="button" class="btn" id="resetNo">Odustani</button><button type="button" class="btn primary" id="resetYes">Vrati demo podatke</button></div>
  </div>
</div>`);
export function closeReset(){shellEl('resetDlg').classList.remove('open');shellEl('avatarBtn').focus();}
shellEl('resetDemoBtn').addEventListener('click',()=>{closeMenu();shellEl('resetDlg').classList.add('open');trackOpen('resetDlg');setTimeout(()=>shellEl('resetNo').focus(),0);});
shellEl('resetNo').addEventListener('click',closeReset);
registerModal('resetDlg',{close:closeReset});
// Stranice na obavijest 'reset' odbacuju nespremljene izmjene; zatim se prikaz učitava iznova iz početnog stanja
shellEl('resetYes').addEventListener('click',()=>{resetDemo();location.reload();});

/* ---- Brojač nepotpisanih naloga u izborniku (uživo) ---- */
function updateNavBadge(){
  const n=TX.filter(t=>t.st==='draft'&&isVisible(t.acc)).length;
  document.querySelectorAll('#rail [data-badge="drafts"]').forEach(b=>{b.hidden=!n;b.innerHTML=n?`<span aria-hidden="true">${n}</span><span class="vh">, ${n} ${plural(n,'nepotpisan nalog','nepotpisana naloga','nepotpisanih naloga')}</span>`:'';});
}
subscribe(ev=>{if(['tx','executed','external','reset'].includes(ev.type))updateNavBadge();});
// Subjekt mijenja postavke.js (setSubject); brojač se računa nakon toga
document.addEventListener('subjectchange',()=>setTimeout(updateNavBadge,0));
updateNavBadge();

