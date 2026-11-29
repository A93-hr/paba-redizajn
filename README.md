# paba-redizajn

Klikabilni prototip redizajna internetskog bankarstva. Svi podaci su izmišljeni i spremaju se samo u pregledniku (localStorage); nema poslužiteljskog dijela ni build koraka.

## Pokretanje lokalno

Aplikacija se mora posluživati preko HTTP-a (ES moduli i učitavanje dokumentacije ne rade kao `file://`). Iz korijena repozitorija:

```bash
python3 -m http.server 8080
```

zatim otvorite http://localhost:8080/

## GitHub Pages

Objavljeno iz grane `main`, korijenska mapa: <!-- upišite adresu, npr. https://<korisnik>.github.io/paba-redizajn/ -->

- `.nojekyll` isključuje Jekyll, da se `.md` datoteke poslužuju neizmijenjene (Dev → Dokumentacija).
- Stranica nije namijenjena tražilicama (`noindex, nofollow`).

Arhitektura, pravila i dosadašnje odluke su u [CLAUDE.md](CLAUDE.md).
