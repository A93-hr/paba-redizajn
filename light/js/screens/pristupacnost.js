/* Light copy of ../js/screens/pristupacnost.js in the advanced version (same flow and data; links to advanced-only screens go through ./veze.js). */
/* Izjava o pristupačnosti (route #/pristupacnost): mock content for legal review (Zakon o zahtjevima za pristupačnost
   proizvoda i usluga, NN 89/25, 114/26; EN 301 549 / WCAG 2.2 AA). Linked from the rail footer and the profile menu. */
import {t} from '../core/i18n.js';
import {$} from '../core/util.js';
import {dHR} from '../lib/docs.js';
export const A11Y_ASSESSED='2026-11-27';
export const A11Y_EMAIL='pristupacnost@banka.example';
// Known limitations from the accessibility review (keep in sync with docs/accessibility.md)
export const A11Y_LIMITS=t('a11yPage.limits');
function render(){
  $('#a11yBody').innerHTML=`
    <section class="card panel a11y-sec" aria-labelledby="a11yS1"><h2 id="a11yS1">${t('a11yPage.s1')}</h2>
      <p>${t('a11yPage.s1p1')}</p>
      <p>${t('a11yPage.s1p2')}</p></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS2"><h2 id="a11yS2">${t('a11yPage.s2')}</h2>
      <p>${t('a11yPage.s2p')}</p></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS3"><h2 id="a11yS3">${t('a11yPage.s3')}</h2>
      <ul>${A11Y_LIMITS.map(l=>`<li>${l}</li>`).join('')}</ul></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS4"><h2 id="a11yS4">${t('a11yPage.s4')}</h2>
      <dl class="kv"><dt>${t('a11yPage.assessed')}</dt><dd>${dHR(A11Y_ASSESSED)}.</dd><dt>${t('a11yPage.method')}</dt><dd>${t('a11yPage.methodTxt')}</dd><dt>${t('a11yPage.next')}</dt><dd>${t('a11yPage.nextTxt')}</dd></dl></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS5"><h2 id="a11yS5">${t('a11yPage.s5')}</h2>
      <p>${t('a11yPage.s5p')}</p>
      <ul><li>${t('a11yPage.s5inApp')}</li>
        <li>${t('a11yPage.s5email')} <a href="mailto:${A11Y_EMAIL}">${A11Y_EMAIL}</a></li></ul></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS6"><h2 id="a11yS6">${t('a11yPage.s6')}</h2>
      <p>${t('a11yPage.s6p')}</p>
      <p><b>Hrvatska narodna banka</b><br>Trg hrvatskih velikana 3, 10000 Zagreb</p></section>
    <p class="a11y-mock">${t('a11yPage.mock')}</p>`;
}
// Route #/pristupacnost (called by router.js)
export function showA11yStatement(){render();}
