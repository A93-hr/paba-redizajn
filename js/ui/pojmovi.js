/* Explanations of technical terms (IBAN, VoP, CAMT.053, pain.001, SEPA, SWIFT/BIC, HUB-3). Markup: <span data-term="IBAN">IBAN</span>.
   enhanceTerms(root) turns them into keyboard-focusable terms with a tooltip (WCAG 1.4.13: shows on hover and focus,
   can be hovered, stays until moved away, Escape hides it). The span is not a labelable element, so it may sit inside a <label>. */
import {t as tr} from '../core/i18n.js';
import {esc} from './common.js';
export const GLOSSARY={
  IBAN:tr('glossary.iban'),
  VoP:tr('glossary.vop'),
  'CAMT.053':tr('glossary.camt'),
  'pain.001':tr('glossary.pain'),
  SEPA:tr('glossary.sepa'),
  'SWIFT/BIC':tr('glossary.bic'),
  'HUB-3':tr('glossary.hub3'),
  EKS:tr('glossary.eks'),
  Renta:tr('glossary.renta')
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
