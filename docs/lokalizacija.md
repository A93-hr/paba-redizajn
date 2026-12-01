# Lokalizacija (hrvatski i engleski)

Upute za razvoj i za agente (Claude): kako radi prijevod sučelja, gdje su tekstovi i što treba napraviti uz svaku promjenu.
Kratka pravila su i u CLAUDE.md (Konvencije, Lokalizacija); ovdje su detalji i postupci.

## Ukratko

- Jezici: **hrvatski** (izvorni jezik i rezerva) i **engleski**. Odabir: izbornik profila → Postavke prikaza → Jezik.
- Rječnici: `locales/hr.json` i `locales/en.json`. Isti ključevi, iste `{oznake}`, hrvatska vrijednost je točan tekst sučelja.
- Kod: `js/core/i18n.js` (`t`, `tp`, `LOCALE`, `lang`, `applyI18n`, `setLang`).
- Pregled i provjera: **Dev → Lokalizacija** (`#/dev/lokalizacija`) i **Dev → Testovi → Logika → Lokalizacija**.
- Ne prevode se: Dev sekcija, mock podaci, formati iznosa i datuma (vidi [Što se ne prevodi](#što-se-ne-prevodi)).

## Kako radi

- `js/core/i18n.js` se učitava prvi (prvi import u `js/main-index.js`) i s top-level await dohvaća `locales/hr.json` i, za engleski, `locales/en.json` (svježe, kao `fetchFresh`). Svi ostali moduli čekaju, pa `t()` radi i u konstantama najviše razine (npr. `SHELL_NAV`, `ST`).
- Jezik se pamti u `localStorage` pod ključem `paba-lang` (ne u storeu, jer se čita prije njega; "Vrati demo podatke" ga ne briše). `setLang(l)` sprema jezik i ponovno učitava stranicu; nema prevođenja "uživo".
- `<html lang>` prati jezik. Nedostaje li ključ u engleskom, prikazuje se hrvatski; nepoznati ključ prikazuje sam ključ i upozorenje `i18n: nema ključa …` u konzoli.
- `i18n.js` ne uvozi ništa, pa ga smiju uvoziti i `util.js`, `seed.js` i `store.js` bez kružnih ovisnosti.

## API

```js
import {t,tp,lang,LOCALE} from '../core/i18n.js';

t('nav.prometi')                          // "Prometi" / "Transactions"
t('shell.subjPersonal',{name:'Marko'})    // "{name} (osobno)" → "Marko (osobno)"
tp('shell.badgeDrafts',3)                 // množina: "3 nepotpisana naloga" / "3 unsigned orders"
t('period.mShort')                        // vrijednost može biti popis (kratki nazivi mjeseci)
new Intl.DateTimeFormat(LOCALE,{month:'long'})  // samo nazivi mjeseci i dana
```

- `t()` **ne escapea**. Podaci u parametrima (nazivi, IBAN, upis korisnika) idu kroz `esc()` kad ulaze u HTML, kao i prije:
  `t('quick.vopCloseTxt',{name:esc(k[0])})`.
- Vrijednosti s HTML oznakama (npr. `<b>`, `<span data-term>`) smiju biti samo u našim rječnicima i koriste se u `innerHTML` ili `data-i18n-html`.
- Množina: vrijednost je objekt prema `Intl.PluralRules`; hrvatski `one`, `few`, `other`, engleski `one`, `other`. `{n}` se popunjava brojem. Stari `plural(n,a,b,c)` iz `util.js` ne koristiti za tekst sučelja.
- Brojevi i iznosi ostaju u hrvatskom zapisu u oba jezika (`nf`, `money`, `dHR` iz `util.js`).

### Statični HTML (`index.html`, `<template>`)

| Atribut | Što radi |
|---|---|
| `data-i18n="ključ"` | postavlja tekst elementa; djeca (npr. ikona `<i>`) ostaju, vlastiti tekstni čvorovi se zamjenjuju jednim |
| `data-i18n-html="ključ"` | postavlja `innerHTML` (vrijednost s oznakama iz rječnika) |
| `data-i18n-attr="aria-label:ključ;title:ključ2"` | postavlja atribute |

`applyI18n(root)` se izvodi na `document` pri učitavanju i ulazi u sadržaj svakog `<template>`. HTML koji gradi JS koristi `t()` izravno. Hrvatski tekst ostaje upisan u markup (rezerva i čitljivost).

## Ključevi i rječnici

- Struktura: `prostorImena.ključ`, camelCase, najviše još jedna razina (npr. `page.promet.title`, `pay.sum.vop`).
- Prostori imena po modulu ili ekranu, npr.:

| Prostor imena | Gdje |
|---|---|
| `common` | opće riječi (Odustani, Zatvori, Spremi, Svi računi …) |
| `nav`, `shell`, `titles`, `router` | navigacija, gornja traka, profil, naslovi ekrana, potvrda napuštanja |
| `page.*` | statični tekst u `index.html` (po ekranu i modalu) |
| `data`, `nalog`, `tecaj`, `stednjaRules` | oznake iz `js/core` (statusi, kanali, vrste, namjene, valute …) |
| `docs`, `hub3`, `pain` | PDF, Excel, CSV, poruke provjere uplatnice i pain.001 |
| `ui`, `notif`, `delivery`, `notices`, `glossary`, `palette`, `a11yPage` | zajedničke komponente, zvono, dostava, poruke banke, pojmovi, Ctrl K, izjava |
| `promet`, `period`, `detail`, `prometi`, `izvodi` | Računi, razdoblje, detalji, Prometi, Izvodi |
| `quick`, `sign`, `transfer`, `slip`, `imp`, `tplForm`, `tplList` | plaćanja, potpis, uplatnica, uvoz, predlošci |
| `pay`, `orders`, `signList` | Novo plaćanje, Pregled naloga, Nalozi za potpis |
| `req`, `fx`, `sav`, `savNew` | Zahtjevi, Mjenjačnica, Štednja |

- **Hrvatska vrijednost je točno ono što piše na ekranu** (testovi ekrana uspoređuju tekst kroz `t()`); engleski je kratak, prirodan britanski engleski bankovnog sučelja.
- Isti ključevi i iste `{oznake}` u oba rječnika; oznake se ne prevode (`{n}`, `{name}`).
- Rječnici su JSON bez komentara; redoslijed prostora imena nije bitan, ali novi ključ stavi uz srodne.

## Postupak uz svaku promjenu sučelja

1. Novi ili izmijenjeni tekst (vidljiv tekst, `aria-label`, `title`, `placeholder`, najava `announce`, greška, potvrda, PDF/Excel oznaka, `document.title`) ide kroz `t()`/`tp()` ili `data-i18n*`, nikad kao doslovni hrvatski tekst u kodu.
2. Dodaj ključ u **oba** rječnika: hrvatski tekst u `locales/hr.json`, prijevod u `locales/en.json`.
3. Izmjena hrvatskog teksta: promijeni vrijednost u `hr.json` i provjeri odgovara li prijevod u `en.json`.
4. Uklonjen tekst: ukloni ključ iz oba rječnika (Dev → Lokalizacija pokazuje ključeve koji su samo u jednom).
5. Provjeri: Dev → Lokalizacija (filter "Samo ključevi s napomenom") i Dev → Testovi → Logika → Lokalizacija; zatim ekran u oba jezika (konzola bez `i18n: nema ključa`).

## Podaci i prikaz

Vrijednosti spremljene u podacima ostaju hrvatske i na njima radi logika; prevodi se samo prikaz:

| Vrijednost | Prikaz |
|---|---|
| rezultat provjere primatelja `t.vop` | `vopLabel` (`js/core/nalog.js`) |
| vrsta dodatnog podatka `x.type` | `xLabel` (`js/core/nalog.js`) |
| vrsta naloga `kind`, vrsta računa `type` | `kindLabel`, `accTypeLabel` (`js/core/seed.js`) |
| vrsta štednje, vrsta kamate, učestalost rente | `savTypeLabel`, `rateTypeLabel`, `rentFreqLabel` (`js/core/stednja.js`) |
| status naloga `st` | `ST[st][0]` (`js/core/seed.js`) |

- Kod **nikad ne uspoređuje prevedeni tekst** (npr. `textContent==='Svi računi'`); uspoređuje ključeve ili spremljene vrijednosti.
- Kad je lokalna varijabla `t` (transakcija), modul uvozi `t as tr` ili `import * as i18n` (pravilo o imenima u CLAUDE.md).
- Kodovi povijesti (UNOS, POTPIS, IZVRŠENJE, OPOZIV), opisi knjiženja (npr. "Konverzija EUR → USD", "Naknada za nalog") i razlozi odbijanja su podaci i ostaju hrvatski.

## Što se ne prevodi

- **Dev sekcija**: ekrani `#/dev/…` (Dokumentacija, Stilski vodič i Editor teme, Pristupačnost, Testovi, Lokalizacija, generatori, Administracija zahtjeva) i `js/dev/*`.
- **Mock podaci**: transakcije, protustrane, poruke banke (sadržaj), vrste zahtjeva, tečajna lista, nazivi proizvoda štednje, županije, podaci banke u dokumentima.
- **Formati**: iznosi `1.234,56 EUR` (nikad €), datumi `27.11.2026.`; samo nazivi mjeseci i dana prate jezik (`LOCALE`). U engleskom nema točke iza godine u nazivu mjeseca ("November 2026").
- **Nazivi i pojmovi**: Partner banka, OIB, PDV, JOPPD, HUB-3, SEPA, IBAN, SWIFT/BIC, VBDI, pain.001, CAMT.053; nazivi listova u Excelu ("Promet", "Sažetak").
- Nazivi država i valuta u engleskom dolaze iz `Intl.DisplayNames`; hrvatski iz popisa u kodu.

## Terminologija (hr → en)

| Hrvatski | English |
|---|---|
| Račun / Računi | Account / Accounts |
| Promet, Prometi | Transactions |
| Izvod | Statement |
| Priljevi / Odljevi | Inflows / Outflows |
| Stanje / Raspoloživo / Rezervirano | Balance / Available / Reserved |
| Nalog | Order |
| Nepotpisan / U obradi / U najavi / Izvršen / Odbijen | Unsigned / Processing / Scheduled / Executed / Rejected |
| Platitelj / Primatelj / Protustrana | Payer / Payee / Counterparty |
| Poziv na broj / Opis plaćanja | Reference number / Payment description |
| Datum valute / Datum izvršenja | Value date / Execution date |
| Naknada / Ukupno terećenje | Fee / Total debit |
| Provjera primatelja | Verification of Payee |
| Potpuno podudaranje / Djelomično podudaranje / Ne podudara se | Match / Close match / No match |
| Brzo plaćanje / Novo plaćanje / Prijenos / Uplatnica | Quick payment / New payment / Transfer / Payment slip |
| Nalozi za potpis / Pregled naloga / Nalozi iz datoteke | Orders to sign / Order overview / Orders from file |
| Predložak | Template |
| Mjenjačnica / Konverzija / Tečajna lista | Currency exchange / Conversion / Exchange rate list |
| Štednja / Oročenje / Renta / Dospijeće | Savings / Term deposit / Annuity savings / Maturity |
| Zahtjev / Poruke banke / Obavijesti | Request / Bank messages / Notifications |
| Kanal obrade / Interni | Processing channel / Internal |
| Iziđi (namjerno tako) | Exit |

## Testovi

- **Dev → Testovi → Logika → Lokalizacija**: isti ključevi i `{oznake}` u oba rječnika, oblici množine, bez znaka €, `t()`/`tp()` i nepoznati ključ.
- Testovi rade u oba jezika: tekst sučelja uspoređuju kroz `t()` (npr. `t('common.close')`), logiku po ključevima (npr. `Object.keys(CHANNELS)`), elemente traže po id-u ili `data-` atributu, nikad po prevedenom `aria-label`.
- **Dev → Lokalizacija** pokazuje isto za svaki ključ i označava "isto kao hr" (moguće neprevedeno; kodovi, nazivi i oznake poput IBAN su iznimke).

## Dev → Lokalizacija (`#/dev/lokalizacija`, `js/dev/lokalizacija.js`)

- Pri svakom ulasku dohvaća datoteke s poslužitelja (ne kopiju koju je aplikacija učitala), pa pokazuje stanje u repozitoriju; "Učitaj ponovno" za izmjene bez napuštanja ekrana.
- Pločice: broj ključeva, prostora imena, grešaka, "isto kao hr" i jezik aplikacije.
- Tablica: ključ, hrvatski, engleski, napomene (crveno greška, žuto provjeriti); pretraga, prostor imena, "Samo ključevi s napomenom"; najviše 300 redaka odjednom.
- Prikaz `hr.json` i `en.json` kao teksta i preuzimanje obje datoteke. Ekran samo čita; izmjene se rade u repozitoriju.
