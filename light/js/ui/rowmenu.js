/* Light copy of ../js/ui/rowmenu.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Row action menu ⋯: one floating menu (role=menu, items [data-m]) per table, placed under the button that opens it.
   render(id) returns the items' HTML (without it the static items in the markup stay); prepare(id, menu) adjusts them
   (e.g. disables one); onAct(act, id, btn) runs after the menu closes and focus is back on the button.
   Arrows, Home/End, Escape; a click outside, scrolling or resizing closes it. isActive() limits the outside click to the
   screen that owns the menu. Used by Pregled naloga, Nalozi za potpis, Štednja, Predlošci and Administracija zahtjeva. */
export function rowMenu(menu,{render,prepare,onAct,isActive}){
  let cur=null,btn=null;
  const isOpen=()=>menu.classList.contains('open');
  const items=()=>[...menu.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden);
  function close(){if(!isOpen())return;menu.classList.remove('open');if(btn)btn.setAttribute('aria-expanded','false');}
  function open(b,id){
    close();
    if(render){const h=render(id);if(!h)return;menu.innerHTML=h;}
    if(prepare)prepare(id,menu);
    cur=id;btn=b;b.setAttribute('aria-expanded','true');menu.classList.add('open');
    const r=b.getBoundingClientRect();
    menu.style.top=Math.min(r.bottom+4,innerHeight-menu.offsetHeight-8)+'px';menu.style.left=Math.max(8,r.right-menu.offsetWidth)+'px';
    const f=items()[0];if(f)f.focus();
  }
  // The ⋯ button toggles: a second click on the same button closes the menu
  const toggle=(b,id)=>{if(isOpen()&&btn===b)close();else open(b,id);};
  menu.addEventListener('click',e=>{
    const it=e.target.closest('[data-m]');if(!it||it.disabled)return;
    const id=cur,b=btn;close();if(b)b.focus();onAct(it.dataset.m,id,b);
  });
  menu.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();close();if(btn)btn.focus();return;}
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();
    const bs=items(),i=bs.indexOf(document.activeElement);if(!bs.length)return;
    bs[e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length].focus();
  });
  document.addEventListener('click',e=>{if(isOpen()&&(!isActive||isActive())&&!menu.contains(e.target)&&!(btn&&btn.contains(e.target)))close();});
  addEventListener('scroll',close,true);addEventListener('resize',close);
  return{open,close,toggle,isOpen};
}
