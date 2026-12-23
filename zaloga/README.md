# Zaloga zdravil

Spletna aplikacija za zalogo in nabavo zdravil v reševalni službi. Pokriva vsa mesta, kjer so zdravila: **reševalna vozila**, **ambulanta** in **reševalna zaloga**. Narejena je z istim kodiranjem in za isti Firebase projekt kot Predaja vozil: navadni HTML, CSS in JavaScript, Firebase (Firestore + prijava), deluje na telefonu in brez signala (PWA).

Aplikacija je v mapi `zaloga/` repozitorija `predajaa` in se odpre na:

**https://adisSRMT.github.io/predajaa/zaloga/**

Ima **svojo ikono** (zelena kapsula s križcem) in **svoj Android APK**, da je na telefonu ne zamenjaš s Predajo vozil. Obe aplikaciji se lahko namestita ena ob drugi.

## Kaj zna prva različica

- **Zaloga** po lokacijah in šaržah (šarža, rok uporabe, količina) ter normativ (minimum) za vsako lokacijo.
- **Vnos sprememb**: prevzem, poraba, odpis, popis.
- **Tri opozorila**:
  1. **Pod minimumom** – vsota zaloge na lokaciji je pod normativom.
  2. **Potek v 30 dneh** – šarža poteče v 30 dneh ali je že potekla.
  3. **Nova sprememba** – vsaka sprememba zaloge čaka na "Videl sem".
- **Zaslon Nabava**: številke (kartice), predlogi za naročilo s predlagano količino, gumb **Naroči** (osnutek naročila po dobavitelju), "Ni potrebno", seznam novih sprememb in naročil (osnutek → oddano → prejeto).
- Opozorilo se odpre in samodejno zapre, ko stanje zaloge to dovoli.
- Skrbnik v **Nastavitvah** uvozi vozila iz Predaje vozil in seznam zdravil iz `oprema.js` (z GitHub Pages aplikacije Predaja vozil).

Ni še: pošiljanje e-pošte, prejem blaga z enim klikom (prejem vneseš kot prevzem v Zalogi), poročila.

## Vloge

Vloga je v Firestore zbirki `uporabniki`, dokument z UID uporabnika, polje `vloga`:

- `admin` (ali e-pošta skrbnika v pravilih) – vse, tudi Nastavitve.
- `nabava` – naročila, opozorila, vnos zaloge. **To je privzeta vloga za prijavljenega uporabnika brez dokumenta.**
- `operater` – samo vnos sprememb zaloge.
- `vodja` – samo ogled.

## Postavitev

1. **GitHub Pages**: v repozitoriju `predajaa` mora biti Pages že vklopljen (isto kot za Predajo vozil). Aplikacija je na naslovu `/predajaa/zaloga/`. Ničesar ni treba objaviti na novo.
2. **Pravila baze**: v Firebase konzoli (projekt `predaja-vozil-5c1a0`) odpri Firestore → zavihek **Rules**. Prilepi celotno vsebino datoteke `firestore.rules` (v korenu repozitorija ali `zaloga/firestore.rules`) in klikni **Publish**. Pravila vsebujejo stare zbirke Predaje vozil in nove zbirke Zaloge zdravil. Brez tega koraka aplikacija javi "Ni dovoljenja".
3. **Uporabniki**: prijava je ista kot v Predaji vozil (Authentication → Email/Password). Uporabnik brez dokumenta v `uporabniki` dobi vlogo `nabava`. Za samo ogled mu ustvari dokument `uporabniki/{UID}` s poljem `vloga: "vodja"`.
4. **Prvi zagon**: prijavi se, odpri **Nastavitve** in po vrsti klikni:
   - **Uvozi vozila** (iz zbirke `vozila` projekta Predaja vozil; doda tudi Reševalno zalogo),
   - **Uvozi zdravila** (seznam iz `oprema.js` Predaje vozil),
   - po želji **Dodaj testne podatke** (normativ in šarže za preizkus opozoril),
   - nato ročno dodaj dobavitelje in normative za vsako lokacijo.

## Namestitev na telefon

### iPhone (PWA)

1. Odpri **https://adisSRMT.github.io/predajaa/zaloga/** v **Safariju** na iPhonu.
2. Tapni **Deli** (kvadrat s puščico navzgor) → **Dodaj na začetni zaslon** → **Dodaj**.
3. Na začetnem zaslonu se pojavi zelena ikona **Zaloga zdravil**. Odpre se kot samostojna aplikacija (brez naslovne vrstice Safarija) in deluje tudi brez signala.

### Android (APK)

APK je ločena aplikacija (ID `si.zalogazdravil.app`) z lastno zeleno ikono. Odpre isto spletno aplikacijo, zato so podatki in prijava enaki kot na spletu.

1. V GitHub repozitoriju odpri **Actions** → **Build Android APK (Zaloga zdravil)** → **Run workflow**.
2. Ko teče zeleno, odpri zagon ali **Releases** (oznaka `zaloga-apk`) in prenesi **zaloga-zdravil.apk**:
   **https://github.com/adisSRMT/predajaa/releases/tag/zaloga-apk**
3. Na telefonu odpri preneseno datoteko in dovoli namestitev iz tega vira.

Podpisni ključ: uporabi iste skrivnosti kot za Predajo vozil (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`) ali svoja z imenoma `ZALOGA_ANDROID_KEYSTORE_BASE64` in `ZALOGA_ANDROID_KEYSTORE_PASSWORD`. Če skrivnosti ni, se APK podpiše z začasnim ključem (naslednja različica se potem ne more namestiti čez staro).

## Povezava s Predajo vozil

- Isti Firebase projekt, isti uporabniki in isti GitHub Pages.
- Lokacije tipa `vozilo` imajo šifro (`sifra`), enako oznaki vozila v Predaji vozil.
- Skrbnik lahko kadar koli klikne **Uvozi vozila** in doda nova vozila.
- Pravila baze dovolijo branje zbirke `vozila` vsem prijavljenim uporabnikom, zato lahko aplikacija prebere seznam vozil.

## Datoteke (mapa `zaloga/`)

- `index.html`, `app.css` – ogrodje in slog (enak videz kot Predaja vozil; logotipi in ikone so v korenu repozitorija).
- `app.js` – zasloni, dejanja, povezava z bazo.
- `logika.js` – čista pravila: izračun opozoril, predlog količine, številke naročil, FEFO.
- `store.js`, `config.js` – ista povezava Firebase kot Predaja vozil.
- `firestore.rules` – pravila baze (celotna, za obe aplikaciji; enaka so v korenu).
- `icon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `favicon-32.png`, `apple-touch-icon.png` – ikone aplikacije (zelena kapsula s križcem; ločene od ikon Predaje vozil).
- `sw.js`, `manifest.webmanifest` – delovanje brez signala in namestitev na telefon.
- `apk/` – nastavitve in viri za Android APK (SVG ikone, XML, `prepare.mjs`, `patch_android.py`). Gradi ga GitHub Actions (`.github/workflows/build-apk-zaloga.yml`).
- `test-logika.mjs` – preverjanje pravil: `node zaloga/test-logika.mjs`.
- `package.json` – samo zato, da Node teče preverjanje kot modul.

## Preverjanje pravil

```bash
node zaloga/test-logika.mjs
```
