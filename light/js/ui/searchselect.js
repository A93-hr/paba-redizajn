/* Light copy of ../js/ui/searchselect.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Searchable select: turns a native <select> into a combobox with a filtered listbox (typing "99" or "hr0" filters the options).
   The native select stays the source of truth: setting select.value updates the text field, picking an option sets the value
   and dispatches input and change on the select, select.focus() moves to the field and aria-invalid/disabled are mirrored.
   So existing form code (reading and writing .value, listening on the form) keeps working unchanged. */
import {t} from '../core/i18n.js';
import {esc,norm} from './common.js';
let seq=0;
const VALUE=Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value');
export function searchSelect(sel,opts={}){
  const id='ss'+(++seq),label=sel.closest('label'),lab=label&&label.querySelector('.flab');
  if(lab&&!lab.id)lab.id=id+'L';
  const desc=sel.getAttribute('aria-describedby');
  const wrap=document.createElement('div');wrap.className='cbx sselect';
  wrap.innerHTML=`<input role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}List" autocomplete="off" spellcheck="false"${lab?` aria-labelledby="${lab.id}"`:''}${desc?` aria-describedby="${desc}"`:''} placeholder="${esc(opts.placeholder||t('ui.searchPh'))}"><i class="ti ti-chevron-down cbx-ic" aria-hidden="true"></i><ul class="card cbx-list" id="${id}List" role="listbox"${lab?` aria-labelledby="${lab.id}"`:''}></ul>`;
  sel.before(wrap);
  // The label must name the field, so the hidden native select moves out of it (a label names its first form control)
  if(label)label.after(sel);
  sel.hidden=true;sel.tabIndex=-1;sel.setAttribute('aria-hidden','true');
  const inp=wrap.querySelector('input'),list=wrap.querySelector('ul');
  let shown=[],act=-1;
  const cur=()=>sel.options[sel.selectedIndex];
  const show=()=>{const o=cur();inp.value=o?o.text:'';};
  Object.defineProperty(sel,'value',{configurable:true,get(){return VALUE.get.call(sel);},set(v){VALUE.set.call(sel,v);show();}});
  sel.focus=o=>inp.focus(o);
  new MutationObserver(()=>{
    const v=sel.getAttribute('aria-invalid');if(v)inp.setAttribute('aria-invalid',v);else inp.removeAttribute('aria-invalid');inp.disabled=sel.disabled;
  }).observe(sel,{attributes:true,attributeFilter:['aria-invalid','disabled']});
  function render(){
    const q=inp.value.trim(),all=[...sel.options].map((o,i)=>({i,v:o.value,t:o.text}));
    // While the field shows the chosen option, list everything; digits also match inside codes (99 → HR99)
    const nq=norm(q),dq=q.replace(/\D/g,'');
    shown=!q||(cur()&&q===cur().text)?all:all.filter(o=>norm(o.t).includes(nq)||(dq&&o.t.replace(/\D/g,'').includes(dq)));
    if(act>=shown.length)act=shown.length-1;
    list.innerHTML=shown.length?shown.map((o,k)=>`<li role="option" id="${id}o${k}" data-k="${k}" aria-selected="${o.v===sel.value}" class="${k===act?'act':''}">${esc(o.t)}</li>`).join('')
      :`<li class="cbx-empty" role="presentation">${t('ui.noResultsDot')}</li>`;
    const a=act>=0&&list.querySelector('#'+id+'o'+act);
    if(a){inp.setAttribute('aria-activedescendant',a.id);a.scrollIntoView({block:'nearest'});}else inp.removeAttribute('aria-activedescendant');
  }
  const isOpen=()=>wrap.classList.contains('open');
  function open(){if(!isOpen()){act=Math.max(0,shown.length?shown.findIndex(o=>o.v===sel.value):[...sel.options].findIndex(o=>o.value===sel.value));wrap.classList.add('open');inp.setAttribute('aria-expanded','true');}render();}
  function close(){wrap.classList.remove('open');inp.setAttribute('aria-expanded','false');inp.removeAttribute('aria-activedescendant');act=-1;}
  function pick(k){
    const o=shown[k];close();if(!o)return show();
    const changed=o.v!==sel.value;VALUE.set.call(sel,o.v);show();
    if(changed){sel.dispatchEvent(new Event('input',{bubbles:true}));sel.dispatchEvent(new Event('change',{bubbles:true}));}
  }
  inp.addEventListener('input',()=>{act=0;open();});
  inp.addEventListener('click',()=>{if(isOpen())close();else{inp.select();open();}});
  inp.addEventListener('keydown',e=>{
    const o=isOpen();
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(!o){open();return;}if(shown.length){act=(act+(e.key==='ArrowDown'?1:-1)+shown.length)%shown.length;render();}}
    else if(e.key==='Home'&&o){e.preventDefault();act=0;render();}
    else if(e.key==='End'&&o){e.preventDefault();act=shown.length-1;render();}
    else if(e.key==='Enter'){if(o){e.preventDefault();if(act>=0)pick(act);}}
    else if(e.key==='Escape'){if(o){e.preventDefault();e.stopPropagation();close();show();}}
    else if(e.key==='Tab'&&o)close(); // blur then takes the typed match
  });
  // Leaving the field (Tab or a click elsewhere): an exact option, otherwise the highlighted or first match of the typed text
  // is taken ("01" → HR01); text without matches restores the chosen option
  inp.addEventListener('blur',()=>{
    const q=inp.value.trim();
    if(!q||q===((cur()||{}).text||'')){close();show();return;}
    render();
    let k=shown.findIndex(o=>o.t.toLowerCase()===q.toLowerCase());
    if(k<0&&shown.length)k=act>=0&&act<shown.length?act:0;
    if(k>=0)pick(k);else{close();show();}
  });
  list.addEventListener('mousedown',e=>{e.preventDefault();const li=e.target.closest('[data-k]');if(li)pick(+li.dataset.k);});
  show();
  return inp;
}
