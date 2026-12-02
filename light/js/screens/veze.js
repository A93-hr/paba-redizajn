/* Light links for the flows copied from the advanced version (signing, transfer, payment slip, pain.001 import, New payment).
   In the advanced version they refresh Računi (cards, promet table, details panel, period). Light screens listen to the store
   instead (subscribe), and results stay in their modal, so most of these are empty on purpose. */
import {vopLabel} from '../core/nalog.js';
import {VOP_INFO,refreshDetail} from './detalji.js';
import {scrollBehavior} from '../ui/common.js';
import {t} from '../core/i18n.js';
export function renderAccounts(){}
export function revealAcc(){}
export function updateRangeLbl(){}
export function renderList(){}
export function renderAsideDefault(){}
export function enhanceTerms(){}
// Flows do not open the details drawer behind their modal; an open drawer is refreshed
export function select(){}
export function renderDetail(x){if(x)refreshDetail(x.id);}
export const cmpDesc=(a,b)=>(b.d+b.tm).localeCompare(a.d+a.tm)||b.id-a.id;
// Row of the item on the shown Light screen (if it is there): scrolled into view and focused
export function focusTx(id){const r=document.querySelector(`.l-view:not([hidden]) [data-open="${id}"]`);if(r){r.scrollIntoView({block:'center',behavior:scrollBehavior()});r.focus({preventScroll:true});}}
// Payee check as an icon with a tooltip (lists of orders)
export function vopIcon(v){
  if(!v)return '';
  const i=VOP_INFO[v]||['warn','help-circle'];
  return `<span class="li-vop ${i[0]}" role="img" aria-label="${t('promet.vopAria',{v:vopLabel(v)})}" title="${t('promet.vopAria',{v:vopLabel(v)})}"><i class="ti ti-${i[1]}" aria-hidden="true"></i></span>`;
}
