/* Izjava o pristupačnosti (route #/pristupacnost): mock content for legal review (Zakon o zahtjevima za pristupačnost
   proizvoda i usluga, NN 89/25, 114/26; EN 301 549 / WCAG 2.2 AA). Linked from the rail footer and the profile menu. */
import {$} from '../core/util.js';
import {dHR} from '../lib/docs.js';
export const A11Y_ASSESSED='2026-11-27';
export const A11Y_EMAIL='pristupacnost@banka.example';
// Known limitations from the accessibility review (keep in sync with docs/accessibility.md)
export const A11Y_LIMITS=[
  'PDF izvodi i potvrde nisu potpuno označeni za čitače ekrana (tagged PDF). Uz njih je dostupan Pristupačni prikaz u HTML-u s istim podacima.',
  'Čitanje uplatnice kamerom traži vid. Uplatnicu možete učitati kao datoteku ili podatke unijeti ručno.',
  'Široke tablice (promet, nalozi, izvodi) na malim zaslonima pomiču se vodoravno unutar svoje kartice.',
  'Rok za odgovor tokena je 1 minuta. Možete ga produljiti gumbom Produlji vrijeme ili zatražiti novi challenge.',
  'Neki tekstovi još sadrže stručne pojmove. Objašnjenja dodajemo postupno.',
  'Provjera s čitačima ekrana (NVDA, VoiceOver) i provjera s korisnicima još nisu dovršene.'];
function render(){
  $('#a11yBody').innerHTML=`
    <section class="card panel a11y-sec" aria-labelledby="a11yS1"><h2 id="a11yS1">O usluzi</h2>
      <p>Ova izjava odnosi se na internetsko bankarstvo Partner banke d.d. za poslovne i fizičke osobe: pregled računa i prometa, plaćanja, izvode, predloške, zahtjeve banci i mjenjačnicu.</p>
      <p>Banka nastoji da usluga bude pristupačna svima, u skladu sa Zakonom o zahtjevima za pristupačnost proizvoda i usluga (NN 89/25, 114/26) i normom EN 301 549, koja se poziva na smjernice WCAG 2.2, razina AA.</p></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS2"><h2 id="a11yS2">Stanje usklađenosti</h2>
      <p><b>Djelomično usklađeno.</b> Usluga je većim dijelom usklađena s WCAG 2.2 razine AA. Poznata ograničenja navedena su u nastavku.</p></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS3"><h2 id="a11yS3">Poznata ograničenja</h2>
      <ul>${A11Y_LIMITS.map(l=>`<li>${l}</li>`).join('')}</ul></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS4"><h2 id="a11yS4">Izrada izjave</h2>
      <dl class="kv"><dt>Datum procjene</dt><dd>${dHR(A11Y_ASSESSED)}.</dd><dt>Način procjene</dt><dd>Samoprocjena: automatska provjera (axe-core) i ručna provjera tipkovnicom, povećanjem do 400 % i u obje teme.</dd><dt>Sljedeća provjera</dt><dd>najkasnije za 12 mjeseci ili nakon većih izmjena</dd></dl></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS5"><h2 id="a11yS5">Prijava problema</h2>
      <p>Ako naiđete na sadržaj ili funkciju koja vam nije pristupačna, javite nam. Odgovorit ćemo u roku od 15 dana.</p>
      <ul><li>U internetskom bankarstvu: <a href="#/zahtjevi?fokus=vrsta">pošaljite zahtjev banci</a> i opišite problem.</li>
        <li>E-mailom: <a href="mailto:${A11Y_EMAIL}">${A11Y_EMAIL}</a></li></ul></section>
    <section class="card panel a11y-sec" aria-labelledby="a11yS6"><h2 id="a11yS6">Nadzorno tijelo</h2>
      <p>Ako niste zadovoljni odgovorom banke, možete se obratiti tijelu nadležnom za nadzor pristupačnosti bankovnih usluga:</p>
      <p><b>Hrvatska narodna banka</b><br>Trg hrvatskih velikana 3, 10000 Zagreb</p></section>
    <p class="a11y-mock">Sadržaj izjave je radna verzija (mock) za pravnu provjeru.</p>`;
}
// Route #/pristupacnost (called by router.js)
export function showA11yStatement(){render();}
