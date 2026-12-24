# Razpored in mesečno poročilo predaj – načrt (v2)

Nova funkcija za **skrbnika** in **vodjo**: iz razporeda se sestavijo ekipe, na koncu
meseca pa aplikacija pokaže, kdo je predajo opravil in kdo ne.

> To je načrt. Koda se začne, ko so potrjene odločitve v poglavju 9.

## 1. Kaj je v razporedu (ugotovljeno iz datoteke)

- Meseci v eni datoteki, vsak mesec svoja tabela: vrstica = oseba, stolpec = dan.
- V celici je oznaka: `NRV1`, `NRV2`, `VUZ`, `NN`, `MPS`, `LD`, `BS`, `CT`, `12`, `D2`, `*` ...
- Imena so v parih (priimek + ime), zato izvoz v besedilo razdeli vsako osebo na dve
  vrstici in celice se zamaknejo.
- **Barva se v besedilu izgubi.** Modra = nočna izmena, a iz zapisa barve ni.
- Vodja razpored tedensko spreminja (»RAZPORED JE OKVIRNI IN GA BOM TEDENSKO UREJALA«).

Zato barve in barvnih oznak ne beremo. Nočna izmena se določi po **uri**, ne po barvi.

## 2. Ekipe in izmene

```js
export const EKIPE = [
  { id: 'NRV1', naziv: 'NRV1', koda: ['DN1', 'ZT1'], oseb: 2, izmena: 'dnevna' },
  { id: 'NRV2', naziv: 'NRV2', koda: ['DN2', 'ZT2'], oseb: 2, izmena: 'dnevna' },
  { id: 'NRV1N', naziv: 'NRV1 (nočna)', koda: ['DN1', 'ZT1'], oseb: 2, izmena: 'nočna' }
];
// VUZ (DV) je pripravljen, a se ne prikaže, dokler ni vklopljen: { id: 'DV', ... }
```

- Dnevna izmena: 07:00–19:00. Nočna: 19:00–07:00.
- Za zdaj je nočna ekipa samo pri NRV1. Druge ekipe ponoči ni.
- VUZ za zdaj ni. Vklop je ena vrstica v `EKIPE`.

## 3. Termin

**Termin** = datum + ekipa + izmena. Primer: 5. 1. 2026, NRV1 (nočna), 19:00–07:00.

Vsak termin ima:

```js
{ datum: '2026-01-05', ekipa: 'NRV1N', izmena: 'nocna',
  osebe: ['Avšič Davorin', 'Bončina Matej'],
  vozilo: '711',        // privzeto iz EKIPE, za ta dan lahko drug
  stanje: 'opravljeno' | 'v teku' | 'ni opravljeno' | 'oproščeno' }
```

Nočna izmena pripada **datumu začetka**. Predaja ob 07:00 šteje prejšnji noči.

## 4. Vozila se spreminjajo

Avto gre na servis, se pokvari, se zamenja. Zato **vozilo ni ključ**:

1. `EKIPE` da samo privzeto vozilo.
2. Pri terminu se vozilo lahko zamenja z enim dotikom (skrbnik ali vodja).
3. Predaja se ujema s terminom po **uri in imenu**, ne po vozilu.
4. Če je predaja na drugem vozilu iste skupine (NRV), se šteje in dobi oznako
   `drugo vozilo`. Poročilo pokaže, na katerem vozilu je bila predaja.
5. Če je predaja na vozilu druge vrste (npr. VUZ namesto NRV), se šteje, a z opozorilom.

Tako menjava vozila ne pokvari poročila in je še vedno vidna.

## 5. Glavna ideja: izberi prej, ne ugibaj pozneje

Namesto ujemanja po besedilu se ekipa izbere **v obrazcu predaje**:

1. Oseba odpre predajo vozila, kot zdaj.
2. Aplikacija iz razporeda in ure predlaga ekipo in oba imena:
   »NRV1, nočna · Avšič Davorin, Bončina Matej«.
3. Oseba tapne svoje ime. Ime se zapiše točno, brez tipkanja.
4. Če razporeda ni, ostane prosto besedilo, kot zdaj.

Predaja dobi polja `ekipa`, `izmena`, `osebe`. Poročilo potem ne ugiba ničesar:
termin je pokrit, ko obstaja predaja s tem `ekipa` in `izmena`.

## 6. Vnos razporeda

Razpored se spreminja tedensko, zato je vnos v aplikaciji, ne uvoz Excel-a vsak teden.

- Zavihek **Razpored**: tabela 4 ekipe × 7 dni za en teden.
- Dotik na celico → seznam zaposlenih → izbereš dve imeni (ali eno za VUZ).
- Prazna celica = ekipa ta dan ne dela.
- Gumb **Kopiraj prejšnji teden** in **Kopiraj na naslednji teden**.
- Seznam zaposlenih je v `razpored.js` pod `OSEBNI` (imena iz obstoječe tabele).
  V seznam se dodajo tudi imena, ki so že v razporedu.
- Vodja lahko označi termin kot `oproščeno` (dopust, bolezen, zamenjava).

Neobvezen shortcut: prilepi območje iz Excel-a v predogled. Uporabi se, ko je
besedilo čisto. Barve ne prenaša.

## 7. Mesečno poročilo

Zavihek **Poročilo**, viden skrbniku in vodji. Ena stran A4 na mesec.

- **Mreža**: oseba × dan. Zelena = ekipa je opravila, rdeča = ni, siva = ni v razporedu.
- **Po osebi**: termini, opravljeno, odstotek, manjkajoči datumi.
- **Po ekipi**: opravljeno / neopravljeno.
- **Dve števili**: `ekipa je opravila` in `kdo je oddal predajo`. Drugo je podatek o
  delu, ne kazen.
- **Manjkajoči termini**: datum, ekipa, izmena, osebe, vozilo.
- **Natis / PDF** in **CSV** (podpičje, decimalna vejica).

**Zmrznjen mesec.** 1. v mesecu se odpre poročilo za prejšnji mesec. Po milostnih
dneh (privzeto 3) vodja klikne **Zaključi mesec**. Posnetek gre v `porocila/{YYYY-MM}`
in se ne spremeni več.

## 8. Baza in pravila

- `razpored/{YYYY-MM-DD}_{ekipa}` → termin iz poglavja 3.

`firestore.rules`: nova vloga `vodja` (`uporabniki/{uid}.vloga == 'vodja'`) dobi branje
`predaje` in `razpored` ter pisanje v `razpored`. Pisanje v `predaje` ostane
prepovedano. Vozila, napake, QR kode in podpisi ostanejo skrbniku.

Vloga se prebere iz `uporabniki/{uid}.vloga`: `admin`, `vodja` ali kaj tretjega
(navadni uporabnik). Brez polja `vloga` velja staro pravilo po e-poštnem naslovu.

## 9. Odločeno

1. Ekipe: `NRV1` in `NRV2` (dnevna), `NRV1N` (nočna), `DV` (dnevna).
2. Nočna ekipa je ločena ekipa (`NRV1N`).
3. Tedenski razpored vnaša **vodja**. Skrbnik ga lahko popravi.
4. Obrazec predaje imeni ponudi s seznama (poglavje 5).
5. `DV` je dnevna ekipa. Nočni VUZ (`DVN`) je pripravljen, a skrit.

## 10. Stanje

Narejeno:

1. `EKIPE`, `OSEBNI` in logika v `razpored.js` (16 preizkusov v `test-razpored.mjs`).
2. Zavihek **Razpored**: tedenski vnos, izbira imen, `oproščeno`, čiščenje celice.
3. Izbira imena v obrazcu predaje (`ekipa`, `izmena`, `osebe` v zapisu predaje).
4. Zavihek **Poročilo**: mreža, po osebi, po ekipi, manjkajoči termini, CSV, natis.
5. Vloga `vodja` v pravilih baze in v meniju.
6. Urejanje in brisanje vozil (skrbnik): oznaka, registrska številka, enota.

Ni še narejeno:

7. Zaključek meseca (zamrznjen posnetek v `porocila`).
8. Tedenski uvoz iz Excel-a s predogledom (za zdaj ročni vnos v aplikaciji).
