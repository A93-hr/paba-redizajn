# paba-redizajn

Klikabilni prototip redizajna internetskog bankarstva Partner banke za poslovne i fizičke osobe (Firma d.o.o. i Marko Horvat). Svi podaci su izmišljeni i spremaju se samo u pregledniku (localStorage); nema poslužiteljskog dijela, build koraka ni npm paketa. Mock datum je 27.11.2026.

## Ekrani

Računi, Prometi, Izvodi, Novo plaćanje, Nalozi za potpis, Pregled naloga, Nalozi iz datoteke (pain.001), Predlošci, Zahtjevi, Štednja, Mjenjačnica i Izjava o pristupačnosti. Uz to: brzo plaćanje, plaćanje uplatnicom (HUB-3, kamera ili datoteka), prijenos i uplata između vlastitih računa, poruke banke, obavijesti, paleta naredbi (Ctrl K), svijetla i tamna tema.

## Dev alati

Na dnu navigacije (izbornik profila → Prikaži Dev sekciju):

- **Dokumentacija**: ove `.md` datoteke u aplikaciji.
- **Stilski vodič**: živi primjeri komponenti sa stvarnim klasama i kartica **Editor teme** (boje i zaobljenja uz demo ekran, nacrt u cijeloj aplikaciji, izvoz i uvoz teme kao JSON, prompt za Claude).
- **Testovi**: testovi logike, ekrana i vizualnog stila u pregledniku, s preuzimanjem rezultata (JSON).
- **Pristupačnost**: automatska provjera axe-core (WCAG 2.2 AA).
- Generator pain.001, Generator HUB-3 barkoda i Administracija zahtjeva.

## Pokretanje lokalno

Aplikacija se mora posluživati preko HTTP-a (ES moduli i učitavanje dokumentacije ne rade kao `file://`). Iz korijena repozitorija:

```bash
python3 -m http.server 8080
```

zatim otvorite http://localhost:8080/. Izbornik profila → **Vrati demo podatke** vraća početno stanje.

## GitHub Pages

Objavljeno iz grane `main`, korijenska mapa: <!-- upišite adresu, npr. https://<korisnik>.github.io/paba-redizajn/ -->

- Sve putanje su relativne (objava je na podputanji `/paba-redizajn/`).
- `.nojekyll` isključuje Jekyll, da se `.md` datoteke poslužuju neizmijenjene (Dev → Dokumentacija).
- Stranica nije namijenjena tražilicama (`noindex, nofollow`, `robots.txt`).

## Dokumentacija

- [CLAUDE.md](CLAUDE.md): konvencije, arhitektura, pravila za module, provjera i sve odluke o ekranima.
- [docs/accessibility.md](docs/accessibility.md): pristupačnost, kontrolni popis i testiranje.
