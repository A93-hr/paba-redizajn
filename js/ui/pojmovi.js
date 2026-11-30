/* Explanations of technical terms (IBAN, VoP, CAMT.053, pain.001, SEPA, SWIFT/BIC, HUB-3). Markup: <span data-term="IBAN">IBAN</span>.
   enhanceTerms(root) turns them into keyboard-focusable terms with a tooltip (WCAG 1.4.13: shows on hover and focus,
   can be hovered, stays until moved away, Escape hides it). The span is not a labelable element, so it may sit inside a <label>. */
import {esc} from './common.js';
export const GLOSSARY={
  IBAN:'Međunarodni broj računa. Hrvatski IBAN ima 21 znak i počinje s HR.',
  VoP:'Provjera primatelja (Verification of Payee). Banka provjerava odgovara li upisano ime vlasniku računa, prije nego što potpišete nalog.',
  'CAMT.053':'Standardni XML oblik izvoda (ISO 20022). Služi za uvoz izvoda u knjigovodstveni program.',
  'pain.001':'Standardni XML oblik datoteke s nalozima za plaćanje (ISO 20022). Takvu datoteku izrađuje knjigovodstveni ili platni program.',
  SEPA:'Jedinstveno područje plaćanja u eurima: zemlje EU-a i još nekoliko europskih zemalja.',
  'SWIFT/BIC':'Međunarodna oznaka banke primatelja, 8 ili 11 znakova. Za hrvatske račune nije obavezna.',
  'HUB-3':'Hrvatski standard za 2D barkod na uplatnici. Barkod sadrži sve podatke za plaćanje.',
  EKS:'Efektivna kamatna stopa: stvarni godišnji prinos štednje, uz uključen način i učestalost isplate kamate. Služi za usporedbu ponuda.',
  Renta:'Štednja kod koje uložite veći iznos, a kamatu primate periodično (npr. mjesečno) na svoj račun. Glavnica ostaje oročena do dospijeća.'
};
let seq=0;
export function enhanceTerms(root){
  (root||document).querySelectorAll('[data-term]:not([data-term-ok])').forEach(el=>{
    const txt=GLOSSARY[el.dataset.term];if(!txt)return;
    const id='term'+(++seq);
    el.dataset.termOk='1';el.classList.add('term');el.tabIndex=0;el.setAttribute('aria-describedby',id);
    el.insertAdjacentHTML('beforeend',`<span class="term-tip" role="tooltip" id="${id}">${esc(txt)}</span>`);
  });
}
// Escape hides an open tooltip until the pointer or focus leaves the term
document.addEventListener('keydown',e=>{if(e.key==='Escape'){const t=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.term');if(t&&!t.classList.contains('tip-off')){t.classList.add('tip-off');e.stopPropagation();}}},true);
document.addEventListener('focusout',e=>{const t=e.target.closest&&e.target.closest('.term');if(t)t.classList.remove('tip-off');});
document.addEventListener('mouseout',e=>{const t=e.target.closest&&e.target.closest('.term');if(t&&!t.contains(e.relatedTarget))t.classList.remove('tip-off');});
enhanceTerms(document);
