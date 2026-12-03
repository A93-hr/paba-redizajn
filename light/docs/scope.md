# Light – opseg faze 1 (specifikacija za vendora)

Light je pojednostavljena inačica internetskog bankarstva Partner banke za prvu fazu implementacije. Ima **iste funkcionalnosti, iste podatke i istu formu naloga** kao Advanced (korijen repozitorija), ali jednostavnije ekrane: manje stanja i interakcija, izvorne kontrole preglednika umjesto prilagođenih komponenti, jedan obrazac za detalje i prilagodbu mobitelu.

Ova mapa (`light/`) je samostalna i ujedno referentno sučelje: što se ovdje vidi, to je opseg faze 1. Advanced pokazuje smjer za fazu 2.

## Pokretanje i provjera

- Statični poslužitelj iz korijena repozitorija, zatim `…/light/` (npr. `python3 -m http.server 8080` → http://localhost:8080/light/). Ne radi kao `file://`.
- Prebacivanje verzija: izbornik profila → Postavke prikaza → **Prikaz: Light / Advanced** (izbor se pamti, obje verzije koriste iste podatke).
- Provjera: **Dev → Testovi** (logika, ekrani, vizual u obje teme), **Dev → Pristupačnost** (axe-core, svi ekrani, obje teme), **Dev → Lokalizacija** (rječnici hr i en), **Dev → Stilski vodič** (komponente i Editor teme). Dev sekcija nije dio usluge za korisnika.

## Opseg faze 1 (ekrani)

| Ekran | Što sadrži u Light verziji |
|---|---|
| Ljuska | Navigacija (na desktopu se sklapa na ikone, grupa Dev se sklapa; ispod 900 px ladica s gumbom izbornika), odabir klijenta (Firma d.o.o. / osobni), oznaka demo podataka, Obavijesti (zvono), Poruke banke, izbornik profila (Prikaz, Jezik, Tema: Sustav / Svijetla / Tamna, demo postavke, izjava o pristupačnosti, odjava). |
| Računi | **Kartice računa kao u Advanced verziji**: naziv s oznakom, IBAN s kopiranjem, raspoloživo, traka stanje/okvir/rezervirano s legendom (kredit: preostali dug i sljedeća rata), odabir valute za račune s deviznim podračunima, Uplata (štedni i kreditni) i izbornik ⋯ (isti kao u Advanced: Uplata, Prometi, Izvodi, Kopiraj IBAN, Promijeni naziv, E-mail za izvode, Limiti, Mjenjačnica). Najviše 3 kartice u redu, više računa u vrpci sa strelicama i povlačenjem, jedan račun široka kartica. Klik na karticu otvara Promete računa (nema odabira računa). Prijenos, Plati uplatnicu, banner nepotpisanih naloga, transakcije ovog mjeseca (stupci kao Advanced). |
| Prometi | Proknjiženi promet računa ili podračuna; razdoblje (brzi odabiri i od–do), smjer, pretraga, poredak, iznos od–do, kanal obrade; pločice sažetka; straničenje; izvoz Excel, CSV, PDF, CAMT.053; filteri u URL-u. |
| Izvodi | Dnevni izvodi u razdoblju (Ovaj mjesec, Prošli mjesec, Ova godina, od–do); po izvodu PDF, CAMT.053, pristupačni prikaz, promet dana; odabir i preuzimanje odabranih; sve u razdoblju; dostava izvoda. |
| Novo plaćanje | **Ista forma kao Advanced**: svi kanali (SEPA nacionalno, instant, prekogranično, devizno), registar računa, provjera primatelja, dodatne opcije, predložak, naknada prije potpisa, Spremi / Potpiši. |
| Nalozi za potpis | Nepotpisani nalozi; račun, pretraga, poredak; potpis pojedinačno, odabranih i svih; uredi, obriši. |
| Pregled naloga | Potpisani nalozi po statusu (Svi, Neizvršeni, U obradi, U najavi, Izvršeni, Odbijeni); račun, razdoblje unosa, pretraga, poredak; potvrda (PDF), opoziv naloga u najavi, novi iz postojećeg; potvrde i Excel za odabrane. |
| Nalozi iz datoteke | Uvoz pain.001: učitavanje, pregled i provjera po grupama, potpis ili spremanje, rezultat, učitane datoteke. |
| Predlošci | Popis s pretragom; Koristi, Uredi (forma u načinu predloška), Dupliciraj, Obriši; najviše 30. |
| Plati uplatnicu | HUB-3 (PDF417): kamera, datoteka (PNG, JPG, PDF), pregled, potpis, rezultat. |
| Mjenjačnica | Konverzija između EUR i deviznih podračuna po tečajnoj listi, limit liste, potpis, zadnje konverzije, tečajna lista. Račun i valute su izvorni selecti. |
| Štednja | Pregled i detalji štednji, dokumenti, prijevremeno zatvaranje kroz Zahtjeve; svaka vlastita aktivna ili dospjela štednja ima svoj štedni račun i uvijek se vidi na Računima (otvaranje štednje otvara i račun); otvaranje štednje u koracima (podaci, dokumenti, potpis, rezultat). |
| Zahtjevi | Nova poruka po vrsti zahtjeva (vrste dolaze od banke), potpis, poslani zahtjevi. |
| Krediti | Kao Advanced: kartice za odabir (Moji krediti, Jamčite za), detalji (status, partija, ugovor; Plati ratu ili Plati dug kroz Novo plaćanje; pločice iduća rata, dospjeli dug, dani kašnjenja, preplata), rate oko današnjeg datuma s dospijećem i statusom; desno podaci o kreditu i jamci. Bez kartice Tijek otplate i bez otplatnog plana u PDF-u. Na Računima kartica kredita umjesto raspoloživog pokazuje „dospjelo“ (dospjelo i neplaćeno). |
| Kartice | Prazna stranica „Dolazi uskoro – WIP“. |
| Izjava o pristupačnosti | Razina, poznata ograničenja, prijava problema, nadzorno tijelo. |
| Detalji transakcije | Jedna ladica na svim ekranima (na mobitelu preko cijelog zaslona): sažetak, platitelj, primatelj, iznos i pokriće, provjera primatelja, izvršenje, povijest naloga; Potpiši, Novi iz postojećeg, Potvrda, Pristupačni prikaz. |

### Obavezno po regulativi

- **Provjera primatelja (VoP)**, Uredba (EU) 2024/886: rezultat uz primatelja u formi, popisima i detaljima; „Ne podudara se“ ulazi u potpis samo uz izričitu potvrdu.
- **Pristupačnost WCAG 2.2 AA** (EN 301 549; Zakon o zahtjevima za pristupačnost proizvoda i usluga, NN 89/25): kontrolni popis u `docs/accessibility.md` (korijen repozitorija), izjava o pristupačnosti u aplikaciji.
- **Naknada prije potpisa**: iznos, naknada i ukupno terećenje vidljivi su prije potpisa.
- **Uplata na štednju i kredit** (obavezno u fazi 1): gumb Uplata na kartici računa i stavka u izborniku ⋯ otvaraju Novo plaćanje kao interni prijenos s vlastitog transakcijskog računa; primatelj (taj štedni ili kreditni račun) se ne može mijenjati, opis je unaprijed popunjen, za kredit i iznos sljedeće rate uz napomenu o preostalom dugu; potpis, rezultat, kanal Interni, bez naknade; stanje štednje ili dug kredita ažurira se pri izvršenju. Štedni proizvod koji ne dopušta uplate ima onemogućen gumb s objašnjenjem.
- **Limiti plaćanja**: dnevni i pojedinačni limit po računu (izbornik ⋯ → Limiti), promjena uz potpis.

### Mobitel (faza 1)

Navigacija u ladici; tablice ispod 600 px postaju kartice (svaka vrijednost s nazivom stupca); ladica s detaljima i modali preko cijelog zaslona; ciljevi za dodir najmanje 44 px; prelamanje do 320 px bez vodoravnog pomicanja stranice.

## Što je pojednostavljeno ili ostavljeno za fazu 2 (i zašto)

| Advanced | Light (faza 1) | Zašto |
|---|---|---|
| Ctrl K paleta, prečaci `/` i `N` | nema | Sve je dostupno kroz navigaciju; paleta je dodatan sloj stanja. |
| Gustoća prikaza, postavka desnog panela | nema | Manje postavki; tamna tema postoji kao u Advanced verziji (isti tokeni). |
| Desni panel Računa (Čeka potpis, U najavi, Najveći platitelji i primatelji) | banner i poveznice | Uvidi su faza 2. |
| Puna tablica prometa i na Računima | transakcije ovog mjeseca, puna tablica na Prometima | Jedna puna tablica umjesto dvije. |
| Pametni unos razdoblja, mreža mjeseci i kvartala | brzi odabiri i datumi od–do | Parser u dva jezika je faza 2. |
| Odabir stupaca, stupci koji se skrivaju | fiksni stupci, kartice na mobitelu | Manje stanja. |
| Prikvačen panel detalja, accordion s pamćenjem | jedna ladica, sekcije jedna ispod druge | Jedan obrazac na svim ekranima. |
| Izvodi: pregled u panelu, kartica Mjeseci | tablica i preuzimanje | Isti podaci, manje panela. |
| Brzo plaćanje (modal) | samo Novo plaćanje | Druga forma za istu radnju. |
| Odabir računa s pretragom, combobox valuta, combobox vrsta zahtjeva (>10) | izvorni `select` (forma naloga ostaje kao Advanced) | Izvorne kontrole su pristupačne bez dodatnog koda. |
| Pojmovi s tooltipom | nema | Lijepo, nije nužno. |
| Obavijesti na zvonu kao skočni panel | isti panel (kopija) | — |
| „Prikaži u prometu“ nakon toka vodi na Račune | vodi na Pregled naloga (nepotpisani na Naloge za potpis) | Računi nemaju tablicu prometa. |

## Pretpostavke o backendu

- **Validacija** IBAN-a (mod 97), OIB-a (ISO 7064), poziva na broj, BIC-a, iznosa i pokrića radi se na poslužitelju; sučelje validira samo radi brze povratne informacije.
- **Provjera primatelja (VoP)** i **Jedinstveni registar računa** su API-ji; sučelje prikazuje rezultat (Potpuno podudaranje, Djelomično podudaranje, Ne podudara se, Provjera nije dostupna).
- **Dokumenti**: PDF potvrde i izvodi (pristupačni, PDF/UA), CAMT.053.001.08, Excel i CSV generira poslužitelj; sučelje šalje filtere i preuzima datoteku.
- **Datoteke naloga**: parsiranje i validacija pain.001.001.09 (HR uputa) s greškama na razini poruke, grupe i naloga (broj polja iz upute).
- **Uplatnica**: čitanje PDF417 (HUB-3) može biti u pregledniku ili na poslužitelju; validacija polja na poslužitelju.
- **Potpis**: challenge/response (token ili mToken); challenge vrijedi 1 minutu.
- **Statusni kodovi**: nepotpisan nalog nema kod; 1 u obradi ili u najavi; 7 izvršen (proknjižen); 8 odbijen ili storniran.
- **Podaci s API-ja**: tečajna lista, vrste zahtjeva, poruke banke, katalog štednje, naknade po vrsti naloga, kanal obrade.

## Konvencije

- Valuta se piše **EUR** (nikad €), ostale valute ISO kodom; Priljevi/Odljevi.
- Iznosi se upisuju s desna na lijevo (kao u bankovnim aplikacijama), desno poravnati, numerička tipkovnica.
- Formati iznosa i datuma ostaju hrvatski u oba jezika (1.234,56 EUR, 27.11.2026.).
- Sav tekst sučelja je u rječnicima `light/locales/hr.json` i `light/locales/en.json` (upute: `docs/lokalizacija.md` u korijenu).
- U tokovima plaćanja nema toast poruka: ishod je u istom modalu ili elementu.
- Tablice: bez crta između redaka; redak na hover, odabir i označavanje dobiva crtu gore i dolje.

## Navigacija

Računi, Prometi, Izvodi, Plaćanja (Novo plaćanje, Nalozi za potpis, Pregled naloga, Nalozi iz datoteke, Predlošci), Zahtjevi, Kartice, Štednja, Krediti, Mjenjačnica; na dnu Pristupačnost i (samo za razvoj) grupa Dev.

## Datoteke

- `light/index.html`, `light/styles.css` (i rezerva `light/styles_default.css`), `light/js/` (`core`, `lib`, `ui`, `screens`, `dev`), `light/locales/`, `light/docs/`.
- Tokovi (forma naloga, potpis, uplatnica, uvoz, Mjenjačnica, Štednja, Zahtjevi…) su kopije Advanced modula; na vrhu svake kopije piše iz koje datoteke potječe. Veze prema ekranima kojih u Light verziji nema su u `light/js/screens/veze.js`.
- Light i Advanced dijele podatke u pregledniku (ključ `paba-demo`); Light nikad ne prepisuje podatke novije verzije aplikacije.
