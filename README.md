# OK Častkovce – návrh nového webu

Návrh redizajnu webu futbalového klubu OK Častkovce. **Nie je to oficiálna stránka klubu**, tá je na [okcastkovce.sk](https://okcastkovce.sk/). Ukážka má v hlavičke žltý pás s týmto upozornením a vyhľadávače ju neindexujú (`noindex`).

Ukážka: https://matuslenicky.github.io/ok-castkovce/

## Obsah a zdroje

- Texty, zápasy, súpisky, správy, videá a galérie sú prevzaté zo starého webu okcastkovce.sk bez zmeny (`scripts/import-old-site.mjs` → `data/*.json`). Tréneri v `data/treneri.json` sú doslovne zo stránky Vedenie klubu.
- Erb, fotografie a texty patria klubu OK Častkovce.
- Písmo Barlow a Barlow Condensed, licencia SIL Open Font License 1.1.

## Zostavenie

Statický generátor bez závislostí (Node 20+, Python 3 s Pillow na obrázky):

```
node scripts/import-old-site.mjs        # obsah zo starého webu do data/
node scripts/download-galleries.mjs     # originály galérií do media/galerie (nie sú v repozitári)
node scripts/partneri.mjs               # logá partnerov z pätičky starého webu (popisy v data/partneri.json)
python -I scripts/images.py             # webp zmenšeniny: media/galerie-web, src/img/opt, src/img/video
node build.js                           # data/ + src/ -> dist/ (TODAY=2026-11-03 prepíše dnešný dátum)
node scripts/serve.mjs dist 5260        # náhľad na http://127.0.0.1:5260/
node scripts/deploy.mjs                 # nasadenie dist/ na vetvu gh-pages (GitHub Pages)
```

`config.json`: `ukazka` zapína pás „Návrh webu“, `noindex` zakazuje indexovanie, `galerie.mode` určuje, odkiaľ sa berú fotky galérií.

## Kanál pre rodičov (vetva `rodicia`, `/rodicia/`)

Samostatná aplikácia pre rodičov: prihlásenie e-mailom bez hesla, účet (meno, fotka, dieťa a kategória), kanál správ
a harmonogram každej kategórie, **Areál** (2D plán 5 ihrísk – klik na ihrisko ukáže jeho program v zvolený deň),
**Súperi** (balík štadióna každého súpera: vzdialenosť a čas autom, kedy sa hrá, kedy vyraziť, zaujímavosť o mieste)
a **členské** (platobné údaje, maily 5 dní pred 15. a v deň splatnosti). Zatiaľ ukážka – údaje len v prehliadači.

- Zdroj: `src/rodicia/` (index.html, rodicia.css, rodicia.js, maily/*.html), dáta skladá `writeParents()` v build.js do `dist/rodicia/data.json`.
- `node scripts/stadiony.mjs` → `data/stadiony.json`: ihriská súperov (adresa, GPS, kapacita) a naše ihrisko pri domácich
  zápasoch zo Sportnetu, vzdialenosť autom cez OSRM. Erby: `python -I scripts/erby.py` → `src/img/kluby/`.
- Ručne: `data/ihriska.json` (5 ihrísk – pracovné názvy a poloha na pláne; po zábere z dronu vyplniť `podklad` a `body`),
  `data/mesta.json` (zaujímavosti o obciach), `data/rodicia.json` (IBAN, sumy podľa kategórie – zatiaľ `null`).
- Ostrá verzia: `supabase/rodicia.sql` (tabuľky + RLS + Storage + pg_cron), `supabase/functions/clenske-pripomienky`
  (nasadiť s `--no-verify-jwt`, tajomstvá RESEND_API_KEY, MAIL_FROM, SITE_URL, CRON_SECRET). Maily idú len keď sú vyplnené IBAN aj suma.
- **Výjazdy** (3D mapa): `src/rodicia/mapa.js` + MapLibre GL 6 vo `src/rodicia/vendor/` (BSD-3, vlastná kópia kvôli CSP). Terén Terrain Tiles (AWS), podklad OpenFreeMap (OSM), ortofoto ZBGIS (© GKÚ Bratislava, NLC, CC BY 4.0). `node scripts/vyjazdy.mjs` → `data/trasy.json` (OSRM), `data/tabulky.json` (Sportnet), `media/stadiony/*.jpg`; `python -I scripts/stadiony-foto.py` → `src/img/stadiony/`. Ručné spresnenie polohy ihrísk a zoznam nepresných: `data/ihriska-oprava.json`.
- Nasadenie: `node scripts/deploy.mjs` z vetvy `rodicia`; nasadenie z `main` (aj nočný robot) priečinok `rodicia/` na gh-pages nemaže.
- **Roly:** rodič (kategórie detí), tréner (odznak, vo svojich kategóriách upravuje harmonogram, maže a pripína správy, schvaľuje rodičov, dopĺňa info o kluboch súperov), správca klubu (všetky kategórie, členské – IBAN a sumy, potvrdzovanie platieb, ihriská, schvaľovanie trénerov) – sekcia Správa (`#/sprava`). Info o súperoch vo Výjazdoch: `data/kluby.json` (Sportnet: zväz, družstvá) + `data/kluby-fakty.json` (ručne, len overiteľné fakty).
- Test iného dňa: `/rodicia/?dnes=2027-03-06`.
