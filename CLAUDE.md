## Dosadašnje odluke (iz razgovora o redizajnu)

### Dizajn
- Subjekti (odabir u gornjoj traci): Firma d.o.o. (Primarni i Sekundarni transakcijski, Oročena štednja, Kredit za obrtna sredstva i ostali; broj računa nakon VBDI-ja počinje s 11–18) i Marko Horvat (osobno) (Tekući, Žiro, Štednja, Stambeni kredit; 31–35). Odabir mijenja račune, promet i panele; postavka "Broj računa (mock)" vrijedi samo za firmu. Prijavljeni korisnik je Marko Horvat.
- Prvi ekran: kartice računa, akcije, banner za nepotpisane naloge, tablica prometa. Desni panel: Čeka potpis, Nalozi u najavi, Najveći platitelji i primatelji (prati filtere; klik na protustranu filtrira promet).
- Kartice računa: puni IBAN s kopiranjem, raspoloživo, traka stanje/okvir/rezervirano, odabir valute (EUR, USD, GBP, CZK, BAM) za račune s deviznim podračunima, izbornik ⋯ (Promijeni naziv računa, Promijeni e-mail za slanje izvadaka, Limiti, Mjenjačnica (pokriće naloga)).
- Najviše 3 kartice u redu; više računa ide u vrpcu sa strelicama i povlačenjem. Jedan račun: široka kartica.
- Valuta se svugdje piše kao EUR, nikad €. Priljevi/Odljevi (ne prilivi/odlivi).
- Navbar se može sklopiti i na tabletu: ispod 900px je uzak, a gumb Proširi otvara ga preko sadržaja (zatvara se klikom izvan ili Esc).
- Postavke profila → Desni panel: Automatski (ispod 1280 px se skriva) / Uvijek prikaži (i na tabletu, za testiranje; panel se sužava na 260–360 px).
- Do 1280 px (bez prikvačenog panela) detalji su ladica preko cijele visine prozora (i gornje trake), bijela, bez kartice u kartici, zaobljeni lijevi kutovi i sjena; Prijavi je ikona-gumb. Skrola unutar sebe, zaglavlje je sticky, tamna pozadina iza, stranica ispod je zaključana; klik na pozadinu ili Escape zatvara i vraća fokus na red. Ladica mora imati align-self:stretch jer osnovno pravilo za aside ima align-self:start.
- Desni panel nema vlastiti scroll; skrola se sa stranicom. Detalji transakcije su sticky.

### Promet
- Tablica: Vrijeme, Opis, Protustrana (naziv + IBAN), Poziv na broj, Vrsta, Iznos, Stanje nakon, Akcije. Gumb Stupci; stupci se sami skrivaju na užim ekranima.
- Najnovije stavke uvijek na vrhu.
- Razdoblje: 7 dana / Ovaj mjesec / Prošli mjesec / Razdoblje (mjeseci, kvartali, dani, pametni unos). Odabir se primjenjuje odmah; × poništava razdoblje.
- Filter "Neizvršeni" = U obradi + Nepotpisan + U najavi.

### Detalji transakcije
- Sažetak ostaje gore (iznos, status, vrsta, VoP chip, referencija, opis, protustrana, datumi, račun, stanje nakon, gumbi). Ispod je accordion (<details>): Platitelj, Primatelj, Iznos i pokriće, Provjera primatelja (VoP, samo ako postoji), Izvršenje i dodatni podaci, Povijest naloga. Otvorene sekcije se pamte; "Proširi sve / Sažmi sve".
- Prazna polja u sekcijama prikazuju se kao "—"; podaci protustrane se ne izmišljaju.
- VoP rezultati: Potpuno podudaranje / Djelomično podudaranje / Ne podudara se / Provjera nije dostupna.
- Statusni kodovi: 1 nepotpisan, 3 u obradi, 5 u najavi, 7 izvršen, 9 odbijen.
- "Novi iz postojećeg" (umjesto Ponovi) samo za odlazna plaćanja trećima; otvara Brzo plaćanje s popunjenim podacima.
- Panel nema vlastiti scroll: kad je viši od prozora, lijepi se donjim rubom.

### Dokumenti
- Izvod (PDF ili CAMT.053.001.08): razdoblje i račun iz filtera prometa; samo izvršene stavke; vrsta i pretraga se ne primjenjuju.
- Izvoz (Excel ili CSV): ono što je u prikazu prometa, sa svim filterima.
- PDF potvrda prati predložak banke "Informacija o platnom nalogu". Polja kojih nema u nalogu ostaju prazna, ništa se ne izmišlja.

### Plaćanje
- "Novo plaćanje" ima tri opcije: Brzo plaćanje, Napredno plaćanje i Uvoz datoteke naloga (pain.001).
- Brzo: račun, iznos, valuta, IBAN (mod-97), ime, grad, država, opis, mock provjera primatelja (VoP). Potpis challenge/response (8 znamenki, mock odgovor). Nakon potpisa bez toasta: u istom modalu ekran sa statusom i koracima Potpisan → U obradi → Izvršen.
- Napredno: zasad samo pregled planiranih sekcija; formu tek treba definirati.
- VoP status (Provjera primatelja) vidljiv je za svakog primatelja: u formi, u popisu za potpis, u panelu Čeka potpis, u detaljima i na ekranu nakon potpisa. Nalog s "Ne podudara se" ulazi u potpis samo uz izričitu potvrdu korisnika.
- Naknada je uvijek vidljiva prije potpisa. Mock tarifa (FEE u data.js): SEPA Instant 0,29 EUR, nacionalni 0,20 EUR, devizna doznaka 10,00 EUR, interni prijenos 0,00 EUR. Prikazuju se iznos, naknade i ukupno terećenje. Raspoloživo se provjerava za iznos i naknadu. Naknada se rezervira uz nalog i knjiži kao zasebna stavka "Naknada za nalog" pri izvršenju.
- Potpis postojećih nepotpisanih naloga: pojedinačno (detalji, ikona u tablici) i skupno (Potpiši sve u panelu i banneru, odabrani u tablici, Ctrl K). Isti modal kao brzo plaćanje: popis naloga s kvačicama, jedan challenge za odabrane (mijenja se kad se promijeni odabir), zatim ekran statusa.
- Za prezentaciju se svaki potpisani nalog (brzo plaćanje i postojeći nalozi) izvršava kao instant: nakon nekoliko sekundi prelazi u Izvršen, kod skupnog potpisa jedan za drugim.

### Uplata na štednju ili kredit
- Za račune štednje i kredita nema Novog plaćanja ni Plati uplatnicu: umjesto toga gumb Uplata (na kartici, u izborniku ⋯, u akcijama kad je račun odabran, Ctrl K).
- Modal: na račun, s transakcijskog računa, iznos (za kredit prečaci "Iznos rate" i "Cijeli dug"). Interni nalog: bez potpisa, bez naknade, bez ostalih polja naloga; izvršava se odmah. Opis: "Uplata na [naziv računa] - [partija]" (partija = broj računa nakon VBDI-ja).
- Kartica kredita: preostali dug, traka otplaćeno/glavnica, sljedeća rata i datum.

### Uvoz datoteke naloga (pain.001)
- Datoteke: pain.js (parser, validator i generator pain.001.001.09, HR uputa v1.9) učitava se nakon docs.js, a prije app.js. Validacija pravilima u kodu (DOMParser), bez XSD-a.
- Modal u 4 koraka: odabir datoteke (povlačenje ili gumb) → pregled i provjera po grupama (PmtInf) → potpis (zajednički challenge/response: makeChallenge, checkResp) → rezultat.
- Greške na tri razine: poruka, grupa, nalog; opis na hrvatskom s brojem polja iz upute (npr. 2.75). Neispravni nalozi se ne mogu označiti.
- Pokriće: skupno terećenje bez pokrića odbija grupu; inače se označavaju pojedinačni nalozi bez pokrića. Računa se iznos + naknada (SEPA 0,20 EUR, devizni 10,00 EUR).
- Nakon uvoza: Spremi bez potpisa → Nepotpisan; potpisani SEPA EUR s današnjim datumom → U obradi pa Izvršen; budući datum → U najavi; non SEPA → U obradi. U povijesti akcija "UVOZ DATOTEKE" s nazivom datoteke.
- Izbornik profila → Generator pain.001: generator mock pain.001 (UN.ggggmmdd.nnnn.xml, redni broj u localStorage), opcije devizni nalozi, plaće (SALA, HR69, skupno), namjerne greške (nalozi i grupe ili cijela poruka). Gumb "Otvori u uvozu" učitava datoteku bez preuzimanja.

### Sljedeći koraci
- Forma za napredno plaćanje (sva polja naloga).
- Ekran "Nalozi" (lista naloga po statusima).