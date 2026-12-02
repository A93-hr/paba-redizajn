/* App entry (index.html, one page with routes): imports all modules, then starts the first view and the route. */
// Dictionaries first: every module below may call t() while it is imported
import './core/i18n.js';
import './core/store.js';
import './ui/shell.js';
import './ui/tema-nacrt.js';
import './ui/dostava.js';
import './ui/obavijesti.js';
import './ui/pojmovi.js';
import './ui/iznos.js';
import './screens/promet-racuni.js';
import './screens/promet-razdoblje.js';
import './screens/promet.js';
import './screens/prometi.js';
import './screens/detalji.js';
import './screens/brzo-placanje.js';
import './screens/potpis.js';
import './screens/interni.js';
import './screens/uplatnica.js';
import './screens/uvoz-pain.js';
import './screens/postavke.js';
import './screens/novo-placanje.js';
import './screens/predlozak-forma.js';
import './screens/izvodi.js';
import './screens/predlosci.js';
import './screens/pregled-naloga.js';
import './screens/nalozi-potpis.js';
import './screens/zahtjevi.js';
import './screens/zahtjevi-admin.js';
import './screens/mjenjacnica.js';
import './screens/krediti.js';
import './screens/stednja.js';
import './screens/stednja-nova.js';
import './dev/dokumentacija.js';
import './dev/stilski-vodic.js';
import './dev/axe-provjera.js';
import './dev/lokalizacija.js';
import './dev/testovi.js';
import './screens/pristupacnost.js';
import './ui/dogadaji.js';
import './router.js';
import {TX,accN,getSetting,getTx,isVisible,state,subscribe,visible} from './core/store.js';
import {$} from './core/util.js';
import {t} from './core/i18n.js';
import {initRoute} from './router.js';
import {renderDetail} from './screens/detalji.js';
import {applyAside,syncSubjUi} from './screens/postavke.js';
import {execute} from './screens/potpis.js';
import {layoutKey,perView,renderAccounts,updateCar} from './screens/promet-racuni.js';
import {updateRangeLbl} from './screens/promet-razdoblje.js';
import {colKey,drawColPop,renderAsideDefault,renderList,shownCols} from './screens/promet.js';
import {openModalId,setSeg} from './ui/common.js';
import {showNoticesOnLogin} from './ui/obavijesti.js';
/* ---------- Pokretanje ---------- */
new ResizeObserver(()=>{const k=(accN()===1?'single':'car')+':'+perView();if(k!==layoutKey)renderAccounts();else updateCar();}).observe($('#main'));
new ResizeObserver(()=>{const k=shownCols().map(c=>c.id).join();if(k!==colKey){renderList();if($('#colPop').classList.contains('open'))drawColPop();}}).observe($('#list'));
let secs=0;setInterval(()=>{secs+=5;$('#live').textContent=secs<60?t('shell.updatedSecs',{n:secs}):t('shell.updatedMin');if(secs>=60)secs=0;},5000);

applyAside(getSetting('aside')||'auto');
setSeg('#typeSeg','all');setSeg('#periodSeg','month');setSeg('#nSeg',state.n);
if(!isVisible(state.acc))state.acc=visible()[0].id;
// Link from Izvodi ("Prikaži u prometu"): #racun=A&od=yyyy-mm-dd&do=yyyy-mm-dd
(function(){
  const h=new URLSearchParams(location.hash.slice(1)),id=h.get('racun'),f=h.get('od'),x=h.get('do')||f;
  if(!id||!/^\d{4}-\d{2}-\d{2}$/.test(f||''))return;
  if(isVisible(id))state.acc=id;
  state.period='custom';state.from=f;state.to=x;setSeg('#periodSeg','custom');
  history.replaceState(null,'',location.pathname+location.search);
})();
$('#subjSel').value=state.subj;syncSubjUi();
updateRangeLbl();renderAccounts();renderAsideDefault();renderList();
// Orders that were U obradi when the page closed continue executing
TX.filter(x=>x.st==='pend'&&x.autoExec).forEach((x,i)=>setTimeout(()=>execute(x.id),2500+i*700));
// State change in another browser tab
subscribe(ev=>{if(ev.type!=='external'||openModalId())return;if(state.sel&&!getTx(state.sel))state.sel=null;renderAccounts();renderList();if(state.sel)renderDetail(getTx(state.sel));else renderAsideDefault();});
initRoute();
// Bank notices popup on login (once per browser session)
setTimeout(showNoticesOnLogin,600);
