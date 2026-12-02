/* Light entry (light/index.html): dictionaries first (every module may call t() while it is imported), then data, shell,
   screens and the router; actions shared between screens are connected here and the first view is shown at the end. */
import './core/i18n.js';
import {TX,getTx,state} from './core/store.js';
import './ui/shell.js';
import './ui/dostava.js';
import {setDetailAction} from './screens/detalji.js';
import {setAccAction} from './screens/racuni.js';
import './screens/prometi.js';
import './screens/izvodi.js';
import './screens/novo-placanje.js';
import './screens/predlozak-forma.js';
import './screens/brzo-placanje.js';
import {execute,openSignDrafts} from './screens/potpis.js';
import {openInternal} from './screens/interni.js';
import {openSlip} from './screens/uplatnica.js';
import './screens/uvoz-pain.js';
import './screens/nalozi-potpis.js';
import './screens/pregled-naloga.js';
import './screens/predlosci.js';
import './screens/mjenjacnica.js';
import './screens/krediti.js';
import './screens/stednja.js';
import './screens/stednja-nova.js';
import './screens/zahtjevi.js';
import './screens/pristupacnost.js';
import {showNoticesOnLogin} from './ui/obavijesti.js';
import './ui/dogadaji.js';
import './ui/tema-nacrt.js';
import './screens/zahtjevi-admin.js';
import './dev/dokumentacija.js';
import './dev/stilski-vodic.js';
import './dev/axe-provjera.js';
import './dev/testovi.js';
import './dev/lokalizacija.js';
import {initRoute,openNewPayment} from './router.js';
// Računi: transfer between own accounts and payment slip (Uplata opens Novo plaćanje as a deposit, racuni.js)
setAccAction('transfer',id=>{state.acc=id;openInternal('tr');});
setAccAction('slip',()=>openSlip());
// Details drawer: sign a draft, new payment from an existing order
setDetailAction('sign',id=>{const x=getTx(id);if(x)openSignDrafts([x]);});
setDetailAction('reuse',id=>{const x=getTx(id);if(x)openNewPayment(x);});
// Orders that were in processing when the page closed continue executing
TX.filter(x=>x.st==='pend'&&x.autoExec).forEach((x,i)=>setTimeout(()=>execute(x.id),2500+i*700));
initRoute();
// Bank notices on login (once per browser session)
setTimeout(showNoticesOnLogin,600);
