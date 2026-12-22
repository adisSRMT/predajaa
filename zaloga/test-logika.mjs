// Preverjanje pravil v logika.js. Zaženi: node test-logika.mjs
import assert from 'node:assert/strict';
import {
  danesISO, dniDoRoka, izracunajOpozorila, predlogKolicine, zaporednaStevilka,
  skupinePoDobavitelju, sarzeFEFO, vsoteZaloge, fmtDatum
} from './logika.js';

var n = 0;
function ok(ime, fn) { fn(); n++; console.log('  v redu: ' + ime); }

ok('danesISO in dniDoRoka', function () {
  assert.equal(danesISO(new Date(2026, 11, 22)), '2026-12-22');
  assert.equal(dniDoRoka('2026-12-22', '2026-12-22'), 0);
  assert.equal(dniDoRoka('2027-01-01', '2026-12-22'), 10);
  assert.equal(dniDoRoka('2026-12-01', '2026-12-22'), -21);
  assert.equal(dniDoRoka('ni datum', '2026-12-22'), null);
  assert.equal(fmtDatum('2027-01-05'), '05. 01. 2027');
});

ok('vsoteZaloge in izracunajOpozorila: pod minimumom', function () {
  var zaloga = [
    { id: 's1', lokacija_id: 'L1', zdravilo_id: 'Z1', sarza: 'A', rok_uporabe: '2028-01-01', kolicina: 2 },
    { id: 's2', lokacija_id: 'L1', zdravilo_id: 'Z1', sarza: 'B', rok_uporabe: '2028-06-01', kolicina: 1 },
    { id: 's3', lokacija_id: 'L2', zdravilo_id: 'Z1', sarza: 'C', rok_uporabe: '2028-01-01', kolicina: 9 }
  ];
  var normativ = [
    { lokacija_id: 'L1', zdravilo_id: 'Z1', min_kolicina: 5 },
    { lokacija_id: 'L2', zdravilo_id: 'Z1', min_kolicina: 5 }
  ];
  assert.equal(vsoteZaloge(zaloga)['L1|Z1'], 3);
  var op = izracunajOpozorila(zaloga, normativ, '2026-12-22', 30);
  var pod = op.filter(function (o) { return o.tip === 'pod_minimumom'; });
  assert.equal(pod.length, 1);
  assert.equal(pod[0].id, 'pod_L1_Z1');
  assert.equal(predlogKolicine(pod[0], zaloga, normativ), 2); // 5 - 3

  // Dovolj zaloge -> opozorila ni
  zaloga[1].kolicina = 3;
  assert.equal(izracunajOpozorila(zaloga, normativ, '2026-12-22', 30).filter(function (o) { return o.tip === 'pod_minimumom'; }).length, 0);
});

ok('izracunajOpozorila: potek v 30 dneh in poteklo', function () {
  var zaloga = [
    { id: 's1', lokacija_id: 'L1', zdravilo_id: 'Z1', sarza: 'A', rok_uporabe: '2027-01-01', kolicina: 2 },  // 10 dni
    { id: 's2', lokacija_id: 'L1', zdravilo_id: 'Z2', sarza: 'B', rok_uporabe: '2026-12-01', kolicina: 1 },  // poteklo
    { id: 's3', lokacija_id: 'L1', zdravilo_id: 'Z3', sarza: 'C', rok_uporabe: '2027-06-01', kolicina: 4 },  // daleč
    { id: 's4', lokacija_id: 'L1', zdravilo_id: 'Z4', sarza: 'D', rok_uporabe: '2027-01-01', kolicina: 0 }   // prazna
  ];
  var op = izracunajOpozorila(zaloga, [], '2026-12-22', 30).filter(function (o) { return o.tip === 'potek_30'; });
  assert.deepEqual(op.map(function (o) { return o.id; }).sort(), ['potek_s1', 'potek_s2']);
  var s1 = op.filter(function (o) { return o.id === 'potek_s1'; })[0];
  assert.equal(predlogKolicine(s1, zaloga, []), 2);
  // prag 60 dni zajame tudi šaržo, ki poteče čez 161 dni? ne (2027-06-01 je 161 dni)
  assert.equal(izracunajOpozorila(zaloga, [], '2026-12-22', 200).filter(function (o) { return o.tip === 'potek_30'; }).length, 3);
});

ok('zaporednaStevilka', function () {
  var nar = [{ stevilka: 'NAR-2026-001' }, { stevilka: 'NAR-2026-004' }, { stevilka: 'NAR-2025-099' }];
  assert.equal(zaporednaStevilka(nar, 2026), 'NAR-2026-005');
  assert.equal(zaporednaStevilka(nar, 2027), 'NAR-2027-001');
  assert.equal(zaporednaStevilka([], 2026), 'NAR-2026-001');
});

ok('skupinePoDobavitelju', function () {
  var zdravila = [
    { id: 'Z1', dobavitelj_id: 'D1' }, { id: 'Z2', dobavitelj_id: 'D1' }, { id: 'Z3', dobavitelj_id: null }
  ];
  var izbrani = [
    { zdravilo_id: 'Z1', kolicina: 2, opozorilo_id: 'pod_L1_Z1' },
    { zdravilo_id: 'Z3', kolicina: 1, opozorilo_id: 'pod_L1_Z3' },
    { zdravilo_id: 'Z2', kolicina: 4, opozorilo_id: 'pod_L1_Z2' }
  ];
  var g = skupinePoDobavitelju(izbrani, zdravila);
  assert.equal(g.D1.length, 2);
  assert.equal(g[''].length, 1);
  assert.equal(g.D1[0].opozorilo_id, 'pod_L1_Z1');
});

ok('sarzeFEFO: najprej poteče, najprej gre ven', function () {
  var zaloga = [
    { id: 'b', lokacija_id: 'L1', zdravilo_id: 'Z1', rok_uporabe: '2027-08-01', kolicina: 1 },
    { id: 'a', lokacija_id: 'L1', zdravilo_id: 'Z1', rok_uporabe: '2027-01-01', kolicina: 2 },
    { id: 'c', lokacija_id: 'L1', zdravilo_id: 'Z2', rok_uporabe: '2026-10-01', kolicina: 2 },
    { id: 'd', lokacija_id: 'L1', zdravilo_id: 'Z1', rok_uporabe: '2026-12-01', kolicina: 0 }
  ];
  assert.deepEqual(sarzeFEFO(zaloga, 'L1', 'Z1').map(function (s) { return s.id; }), ['a', 'b']);
});

console.log('\nVseh preverjanj: ' + n + ' – vsa v redu.');
