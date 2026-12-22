// Zaloga zdravil – pravila za izračun zaloge in opozoril. Brez povezave in brez zaslona.
// Ista pravila veljajo v aplikaciji in v preverjanju (test-logika.mjs).

export const PRIVZETI_PRAG = 30; // dni do roka uporabe, ko se pojavi opozorilo

export const TIPI_SPREMEMB = {
  prevzem: 'Prevzem',
  poraba: 'Poraba',
  odpis: 'Odpis',
  popis: 'Popis'
};

export const STATUSI_NAROCILA = {
  osnutek: 'Osnutek',
  oddano: 'Oddano',
  odobreno: 'Odobreno',
  prejeto: 'Prejeto',
  preklicano: 'Preklicano'
};

// Današnji dan kot 'YYYY-MM-DD' (po lokalnem času telefona).
export function danesISO(d) {
  d = d || new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Število dni od danes do roka. Negativno = že poteklo. null = neveljaven rok.
export function dniDoRoka(rok, danes) {
  var s = String(rok || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !/^\d{4}-\d{2}-\d{2}$/.test(String(danes || ''))) return null;
  var a = s.split('-'), b = String(danes).split('-');
  var t1 = Date.UTC(+a[0], +a[1] - 1, +a[2]);
  var t2 = Date.UTC(+b[0], +b[1] - 1, +b[2]);
  return Math.round((t1 - t2) / 86400000);
}

export function kljuc(lokacijaId, zdraviloId) { return lokacijaId + '|' + zdraviloId; }

// Vsota količin po lokaciji in zdravilu (vse šarže skupaj).
export function vsoteZaloge(zaloga) {
  var out = {};
  (zaloga || []).forEach(function (s) {
    var k = kljuc(s.lokacija_id, s.zdravilo_id);
    out[k] = (out[k] || 0) + (Number(s.kolicina) || 0);
  });
  return out;
}

// Katera opozorila morajo biti odprta glede na trenutno zalogo in normativ.
// Vrne samo opozorili 'pod_minimumom' in 'potek_30'. Opozorila 'sprememba' nastanejo ob vnosu spremembe.
export function izracunajOpozorila(zaloga, normativ, danes, pragDni) {
  var prag = pragDni == null || isNaN(Number(pragDni)) ? PRIVZETI_PRAG : Number(pragDni);
  var vsote = vsoteZaloge(zaloga);
  var out = [];

  // 1) Pod minimumom: vsota vseh šarž na lokaciji je pod normativom.
  (normativ || []).forEach(function (n) {
    var ima = vsote[kljuc(n.lokacija_id, n.zdravilo_id)] || 0;
    if (ima < (Number(n.min_kolicina) || 0)) {
      out.push({
        id: 'pod_' + n.lokacija_id + '_' + n.zdravilo_id,
        tip: 'pod_minimumom',
        lokacija_id: n.lokacija_id,
        zdravilo_id: n.zdravilo_id,
        sarza_id: null
      });
    }
  });

  // 2) Potek v prag dneh (ali že poteklo): vsaka šarža s količino > 0.
  (zaloga || []).forEach(function (s) {
    if ((Number(s.kolicina) || 0) <= 0) return;
    var d = dniDoRoka(s.rok_uporabe, danes);
    if (d != null && d <= prag) {
      out.push({
        id: 'potek_' + s.id,
        tip: 'potek_30',
        lokacija_id: s.lokacija_id,
        zdravilo_id: s.zdravilo_id,
        sarza_id: s.id
      });
    }
  });

  return out;
}

// Koliko zdravila predlagamo za naročilo.
export function predlogKolicine(op, zaloga, normativ) {
  if (!op) return 1;
  if (op.tip === 'pod_minimumom') {
    var n = (normativ || []).filter(function (x) { return x.lokacija_id === op.lokacija_id && x.zdravilo_id === op.zdravilo_id; })[0];
    var ima = vsoteZaloge(zaloga)[kljuc(op.lokacija_id, op.zdravilo_id)] || 0;
    return Math.max(1, (n ? Number(n.min_kolicina) || 0 : 0) - ima);
  }
  if (op.tip === 'potek_30') {
    var s = (zaloga || []).filter(function (x) { return x.id === op.sarza_id; })[0];
    return Math.max(1, s ? Number(s.kolicina) || 0 : 1);
  }
  return 1;
}

// Naslednja številka naročila v letu: NAR-2026-001, NAR-2026-002 ...
export function zaporednaStevilka(narocila, leto) {
  var naj = 0;
  (narocila || []).forEach(function (n) {
    var m = String(n.stevilka || '').match(/^NAR-(\d{4})-(\d+)$/);
    if (m && Number(m[1]) === Number(leto)) naj = Math.max(naj, Number(m[2]));
  });
  return 'NAR-' + leto + '-' + String(naj + 1).padStart(3, '0');
}

// Izbrane vrstice razvrsti po dobavitelju (ključ = id dobavitelja, '' = brez dobavitelja).
export function skupinePoDobavitelju(izbrani, zdravila) {
  var po = {};
  (izbrani || []).forEach(function (x) {
    var z = (zdravila || []).filter(function (g) { return g.id === x.zdravilo_id; })[0] || {};
    var d = z.dobavitelj_id || '';
    if (!po[d]) po[d] = [];
    po[d].push({ zdravilo_id: x.zdravilo_id, kolicina: x.kolicina, opozorilo_id: x.opozorilo_id });
  });
  return po;
}

// Najprej poteče, najprej gre ven: vrne šarže primerne za porabo, od najbližjega roka naprej.
export function sarzeFEFO(zaloga, lokacijaId, zdraviloId) {
  return (zaloga || [])
    .filter(function (s) { return s.lokacija_id === lokacijaId && s.zdravilo_id === zdraviloId && (Number(s.kolicina) || 0) > 0; })
    .sort(function (a, b) { return String(a.rok_uporabe).localeCompare(String(b.rok_uporabe)); });
}

// Datum kot 'DD. MM. YYYY' za prikaz.
export function fmtDatum(iso) {
  var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? m[3] + '. ' + m[2] + '. ' + m[1] : '';
}
