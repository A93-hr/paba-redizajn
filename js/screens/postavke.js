/* ---------- Postavke profila ---------- */
import {TX,accN,isVisible,loadN,nKey,ownAccounts,setSetting,state,visible} from '../core/store.js';
import {$,eur} from '../core/util.js';
import {goToPromet,openNewPayment} from '../router.js';
import {openPay} from './brzo-placanje.js';
import {select,syncDrawer} from './detalji.js';
import {openInternal} from './interni.js';
import {signAll} from './potpis.js';
import {openSignList} from './nalozi-potpis.js';
import {openOrders} from './pregled-naloga.js';
import {renderAccounts} from './promet-racuni.js';
import {openRange} from './promet-razdoblje.js';
import {openExport,openStmt,renderAsideDefault,renderList} from './promet.js';
import {openHubGen,openSlip} from './uplatnica.js';
import {openImport,openSettings} from './uvoz-pain.js';
import {activeRequestTypes} from './zahtjevi.js';
import {esc,setSeg} from '../ui/common.js';
import {openNotices} from '../ui/obavijesti.js';
import {applyDensity,applyTheme} from '../ui/shell.js';
export function setAccountCount(n){
  n=Math.min(n,ownAccounts(state.subj).length);
  state.n=n;setSetting(nKey(state.subj),String(n));setSeg('#nSeg',n);
  if(accN()===1||(state.acc!=='all'&&!isVisible(state.acc)))state.acc=visible()[0].id;
  if(state.sel){const t=TX.find(x=>x.id===state.sel);if(t&&!isVisible(t.acc))select(null);}
  renderAccounts();renderList();if(!state.sel)renderAsideDefault();
}
document.querySelectorAll('#nSeg button').forEach(b=>b.onclick=()=>setAccountCount(+b.dataset.v));
// The account-count choice offers only as many accounts as the subject has
export function syncSubjUi(){const max=ownAccounts(state.subj).length;document.querySelectorAll('#nSeg button').forEach(b=>b.hidden=+b.dataset.v>max);setSeg('#nSeg',state.n);}
// The subject (company or natural person) decides which accounts and transactions are shown
export function setSubject(v){
  state.subj=v==='osoba'?'osoba':'firma';setSetting('subject',state.subj);
  state.n=loadN(state.subj);
  $('#subjSel').value=state.subj;syncSubjUi();
  state.acc=accN()>1?'all':visible()[0].id;state.picked.clear();state.q='';$('#q').value='';
  renderAccounts();select(null);
}
document.addEventListener('subjectchange',e=>setSubject(e.detail));
export function applyAside(v){setSetting('aside',v);setSeg('#asideSeg',v);document.body.dataset.aside=v;syncDrawer();}
document.querySelectorAll('#asideSeg button').forEach(b=>b.onclick=()=>applyAside(b.dataset.v));

/* ---------- Quick actions (Ctrl K) ----------
   Work from any screen: promet actions (filters, period, sorting) first go to Računi i promet (goToPromet),
   modals (payments, import, payment slip, statement, export, generators) open on the current screen. */
export const ACTIONS=[
{l:'Brzo plaćanje',i:'bolt',k:'N',f:()=>openPay()},
{l:'Novo plaćanje (sva polja naloga)',i:'adjustments',f:()=>openNewPayment()},
{l:'Potpiši nepotpisane naloge',i:'signature',f:()=>signAll()},
{l:'Nalozi iz datoteke (uvoz pain.001)',i:'file-import',f:()=>openImport()},
{l:'Plati uplatnicu (2D barkod HUB-3)',i:'scan',f:()=>openSlip()},
{l:'Generator HUB-3 barkoda',dev:true,i:'barcode',f:()=>openHubGen()},
{l:'Generator pain.001',dev:true,i:'file-code',f:()=>openSettings()},
{l:'Testovi (logika, ekrani, vizual)',dev:true,i:'test-pipe',f:()=>{location.hash='#/dev/testovi';}},
{l:'Prijenos između vlastitih računa',i:'arrows-right-left',f:()=>openInternal('tr')},
{l:'Poruke banke',i:'mail',f:()=>openNotices()},
{l:'Prometi',i:'list-details',f:()=>{location.hash='#/prometi';}},
{l:'Konverzija valute',i:'arrows-exchange',f:()=>{location.hash='#/mjenjacnica';}},
{l:'Nova štednja',i:'pig-money',f:()=>{location.hash='#/stednja/nova';}},
{l:'Moje štednje',i:'pig-money',f:()=>{location.hash='#/stednja';}},
{l:'Preuzmi izvod (PDF ili CAMT.053)',i:'file-download',f:()=>openStmt()},
{l:'Izvoz prometa (Excel ili CSV)',i:'table-export',f:()=>openExport()},
{l:'Odaberi razdoblje prometa',i:'calendar',f:()=>goToPromet({then:openRange})},
{l:'Prikaži samo odljeve',i:'arrow-up-right',f:()=>goToPromet({type:'out'})},
{l:'Prikaži neizvršene naloge',i:'clock',f:()=>goToPromet({type:'pend'})},
{l:'Prikaži prošli mjesec',i:'calendar-month',f:()=>goToPromet({period:'prev'})},
{l:'Sortiraj promet po iznosu',i:'arrows-sort',f:()=>goToPromet({then:()=>{state.sort='desc';renderList();}})},
{l:'Izvodi',i:'file-text',f:()=>{location.hash='#/izvodi';}},
{l:'Pregled naloga',i:'list-check',f:()=>{location.hash='#/pregled-naloga';}},
{l:'Zahtjevi',i:'message-2',f:()=>{location.hash='#/zahtjevi';}},
{l:'Nalozi za potpis',i:'signature',f:()=>openSignList()},
{l:'Nalozi u najavi',i:'calendar-event',f:()=>openOrders('sched')},
{l:'Predlošci',i:'template',f:()=>{location.hash='#/predlosci';}},
{l:'Tamna tema',i:'moon',f:()=>applyTheme('dark')},
{l:'Svijetla tema',i:'sun',f:()=>applyTheme('light')},
{l:'Kompaktan prikaz',i:'layout-rows',f:()=>applyDensity('compact')},
{l:'Desni panel: uvijek prikaži',i:'layout-sidebar-right',f:()=>applyAside('pin')},
{l:'Desni panel: automatski',i:'layout-sidebar-right-collapse',f:()=>applyAside('auto')},
{l:'Broj računa: 1',dev:true,i:'flask',f:()=>setAccountCount(1)},
{l:'Broj računa: 3',dev:true,i:'flask',f:()=>setAccountCount(3)},
{l:'Broj računa: 7',dev:true,i:'flask',f:()=>setAccountCount(7)}];
export let palIdx=0,palItems=ACTIONS;
export function drawPal(){
  const q=$('#palIn').value.toLowerCase();
  const hits=q.length>1?TX.filter(t=>isVisible(t.acc)&&(t.t+' '+t.cp+' '+(t.ref||'')).toLowerCase().includes(q)).slice(0,4).map(t=>({l:t.t+' · '+eur(t.amt),i:'receipt',f:()=>goToPromet({ids:[t.id]})})):[];
  // Request-type actions are rebuilt on every open (the bank manages the types); each opens Zahtjevi with the type preselected
  const all=ACTIONS.concat([{l:'Novi zahtjev',i:'message-plus',f:()=>{location.hash='#/zahtjevi?fokus=vrsta';}}],activeRequestTypes().map(t=>({l:t.title,i:'message-2',f:()=>{location.hash='#/zahtjevi?vrsta='+encodeURIComponent(t.id);}})),[{l:'Administracija zahtjeva',dev:true,i:'adjustments-cog',f:()=>{location.hash='#/dev/zahtjevi';}}]);
  palItems=all.filter(a=>a.l.toLowerCase().includes(q)).concat(hits);
  palIdx=Math.min(palIdx,Math.max(palItems.length-1,0));
  $('#palList').innerHTML=palItems.length?palItems.map((a,i)=>`<li class="${i===palIdx?'act':''}" data-i="${i}"><i class="ti ti-${a.i}" aria-hidden="true"></i>${esc(a.l)}${a.dev?'<span class="badge b-neu dev-badge">Dev</span>':''}${a.k?'<kbd>'+a.k+'</kbd>':''}</li>`).join(''):'<li style="color:var(--text-3)">Nema rezultata</li>';
}
export function openPal(){$('#overlay').classList.add('open');$('#palIn').value='';palIdx=0;drawPal();$('#palIn').focus();}
export function closePal(){$('#overlay').classList.remove('open');}
export function runPal(i){const a=palItems[i];closePal();if(a)setTimeout(a.f,0);}
$('#openPal').onclick=openPal;
$('#palIn').addEventListener('input',()=>{palIdx=0;drawPal();});
$('#palIn').addEventListener('keydown',e=>{
  if(e.key==='ArrowDown'){e.preventDefault();palIdx=Math.min(palIdx+1,palItems.length-1);drawPal();}
  if(e.key==='ArrowUp'){e.preventDefault();palIdx=Math.max(palIdx-1,0);drawPal();}
  if(e.key==='Enter'){e.preventDefault();runPal(palIdx);}
});
$('#palList').addEventListener('click',e=>{e.stopPropagation();const li=e.target.closest('li[data-i]');if(li)runPal(+li.dataset.i);});
$('#overlay').addEventListener('click',e=>{if(e.target.id==='overlay')closePal();});
