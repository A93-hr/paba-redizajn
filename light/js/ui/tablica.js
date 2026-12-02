/* Light copy of ../js/ui/tablica.js in the advanced version (same behaviour unless noted below). Changes to shared rules,
   data shape or seed are made in both versions (CLAUDE.md → Dvije verzije). */
/* Shared table helpers: sortable column header (Pregled naloga, Nalozi za potpis, Prometi), order amount text and the
   order entry time from its history. */
import {entryOf} from '../core/seed.js';
import {t as tr} from '../core/i18n.js';
import {money} from '../core/util.js';
// dir: 'asc', 'desc' or null (column not sorted); attr: data attribute of the button (data-sort by default)
export function sortTh({key,label,dir,cls,attr,title}){
  const ic=dir==='desc'?'arrow-down':dir==='asc'?'arrow-up':'arrows-sort';
  return `<th scope="col" class="${cls||''}" aria-sort="${dir==='desc'?'descending':dir==='asc'?'ascending':'none'}"><button type="button" class="thsort" data-${attr||'sort'}="${key}" title="${title||tr('ui.sortBy',{label})}">${label}<i class="ti ti-${ic}" aria-hidden="true"></i></button></th>`;
}
// Order amount: the foreign amount for currency orders, otherwise EUR with the minus sign
export const orderAmt=t=>t.orig?'−'+t.orig.replace('+',''):money(t.amt);
// Entry time from the order history (UNOS, file import or payment slip); fallback is the booking time
export const entryTs=t=>{const e=entryOf(t);return e?e.ts:`${t.d} ${t.tm}:00`;};
