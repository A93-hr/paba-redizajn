# Pristupačnost

Internetsko bankarstvo mora biti usklađeno sa **Zakonom o zahtjevima za pristupačnost proizvoda i usluga** (NN 89/25, 114/26) i normom **EN 301 549**. Ciljna razina je **WCAG 2.2, razina AA**.

Javna izjava je na ekranu *Izjava o pristupačnosti* (`#/pristupacnost`, `js/screens/pristupacnost.js`). Automatske provjere su u *Dev → Pristupačnost* (`#/dev/a11y`, axe-core 4.10.2) i *Dev → Testovi* (`#/dev/testovi`: pravila ekrana i vizualnog stila, vidi dolje).

## Kontrolni popis za nove komponente

Svaka nova komponenta ili ekran mora proći ovaj popis prije nego što se smatra gotovim.

### Struktura
- Ekran ima točno jedan `h1`. Naslovi idu redom (h1 → h2 → h3), bez preskakanja.
- Sadržaj je u landmarkovima: `header`, `nav`, `main`, `aside` (ili `role="complementary"` s `aria-label`).
- Nova ruta ima naslov u `TITLES` (js/router.js), pa se `document.title` mijenja s rutom.
- Nakon navigacije fokus ide na `h1` ekrana (`focusHeading`). Ekran smije fokus pomaknuti dalje, npr. na polje.

### Tipkovnica i fokus
- Sve se može napraviti tipkovnicom: Tab, Shift+Tab, Enter, razmak, strelice u izbornicima i popisima, Escape zatvara.
- Fokus je uvijek vidljiv u obje teme i nije skriven ispod gornje trake (`scroll-padding-top`).
- Modal se prijavljuje s `registerModal` (×, Escape, zarobljen fokus, povrat fokusa). Skočni elementi (izbornici, popisi) vraćaju fokus na gumb koji ih je otvorio.
- Ništa se ne radi samo povlačenjem: uz povlačenje uvijek postoji gumb (strelice vrpce, "Odaberi datoteku", Pomakni gore i dolje u navigaciji Editora teme).
- Područje koje se skrola (npr. tekst barkoda, prompt) mora se moći fokusirati ili sadržavati nešto što se fokusira; inače dobiva `tabindex="0"`, `role="region"` i naziv (`aria-labelledby` ili `aria-label`).
- Sadržaj koji je samo vizualni primjer (demo ekran u Editoru teme) ima `aria-hidden="true"`, a njegove kontrole `tabindex="-1"`, da ne smetaju tipkovnici i čitaču ekrana.

### Nazivi i stanja
- Svako polje ima vidljivu oznaku (`<label>`). Greška je u `.ferr` uz polje, polje dobiva `aria-invalid="true"` i fokus.
- Ikona-gumb ima `aria-label` i `title` koji opisuju radnju ("Zatvori detalje"), ne ikonu.
- Stanja su u atributima: `aria-pressed` (segmenti), `aria-expanded` (izbornici), `aria-current` (aktivna stavka), `aria-selected` (popisi), `aria-sort` (sortiranje).
- Tablica ima `aria-label` ili `caption`, zaglavlja `th scope="col"`, odabir reda je najavljen.

### Najave
- Promjene statusa, rezultat potpisa, učitavanje datoteke i preuzimanje najavljuju se kroz `announce(poruka)` (polite). Greške koje ne prate fokus idu kroz `announce(poruka, true)` (assertive) ili `role="alert"`.
- U tokovima plaćanja nema toast poruka. Ishod je u istom modalu ili u samom elementu.

### Izgled
- Kontrast teksta najmanje 4,5:1, velikog teksta i ikona te rubova kontrola najmanje 3:1, u svijetloj i tamnoj temi. Boje se zadaju samo tokenima iz `:root` i `[data-theme=dark]`. Tekst na pozadini `--brand` koristi `--on-brand`. Parovi tokena koji moraju proći su `CONTRAST_PAIRS` u `js/core/tema.js`; Editor teme ih provjerava uživo i ne dopušta izvoz teme (JSON ni styles.css) koja ne prolazi; rezerva styles_default.css mora ih također proći.
- Boja nije jedini nositelj značenja (status ima tekst, priljev ima predznak +).
- Cilj klika ili dodira najmanje 24 × 24 px.
- Sadržaj radi na 320 px širine i pri povećanju od 400 % bez vodoravnog pomicanja stranice. Iznimka su široke tablice, koje se pomiču unutar svoje kartice.
- Nema fiksnih visina za tekst. Korisnički razmak teksta (veći razmak redaka, slova i riječi) ne smije rezati sadržaj.
- Animacije i glatko pomicanje poštuju `prefers-reduced-motion` (`scrollBehavior()`).

### Tekst
- Kratke rečenice, razina B2. Stručni pojmovi (IBAN, VoP, CAMT.053, pain.001, SEPA, SWIFT/BIC, HUB-3) imaju objašnjenje: `<span data-term="IBAN">IBAN</span>` (tooltip na hover i fokus, Escape ga skriva; `js/ui/pojmovi.js`) ili pomoćni tekst uz polje.

### Vremenska ograničenja
- Challenge za potpis vrijedi 1 minutu. 30 sekundi prije isteka pojavljuje se najava i gumb "Produlji vrijeme", a nakon isteka "Novi challenge" (`showChallenge` u js/ui/common.js). Polje odgovora prima lijepljenje i ima `autocomplete="one-time-code"`.

### Dokumenti
- Uz svaki PDF postoji "Pristupačni prikaz" (HTML s naslovima i tablicama, `js/lib/docs-html.js`). PDF ima naslov, jezik (hr) i autora (`newDoc({title})`).

## Kako ručno testirati

1. **Tipkovnica.** Odspojite miš. Prođite ekran Tabom od vrha: prvo se pojavljuje "Preskoči na sadržaj". Provjerite redoslijed, vidljiv fokus i da se svaki izbornik, modal i ladica otvaraju, koriste i zatvaraju tipkovnicom.
2. **Čitač ekrana.** NVDA s Firefoxom ili Chromeom (Windows), VoiceOver sa Safarijem (macOS, iOS). Provjerite naslove (tipka H), landmarkove (D u NVDA-u, rotor u VoiceOveru), nazive polja i gumba, najave nakon potpisa i izvršenja naloga, čitanje challengea znamenku po znamenku te upozorenje 30 sekundi prije isteka.
3. **Povećanje i prelamanje.** Preglednik na 1280 px širine, zoom 400 % (odgovara 320 px). Ne smije biti vodoravnog pomicanja stranice ni odrezanog teksta.
4. **Razmak teksta.** Primijenite bookmarklet za WCAG 1.4.12 (line-height 1,5; razmak odlomaka 2×; razmak slova 0,12; razmak riječi 0,16) i provjerite da ništa nije odrezano.
5. **Teme i kontrast.** Prođite ključne ekrane u svijetloj i tamnoj temi. Za sumnjive parove boja upotrijebite alat za kontrast (npr. u alatima za razvoj preglednika).
6. **Smanjeno kretanje.** Uključite "Reduce motion" u sustavu: ladice i pomicanje ne smiju biti animirani.
7. **Automatska provjera.** Dev → Pristupačnost → "Provjeri sve ekrane" (obje teme), zatim "Preuzmi nalaze (JSON)". Obuhvaća ekrane aplikacije; Dev ekrani se provjeravaju pojedinačno iz izbornika. Nalaze razine critical i serious treba popraviti prije objave.
8. **Testovi pravila.** Dev → Testovi → Pokreni testove ("Vizual u svijetloj i tamnoj temi" uključeno). Provjerava na svakom ekranu aplikacije: jedan h1, `main`, naslov kartice, aktivnu stavku navigacije, nazive gumba i polja, područja koja se skrolaju, kontrast teksta, ciljeve 24 × 24 px, tablice i polja iznosa. Rezultati se preuzimaju kao JSON.

## Zadnja automatska provjera

- 29.11.2026., axe-core 4.10.2, svi ekrani u svijetloj i tamnoj temi: **0 nalaza**. Prije popravaka bila su 3 pravila razine serious na 9 elemenata (`docs/axe-prije.json`, `docs/axe-poslije.json`).
- 30.11.2026.: axe je našao jedno pravilo (scrollable-region-focusable, tekst barkoda na Generatoru HUB-3, obje teme); popravljeno, ponovna provjera **0 nalaza**. Dev → Testovi: **0 palih** (ekrani aplikacije, obje teme).

## Poznata ograničenja

Popis je u `A11Y_LIMITS` (`js/screens/pristupacnost.js`) i prikazuje se u izjavi o pristupačnosti. Kad se ograničenje ukloni ili pojavi novo, ažurirati popis i datum procjene (`A11Y_ASSESSED`).
