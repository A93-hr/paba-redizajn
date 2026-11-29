/* ---------- Account cards ---------- */
import {acc,accN,ibanRaw,state,totalAvail,updateAccount,visible} from '../core/store.js';
import {$,money,nf} from '../core/util.js';
import {select} from './detalji.js';
import {depSel} from './interni.js';
import {closeNew} from './potpis.js';
import {filtersChanged,renderList} from './promet.js';
import {registerModal,scrollBehavior,toast,trackOpen} from '../ui/common.js';
import {openDelivery} from '../ui/dostava.js';
export const ACC_ACTIONS=[{a:'rename',l:'Promijeni naziv računa',i:'pencil'},{a:'email',l:'Promijeni e-mail za slanje izvadaka',i:'mail'},{a:'limits',l:'Limiti',i:'gauge'},{a:'fx',l:'Mjenjačnica (pokriće naloga)',i:'arrows-exchange'}];
export const menuHTML=a=>`<button class="ghost more" aria-label="Opcije računa ${a.name}" aria-haspopup="menu" aria-expanded="false"><i class="ti ti-dots" aria-hidden="true"></i></button><div class="card acc-menu" role="menu">${ACC_ACTIONS.filter(x=>x.a!=='fx'||(a.fx&&!a.blocked)).map(x=>`<button role="menuitem" data-act="${x.a}"><i class="ti ti-${x.i}" aria-hidden="true"></i>${x.l}</button>`).join('')}</div>`;
export const ibanHTML=a=>`<div class="ibanrow"><span class="iban">${a.iban}</span><button class="ghost copy" data-copy="${ibanRaw(a)}" aria-label="Kopiraj IBAN ${a.name}" title="Kopiraj IBAN"><i class="ti ti-copy" aria-hidden="true"></i></button></div>`;
export function badgeHTML(a){
  if(a.blocked)return '<span class="badge b-rej">Blokiran</span>';
  if(a.bal<0)return '<span class="badge b-rej">U minusu</span>';
  return a.type!=='Transakcijski'?`<span class="badge b-neu">${a.type}</span>`:'';
}
export function barHTML(a){
  if(a.blocked)return '<div class="bar" aria-hidden="true"><span style="width:100%;background:var(--border-2)"></span></div>';
  if(a.bal<0){const u=Math.min(100,-a.bal/a.limit*100);return `<div class="bar" aria-hidden="true"><span style="width:${u}%;background:var(--danger)"></span><span style="width:${100-u}%;background:var(--border-2)"></span></div>`;}
  const lim=a.limit||0,res=a.res||0,T=a.bal+lim;
  if(!T)return '<div class="bar" aria-hidden="true"></div>';
  return `<div class="bar" aria-hidden="true"><span style="width:${a.bal/T*100}%;background:var(--text)"></span>${lim?`<span style="width:${Math.max(0,lim-res)/T*100}%;background:var(--border-2)"></span>`:''}${res?`<span style="width:${Math.min(res,T)/T*100}%;background:var(--warn)"></span>`:''}</div>`;
}
export function legendHTML(a){
  const it=(c,t)=>`<span title="${t}"><i style="background:${c}"></i>${t}</span>`,p=[];
  if(a.blocked){p.push(it('var(--border-2)','Stanje '+nf.format(a.bal)));p.push(it('var(--danger)','Sredstva nedostupna'));}
  else if(a.bal<0){p.push(it('var(--danger)','U minusu −'+nf.format(-a.bal)));p.push(it('var(--border-2)','Okvir '+nf.format(a.limit)));}
  else{p.push(it('var(--text)','Stanje '+nf.format(a.bal)));if(a.limit)p.push(it('var(--border-2)','Okvir '+nf.format(a.limit)));if(a.res)p.push(it('var(--warn)','Rezervirano −'+nf.format(a.res)));if(a.incoming)p.push(it('var(--ok)','Priljev u obradi +'+nf.format(a.incoming)));}
  return `<div class="legend">${p.join('')}</div>`;
}
export function curHTML(a,cur){return a.fx?`<div class="curs" role="group" aria-label="Valuta">${[['EUR']].concat(a.fx).map(f=>`<button type="button" data-cur="${f[0]}" aria-pressed="${cur===f[0]}">${f[0]}</button>`).join('')}</div>`:'';}
export function cardHTML(a){
  const cur=state.cur[a.id]||'EUR',f=cur!=='EUR'&&a.fx.find(x=>x[0]===cur);
  const big=f?`${nf.format(f[1])} ${cur}`:money(a.avail);
  const body=f?`<div class="bar" aria-hidden="true"><span style="width:${f[1]?100:0}%;background:var(--text)"></span></div><div class="legend"><span><i style="background:var(--text)"></i>Stanje ${nf.format(f[1])} ${cur}</span><span>Devizni podračun</span></div>`:barHTML(a)+legendHTML(a);
  return `<div class="card acc" data-acc="${a.id}"><div class="nm"><button class="acc-sel" aria-pressed="${state.acc===a.id}">${a.name}</button>${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${!f&&a.avail<0?'neg':''}">${big}</div><div class="cap">raspoloživo${f?' · '+cur+' podračun':''}</div>${body}${curHTML(a,cur)}${menuHTML(a)}</div>`;
}
export function heroHTML(a){
  const fx=a.fx?`<div class="hero-fx"><div class="sub" style="margin-bottom:4px">Devizni podračuni</div>${a.fx.map(f=>`<div class="fxr"><span>${f[0]}</span><span>${nf.format(f[1])}</span></div>`).join('')}<button type="button" class="btn" style="height:30px;margin-top:8px" data-fxacc="${a.id}"><i class="ti ti-arrows-exchange" aria-hidden="true"></i>Konvertiraj</button></div>`:'';
  return `<div class="card hero ${a.fx?'':'nofx'}" data-acc="${a.id}"><div style="min-width:0"><div class="nm"><span>${a.name}</span>${badgeHTML(a)}</div>${ibanHTML(a)}<div class="big ${a.avail<0?'neg':''}">${money(a.avail)}</div><div class="cap">raspoloživo</div>${barHTML(a)}${legendHTML(a)}</div>${fx}${menuHTML(a)}</div>`;
}

export function fits(){const w=$('#accs').clientWidth||900;return Math.max(1,Math.floor((w+12)/262));}
export const perView=()=>Math.min(3,fits(),accN());
export function step(){const tr=$('#track');return tr&&tr.firstElementChild?tr.firstElementChild.getBoundingClientRect().width+12:1;}
export let layoutKey='';
export function renderAccounts(){
  const vis=visible(),box=$('#accs'),per=perView(),over=vis.length>per;
  const prevLeft=$('#track')?$('#track').scrollLeft:0;
  layoutKey=(accN()===1?'single':'car')+':'+per;
  $('#carCtl').innerHTML=accN()===1?'':`<span class="sub">${vis.length} računa · ukupno raspoloživo <b style="color:var(--text)">${money(totalAvail())}</b></span>`+(over?`<span class="sub" id="carCount" style="margin-left:8px" aria-live="polite"></span><button class="ghost" id="carPrev" aria-label="Prethodni računi"><i class="ti ti-chevron-left" aria-hidden="true"></i></button><button class="ghost" id="carNext" aria-label="Sljedeći računi"><i class="ti ti-chevron-right" aria-hidden="true"></i></button>`:'');
  if(accN()===1)box.innerHTML=heroHTML(vis[0]);
  else{
    box.innerHTML=`<div class="track" id="track" style="--per:${per}" ${over?'tabindex="0" role="region" aria-label="Računi, pomičite strelicama lijevo i desno"':''}>${vis.map(cardHTML).join('')}</div>`;
    $('#track').scrollLeft=prevLeft;updateCar();
  }
  const dep=depSel();
  $('#newWrap').hidden=dep;$('#actSlip').hidden=dep;$('#actDeposit').hidden=!dep;
  if(dep)closeNew();
  $('#actTransfer').hidden=accN()===1||dep;
  $('#pickWrap').hidden=accN()===1;
  $('#accPick b').textContent=state.acc==='all'?'Svi računi':acc(state.acc).name;
  $('#modeInfo').textContent=accN()===1?'Prikaz: jedan račun':over?`Prikaz: vrpca, vidljivo ${per} od ${vis.length}`:`Prikaz: kartice (${vis.length})`;
}
export function updateCar(){
  const tr=$('#track'),cnt=$('#carCount');if(!tr||!cnt)return;
  const per=perView(),i=Math.round(tr.scrollLeft/step());
  cnt.textContent=`${i+1}–${Math.min(i+per,accN())} od ${accN()}`;
  $('#carPrev').setAttribute('aria-disabled',tr.scrollLeft<=2);
  $('#carNext').setAttribute('aria-disabled',tr.scrollLeft+tr.clientWidth>=tr.scrollWidth-2);
}
export function scrollToIdx(i){const tr=$('#track');if(!tr)return;const max=accN()-perView();tr.scrollTo({left:Math.max(0,Math.min(i,max))*step(),behavior:scrollBehavior()});}
export function curIdx(){const tr=$('#track');return tr?Math.round(tr.scrollLeft/step()):0;}
export function revealAcc(id){
  const tr=$('#track');if(!tr)return;
  const c=tr.querySelector(`[data-acc="${id}"]`);if(!c)return;
  const i=[...tr.children].indexOf(c),cur=curIdx();
  if(i<cur||i>=cur+perView())scrollToIdx(i);
}
export function setAcc(id){state.acc=id;renderAccounts();filtersChanged();if(id!=='all')revealAcc(id);}

export let drag=null,dragEnd=0;
document.addEventListener('pointerdown',e=>{
  const tr=e.target.closest('#track');
  if(!tr||e.pointerType!=='mouse'||e.button!==0||e.target.closest('.more,.acc-menu,.ibanrow,.curs'))return;
  drag={tr,x:e.clientX,left:tr.scrollLeft,moved:false};
});
window.addEventListener('pointermove',e=>{
  if(!drag)return;const dx=e.clientX-drag.x;
  if(!drag.moved&&Math.abs(dx)<6)return;
  if(!drag.moved){drag.moved=true;drag.tr.classList.add('dragging');closeAccMenus();}
  drag.tr.scrollLeft=drag.left-dx;
});
window.addEventListener('pointerup',()=>{
  if(!drag)return;const d=drag;drag=null;if(!d.moved)return;
  dragEnd=Date.now();const i=Math.round(d.tr.scrollLeft/step());
  d.tr.classList.remove('dragging');scrollToIdx(i);
});
document.addEventListener('click',e=>{if(Date.now()-dragEnd<80){e.stopPropagation();e.preventDefault();}},true);
document.addEventListener('dragstart',e=>{if(e.target.closest&&e.target.closest('#track'))e.preventDefault();});
document.addEventListener('scroll',e=>{closeAccMenus();if(e.target.id==='track')updateCar();},true);
window.addEventListener('resize',closeAccMenus);


// Opens Mjenjačnica with the given account (card menu and the Konvertiraj button on the wide card)
export function openFx(id){location.hash='#/mjenjacnica?racun='+encodeURIComponent(id);}
document.addEventListener('click',e=>{const b=e.target.closest('[data-fxacc]');if(b)openFx(b.dataset.fxacc);});

/* ---------- Account menu and renaming ---------- */
export function closeAccMenus(){document.querySelectorAll('.acc-menu.open').forEach(m=>{m.classList.remove('open');m.previousElementSibling.setAttribute('aria-expanded','false');});}
export function openAccMenu(more){
  const m=more.nextElementSibling,r=more.getBoundingClientRect();
  m.classList.add('open');const h=m.offsetHeight;
  m.style.left=Math.max(8,Math.min(window.innerWidth-298,r.right-290))+'px';
  m.style.top=(r.bottom+4+h>window.innerHeight?Math.max(8,r.top-4-h):r.bottom+4)+'px';
  more.setAttribute('aria-expanded','true');
  m.querySelector('button').focus({preventScroll:true});
}
export function accAction(act,id){
  const a=acc(id);
  if(act==='rename')return openRename(id);
  if(act==='email')return openDelivery(id,()=>toast('Dostava izvoda spremljena · '+a.name));
  if(a.blocked)return toast('Nije dostupno: račun je blokiran');
  if(act==='fx')return openFx(a.id);
  toast({email:'E-mail za slanje izvadaka',limits:'Limiti'}[act]+' · '+a.name+' (demo)');
}
export let renameId=null;
export function openRename(id){renameId=id;$('#renameIn').value=acc(id).name;$('#renameErr').textContent='';$('#renameDlg').classList.add('open');trackOpen('renameDlg');$('#renameIn').focus();$('#renameIn').select();}
export function closeRename(){
  if(!renameId)return;const id=renameId;renameId=null;$('#renameDlg').classList.remove('open');
  const m=document.querySelector(`[data-acc="${id}"] .more`);if(m)m.focus({preventScroll:true});
}
$('#renameForm').addEventListener('submit',e=>{
  e.preventDefault();const v=$('#renameIn').value.trim();
  if(!v){$('#renameErr').textContent='Upišite naziv računa.';return;}
  const a=acc(renameId);
  if(v!==a.name){updateAccount(a.id,{name:v});renderAccounts();renderList();if(state.sel)select(state.sel);}
  closeRename();
});
$('#renameIn').addEventListener('input',()=>$('#renameErr').textContent='');
$('#renameCancel').onclick=closeRename;
// Backdrop click closes only if the name is unchanged
registerModal('renameDlg',{close:closeRename,backdrop:()=>!renameId||$('#renameIn').value.trim()===acc(renameId).name});

/* ---------- Account picker in the toolbar ---------- */
export let pickIdx=0,pickItems=[];
export function drawPick(){
  const q=$('#pickIn').value.trim().toLowerCase().replace(/\s/g,'');
  pickItems=[{id:'all',name:'Svi računi',sub:'',amt:totalAvail(),key:'svi'}].concat(visible().map(a=>({id:a.id,name:a.name,sub:a.iban+(a.blocked?' · blokiran':''),amt:a.avail,key:ibanRaw(a)+a.type}))).filter(i=>!q||(i.name+i.key).toLowerCase().replace(/\s/g,'').includes(q));
  pickIdx=Math.min(pickIdx,Math.max(pickItems.length-1,0));
  $('#pickList').innerHTML=pickItems.length?pickItems.map((i,k)=>`<li role="option" aria-selected="${state.acc===i.id}" class="${k===pickIdx?'act':''}" data-i="${k}"><span style="min-width:0"><span style="display:block">${i.name}</span>${i.sub?`<span class="sub">${i.sub}</span>`:''}</span><span class="r">${money(i.amt)}</span></li>`).join(''):'<li class="sub">Nema rezultata</li>';
}
export function openPick(){$('#pickPop').classList.add('open');$('#accPick').setAttribute('aria-expanded','true');$('#pickIn').value='';pickIdx=0;drawPick();$('#pickIn').focus();}
export function closePick(){$('#pickPop').classList.remove('open');$('#accPick').setAttribute('aria-expanded','false');}
$('#pickIn').addEventListener('input',()=>{pickIdx=0;drawPick();});
$('#pickIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();pickIdx=Math.min(pickIdx+1,pickItems.length-1);drawPick();}
  if(e.key==='ArrowUp'){e.preventDefault();pickIdx=Math.max(pickIdx-1,0);drawPick();}
  if(e.key==='Enter'){e.preventDefault();if(pickItems[pickIdx]){setAcc(pickItems[pickIdx].id);closePick();$('#accPick').focus();}}
  if(e.key==='Escape'){e.stopPropagation();closePick();$('#accPick').focus();}
});
