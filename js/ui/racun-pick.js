/* Account picker: the "Račun:" button with a searchable list (.pickwrap, .pick). One component for Računi, Izvodi,
   Mjenjačnica, Prometi and Nalozi za potpis. items() returns [{name, sub, right, neg, cls, search, ...}]; selected(item)
   marks the current choice; onPick(item) applies it after the list closes and focus is back on the button.
   The search field is a combobox with aria-activedescendant: arrows, Enter, Escape, Tab closes; a click outside closes. */
import {t} from '../core/i18n.js';
import {esc} from './common.js';
export function accountPicker({btn,pop,input,list,items,selected,onPick,onOpen}){
  let idx=0,shown=[];
  const lid=list.id;
  input.setAttribute('role','combobox');input.setAttribute('aria-controls',lid);input.setAttribute('aria-autocomplete','list');input.setAttribute('aria-expanded','true');
  const isOpen=()=>pop.classList.contains('open');
  const norm=s=>String(s||'').toLowerCase().replace(/\s/g,'');
  function draw(){
    const q=norm(input.value);
    shown=items().filter(i=>!q||norm(`${i.name} ${i.search||''}`).includes(q));
    idx=Math.min(idx,Math.max(shown.length-1,0));
    list.innerHTML=shown.length?shown.map((i,k)=>`<li role="option" id="${lid}-o${k}" aria-selected="${!!selected(i)}" class="${[k===idx?'act':'',i.cls||''].join(' ').trim()}" data-i="${k}"><span class="pick-name"><span>${esc(i.name)}</span>${i.sub?`<span class="sub">${esc(i.sub)}</span>`:''}</span>${i.right!=null?`<span class="r${i.neg?' neg':''}">${esc(i.right)}</span>`:''}</li>`).join('')
      :`<li class="sub" role="presentation">${t('ui.noResults')}</li>`;
    const a=document.getElementById(`${lid}-o${idx}`);
    if(a){input.setAttribute('aria-activedescendant',a.id);a.scrollIntoView({block:'nearest'});}else input.removeAttribute('aria-activedescendant');
  }
  function open(){
    if(onOpen)onOpen();
    pop.classList.add('open');btn.setAttribute('aria-expanded','true');input.value='';
    idx=Math.max(0,items().findIndex(selected));draw();input.focus();
  }
  function close(){if(!isOpen())return;pop.classList.remove('open');btn.setAttribute('aria-expanded','false');}
  function pick(k){const i=shown[k];if(!i)return;close();btn.focus();onPick(i);}
  btn.addEventListener('click',()=>isOpen()?close():open());
  input.addEventListener('input',()=>{idx=0;draw();});
  input.addEventListener('keydown',e=>{
    if(e.key==='ArrowDown'){e.preventDefault();idx=Math.min(idx+1,shown.length-1);draw();}
    else if(e.key==='ArrowUp'){e.preventDefault();idx=Math.max(idx-1,0);draw();}
    else if(e.key==='Enter'){e.preventDefault();pick(idx);}
    else if(e.key==='Escape'){e.stopPropagation();close();btn.focus();}
    else if(e.key==='Tab')close();
  });
  list.addEventListener('click',e=>{const li=e.target.closest('li[data-i]');if(li)pick(+li.dataset.i);});
  document.addEventListener('click',e=>{if(isOpen()&&!pop.contains(e.target)&&!btn.contains(e.target))close();});
  return{open,close,isOpen};
}
