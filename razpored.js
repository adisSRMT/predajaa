// ======================================================================
//  EKIPE, TERMINI IN MESEČNO POROČILO PREDAJ
//
//  Enota je TERMIN: datum + ekipa + izmena. Ena predaja pokrije celo
//  ekipo. Vozilo ni ključ (avti se menjajo), zato se predaja ujame po
//  ekipi, po imenu ali po vozilu — v tem vrstnem redu.
//
//  Ta datoteka je brez DOM-a, da jo lahko preizkusi test-razpored.mjs.
// ======================================================================

// Ekipe. `skrit: true` pomeni, da je ekipa pripravljena, a se ne prikaže.
export const EKIPE = [
  { id: 'NRV1', naziv: 'NRV1', izmena: 'dnevna', oseb: 2, skrit: false, vozilo: '' },
  { id: 'NRV2', naziv: 'NRV2', izmena: 'dnevna', oseb: 2, skrit: false, vozilo: '' },
  { id: 'NRV1N', naziv: 'NRV1 (nočna)', izmena: 'nocna', oseb: 2, skrit: false, vozilo: '' },
  { id: 'DV', naziv: 'DV (VUZ)', izmena: 'dnevna', oseb: 1, skrit: false, vozilo: '' },
  { id: 'DVN', naziv: 'DV (VUZ, nočna)', izmena: 'nocna', oseb: 1, skrit: true, vozilo: '' }
];

// Ure izmen. Nočna izmena pripada datumu začetka.
export const IZMENE_EKIP = {
  dnevna: { od: 7, do: 19, naziv: 'Dnevna 7–19' },
  nocna: { od: 19, do: 7, naziv: 'Nočna 19–7' }
};

// Začetni seznam zaposlenih (priimek in ime). Ureja se v aplikaciji.
export const OSEBNI = [
  'Avšič Davorin', 'Bončina Matej', 'Debelak Uroš', 'Černic Robert', 'Hadžić Denis',
  'Hribšek Primož', 'Jordan Andrej', 'Kodrič Klemen', 'Kostanjšek Tomaž', 'Orožen Igor',
  'Butara Aljaž', 'Detiček David', 'Cerjak Davorin', 'Glogovšek Jure', 'Gorenc Lana',
  'Krnc Simon', 'Miljan Matjaž', 'Oštir Tilen', 'Selko Aleš', 'Zelič Jakob',
  'Saramati Adis', 'Ogorevc Domen', 'Koren Luka', 'Radosavljević Matej', 'Urek Anže',
  'Volk Luka', 'Škrlj Miša', 'Hočevar Marko', 'Gramec Jože', 'Kramer Stanko', 'Iljaž Jožica'
];

function p2(n) { return String(n).padStart(2, '0'); }

/* 'YYYY-MM-DD' iz datuma (po lokalnem času, ne UTC). */
export function datumISO(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }

/* 'YYYY-MM-DD' -> Date ob 00:00 po lokalnem času. */
export function izDatum(s) {
  var a = String(s || '').split('-');
  return new Date(Number(a[0]), Number(a[1]) - 1, Number(a[2]));
}

export function dodajDni(s, n) {
  var d = izDatum(s); d.setDate(d.getDate() + n); return datumISO(d);
}

export function mesecIme(m) {
  return ['januar', 'februar', 'marec', 'april', 'maj', 'junij', 'julij', 'avgust', 'september', 'oktober', 'november', 'december'][m - 1] || '';
}

export function danTeden(s) {
  return ['ned', 'pon', 'tor', 'sre', 'čet', 'pet', 'sob'][izDatum(s).getDay()];
}

/* Ponedeljek tistega tedna. */
export function zacetekTedna(s) {
  var d = izDatum(s), k = (d.getDay() + 6) % 7;
  return dodajDni(s, -k);
}

export function teden(s) {
  var a = zacetekTedna(s), out = [];
  for (var i = 0; i < 7; i++) out.push(dodajDni(a, i));
  return out;
}

/* Izmena po uri: 7–18 = dnevna, 19–6 = nočna. */
export function izmenaZaUro(h) { return (h >= 7 && h < 19) ? 'dnevna' : 'nocna'; }

/* Datum, h kateremu pripada predaja ob času `d`. Nočna predaja ob 2:00
   pripada prejšnjemu dnevu. */
export function datumIzmene(d) {
  var h = d.getHours();
  if (h < 7) { var x = new Date(d); x.setDate(x.getDate() - 1); return datumISO(x); }
  return datumISO(d);
}

export function terminId(datum, ekipa) { return datum + '_' + ekipa; }

export function ekipaById(id) { return EKIPE.filter(function (e) { return e.id === id; })[0] || null; }
export function ekipeVidne() { return EKIPE.filter(function (e) { return !e.skrit; }); }
export function imeEkipe(id) { var e = ekipaById(id); return e ? e.naziv : id; }

/* Okno izmene kot milisekunde. */
export function oknoIzmene(datum, izmena) {
  var i = IZMENE_EKIP[izmena] || IZMENE_EKIP.dnevna;
  var d = izDatum(datum);
  var od = new Date(d); od.setHours(i.od, 0, 0, 0);
  var kon = new Date(d);
  if (i.do <= i.od) kon.setDate(kon.getDate() + 1);
  kon.setHours(i.do, 0, 0, 0);
  return { od: od.getTime(), do: kon.getTime() };
}

/* Normalizirano ime: brez šumnikov, malih črk, en presledek. */
export function normIme(s) {
  return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/* Ali sta imeni ista oseba. Dopušča okrajšavo imena: "Avšič D" = "Avšič Davorin". */
export function istiIme(a, b) {
  var x = normIme(a), y = normIme(b);
  if (!x || !y) return false;
  if (x === y) return true;
  var ax = x.split(' '), ay = y.split(' ');
  if (ax.length < 2 || ay.length < 2) return false;
  if (ax[0] !== ay[0]) return false;
  var fx = ax[ax.length - 1], fy = ay[ay.length - 1];
  return fx === fy || (fx.length === 1 && fy.indexOf(fx) === 0) || (fy.length === 1 && fx.indexOf(fy) === 0);
}

/* Termini, ki tečejo ob danem času (za obrazec predaje). */
export function terminiOb(cas, razpored) {
  var d = cas instanceof Date ? cas : new Date(cas);
  if (isNaN(d.getTime())) return [];
  var datum = datumIzmene(d), izm = izmenaZaUro(d.getHours());
  return (razpored || []).filter(function (t) { return t.datum === datum && t.izmena === izm; });
}

/* Ali predaja pokrije termin. Vrne stanje in oznake. */
export function pokrijTermin(termin, predaje, now) {
  now = now || new Date();
  if (termin.stanje === 'oproščeno') return { stanje: 'oproščeno', oznake: [] };
  var okno = oknoIzmene(termin.datum, termin.izmena);
  var vOknu = (predaje || []).filter(function (p) {
    var t = new Date(p.cas).getTime();
    return !isNaN(t) && t >= okno.od && t < okno.do;
  });
  if (!vOknu.length) {
    return { stanje: now.getTime() < okno.do ? 'v teku' : 'ni opravljeno', oznake: [] };
  }
  var ekipa = termin.ekipa, osebe = termin.osebe || [], oz = [], pr;

  pr = vOknu.filter(function (p) { return p.ekipa === ekipa; });
  if (!pr.length) {
    pr = vOknu.filter(function (p) {
      return (p.osebe || []).some(function (n) { return osebe.some(function (m) { return istiIme(n, m); }); });
    });
    if (pr.length) oz.push('ime');
  }
  if (!pr.length) {
    pr = vOknu.filter(function (p) {
      return (osebe.some(function (m) { return istiIme(p.oddajnik, m); }) || osebe.some(function (m) { return istiIme(p.prevzemnik, m); }));
    });
    if (pr.length) oz.push('ime');
  }
  if (!pr.length && termin.vozilo) {
    pr = vOknu.filter(function (p) { return p.vozilo === termin.vozilo; });
    if (pr.length) oz.push('vozilo');
  }
  if (!pr.length) return { stanje: 'ni opravljeno', oznake: ['nepovezano'], predaje: vOknu };
  if (pr.length > 1) oz.push('vec');
  var p = pr[0];
  var kdo = [p.oddajnik, p.prevzemnik].filter(Boolean).join(' → ');
  return { stanje: 'opravljeno', predaja: p, kdo: kdo, oznake: oz };
}

/* Mesečno poročilo. */
export function porociloMesec(o) {
  var leto = o.leto, mesec = o.mesec, now = o.now || new Date();
  var predaje = o.predaje || [], razpored = o.razpored || [];
  var termini = razpored.filter(function (t) {
    var d = izDatum(t.datum);
    return d.getFullYear() === leto && d.getMonth() + 1 === mesec;
  }).sort(function (a, b) {
    return a.datum === b.datum ? String(a.ekipa).localeCompare(String(b.ekipa)) : String(a.datum).localeCompare(String(b.datum));
  });

  var vrstice = termini.map(function (t) {
    var r = pokrijTermin(t, predaje, now);
    return {
      id: t.id || terminId(t.datum, t.ekipa), datum: t.datum, ekipa: t.ekipa, naziv: imeEkipe(t.ekipa),
      izmena: t.izmena, osebe: t.osebe || [], vozilo: (r.predaja && r.predaja.voziloOznaka) || t.vozilo || '',
      stanje: r.stanje, kdo: r.kdo || '', oznake: r.oznake || []
    };
  });

  function prazno() { return { termini: 0, opravljeno: 0, ni: 0, oprosceno: 0, vTeku: 0, odstotek: 0 }; }
  function dodaj(acc, v) {
    if (v.stanje === 'oproščeno') { acc.oprosceno++; return; }
    acc.termini++;
    if (v.stanje === 'v teku') { acc.vTeku++; return; }
    if (v.stanje === 'opravljeno') acc.opravljeno++;
    else acc.ni++;
  }
  function zakljuci(a) {
    var osnova = a.termini - a.vTeku;
    a.odstotek = osnova > 0 ? Math.round(a.opravljeno * 100 / osnova) : 0;
    return a;
  }

  var poEkipi = {}, poOsebi = {}, skupaj = prazno();
  vrstice.forEach(function (v) {
    if (!poEkipi[v.ekipa]) poEkipi[v.ekipa] = Object.assign({ id: v.ekipa, naziv: v.naziv }, prazno());
    dodaj(poEkipi[v.ekipa], v);
    dodaj(skupaj, v);
    v.osebe.forEach(function (ime) {
      if (!poOsebi[ime]) poOsebi[ime] = Object.assign({ ime: ime }, prazno(), { manjka: [] });
      dodaj(poOsebi[ime], v);
      if (v.stanje === 'ni opravljeno') poOsebi[ime].manjka.push(v.datum);
    });
  });

  var ekipe = Object.keys(poEkipi).map(function (k) { return zakljuci(poEkipi[k]); });
  var osebe = Object.keys(poOsebi).map(function (k) { return zakljuci(poOsebi[k]); })
    .sort(function (a, b) { return b.termini - a.termini || a.ime.localeCompare(b.ime, 'sl'); });

  var uporabljene = {};
  vrstice.forEach(function (v) { if (v.kdo) uporabljene[v.kdo] = 1; });

  return {
    leto: leto, mesec: mesec, naziv: mesecIme(mesec) + ' ' + leto,
    vrstice: vrstice, ekipe: ekipe, osebe: osebe, skupaj: zakljuci(skupaj),
    manjka: vrstice.filter(function (v) { return v.stanje === 'ni opravljeno'; })
  };
}

export function stanjeNaziv(s) {
  return { 'opravljeno': 'Opravljeno', 'ni opravljeno': 'Ni opravljeno', 'v teku': 'V teku', 'oproščeno': 'Oproščeno' }[s] || s;
}

/* CSV za Excel (podpičje, decimalna vejica). */
export function csvPorocilo(p) {
  function q(s) { s = String(s == null ? '' : s); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  var out = [];
  out.push('Mesečno poročilo predaj;' + p.naziv);
  out.push('');
  out.push('Ekipa;Termini;Opravljeno;Ni opravljeno;Oproščeno;Odstotek');
  p.ekipe.forEach(function (e) { out.push([e.naziv, e.termini, e.opravljeno, e.ni, e.oprosceno, e.odstotek + ' %'].map(q).join(';')); });
  out.push('');
  out.push('Zaposleni;Termini;Opravljeno;Ni opravljeno;Oproščeno;Odstotek;Manjkajoči datumi');
  p.osebe.forEach(function (o) {
    out.push([o.ime, o.termini, o.opravljeno, o.ni, o.oprosceno, o.odstotek + ' %', o.manjka.join(' ')].map(q).join(';'));
  });
  out.push('');
  out.push('Datum;Ekipa;Izmena;Osebe;Vozilo;Stanje;Kdo je oddal');
  p.vrstice.forEach(function (v) {
    out.push([v.datum, v.naziv, v.izmena, v.osebe.join(', '), v.vozilo, stanjeNaziv(v.stanje), v.kdo].map(q).join(';'));
  });
  return out.join('\n');
}
