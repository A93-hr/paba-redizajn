/* Right column as a drawer below 1280 px: the aside slides in over the page with a backdrop (.aside-back) and the page is
   locked (html.drawer-lock); above 1280 px it is an ordinary column and "open" has no effect. Used by Izvodi, Zahtjevi,
   Nalozi iz datoteke, Predlošci and Štednja (the transaction details panel has its own, with the pinned-panel setting). */
export function sideDrawer(aside,back,{onChange}={}){
  const mq=matchMedia('(max-width:1280px)');
  const sync=()=>{const on=mq.matches&&aside.classList.contains('open');document.documentElement.classList.toggle('drawer-lock',on);back.hidden=!on;};
  mq.addEventListener('change',()=>{if(!mq.matches)aside.classList.remove('open');sync();if(onChange)onChange();});
  return{
    get active(){return mq.matches;},
    // Opens the drawer (only below 1280 px) and moves focus into it; returns whether it opened
    open(focusEl){if(!mq.matches)return false;aside.classList.add('open');sync();if(focusEl)focusEl.focus();return true;},
    close(){aside.classList.remove('open');sync();},
    sync
  };
}
