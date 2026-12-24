// Preizkus logike razporeda in poročila: node test-razpored.mjs
import assert from 'node:assert/strict';
import {
  izmenaZaUro, datumIzmene, oknoIzmene, istiIme, normIme, terminiOb,
  pokrijTermin, porociloMesec, csvPorocilo, dodajDni, zacetekTedna, teden
} from './razpored.js';

var n = 0;
function ok(ime, f) { f(); n++; console.log('ok ' + ime); }

ok('izmena po uri', function () {
  assert.equal(izmenaZaUro(7), 'dnevna');
  assert.equal(izmenaZaUro(18), 'dnevna');
  assert.equal(izmenaZaUro(19), 'nocna');
  assert.equal(izmenaZaUro(2), 'nocna');
});

ok('nocna predaja ob 2:00 pripada prejsnjemu dnevu', function () {
  assert.equal(datumIzmene(new Date(2026, 0, 6, 2, 30)), '2026-01-05');
  assert.equal(datumIzmene(new Date(2026, 0, 6, 7, 0)), '2026-01-06');
});

ok('okno izmene', function () {
  var d = oknoIzmene('2026-01-05', 'dnevna');
  assert.equal(d.do - d.od, 12 * 3600 * 1000);
  var nn = oknoIzmene('2026-01-05', 'nocna');
  assert.equal(nn.do - nn.od, 12 * 3600 * 1000);
  assert.equal(new Date(nn.do).getDate(), 6);
});

ok('imena', function () {
  assert.equal(normIme('Avšič Davorin'), 'avsic davorin');
  assert.ok(istiIme('Avšič Davorin', 'avsic davorin'));
  assert.ok(istiIme('Avšič D', 'Avšič Davorin'));
  assert.ok(!istiIme('Avšič Davorin', 'Avšič Matej'));
  assert.ok(!istiIme('', 'Avšič'));
});

ok('teden se zacne v ponedeljek', function () {
  assert.equal(zacetekTedna('2026-01-07'), '2026-01-05');
  assert.deepEqual(teden('2026-01-07').length, 7);
});

var razpored = [
  { id: '2026-01-05_NRV1', datum: '2026-01-05', ekipa: 'NRV1', izmena: 'dnevna', osebe: ['Avšič Davorin', 'Bončina Matej'] },
  { id: '2026-01-05_NRV2', datum: '2026-01-05', ekipa: 'NRV2', izmena: 'dnevna', osebe: ['Černic Robert', 'Hadžić Denis'] },
  { id: '2026-01-05_NRV1N', datum: '2026-01-05', ekipa: 'NRV1N', izmena: 'nocna', osebe: ['Hribšek Primož', 'Jordan Andrej'] }
];

ok('termini ob casu', function () {
  assert.equal(terminiOb(new Date(2026, 0, 5, 10, 0), razpored).length, 2);
  var noc = terminiOb(new Date(2026, 0, 6, 3, 0), razpored);
  assert.equal(noc.length, 1);
  assert.equal(noc[0].ekipa, 'NRV1N');
});

ok('brez predaje = ni opravljeno', function () {
  var r = pokrijTermin(razpored[0], [], new Date(2026, 0, 10, 12, 0));
  assert.equal(r.stanje, 'ni opravljeno');
});

ok('danes = v teku', function () {
  var r = pokrijTermin(razpored[0], [], new Date(2026, 0, 5, 10, 0));
  assert.equal(r.stanje, 'v teku');
});

ok('ena predaja pokrije celo ekipo', function () {
  var predaje = [{ id: 'p1', cas: new Date(2026, 0, 5, 18, 55).toISOString(), ekipa: 'NRV1', oddajnik: 'Avšič Davorin', prevzemnik: 'Bončina Matej', voziloOznaka: 'NM-712' }];
  var r1 = pokrijTermin(razpored[0], predaje, new Date(2026, 0, 6, 8, 0));
  assert.equal(r1.stanje, 'opravljeno');
  assert.equal(r1.kdo, 'Avšič Davorin → Bončina Matej');
});

ok('ujemanje po imenu, ko ekipe ni v predaji', function () {
  var predaje = [{ id: 'p2', cas: new Date(2026, 0, 5, 18, 0).toISOString(), oddajnik: 'Avšič D', prevzemnik: 'Nekdo Drug' }];
  var r = pokrijTermin(razpored[0], predaje, new Date(2026, 0, 6, 8, 0));
  assert.equal(r.stanje, 'opravljeno');
  assert.deepEqual(r.oznake, ['ime']);
});

ok('predaja zunaj okna se ne steje', function () {
  var predaje = [{ id: 'p3', cas: new Date(2026, 0, 5, 20, 0).toISOString(), ekipa: 'NRV1', oddajnik: 'Avšič Davorin' }];
  var r = pokrijTermin(razpored[0], predaje, new Date(2026, 0, 6, 8, 0));
  assert.equal(r.stanje, 'ni opravljeno');
});

ok('nocna predaja ob 7:00 steje prejsnji noci', function () {
  var predaje = [{ id: 'p4', cas: new Date(2026, 0, 6, 6, 50).toISOString(), ekipa: 'NRV1N', oddajnik: 'Hribšek Primož' }];
  var r = pokrijTermin(razpored[2], predaje, new Date(2026, 0, 6, 8, 0));
  assert.equal(r.stanje, 'opravljeno');
});

ok('porocilo: dve osebi imata isto stanje', function () {
  var predaje = [{ id: 'p5', cas: new Date(2026, 0, 5, 18, 55).toISOString(), ekipa: 'NRV1', oddajnik: 'Avšič Davorin', prevzemnik: 'Bončina Matej', voziloOznaka: 'NM-712' }];
  var p = porociloMesec({ leto: 2026, mesec: 1, razpored: razpored, predaje: predaje, now: new Date(2026, 0, 6, 8, 0) });
  assert.equal(p.vrstice.length, 3);
  assert.equal(p.skupaj.opravljeno, 1);
  assert.equal(p.skupaj.ni, 2);
  assert.equal(p.osebe.length, 6);
  var avsic = p.osebe.filter(function (o) { return o.ime === 'Avšič Davorin'; })[0];
  var boncina = p.osebe.filter(function (o) { return o.ime === 'Bončina Matej'; })[0];
  assert.equal(avsic.odstotek, 100);
  assert.equal(boncina.odstotek, 100);
  assert.equal(avsic.opravljeno, 1);
  assert.ok(p.manjka.length === 2);
});

ok('oprosceno ni v odstotku', function () {
  var r = razpored.concat([{ id: 'x', datum: '2026-01-07', ekipa: 'NRV1', izmena: 'dnevna', osebe: ['Avšič Davorin'], stanje: 'oproščeno' }]);
  var p = porociloMesec({ leto: 2026, mesec: 1, razpored: r, predaje: [], now: new Date(2026, 0, 20, 8, 0) });
  var a = p.osebe.filter(function (o) { return o.ime === 'Avšič Davorin'; })[0];
  assert.equal(a.oprosceno, 1);
  assert.equal(a.termini, 1);
  assert.equal(a.odstotek, 0);
});

ok('csv ima glave in vrstice', function () {
  var p = porociloMesec({ leto: 2026, mesec: 1, razpored: razpored, predaje: [], now: new Date(2026, 0, 20, 8, 0) });
  var c = csvPorocilo(p);
  assert.ok(c.indexOf('Mesečno poročilo predaj;januar 2026') === 0);
  assert.ok(c.indexOf('Avšič Davorin;1;0;1;0;0 %;2026-01-05') > 0);
});

ok('dodajDni cez mesec', function () {
  assert.equal(dodajDni('2026-01-31', 1), '2026-02-01');
});

console.log('\nVseh preizkusov: ' + n + ' — vsi uspešni.');
