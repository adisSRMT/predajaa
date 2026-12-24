// Zaloga zdravil – aplikacija. Podatki: Firebase (Firestore + prijava), isti projekt kot Predaja vozil.
// Pravila za izračun zaloge in opozoril so v logika.js. Povezava z bazo je v store.js.
import { firebaseConfig } from './config.js';
import {
  PRIVZETI_PRAG, TIPI_SPREMEMB, STATUSI_NAROCILA, danesISO, dniDoRoka, kljuc,
  izracunajOpozorila, predlogKolicine, zaporednaStevilka, skupinePoDobavitelju,
  sarzeFEFO, fmtDatum
} from './logika.js';

/* ---------- Pomočniki ---------- */
function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function pad2(n) { return String(n).padStart(2, '0'); }
function slug(s) { return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
function fmtDT(iso) {
  var d = new Date(iso); if (isNaN(d)) return '';
  var now = new Date(), t = pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  var day = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); };
  var diff = Math.round((day(now) - day(d)) / 86400000);
  if (diff === 0) return 'danes ' + t;
  if (diff === 1) return 'včeraj ' + t;
  return d.getDate() + '. ' + (d.getMonth() + 1) + '.' + (d.getFullYear() !== now.getFullYear() ? ' ' + d.getFullYear() : '') + ', ' + t;
}
var toastT;
function toast(m, ms) { var t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, ms || 3400); }
function najdi(seznam, id) { return (seznam || []).filter(function (x) { return x.id === id; })[0] || null; }

/* ---------- Stanje ---------- */
var S = {
  db: null, auth: null, user: null, admin: false, vloga: 'nabava', online: navigator.onLine !== false,
  lokacije: [], zdravila: [], dobavitelji: [], normativ: [], zaloga: [], opozorila: {}, spremembe: [], narocila: [],
  prag: PRIVZETI_PRAG, view: 'nabava', filterLok: '', izbira: {}, spOdprt: true,
  subs: [], nalozeno: {}, permNapaka: false, syncRunning: false, syncAgain: false,
  sp: { lokacija_id: '', zdravilo_id: '', tip: 'prevzem', sarza_id: '', sarza: '', rok: '', kolicina: '', razlog: '' }
};
var A = $('#app');

var VLOGE = { admin: 'skrbnik', nabava: 'nabava', operater: 'operater', vodja: 'vodja (samo ogled)' };
function smeVidet() { return !!S.user; }
function smeUrejat() { return S.admin || S.vloga === 'nabava'; }        // naročila, opozorila
function smeSpreminjat() { return S.admin || S.vloga === 'nabava' || S.vloga === 'operater'; } // vnos sprememb zaloge
function smeNastavitve() { return S.admin; }

/* ---------- Povezava in naročnine ---------- */
function sub(ref, next, ime) {
  var u = ref.onSnapshot(next, function (e) {
    if (e && e.code === 'permission-denied') { S.permNapaka = true; }
    handleErr(e, ime);
  });
  S.subs.push(u);
}
function stopSubs() { S.subs.forEach(function (u) { try { u(); } catch (e) { } }); S.subs = []; }
function docs(snap) { return snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }); }
function handleErr(e, zbirka) {
  var code = e && e.code;
  if (code === 'permission-denied') toast('Ni dovoljenja' + (zbirka ? ' (' + zbirka + ')' : '') + '. Preveri pravila baze.', 6000);
  else toast('Napaka: ' + ((e && e.message) || 'neznana napaka'), 5000);
  if (S.user) render();
}
function spremeni() { if (S.user) render(); }

function poslusi() {
  stopSubs();
  S.nalozeno = { opozorila: false, zaloga: false, normativ: false };
  sub(S.db.collection('lokacije'), function (snap) { S.lokacije = docs(snap); spremeni(); }, 'lokacije');
  sub(S.db.collection('zdravila'), function (snap) { S.zdravila = docs(snap); spremeni(); }, 'zdravila');
  sub(S.db.collection('dobavitelji'), function (snap) { S.dobavitelji = docs(snap); spremeni(); }, 'dobavitelji');
  sub(S.db.collection('normativ'), function (snap) { S.normativ = docs(snap); S.nalozeno.normativ = true; osveziOpozorila(); spremeni(); }, 'normativ');
  sub(S.db.collection('zaloga'), function (snap) { S.zaloga = docs(snap); S.nalozeno.zaloga = true; osveziOpozorila(); spremeni(); }, 'zaloga');
  sub(S.db.collection('opozorila'), function (snap) {
    S.opozorila = {};
    docs(snap).forEach(function (o) { S.opozorila[o.id] = o; });
    S.nalozeno.opozorila = true; osveziOpozorila(); spremeni();
  }, 'opozorila');
  sub(S.db.collection('spremembe').orderBy('cas', 'desc').limit(100), function (snap) { S.spremembe = docs(snap); spremeni(); }, 'spremembe');
  sub(S.db.collection('narocila').orderBy('created_at', 'desc').limit(50), function (snap) { S.narocila = docs(snap); spremeni(); }, 'narocila');
  sub(S.db.doc('nastavitve/prag'), function (d) {
    S.prag = d.exists && d.data().potek_dni != null ? Number(d.data().potek_dni) : PRIVZETI_PRAG;
    osveziOpozorila(); spremeni();
  }, 'nastavitve');
}

/* ---------- Opozorila: uskladi bazo s stanjem zaloge ---------- */
function osveziOpozorila() {
  if (!S.user || !S.db) return;
  if (!S.nalozeno.opozorila || !S.nalozeno.zaloga || !S.nalozeno.normativ) return;
  if (S.syncRunning) { S.syncAgain = true; return; }
  S.syncRunning = true;
  var zdaj = new Date().toISOString();
  var danes = danesISO();
  var zele = izracunajOpozorila(S.zaloga, S.normativ, danes, S.prag);
  var zelePoId = {}; zele.forEach(function (o) { zelePoId[o.id] = o; });
  var b = S.db.batch(), imaWr = false;

  // Odpri ali ponovno odpri, kar mora biti odprto.
  zele.forEach(function (o) {
    var stari = S.opozorila[o.id];
    if (!stari) {
      b.set('opozorila/' + o.id, {
        tip: o.tip, lokacija_id: o.lokacija_id, zdravilo_id: o.zdravilo_id, sarza_id: o.sarza_id || null,
        status: 'novo', created_at: zdaj, updated_at: zdaj, closed_at: null, closed_by: null, razlog_zaprtja: ''
      });
      imaWr = true;
    } else if (stari.status === 'zaprto' && stari.razlog_zaprtja === 'samodejno') {
      // Samodejno zaprto opozorilo se odpre znova, če problem spet obstaja.
      b.update('opozorila/' + o.id, { status: 'novo', updated_at: zdaj, closed_at: null, closed_by: null, razlog_zaprtja: '' });
      imaWr = true;
    }
  });

  // Zapri, ko problem izgine. Opozoril 'sprememba' ne zapiraj samodejno.
  // Ročno zaprto opozorilo (npr. 'ni potrebno') ostane zaprto, dokler problem ne izgine.
  Object.keys(S.opozorila).forEach(function (id) {
    var o = S.opozorila[id];
    if (o.tip === 'sprememba') return;
    if (o.status !== 'zaprto' && !zelePoId[id]) {
      b.update('opozorila/' + id, { status: 'zaprto', updated_at: zdaj, closed_at: zdaj, closed_by: S.user ? S.user.uid : null, razlog_zaprtja: 'samodejno' });
      imaWr = true;
    } else if (o.status === 'zaprto' && !zelePoId[id] && o.razlog_zaprtja !== 'samodejno') {
      b.update('opozorila/' + id, { razlog_zaprtja: 'samodejno', updated_at: zdaj });
      imaWr = true;
    }
  });

  if (!imaWr) { S.syncRunning = false; return; }
  b.commit().catch(function (e) { handleErr(e, 'opozorila'); }).then(function () {
    S.syncRunning = false;
    if (S.syncAgain) { S.syncAgain = false; osveziOpozorila(); }
  });
}

/* ---------- Seznami za zaslon ---------- */
function opozorilaOdpra(tipovi, statusi) {
  return Object.keys(S.opozorila).map(function (id) { return S.opozorila[id]; })
    .filter(function (o) { return tipovi.indexOf(o.tip) >= 0 && statusi.indexOf(o.status) >= 0; });
}
function vrsticeZaNarocilo() {
  var vs = vsote(); var out = [];
  Object.keys(S.opozorila).forEach(function (id) {
    var o = S.opozorila[id];
    if (o.tip !== 'pod_minimumom' && o.tip !== 'potek_30') return;
    if (o.status !== 'novo' && o.status !== 'videl') return;
    var z = najdi(S.zdravila, o.zdravilo_id), l = najdi(S.lokacije, o.lokacija_id);
    if (!z || !l) return;
    var n = S.normativ.filter(function (x) { return x.lokacija_id === o.lokacija_id && x.zdravilo_id === o.zdravilo_id; })[0];
    var sarza = o.sarza_id ? najdi(S.zaloga, o.sarza_id) : null;
    out.push({
      op: o, lok: l, zdr: z, dob: z.dobavitelj_id ? najdi(S.dobavitelji, z.dobavitelj_id) : null,
      trenutna: vs[kljuc(o.lokacija_id, o.zdravilo_id)] || 0, min: n ? Number(n.min_kolicina) || 0 : 0,
      predlog: predlogKolicine(o, S.zaloga, S.normativ), sarza: sarza,
      dni: sarza ? dniDoRoka(sarza.rok_uporabe, danesISO()) : null
    });
  });
  out.sort(function (a, b) {
    return (a.op.tip === b.op.tip ? 0 : (a.op.tip === 'pod_minimumom' ? -1 : 1))
      || String(a.lok.ime).localeCompare(String(b.lok.ime), 'sl')
      || String(a.zdr.ime).localeCompare(String(b.zdr.ime), 'sl');
  });
  return out;
}
function vsote() {
  var v = {};
  S.zaloga.forEach(function (s) { var k = kljuc(s.lokacija_id, s.zdravilo_id); v[k] = (v[k] || 0) + (Number(s.kolicina) || 0); });
  return v;
}
function noveSpremembe() {
  return S.spremembe.filter(function (sp) { var o = S.opozorila['sprem_' + sp.id]; return o && o.status === 'novo'; }).slice(0, 20);
}
function odprtaNarocila() { return S.narocila.filter(function (n) { return n.status === 'osnutek' || n.status === 'oddano'; }); }

/* ---------- Glava in prijava ---------- */
function setChrome(on) {
  $('#nav').hidden = !on; $('#logout').hidden = !on;
  if (!on) { $('#who').textContent = ''; $('#nav-nast').hidden = true; }
}
function updateStatus() {
  S.online = navigator.onLine !== false;
  var c = $('#sync'); if (!c) return;
  c.hidden = !S.user; c.textContent = S.online ? 'Povezano' : 'Brez povezave';
  c.className = 'chip ' + (S.online ? 'ok' : 'warn');
}
function configured() { var c = firebaseConfig || {}; return !!c.apiKey && String(c.apiKey).indexOf('VSTAVI') !== 0 && !!c.projectId; }

function showLogin() {
  stopSubs(); S.user = null; setChrome(false); $('#notice').innerHTML = '';
  A.innerHTML = '<div class="login card stack"><img class="logo-nmp" src="../logo-nmp.png" alt="Nujna medicinska pomoč Slovenija" width="132" height="132">' +
    '<h1>Zaloga zdravil</h1><p class="hint">Prijavi se z istim računom kot v aplikaciji Predaja vozil.</p>' +
    '<form id="loginform" class="stack" novalidate>' +
    '<div class="field"><label for="l-email">E-poštni naslov</label><input id="l-email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" spellcheck="false"></div>' +
    '<div class="field"><label for="l-pass">Geslo</label><input id="l-pass" type="password" autocomplete="current-password"></div>' +
    '<p class="err" id="l-err" role="alert"></p><button class="btn primary" type="submit" id="l-btn">Prijava</button></form></div>';
}
function fatal(title, text) { setChrome(false); A.innerHTML = '<div class="card stack"><h2>' + esc(title) + '</h2><p>' + text + '</p></div>'; }

function loadVloga(user) {
  var prava = S.db.doc('uporabniki/' + user.uid).get().then(function (d) {
    var v = d.exists && d.data().vloga ? String(d.data().vloga) : '';
    if (v === 'admin') return { admin: true, vloga: 'admin' };
    if (v === 'vodja' || v === 'operater' || v === 'nabava') return { admin: false, vloga: v };
    return { admin: false, vloga: 'nabava' };
  }, function () { return { admin: false, vloga: 'nabava' }; });
  // Ce se baza ne odzove v 7 s, nadaljuj s privzeto vlogo, da aplikacija ne obstane na Nalagam ...
  var cas = new Promise(function (res) { setTimeout(function () { res({ admin: false, vloga: 'nabava', pocasno: true }); }, 7000); });
  return Promise.race([prava, cas]);
}
function startSession(user) {
  S.user = user; S.permNapaka = false; setChrome(true); A.innerHTML = '<p class="hint">Nalagam …</p>'; updateStatus();
  loadVloga(user).then(function (v) {
    if (S.user !== user) return;
    S.admin = v.admin; S.vloga = v.vloga;
    if (S.view === 'nastavitve' && !smeNastavitve()) S.view = 'nabava';
    $('#who').textContent = (user.email || '') + ' · ' + (VLOGE[S.vloga] || S.vloga);
    if (v.pocasno) toast('Baza se pocasi odziva. Prikazujem zadnje shranjene podatke.', 6000);
    poslusi();
    render();
  });
}

/* ---------- Zaslon: Nabava ---------- */
function viewNabava() {
  var vrstice = vrsticeZaNarocilo();
  var sprem = noveSpremembe();
  var nPod = opozorilaOdpra(['pod_minimumom'], ['novo', 'videl']).length;
  var nPot = opozorilaOdpra(['potek_30'], ['novo', 'videl']).length;
  var nNar = odprtaNarocila().length;
  var urejanje = smeUrejat();

  // počisti izbiro za vrstice, ki jih ni več
  var je = {}; vrstice.forEach(function (v) { je[v.op.id] = 1; });
  Object.keys(S.izbira).forEach(function (id) { if (!je[id]) delete S.izbira[id]; });
  var izbranih = Object.keys(S.izbira).filter(function (id) { return S.izbira[id]; });

  var h = '<div class="stack"><h1>Nabava</h1>';
  if (S.permNapaka) h += '<div class="notice warn">Baza zavrača dostop. V Firebase konzoli odpri zavihek Rules in prilepi pravila iz datoteke firestore.rules.</div>';
  if (!S.online) h += '<div class="notice warn">Brez povezave. Prikazani so zadnji shranjeni podatki.</div>';

  h += '<div class="kartice">' +
    kartica('pod', 'Pod minimumom', nPod, nPod ? 'bad' : '') +
    kartica('potek', 'Poteče v ' + S.prag + ' dneh', nPot, nPot ? 'warn' : '') +
    kartica('sprem', 'Nove spremembe', sprem.length, sprem.length ? 'warn' : '') +
    kartica('naroc', 'Odprta naročila', nNar, '') + '</div>';

  // A: Treba naročiti
  h += '<section class="card stack" id="sec-a"><h2>Treba naročiti</h2>';
  if (!vrstice.length) {
    h += '<p class="hint">Nič ne manjka. Vse je nad minimumom in brez bližnjih rokov.</p>';
  } else {
    if (urejanje) {
      h += '<div class="row"><span class="hint">' + vrstice.length + ' predlogov za naročilo</span>' +
        '<button type="button" class="btn small primary" data-act="naroci-izbrano"' + (izbranih.length ? '' : ' disabled') + '>Ustvari naročilo (' + izbranih.length + ')</button></div>';
    }
    vrstice.forEach(function (v) {
      var o = v.op, pod = o.tip === 'pod_minimumom';
      var razlog = pod
        ? '<span class="chip bad">Manjka ' + (v.min - v.trenutna) + '</span>'
        : '<span class="chip warn">' + (v.dni < 0 ? 'Poteklo' : 'Poteče čez ' + v.dni + ' dni') + ' · ' + fmtDatum(v.sarza ? v.sarza.rok_uporabe : '') + '</span>';
      h += '<article class="vrstica">' +
        (urejanje ? '<input type="checkbox" class="izb" data-act="sel" data-id="' + esc(o.id) + '"' + (S.izbira[o.id] ? ' checked' : '') + ' aria-label="Izberi ' + esc(v.zdr.ime) + '">' : '') +
        '<div class="vrstica-glava"><div><b>' + esc(v.zdr.ime) + '</b>' + (v.zdr.enota ? ' <span class="hint">(' + esc(v.zdr.enota) + ')</span>' : '') +
        '<div class="meta"><span>' + esc(v.lok.ime) + '</span><span>stanje ' + v.trenutna + ' / min ' + v.min + '</span>' + (v.dob ? '<span>' + esc(v.dob.ime) + '</span>' : '') + '</div></div>' + razlog + '</div>' +
        (urejanje ? '<div class="actions"><button type="button" class="btn small primary" data-act="naroci" data-id="' + esc(o.id) + '">Naroči ' + v.predlog + '</button>' +
          '<button type="button" class="btn small secondary" data-act="ni-potrebno" data-id="' + esc(o.id) + '">Ni potrebno</button></div>' : '') +
        '</article>';
    });
  }
  h += '</section>';

  // B: Nove spremembe
  h += '<section class="card stack" id="sec-b"><h2>Nove spremembe</h2>';
  if (!sprem.length) h += '<p class="hint">Ni novih sprememb zaloge.</p>';
  sprem.forEach(function (sp) {
    var l = najdi(S.lokacije, sp.lokacija_id), z = najdi(S.zdravila, sp.zdravilo_id);
    var predznak = (Number(sp.kolicina) || 0) > 0 ? '+' : '';
    h += '<article class="vrstica">' +
      '<div class="vrstica-glava"><div><b>' + esc(z ? z.ime : '?') + '</b> <span class="hint">' + esc(l ? l.ime : '?') + '</span>' +
      '<div class="meta"><span>' + esc(TIPI_SPREMEMB[sp.tip] || sp.tip) + ' ' + predznak + (sp.kolicina || 0) + '</span><span>' + fmtDT(sp.cas) + '</span><span>' + esc(sp.uporabnik || '') + '</span>' + (sp.razlog ? '<span>' + esc(sp.razlog) + '</span>' : '') + '</div></div></div>' +
      (urejanje ? '<div class="actions"><button type="button" class="btn small secondary" data-act="videl" data-id="sprem_' + esc(sp.id) + '">Videl sem</button></div>' : '') +
      '</article>';
  });
  h += '</section>';

  // C: Naročila
  h += '<section class="card stack" id="sec-c"><h2>Naročila</h2>';
  if (!S.narocila.length) h += '<p class="hint">Še ni naročil.</p>';
  S.narocila.slice(0, 10).forEach(function (n) {
    var dob = n.dobavitelj_id ? najdi(S.dobavitelji, n.dobavitelj_id) : null;
    var post = n.postavke || [];
    var st = n.status || 'osnutek';
    var chip = st === 'osnutek' ? 'warn' : st === 'preklicano' ? 'bad' : (st === 'prejeto' ? 'ok' : '');
    h += '<details class="grp"><summary><span>' + esc(n.stevilka || 'Naročilo') + ' <span class="hint">' + esc(dob ? dob.ime : 'brez dobavitelja') + '</span></span><span class="chip ' + chip + '">' + esc(STATUSI_NAROCILA[st] || st) + '</span></summary>' +
      '<div class="grp-body">' +
      '<ul class="seznam">' + post.map(function (p) {
        var z = najdi(S.zdravila, p.zdravilo_id);
        return '<li><span>' + esc(z ? z.ime : p.zdravilo_id) + '</span><b>' + (p.kolicina || 0) + '</b></li>';
      }).join('') + '</ul>' +
      '<p class="meta">Ustvaril ' + esc(n.created_by_ime || '') + ', ' + fmtDT(n.created_at) + '</p>' +
      (urejanje && st === 'osnutek' ? '<div class="actions"><button type="button" class="btn small primary" data-act="oddaj" data-id="' + esc(n.id) + '">Oddaj</button><button type="button" class="btn small secondary" data-act="preklic" data-id="' + esc(n.id) + '">Prekliči</button></div>' : '') +
      (urejanje && st === 'oddano' ? '<div class="actions"><button type="button" class="btn small primary" data-act="prejeto" data-id="' + esc(n.id) + '">Prejeto</button><button type="button" class="btn small secondary" data-act="preklic" data-id="' + esc(n.id) + '">Prekliči</button></div>' : '') +
      '</div></details>';
  });
  h += '</section></div>';
  return h;
}
function kartica(k, naslov, n, barva) {
  return '<a class="kartica" href="#sec-' + (k === 'pod' || k === 'potek' ? 'a' : k === 'sprem' ? 'b' : 'c') + '" data-act="skok" data-sec="' + (k === 'pod' || k === 'potek' ? 'a' : k === 'sprem' ? 'b' : 'c') + '"><span class="hint">' + esc(naslov) + '</span><b class="stevec ' + barva + '">' + n + '</b></a>';
}

/* ---------- Zaslon: Zaloga ---------- */
function obrazecSpremembe(lokacije) {
  if (!smeSpreminjat()) return '<p class="hint">Samo ogled. Za vnos sprememb potrebuješ vlogo nabava ali operater.</p>';
  var f = S.sp;
  if (!f.lokacija_id || !lokacije.some(function (l) { return l.id === f.lokacija_id; })) f.lokacija_id = lokacije.length ? lokacije[0].id : '';
  var zdravila = S.zdravila.filter(function (z) { return z.aktiven !== false; }).sort(function (a, b) { return String(a.ime).localeCompare(String(b.ime), 'sl'); });
  if (f.zdravilo_id && !zdravila.some(function (z) { return z.id === f.zdravilo_id; })) f.zdravilo_id = '';
  if (!TIPI_SPREMEMB[f.tip]) f.tip = 'prevzem';
  var sarze = f.zdravilo_id ? sarzeFEFO(S.zaloga, f.lokacija_id, f.zdravilo_id) : [];
  if (f.tip !== 'prevzem' && !sarze.some(function (s) { return s.id === f.sarza_id; })) f.sarza_id = sarze.length ? sarze[0].id : '';

  var h = '<section class="card stack" id="sp-box"><h2>Nova sprememba zaloge</h2><div class="grid2">' +
    '<div class="field"><label for="sp-lok">Lokacija</label><select id="sp-lok" data-act="sp" data-k="lokacija_id">' +
    lokacije.map(function (l) { return '<option value="' + esc(l.id) + '"' + (l.id === f.lokacija_id ? ' selected' : '') + '>' + esc(l.ime) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label for="sp-zdr">Zdravilo</label><select id="sp-zdr" data-act="sp" data-k="zdravilo_id"><option value="">— izberi —</option>' +
    zdravila.map(function (z) { return '<option value="' + esc(z.id) + '"' + (z.id === f.zdravilo_id ? ' selected' : '') + '>' + esc(z.ime) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label for="sp-tip">Vrsta</label><select id="sp-tip" data-act="sp" data-k="tip">' +
    Object.keys(TIPI_SPREMEMB).map(function (k) { return '<option value="' + k + '"' + (k === f.tip ? ' selected' : '') + '>' + TIPI_SPREMEMB[k] + '</option>'; }).join('') + '</select></div>';
  if (f.tip === 'prevzem') {
    h += '<div class="field"><label for="sp-sarza">Šarža</label><input id="sp-sarza" type="text" data-act="sp" data-k="sarza" value="' + esc(f.sarza) + '" autocomplete="off"></div>' +
      '<div class="field"><label for="sp-rok">Rok uporabe</label><input id="sp-rok" type="date" data-act="sp" data-k="rok" value="' + esc(f.rok) + '"></div>';
  } else {
    h += '<div class="field"><label for="sp-sarza-sel">Šarža</label><select id="sp-sarza-sel" data-act="sp" data-k="sarza_id">' +
      (sarze.length ? sarze.map(function (s) {
        return '<option value="' + esc(s.id) + '"' + (s.id === f.sarza_id ? ' selected' : '') + '>' + esc(s.sarza) + ' · ' + fmtDatum(s.rok_uporabe) + ' · ' + s.kolicina + '</option>';
      }).join('') : '<option value="">— ni zaloge —</option>') + '</select></div>';
  }
  h += '<div class="field"><label for="sp-kol">' + (f.tip === 'popis' ? 'Novo stanje' : 'Količina') + '</label><input id="sp-kol" type="number" inputmode="numeric" min="0" step="1" data-act="sp" data-k="kolicina" value="' + esc(f.kolicina) + '"></div>' +
    '<div class="field"><label for="sp-razlog">Razlog' + (f.tip === 'odpis' ? ' (obvezno)' : '') + '</label><input id="sp-razlog" type="text" data-act="sp" data-k="razlog" value="' + esc(f.razlog) + '" autocomplete="off"></div>' +
    '</div><div class="actions"><button type="button" class="btn primary" data-act="shrani-spremembo">Shrani spremembo</button></div>' +
    '<p class="hint">' + (f.tip === 'prevzem' ? 'Prevzem doda količino v šaržo z istim rokom. Če šarže še ni, nastane nova.' : f.tip === 'popis' ? 'Popis nastavi dejansko količino v izbrani šarži.' : 'Poraba in odpis vzameta količino iz izbrane šarže.') + '</p></section>';
  return h;
}

function viewZaloga() {
  var lokacije = S.lokacije.filter(function (l) { return l.aktivna !== false; });
  var h = '<div class="stack"><h1>Zaloga</h1>';
  if (S.permNapaka) h += '<div class="notice warn">Baza zavrača dostop. V Firebase konzoli prilepi pravila iz datoteke firestore.rules.</div>';
  h += '<div class="chips">' + '<button type="button" class="chip izbchip' + (!S.filterLok ? ' on' : '') + '" data-act="filter-lok" data-v="">Vse</button>' +
    lokacije.map(function (l) { return '<button type="button" class="chip izbchip' + (S.filterLok === l.id ? ' on' : '') + '" data-act="filter-lok" data-v="' + esc(l.id) + '">' + esc(l.ime) + '</button>'; }).join('') + '</div>';
  var izbrane = lokacije.filter(function (l) { return !S.filterLok || l.id === S.filterLok; });
  h += obrazecSpremembe(lokacije);
  if (!S.lokacije.length) { h += '<div class="card"><p class="hint">Ni lokacij. Skrbnik jih doda v Nastavitvah (uvozi vozila iz Predaje vozil).</p></div>'; return h + '</div>'; }
  if (!izbrane.length) { h += '<div class="card"><p class="hint">Ni aktivnih lokacij.</p></div>'; return h + '</div>'; }
  var vs = vsote();
  izbrane.forEach(function (l) {
    var ids = {};
    S.normativ.forEach(function (n) { if (n.lokacija_id === l.id) ids[n.zdravilo_id] = 1; });
    S.zaloga.forEach(function (s) { if (s.lokacija_id === l.id) ids[s.zdravilo_id] = 1; });
    var kljuce = Object.keys(ids);
    var h2 = '<section class="card stack"><div class="row"><h2>' + esc(l.ime) + '</h2><span class="chip">' + esc(l.tip === 'vozilo' ? 'vozilo' : l.tip === 'ambulanta' ? 'ambulanta' : 'reševalna zaloga') + '</span></div>';
    if (!kljuce.length) h2 += '<p class="hint">Ni zdravil. V Nastavitvah nastavi normativ ali vnesi prevzem.</p>';
    kljuce.map(function (id) { return najdi(S.zdravila, id); }).filter(Boolean).sort(function (a, b) { return String(a.ime).localeCompare(String(b.ime), 'sl'); }).forEach(function (z) {
      var n = S.normativ.filter(function (x) { return x.lokacija_id === l.id && x.zdravilo_id === z.id; })[0];
      var min = n ? Number(n.min_kolicina) || 0 : 0;
      var skupaj = vs[kljuc(l.id, z.id)] || 0;
      var sarze = S.zaloga.filter(function (s) { return s.lokacija_id === l.id && s.zdravilo_id === z.id && (Number(s.kolicina) || 0) > 0; })
        .sort(function (a, b) { return String(a.rok_uporabe).localeCompare(String(b.rok_uporabe)); });
      var podMin = n && skupaj < min;
      h2 += '<article class="vrstica"><div class="vrstica-glava"><div><b>' + esc(z.ime) + '</b> <span class="hint">' + (z.enota ? esc(z.enota) + ' · ' : '') + 'stanje ' + skupaj + (n ? ' / min ' + min : '') + '</span>' +
        (sarze.length ? '<div class="meta">' + sarze.map(function (s) {
          var d = dniDoRoka(s.rok_uporabe, danesISO());
          var oz = d == null ? '' : d < 0 ? ' <span class="chip bad">poteklo</span>' : d <= S.prag ? ' <span class="chip warn">' + d + ' dni</span>' : '';
          return '<span>' + esc(s.sarza) + ' · ' + fmtDatum(s.rok_uporabe) + ' · ' + s.kolicina + '</span>' + oz;
        }).join('') + '</div>' : '<div class="meta"><span>ni zaloge</span></div>') +
        '</div>' + (podMin ? '<span class="chip bad">pod minimumom</span>' : '') + '</div></article>';
    });
    h += h2 + '</section>';
  });
  return h + '</div>';
}

/* ---------- Zaslon: Nastavitve ---------- */
function viewNastavitve() {
  var h = '<div class="stack"><h1>Nastavitve</h1>';
  if (S.permNapaka) h += '<div class="notice warn">Baza zavrača dostop. V Firebase konzoli prilepi pravila iz datoteke firestore.rules.</div>';

  h += '<section class="card stack"><h2>Podatki iz Predaje vozil</h2>' +
    '<p class="hint">Uvozi vozila in ambulante iz zbirke <b>vozila</b> (isti Firebase projekt). Vsaka šifra vozila postane lokacija. Doda tudi reševalno zalogo.</p>' +
    '<div class="actions"><button type="button" class="btn primary" data-act="uvoz-vozil">Uvozi vozila</button></div>' +
    '<p class="hint">Lokacije: ' + S.lokacije.length + '</p></section>';

  h += '<section class="card stack"><h2>Zdravila</h2>' +
    '<p class="hint">Uvozi seznam zdravil iz aplikacije Predaja vozil (oprema.js). Uvoženih je ' + S.zdravila.length + ' zdravil.</p>' +
    '<div class="actions"><button type="button" class="btn primary" data-act="uvoz-zdravil">Uvozi zdravila</button></div>' +
    '<div class="grid2"><div class="field"><label for="z-sifra">Šifra</label><input id="z-sifra" type="text" autocomplete="off"></div>' +
    '<div class="field"><label for="z-ime">Ime</label><input id="z-ime" type="text" autocomplete="off"></div>' +
    '<div class="field"><label for="z-enota">Enota</label><input id="z-enota" type="text" placeholder="npr. ampula" autocomplete="off"></div>' +
    '<div class="field"><label for="z-kat">Kategorija</label><input id="z-kat" type="text" placeholder="npr. analgetik" autocomplete="off"></div>' +
    '<div class="field"><label for="z-dob">Dobavitelj</label><select id="z-dob"><option value="">— brez —</option>' +
    S.dobavitelji.map(function (d) { return '<option value="' + esc(d.id) + '">' + esc(d.ime) + '</option>'; }).join('') + '</select></div></div>' +
    '<div class="actions"><button type="button" class="btn secondary" data-act="dodaj-zdravilo">Dodaj zdravilo</button></div></section>';

  h += '<section class="card stack"><h2>Testni podatki</h2>' +
    '<p class="hint">Doda normativ in nekaj šarž za vse lokacije (ena šarža pod minimumom, ena s kratkim rokom). Deluje samo, če je zaloga prazna.</p>' +
    '<div class="actions"><button type="button" class="btn secondary" data-act="testni-podatki">Dodaj testne podatke</button></div></section>';

  h += '<section class="card stack"><h2>Lokacije</h2>' +
    S.lokacije.slice().sort(function (a, b) { return String(a.ime).localeCompare(String(b.ime), 'sl'); }).map(function (l) {
      return '<div class="row"><span>' + esc(l.ime) + ' <span class="hint">(' + esc(l.sifra) + ', ' + esc(l.tip) + (l.aktivna === false ? ', neaktivna' : '') + ')</span></span><span class="chip">' + esc(l.sifra) + '</span>' +
        (smeNastavitve() ? ' <button type="button" class="btn small secondary" data-act="preimenuj-lokacijo" data-id="' + esc(l.id) + '">Preimenuj</button>' +
        ' <button type="button" class="btn small secondary" data-act="' + (l.aktivna === false ? 'aktiviraj-lokacijo' : 'deaktiviraj-lokacijo') + '" data-id="' + esc(l.id) + '">' + (l.aktivna === false ? 'Aktiviraj' : 'Deaktiviraj') + '</button>' : '') + '</div>';
    }).join('') +
    '<div class="grid2"><div class="field"><label for="l-sifra">Šifra</label><input id="l-sifra" type="text" placeholder="npr. V-04" autocomplete="off"></div>' +
    '<div class="field"><label for="l-ime">Ime</label><input id="l-ime" type="text" placeholder="npr. Reševalno vozilo 4" autocomplete="off"></div>' +
    '<div class="field"><label for="l-tip">Tip</label><select id="l-tip"><option value="vozilo">vozilo</option><option value="ambulanta">ambulanta</option><option value="zaloga">reševalna zaloga</option></select></div></div>' +
    '<div class="actions"><button type="button" class="btn secondary" data-act="dodaj-lokacijo">Dodaj lokacijo</button></div></section>';

  h += '<section class="card stack"><h2>Dobavitelji</h2>' +
    (S.dobavitelji.length ? S.dobavitelji.map(function (d) { return '<div class="row"><span>' + esc(d.ime) + '</span><span class="hint">' + esc(d.email || '') + ' · ' + (d.dobavni_dni || 7) + ' dni</span></div>'; }).join('') : '<p class="hint">Ni dobaviteljev.</p>') +
    '<div class="grid2"><div class="field"><label for="d-ime">Ime</label><input id="d-ime" type="text" autocomplete="off"></div>' +
    '<div class="field"><label for="d-mail">E-pošta</label><input id="d-mail" type="email" autocomplete="off"></div>' +
    '<div class="field"><label for="d-dni">Dobavni dnevi</label><input id="d-dni" type="number" min="0" value="7"></div></div>' +
    '<div class="actions"><button type="button" class="btn secondary" data-act="dodaj-dobavitelja">Dodaj dobavitelja</button></div></section>';

  h += '<section class="card stack"><h2>Normativ</h2>' +
    '<p class="hint">Koliko mora biti zdravila na lokaciji. Pod to mejo nastane opozorilo.</p>' +
    '<div class="grid2"><div class="field"><label for="n-lok">Lokacija</label><select id="n-lok">' +
    S.lokacije.map(function (l) { return '<option value="' + esc(l.id) + '">' + esc(l.ime) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label for="n-zdr">Zdravilo</label><select id="n-zdr">' +
    S.zdravila.filter(function (z) { return z.aktiven !== false; }).sort(function (a, b) { return String(a.ime).localeCompare(String(b.ime), 'sl'); }).map(function (z) { return '<option value="' + esc(z.id) + '">' + esc(z.ime) + '</option>'; }).join('') + '</select></div>' +
    '<div class="field"><label for="n-min">Minimum (kosi)</label><input id="n-min" type="number" min="0" step="1" value="1"></div></div>' +
    '<div class="actions"><button type="button" class="btn secondary" data-act="shrani-normativ">Shrani normativ</button></div>' +
    '<p class="hint">Vnosov normativa: ' + S.normativ.length + '</p></section>';
  return h + '</div>';
}

/* ---------- Izris ---------- */
function render() {
  if (!S.user) return showLogin();
  setChrome(true); updateStatus();
  $('#nav-nast').hidden = !smeNastavitve();
  $$('#nav a').forEach(function (a) {
    if (a.dataset.v === S.view) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  var odprtih = opozorilaOdpra(['pod_minimumom', 'potek_30'], ['novo', 'videl']).length + noveSpremembe().length;
  var cnt = $('#cnt'); cnt.hidden = !odprtih; cnt.textContent = odprtih;
  $('#notice').innerHTML = '';
  A.innerHTML = S.view === 'zaloga' ? viewZaloga() : S.view === 'nastavitve' ? viewNastavitve() : viewNabava();
}

/* ---------- Dejanja ---------- */
function osveziPoAkciji() { /* Firestore posodobi stanje prek onSnapshot */ }

function shraniSpremembo() {
  var f = S.sp, k = Number(String(f.kolicina).replace(',', '.'));
  if (!f.lokacija_id) return toast('Izberi lokacijo.');
  if (!f.zdravilo_id) return toast('Izberi zdravilo.');
  if (f.tip === 'popis' ? (!isFinite(k) || k < 0 || Math.floor(k) !== k) : (!isFinite(k) || k <= 0 || Math.floor(k) !== k)) {
    return toast(f.tip === 'popis' ? 'Vpiši celo število (lahko 0).' : 'Vpiši celo število, večje od 0.');
  }
  if (f.tip === 'odpis' && !String(f.razlog || '').trim()) return toast('Vpiši razlog odpisa.');
  var zdaj = new Date().toISOString();
  var b = S.db.batch();
  var spId = 'sp_' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
  var sarzaId = null, delta = 0;

  if (f.tip === 'prevzem') {
    var sarza = String(f.sarza || '').trim(), rok = String(f.rok || '').trim();
    if (!sarza) return toast('Vpiši številko šarže.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rok)) return toast('Izberi rok uporabe.');
    var stara = S.zaloga.filter(function (s) {
      return s.lokacija_id === f.lokacija_id && s.zdravilo_id === f.zdravilo_id
        && String(s.sarza || '').trim().toLowerCase() === sarza.toLowerCase() && s.rok_uporabe === rok;
    })[0];
    if (stara) {
      sarzaId = stara.id;
      b.update('zaloga/' + stara.id, { kolicina: (Number(stara.kolicina) || 0) + k, updated_at: zdaj });
    } else {
      sarzaId = 'z_' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
      b.set('zaloga/' + sarzaId, { lokacija_id: f.lokacija_id, zdravilo_id: f.zdravilo_id, sarza: sarza, rok_uporabe: rok, kolicina: k, created_at: zdaj, updated_at: zdaj });
    }
    delta = k;
  } else {
    var s = najdi(S.zaloga, f.sarza_id);
    if (!s) return toast('Izberi šaržo z zalogo.');
    var ima = Number(s.kolicina) || 0;
    if (f.tip === 'popis') { delta = k - ima; b.update('zaloga/' + s.id, { kolicina: k, updated_at: zdaj }); }
    else {
      if (k > ima) return toast('V tej šarži je samo ' + ima + ' kosov.');
      delta = -k; b.update('zaloga/' + s.id, { kolicina: ima - k, updated_at: zdaj });
    }
    sarzaId = s.id;
  }

  b.set('spremembe/' + spId, {
    lokacija_id: f.lokacija_id, zdravilo_id: f.zdravilo_id, sarza_id: sarzaId, tip: f.tip,
    kolicina: delta, razlog: String(f.razlog || '').trim(), uporabnik_id: S.user.uid, uporabnik: S.user.email, cas: zdaj
  });
  b.set('opozorila/sprem_' + spId, {
    tip: 'sprememba', lokacija_id: f.lokacija_id, zdravilo_id: f.zdravilo_id, sarza_id: sarzaId, sprememba_id: spId,
    status: 'novo', created_at: zdaj, updated_at: zdaj, closed_at: null, closed_by: null, razlog_zaprtja: ''
  });
  b.commit().then(function () {
    toast('Sprememba je shranjena.');
    S.sp = { lokacija_id: f.lokacija_id, zdravilo_id: '', tip: f.tip, sarza_id: '', sarza: '', rok: '', kolicina: '', razlog: '' };
    render();
  }, handleErr);
}

function ustvariNarocila(vrstice) {
  if (!vrstice.length) return;
  var skupine = skupinePoDobavitelju(vrstice.map(function (v) { return { zdravilo_id: v.op.zdravilo_id, kolicina: v.predlog, opozorilo_id: v.op.id }; }), S.zdravila);
  var leto = new Date().getFullYear();
  var zasedene = S.narocila.slice();
  var zdaj = new Date().toISOString();
  var b = S.db.batch(), n = 0;
  Object.keys(skupine).forEach(function (dobId, i) {
    var stevilka = zaporednaStevilka(zasedene, leto);
    zasedene.push({ stevilka: stevilka });
    var id = 'nar_' + Date.now() + '_' + i;
    b.set('narocila/' + id, {
      stevilka: stevilka, dobavitelj_id: dobId || null, status: 'osnutek',
      created_by: S.user.uid, created_by_ime: S.user.email, created_at: zdaj,
      postavke: skupine[dobId], opomba: ''
    });
    skupine[dobId].forEach(function (p) { b.update('opozorila/' + p.opozorilo_id, { status: 'naroceno', updated_at: zdaj }); });
    n++;
  });
  b.commit().then(function () { S.izbira = {}; toast(n === 1 ? 'Osnutek naročila je ustvarjen.' : 'Ustvarjeni so ' + n + ' osnutki naročil.'); render(); }, handleErr);
}

function spremeniNarocilo(id, upd, zapriAliOdpri) {
  var b = S.db.batch(); var zdaj = new Date().toISOString();
  b.update('narocila/' + id, Object.assign({}, upd, { updated_at: zdaj }));
  if (zapriAliOdpri) {
    var n = najdi(S.narocila, id);
    (n && n.postavke || []).forEach(function (p) {
      if (!p.opozorilo_id) return;
      var o = S.opozorila[p.opozorilo_id];
      if (o && o.status === 'naroceno') b.update('opozorila/' + p.opozorilo_id, { status: 'novo', updated_at: zdaj });
    });
  }
  b.commit().then(function () { toast('Shranjeno.'); render(); }, handleErr);
}

function uvozVozil() {
  S.db.collection('vozila').getServer().then(function (snap) {
    var imamo = {}; S.lokacije.forEach(function (l) { imamo[l.sifra] = 1; });
    var sifre = {};
    snap.docs.forEach(function (d) { var v = d.data(); var s = String(v.oznaka || '').trim(); if (s) sifre[s] = 1; });
    var b = S.db.batch(), n = 0, m = 0, zdaj = new Date().toISOString();
    snap.docs.forEach(function (d) {
      var v = d.data(); var sifra = String(v.oznaka || '').trim(); if (!sifra || imamo[sifra]) return;
      var ime = sifra + (v.enota ? ' (' + v.enota + ')' : '');
      b.set('lokacije/lok_' + slug(sifra), { sifra: sifra, ime: ime, tip: v.tip === 'ambulanta' ? 'ambulanta' : 'vozilo', aktivna: true, uvozeno: true, created_at: zdaj });
      imamo[sifra] = 1; n++;
    });
    if (!S.lokacije.some(function (l) { return l.tip === 'zaloga'; })) {
      b.set('lokacije/lok_zaloga', { sifra: 'ZAL', ime: 'Reševalna zaloga', tip: 'zaloga', aktivna: true, created_at: zdaj }); n++;
    }
    S.lokacije.forEach(function (l) {
      if (!l.uvozeno) return;
      if (l.tip !== 'vozilo' && l.tip !== 'ambulanta') return;
      if (sifre[l.sifra]) return;
      if (l.aktivna === false) return;
      b.update('lokacije/' + l.id, { aktivna: false }); m++;
    });
    if (!n && !m) { toast('Vse lokacije so že uvožene.'); return; }
    var msg = '';
    if (n) msg += 'Uvoženih lokacij: ' + n + '.';
    if (m) msg += (msg ? ' ' : '') + 'Deaktiviranih: ' + m + '.';
    return b.commit().then(function () { toast(msg); render(); }, handleErr);
  }).catch(function (e) { handleErr(e, 'vozila'); });
}

// Seznam zdravil je v aplikaciji Predaja vozil (oprema.js) in se uvozi z GitHub Pages.
var OPREMA_URL = 'https://adisSRMT.github.io/predajaa/oprema.js';
function uvozZdravil() {
  import(OPREMA_URL).then(function (m) {
    var imamo = {}; S.zdravila.forEach(function (z) { imamo[z.sifra] = 1; });
    var b = S.db.batch(), n = 0, zdaj = new Date().toISOString();
    (m.ZDRAVILA || []).forEach(function (g) {
      g.postavke.forEach(function (p) {
        var meta = p[2] || {}; var sifra = String(p[0]); if (imamo[sifra]) return;
        b.set('zdravila/' + sifra, { sifra: sifra, ime: String(p[1]), enota: String(meta.merska || ''), kategorija: String(g.naziv || ''), dobavitelj_id: null, aktiven: true, created_at: zdaj });
        imamo[sifra] = 1; n++;
      });
    });
    if (!n) { toast('Vsa zdravila so že uvožena.'); return; }
    return b.commit().then(function () { toast('Uvoženih zdravil: ' + n + '.'); render(); }, handleErr);
  }).catch(function (e) { handleErr(e, 'oprema.js'); });
}

function testniPodatki() {
  if (S.zaloga.length || S.normativ.length) { toast('Zaloga ali normativ že imata podatke. Testnih podatkov ne dodam.', 4500); return; }
  var lok = S.lokacije.filter(function (l) { return l.aktivna !== false; });
  var zdr = S.zdravila.filter(function (z) { return z.aktiven !== false; }).slice().sort(function (a, b) { return String(a.ime).localeCompare(String(b.ime), 'sl'); }).slice(0, 5);
  if (!lok.length || !zdr.length) { toast('Najprej uvozi vozila in zdravila.', 4500); return; }
  var d = new Date();
  function plusDni(n) { return danesISO(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); }
  var b = S.db.batch(), zdaj = new Date().toISOString();
  zdr.forEach(function (z, i) {
    lok.forEach(function (l, j) {
      b.set('normativ/n_' + l.id + '_' + z.id, { lokacija_id: l.id, zdravilo_id: z.id, min_kolicina: 3 });
      var kol = (j + i) % 2 === 0 ? 2 : 4;
      var rok = i === 0 ? plusDni(10) : (i === 1 ? plusDni(45) : plusDni(180));
      b.set('zaloga/t_' + l.id + '_' + z.id + '_1', { lokacija_id: l.id, zdravilo_id: z.id, sarza: 'LOT-' + (100 + i), rok_uporabe: rok, kolicina: kol, created_at: zdaj, updated_at: zdaj });
    });
  });
  b.commit().then(function () { toast('Testni podatki so dodani.'); render(); }, handleErr);
}

function dodajLokacijo() {
  var sifra = $('#l-sifra').value.trim(), ime = $('#l-ime').value.trim(), tip = $('#l-tip').value;
  if (!sifra || !ime) return toast('Vpiši šifro in ime.');
  if (S.lokacije.some(function (l) { return l.sifra === sifra; })) return toast('Lokacija s to šifro že obstaja.');
  S.db.doc('lokacije/lok_' + slug(sifra)).set({ sifra: sifra, ime: ime, tip: tip, aktivna: true, created_at: new Date().toISOString() })
    .then(function () { toast('Lokacija je dodana.'); render(); }, handleErr);
}
function deaktivirajLokacijo(id) {
  if (!smeNastavitve()) return;
  S.db.doc('lokacije/' + id).update({ aktivna: false }).then(function () { toast('Lokacija je deaktivirana.'); render(); }, handleErr);
}
function aktivirajLokacijo(id) {
  if (!smeNastavitve()) return;
  S.db.doc('lokacije/' + id).update({ aktivna: true }).then(function () { toast('Lokacija je aktivirana.'); render(); }, handleErr);
}
function preimenujLokacijo(id) {
  if (!smeNastavitve()) return;
  var l = najdi(S.lokacije, id);
  if (!l) return;
  var ime = window.prompt('Novo ime lokacije', l.ime);
  if (ime === null) return;
  ime = String(ime).trim();
  if (!ime) return toast('Ime ne sme biti prazno.');
  S.db.doc('lokacije/' + id).update({ ime: ime }).then(function () { toast('Ime je spremenjeno.'); render(); }, handleErr);
}
function dodajZdravilo() {
  var sifra = $('#z-sifra').value.trim(), ime = $('#z-ime').value.trim();
  if (!sifra || !ime) return toast('Vpiši šifro in ime.');
  if (S.zdravila.some(function (z) { return z.sifra === sifra; })) return toast('Zdravilo s to šifro že obstaja.');
  S.db.doc('zdravila/z_' + slug(sifra)).set({
    sifra: sifra, ime: ime, enota: $('#z-enota').value.trim(), kategorija: $('#z-kat').value.trim(),
    dobavitelj_id: $('#z-dob').value || null, aktiven: true, created_at: new Date().toISOString()
  }).then(function () { toast('Zdravilo je dodano.'); render(); }, handleErr);
}
function dodajDobavitelja() {
  var ime = $('#d-ime').value.trim();
  if (!ime) return toast('Vpiši ime dobavitelja.');
  S.db.doc('dobavitelji/d_' + Date.now()).set({
    ime: ime, email: $('#d-mail').value.trim(), dobavni_dni: Number($('#d-dni').value) || 7, created_at: new Date().toISOString()
  }).then(function () { toast('Dobavitelj je dodan.'); render(); }, handleErr);
}
function shraniNormativ() {
  var lok = $('#n-lok').value, zdr = $('#n-zdr').value, min = Number($('#n-min').value);
  if (!lok || !zdr) return toast('Izberi lokacijo in zdravilo.');
  if (!isFinite(min) || min < 0) return toast('Vpiši minimum (0 ali več).');
  S.db.doc('normativ/n_' + lok + '_' + zdr).set({ lokacija_id: lok, zdravilo_id: zdr, min_kolicina: Math.floor(min), updated_at: new Date().toISOString() })
    .then(function () { toast('Normativ je shranjen.'); render(); }, handleErr);
}

document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-act]'); if (!el) return;
  var a = el.dataset.act, id = el.dataset.id;
  if (a === 'view') { e.preventDefault(); S.view = el.dataset.v; render(); window.scrollTo(0, 0); return; }
  if (a === 'skok') { e.preventDefault(); var sec = document.getElementById('sec-' + el.dataset.sec); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
  if (a === 'sel') return; // obravnava 'change'
  if (a === 'filter-lok') { S.filterLok = el.dataset.v || ''; render(); return; }
  if (a === 'naroci') {
    if (!smeUrejat()) return;
    var v = vrsticeZaNarocilo().filter(function (x) { return x.op.id === id; })[0];
    if (v) ustvariNarocila([v]);
    return;
  }
  if (a === 'naroci-izbrano') {
    if (!smeUrejat()) return;
    var izb = vrsticeZaNarocilo().filter(function (x) { return S.izbira[x.op.id]; });
    if (!izb.length) return toast('Izberi vsaj eno vrstico.');
    ustvariNarocila(izb);
    return;
  }
  if (a === 'ni-potrebno') {
    if (!smeUrejat()) return;
    var rz = window.prompt('Razlog, da zdravilo ni potrebno naročiti:', '');
    if (rz === null) return;
    var zdaj = new Date().toISOString();
    S.db.doc('opozorila/' + id).update({ status: 'zaprto', updated_at: zdaj, closed_at: zdaj, closed_by: S.user.uid, razlog_zaprtja: rz.trim() || 'ni potrebno' })
      .then(function () { toast('Opozorilo je zaprto.'); render(); }, handleErr);
    return;
  }
  if (a === 'videl') {
    var z2 = new Date().toISOString();
    S.db.doc('opozorila/' + id).update({ status: 'videl', updated_at: z2, closed_at: z2, closed_by: S.user.uid })
      .then(function () { render(); }, handleErr);
    return;
  }
  if (a === 'oddaj') { if (smeUrejat()) spremeniNarocilo(id, { status: 'oddano', oddano_at: new Date().toISOString(), oddano_by: S.user.uid }); return; }
  if (a === 'prejeto') { if (smeUrejat()) spremeniNarocilo(id, { status: 'prejeto', prejeto_at: new Date().toISOString() }, true); return; }
  if (a === 'preklic') { if (smeUrejat() && window.confirm('Prekliči to naročilo?')) spremeniNarocilo(id, { status: 'preklicano' }, true); return; }
  if (a === 'shrani-spremembo') { if (smeSpreminjat()) shraniSpremembo(); return; }
  if (a === 'uvoz-vozil') { if (smeNastavitve()) uvozVozil(); return; }
  if (a === 'uvoz-zdravil') { if (smeNastavitve()) uvozZdravil(); return; }
  if (a === 'testni-podatki') { if (smeNastavitve()) testniPodatki(); return; }
  if (a === 'dodaj-lokacijo') { if (smeNastavitve()) dodajLokacijo(); return; }
  if (a === 'deaktiviraj-lokacijo') { if (smeNastavitve()) deaktivirajLokacijo(id); return; }
  if (a === 'aktiviraj-lokacijo') { if (smeNastavitve()) aktivirajLokacijo(id); return; }
  if (a === 'preimenuj-lokacijo') { if (smeNastavitve()) preimenujLokacijo(id); return; }
  if (a === 'dodaj-zdravilo') { if (smeNastavitve()) dodajZdravilo(); return; }
  if (a === 'dodaj-dobavitelja') { if (smeNastavitve()) dodajDobavitelja(); return; }
  if (a === 'shrani-normativ') { if (smeNastavitve()) shraniNormativ(); return; }
});

document.addEventListener('change', function (e) {
  var t = e.target; if (!t || !t.dataset) return;
  var a = t.dataset.act;
  if (a === 'sel') {
    if (t.checked) S.izbira[t.dataset.id] = true; else delete S.izbira[t.dataset.id];
    render();
    return;
  }
  if (a === 'sp') {
    S.sp[t.dataset.k] = t.value;
    if (t.dataset.k === 'lokacija_id' || t.dataset.k === 'zdravilo_id' || t.dataset.k === 'tip') {
      if (t.dataset.k !== 'tip') S.sp.sarza_id = '';
      render();
    }
  }
});
document.addEventListener('input', function (e) {
  var t = e.target; if (!t || !t.dataset || t.dataset.act !== 'sp') return;
  if (t.tagName === 'SELECT') return;
  S.sp[t.dataset.k] = t.value;
});

document.addEventListener('submit', function (e) {
  if (e.target.id !== 'loginform') return;
  e.preventDefault();
  var email = $('#l-email').value.trim(), pass = $('#l-pass').value;
  var err = $('#l-err'); err.textContent = '';
  if (!email || !pass) { err.textContent = 'Vpiši e-pošto in geslo.'; return; }
  var btn = $('#l-btn'); btn.disabled = true;
  S.auth.signIn(email, pass).catch(function (x) {
    btn.disabled = false; err.textContent = authMsg(x);
  });
});
function authMsg(e) {
  var c = e && e.code;
  if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found') return 'Napačna e-pošta ali geslo.';
  if (c === 'auth/too-many-requests') return 'Preveč poskusov. Počakaj malo in poskusi znova.';
  if (c === 'auth/network-request-failed') return 'Ni povezave z internetom.';
  return 'Prijava ni uspela: ' + ((e && e.message) || 'neznana napaka');
}

$('#logout').addEventListener('click', function () {
  S.auth.signOut().catch(function () { });
});
window.addEventListener('online', updateStatus);
window.addEventListener('offline', updateStatus);

/* ---------- Zagon ---------- */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  var go = function () {
    navigator.serviceWorker.register('sw.js').then(function () {
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      if (reg.active) reg.active.postMessage('obnovi');
    }).catch(function () { });
  };
  if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
}
function init() {
  window.__zalogaStart = true;
  registerSW();
  if (!configured()) {
    fatal('Aplikacija še ni povezana z bazo', 'Odpri datoteko <b>config.js</b> in vanjo prilepi nastavitve Firebase (glej README.md).');
    return;
  }
  // Varnostna ura: če se aplikacija v 15 s ne zažene, pokaži sporočilo z gumbom za ponovni poskus.
  var ura = setTimeout(function () {
    var el = $('#app');
    if (el && el.textContent.indexOf('Nalagam') >= 0) {
      fatal('Ni povezave', 'Aplikacija se ni mogla povezati z bazo. Preveri internetno povezavo in <button type="button" class="btn small primary" onclick="location.reload()">poskusi znova</button>.');
    }
  }, 15000);
  import('./store.js').then(function (m) {
    var st = m.connect(firebaseConfig); S.db = st.db; S.auth = st.auth;
    st.auth.onChange(function (user) {
      clearTimeout(ura);
      if (user) { if (S.user && S.user.uid === user.uid) return; startSession(user); }
      else showLogin();
    });
  }).catch(function () {
    clearTimeout(ura);
    fatal('Ni povezave', 'Aplikacije ni bilo mogoče naložiti. Če jo odpiraš prvič, potrebuješ internet.');
  });
}
init();
