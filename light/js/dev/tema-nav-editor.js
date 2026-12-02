/* Light copy of ../js/dev/tema-nav-editor.js in the advanced version. */
/* Theme editor, navigation: order, labels and icons of the rail items (SHELL_NAV) on the demo screen. Drag and drop in the
   demo or in the list "Navigacija" (up and down buttons as the keyboard and touch alternative); a double click on a demo item
   or "Uredi" in the list opens a small dialog with the label and an icon picker. The navigation lives in the theme draft
   (vals.nav), so it goes into the JSON and the prompt; the app's own rail is not changed. */
import {NAV_ICONS,NAV_LABEL_MAX,navDiff,navIndex,navKey,navMove,navSet} from '../core/tema-nav.js';
import {SHELL_NAV} from '../ui/shell.js';
import {announce,esc} from '../ui/common.js';
const ico=i=>`<i class="ti ti-${i}" aria-hidden="true"></i>`;
const SOON=new Set(SHELL_NAV.flatMap(n=>n.items||[n]).filter(n=>!n.href).map(n=>n.id));
const DEMO_BADGE={potpis:3,pregled:1};
const ICO_COLS=8;
// ctx: {root, base, vals(), save(vals), changed()}
const nv={ctx:null,on:'promet',pop:null,drag:null};
const $n=sel=>nv.ctx.root.querySelector(sel);
const navOf=()=>nv.ctx.vals().nav;
const baseOf=k=>navIndex(nv.ctx.base.nav)[k].n;
function setNav(nav,msg){const v=nv.ctx.vals();v.nav=nav;nv.ctx.save(v);renderNav();nv.ctx.changed();if(msg)announce(msg);}

/* ---- Markup ---- */
function demoItem(x,parent){
  const cls=[parent?'sub':'',x.id===nv.on?'on':'',SOON.has(x.id)?'soon':''].filter(Boolean).join(' ');
  return `<a${cls?` class="${cls}"`:''} draggable="true" data-nk="${x.id}" data-np="${parent||''}">${ico(x.i)}<span>${esc(x.l)}</span>${DEMO_BADGE[x.id]?`<span class="nav-badge${x.id==='potpis'?' nb-info':''}">${DEMO_BADGE[x.id]}</span>`:''}</a>`;
}
const demoNavHTML=nav=>nav.map(n=>n.gid?`<div class="te-nav-grp" draggable="true" data-nk="${n.gid}" data-np=""><div class="nav-gh"><span>${esc(n.l)}</span></div>${n.items.map(x=>demoItem(x,n.gid)).join('')}</div>`:demoItem(n,null)).join('');
function rowHTML(n,parent,i,len){
  const k=navKey(n),b=baseOf(k),ch=b.l!==n.l||(!n.gid&&b.i!==n.i);
  return `<li class="te-nrow${parent?' sub':''}${n.gid?' grp':''}" draggable="true" data-nk="${k}" data-np="${parent||''}">
    <span class="te-ngrip" aria-hidden="true">${ico('grip-vertical')}</span><span class="te-nico" aria-hidden="true">${ico(n.gid?'folder':n.i)}</span>
    <span class="te-nlab">${esc(n.l)}${n.gid?' <span class="sub">(grupa)</span>':''}${ch?' <span class="badge b-neu">izmijenjeno</span>':''}</span>
    <button type="button" class="ghost ia" data-nmove="${k}|-1" aria-label="Pomakni gore: ${esc(n.l)}" title="Pomakni gore"${i===0?' disabled':''}>${ico('arrow-up')}</button>
    <button type="button" class="ghost ia" data-nmove="${k}|1" aria-label="Pomakni dolje: ${esc(n.l)}" title="Pomakni dolje"${i===len-1?' disabled':''}>${ico('arrow-down')}</button>
    <button type="button" class="ghost ia" data-nedit="${k}" aria-haspopup="dialog" aria-label="Uredi: ${esc(n.l)}" title="Uredi naziv${n.gid?'':' i ikonu'}">${ico('pencil')}</button></li>`;
}
export const navPanelHTML=()=>`<fieldset class="te-grp" id="teNavGrp"><legend>Navigacija (demo, JSON i prompt)</legend>
  <p class="te-nhint">Povucite stavku (u demu ili ovdje) ili koristite strelice; dvoklik na stavku u demu ili Uredi mijenja naziv i ikonu. Aplikacija ostaje ista dok se promjena ne unese u kod (prompt).</p>
  <ol class="te-navlist" id="teNavList" aria-label="Redoslijed navigacije"></ol>
  <button type="button" class="btn" id="teNavReset">${ico('arrow-back-up')}Vrati zadanu navigaciju</button></fieldset>`;
export function renderNav(){
  const nav=navOf(),list=$n('#teNavList'),demo=$n('#teDemoNav');if(!nav)return;
  if(demo)demo.innerHTML=demoNavHTML(nav);
  if(list)list.innerHTML=nav.map((n,i)=>rowHTML(n,null,i,nav.length)+(n.items||[]).map((x,j)=>rowHTML(x,n.gid,j,n.items.length)).join('')).join('');
  const r=$n('#teNavReset');if(r)r.disabled=!navDiff(nv.ctx.base.nav,nav).length;
}
// Number of navigation changes (for the editor's status line)
export const navChanges=()=>navDiff(nv.ctx.base.nav,navOf()).length;

/* ---- Moving ---- */
const siblings=(nav,k)=>{const p=navIndex(nav)[k].parent;return(p?nav.find(n=>n.gid===p).items:nav).map(navKey);};
function moveTo(k,to){
  const nav=navMove(navOf(),k,to),l=navIndex(nav)[k].n.l,pos=siblings(nav,k).indexOf(k)+1;
  setNav(nav,`${l}: ${pos}. mjesto od ${siblings(nav,k).length}.`);
}
function dropTarget(e){
  const box=e.target.closest('.te-demo,.te-navlist');if(!box||!nv.drag||nv.drag.box!==box)return null;
  let el=e.target.closest('[data-nk]');if(!el)return null;
  // A top-level item dragged over a sub-item targets that item's group
  if(!nv.drag.np&&el.dataset.np)el=box.querySelector(`[data-nk="${el.dataset.np}"]`);
  if(!el||el.dataset.np!==nv.drag.np||el.dataset.nk===nv.drag.k)return null;
  const r=el.getBoundingClientRect();
  return{el,after:e.clientY>r.top+r.height/2};
}
const clearMarks=()=>nv.ctx.root.querySelectorAll('.te-dropb,.te-dropa,.dragging').forEach(x=>x.classList.remove('te-dropb','te-dropa','dragging'));

/* ---- Edit dialog: label and icon ---- */
function iconsFor(k,cur){const b=baseOf(k).i;return[...new Set([b,...NAV_ICONS,cur])];}
function openPop(k,anchor){
  closePop(false);
  const n=navIndex(navOf())[k].n,el=document.createElement('div');
  el.className='te-navpop card';el.id='teNavPop';el.setAttribute('role','dialog');el.setAttribute('aria-labelledby','teNavPopH');
  el.innerHTML=`<div class="te-navpop-h"><b id="teNavPopH">${n.gid?'Grupa':'Stavka'} navigacije</b><button type="button" class="ghost ia" data-npclose aria-label="Zatvori">${ico('x')}</button></div>
    <label class="fld"><span class="flab">Naziv</span><input id="teNavLab" maxlength="${NAV_LABEL_MAX}" value="${esc(n.l)}" autocomplete="off" aria-describedby="teNavLabE"><span class="ferr" id="teNavLabE"></span></label>
    ${n.gid?'':`<div class="flab" id="teNavIcoL">Ikona</div><div class="te-icogrid" role="radiogroup" aria-labelledby="teNavIcoL">${iconsFor(k,n.i).map(i=>`<button type="button" role="radio" class="te-icob" data-ico="${i}" aria-checked="${i===n.i}" tabindex="${i===n.i?0:-1}" aria-label="${i}" title="${i}">${ico(i)}</button>`).join('')}</div>`}
    <div class="te-navpop-f"><button type="button" class="btn" data-npreset>Vrati zadano</button><button type="button" class="btn primary" data-npclose>Gotovo</button></div>`;
  nv.ctx.root.querySelector('.te').appendChild(el);nv.pop={k,el};
  const r=anchor.getBoundingClientRect(),w=el.offsetWidth,h=el.offsetHeight;
  el.style.left=`${Math.max(8,Math.min(innerWidth-w-8,r.left))}px`;
  el.style.top=`${r.bottom+6+h>innerHeight?Math.max(8,r.top-6-h):r.bottom+6}px`;
  const inp=el.querySelector('#teNavLab');inp.focus();inp.select();
}
function closePop(focus){
  if(!nv.pop)return;const k=nv.pop.k;nv.pop.el.remove();nv.pop=null;
  if(focus){const b=$n(`[data-nedit="${k}"]`);if(b)b.focus();}
}
function pickIcon(b){
  const k=nv.pop.k;nv.pop.el.querySelectorAll('.te-icob').forEach(x=>{const on=x===b;x.setAttribute('aria-checked',String(on));x.tabIndex=on?0:-1;});
  b.focus();setNav(navSet(navOf(),k,'i',b.dataset.ico));
}

/* ---- Events ---- */
let docBound=false;
export function bindNav(ctx){
  nv.ctx=ctx;const root=ctx.root;
  if(!docBound){docBound=true;document.addEventListener('mousedown',e=>{if(nv.pop&&!nv.pop.el.contains(e.target)&&!e.target.closest('[data-nedit]'))closePop(false);},true);}
  root.addEventListener('click',e=>{
    const mv=e.target.closest('[data-nmove]');
    if(mv){const [k,d]=mv.dataset.nmove.split('|'),to=siblings(navOf(),k).indexOf(k)+ +d;moveTo(k,to);
      const b=$n(`[data-nmove="${k}|${d}"]`);(b&&!b.disabled?b:$n(`[data-nmove="${k}|${-d}"]`)||$n(`[data-nedit="${k}"]`)).focus();return;}
    const ed=e.target.closest('[data-nedit]');if(ed){if(nv.pop&&nv.pop.k===ed.dataset.nedit)closePop(true);else openPop(ed.dataset.nedit,ed);return;}
    if(e.target.closest('#teNavReset')){setNav(JSON.parse(JSON.stringify(ctx.base.nav)),'Vraćena je zadana navigacija.');$n('#teNavList [data-nedit]').focus();return;}
    if(!nv.pop||!nv.pop.el.contains(e.target))return;
    if(e.target.closest('[data-npclose]')){closePop(true);return;}
    const ib=e.target.closest('.te-icob');if(ib){pickIcon(ib);return;}
    if(e.target.closest('[data-npreset]')){
      const k=nv.pop.k,b=baseOf(k);let nav=navSet(navOf(),k,'l',b.l);if(!b.gid)nav=navSet(nav,k,'i',b.i);setNav(nav,'Vraćen je zadani naziv i ikona.');
      const inp=nv.pop.el.querySelector('#teNavLab');inp.value=b.l;inp.removeAttribute('aria-invalid');nv.pop.el.querySelector('#teNavLabE').textContent='';
      const cur=nv.pop.el.querySelector(`.te-icob[data-ico="${b.i}"]`);if(cur)pickIcon(cur);
    }
  });
  root.addEventListener('input',e=>{
    if(e.target.id!=='teNavLab'||!nv.pop)return;
    const v=e.target.value.trim(),err=nv.pop.el.querySelector('#teNavLabE');
    if(!v){e.target.setAttribute('aria-invalid','true');err.textContent='Upišite naziv.';return;}
    e.target.removeAttribute('aria-invalid');err.textContent='';setNav(navSet(navOf(),nv.pop.k,'l',v));
  });
  root.addEventListener('keydown',e=>{
    if(!nv.pop||!nv.pop.el.contains(e.target))return;
    if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePop(true);return;}
    const b=e.target.closest('.te-icob');if(!b)return;
    const all=[...nv.pop.el.querySelectorAll('.te-icob')],i=all.indexOf(b);
    const to={ArrowRight:i+1,ArrowLeft:i-1,ArrowDown:i+ICO_COLS,ArrowUp:i-ICO_COLS,Home:0,End:all.length-1}[e.key];
    if(to===undefined)return;e.preventDefault();pickIcon(all[Math.max(0,Math.min(all.length-1,to))]);
  });
  // A double click on a demo item opens the edit dialog next to it
  root.addEventListener('dblclick',e=>{
    const it=e.target.closest('.te-demo [data-nk]');if(!it)return;e.preventDefault();
    const sel=getSelection&&getSelection();if(sel)sel.removeAllRanges();
    openPop(it.dataset.nk,it.matches('.te-nav-grp')?it.querySelector('.nav-gh'):it);
  });
  root.addEventListener('dragstart',e=>{
    const it=e.target.closest&&e.target.closest('.te-demo [data-nk],.te-navlist [data-nk]');if(!it)return;
    e.stopPropagation();nv.drag={k:it.dataset.nk,np:it.dataset.np,box:it.closest('.te-demo,.te-navlist')};
    e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',it.dataset.nk);it.classList.add('dragging');
  });
  root.addEventListener('dragover',e=>{
    if(!nv.drag)return;const t=dropTarget(e);
    nv.ctx.root.querySelectorAll('.te-dropb,.te-dropa').forEach(x=>x.classList.remove('te-dropb','te-dropa'));
    if(!t)return;e.preventDefault();e.dataTransfer.dropEffect='move';t.el.classList.add(t.after?'te-dropa':'te-dropb');
  });
  root.addEventListener('drop',e=>{
    if(!nv.drag)return;const t=dropTarget(e),d=nv.drag;nv.drag=null;clearMarks();if(!t)return;e.preventDefault();
    const sib=siblings(navOf(),d.k),from=sib.indexOf(d.k);let to=sib.indexOf(t.el.dataset.nk)+(t.after?1:0);if(from<to)to--;
    moveTo(d.k,to);
  });
  root.addEventListener('dragend',()=>{nv.drag=null;clearMarks();});
}
// A click on a demo item selects it (the demo's own hover and selection preview)
export function selectDemoNav(k){nv.on=k;nv.ctx.root.querySelectorAll('.te-demo [data-nk]').forEach(x=>x.classList.toggle('on',x.dataset.nk===k&&!x.matches('.te-nav-grp')));}
