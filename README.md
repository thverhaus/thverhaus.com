# Glugginn (Android TV)

Fréttir (mbl.is, Vísir), veður og skip á sjónvarpi, með stóru letri og einfaldri fjarstýringu.

- `glugginn/web/`: skjáirnir (HTML/JS). `web/build.sh` þýðir þá í `assets/`; keyra það fyrir commit.
- `extract.js`: sækir fyrirsagnir og texta fréttar með Mozilla Readability (Apache 2.0). `PageReader.java` hleður síðuna án auglýsinga og mynda.
- Veður: xmlweather.vedur.is (spá, textaspá), api.vedur.is/cap (viðvaranir), /weather/stations (staðaleit), /quakes/events (jarðskjálftar).
- Skip: MarineTraffic embed kort í `WebScreen.java`; örvar færa kortið, OK opnar takka.
- Próf: `qa/ui.js` (Chromium, tilbúin gögn), `qa/ships.js` (skipaleit á afriti af svörum) og `qa/emulator.sh`, `qa/update.sh` (Android TV hermir í GitHub Actions).
- Push á greinina `glugginn` byggir; niðurstaðan fer á `glugginn-builds`. Undirritað með Mulehead-lyklinum.
- Birting, aðeins með samþykki Júlla: `public/glugginn.apk`, `public/glugginn/latest.json`, `public/glugginn/releases/` á `main`.
