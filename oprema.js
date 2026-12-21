// ======================================================================
//  OPREMA, ZDRAVILA IN PRIPOMOČKI PO PRAVILNIKU O SLUŽBI NMP
//
//  Vir: Pravilnik o službi nujne medicinske pomoči in prevozih pacientov
//  (Uradni list RS, št. 666/2026): Priloga 4 (seznami zdravil, opreme in
//  pripomočkov), Priloga 6 (standardna opremljenost vozil), točka 2.3
//  (IT in radijska oprema). Količine so MINIMALNE; izvajalec lahko vsebino
//  razširi. Stolpec reševalni motor (MoE RM) je izpuščen.
//
//  VRSTE VOZIL (stolpci v seznamih spodaj):
//    nrv = nujno reševalno vozilo (privzeto za vsa vozila)
//    vuz = vozilo urgentnega zdravnika
//    vdz = vozilo dežurnega zdravnika
//    rv  = nenujno reševalno vozilo
//
//  KATERO VOZILO JE KATERE VRSTE: vpiši v VOZILA_PROFIL spodaj
//  (po oznaki vozila). Vozilo brez vnosa ima seznam za NRV.
//  Posamezne izjeme za eno vozilo vpišeš v IZJEME.
//
//  UREJANJE SEZNAMA: vsaka vrstica je ['skupina', 'id', 'Naziv', NRV, VUZ, VDZ, RV].
//  Količina: '1', '2' ...; 'V' = zadostna količina; '(1)' = lahko v prostorih
//  zavoda; '' (prazno) = te vrste vozilo tega NE potrebuje.
//  Pri zdravilih je vrstica ['skupina', 'id', 'Učinkovina', 'oblika', NRV, VUZ, VDZ, RV]
//  s količinami v mg / ml / i.e.
//
//  NARKOTIKI: pravilnik ne določa, katera zdravila so narkotiki. V skupino
//  »narkotiki« (štetje + številka serije) sem uvrstil opioide, benzodiazepine
//  in esketamin. Če imate drugačen režim, spremeni prvi stolpec vrstice.
// ======================================================================
const NAZIVI = {
  vozilo: 'Vozilo (tehnično)', kabina: 'Kabina, radio in IT', vgrajena: 'Vgrajena oprema vozila',
  nosila: 'Nosila in transport', kisik: 'Kisik', dihala: 'Dihala in dihalna pot',
  defi: 'Monitor/defibrilator (LIFEPAK 15)', diagnostika: 'Diagnostika in merjenje',
  infuzije: 'Infuzije in intravenska pot', raztopine: 'Infuzijske raztopine',
  imob: 'Imobilizacija', rane: 'Oskrba ran in poškodb', torbe: 'Torbe in nahrbtniki',
  posebno: 'Posebni kompleti', zascita: 'Zaščita'
};
const NAZIVI_Z = {
  narkotiki: 'Narkotiki in psihotropne snovi', zdravila: 'Zdravila (injekcije in raztopine)',
  oralna: 'Tablete, supozitoriji, pršila in inhalacije'
};
const VRSTE = ['nrv', 'vuz', 'vdz', 'rv'];

const OPREMA = [
  ["posebno", "torakoc", "Atravmatska igla za torakocentezo", "1", "1", "", ""],
  ["defi", "aed", "Avtomatski zunanji defibrilator (AED)", "", "", "", "1"],
  ["zascita", "balisticna", "Balistična zaščitna oprema", "(1)", "(1)", "", ""],
  ["diagnostika", "termometer", "Digitalni ušesni termometer", "1", "1", "1", "1"],
  ["kabina", "dokpravilnik", "Dokumentacija v skladu z aktualnim Pravilnikom o službi NMP", "1", "1", "1", "1"],
  ["rane", "folija", "Dvostranska metalizirana folija", "2", "2", "2", "2"],
  ["dihala", "aspirator", "Električni aspirator z aspiracijskimi cevkami", "1", "1", "1", ""],
  ["diagnostika", "fonendoskop", "Fonendoskop", "1", "1", "1", ""],
  ["diagnostika", "glukometer", "Glukometer", "1", "1", "1", "1"],
  ["rane", "grelnaodeja", "Grelna odeja za enkratno uporabo", "2", "2", "", ""],
  ["rane", "hladilna", "Hladilna obloga", "4", "4", "", ""],
  ["posebno", "vodilni", "Kompleti za vodilne funkcije v primeru množičnih nesreč", "1", "1", "", ""],
  ["posebno", "magnet", "Magnet za ICD/PM", "", "1", "", ""],
  ["infuzije", "manseta", "Manšeta za forsirano infundiranje raztopin", "2", "1", "", ""],
  ["defi", "stisi", "Mehanska naprava za izvajanje stisov prsnega koša", "", "1", "", ""],
  ["defi", "defi", "Monitor/defibrilator s sodobnimi moduli", "1", "1", "1", ""],
  ["torbe", "nahrbtnik", "Nahrbtnik z naborom opreme, pripomočkov in materiala za oskrbo/oživljanje", "1", "1", "1", "1"],
  ["dihala", "inhalmaska", "Nastavek z masko za inhalacijsko aplikacijo zdravil odraslim in otrokom", "2", "2", "2", ""],
  ["rane", "obvezilni", "Obvezilni in sanitetni material, hemostatični povoj/blazinica", "večja", "večja", "večja", "večja"],
  ["rane", "opeklinska", "Opeklinska odeja in opeklinske obloge različnih dimenzij", "1", "1", "", ""],
  ["zascita", "ozo", "Osebna zaščitna oprema (podaljšane nitrilne rokavice, maske za obraz tip IIR in FFP2/3, vizir/očala, plašč/kombinezon)", "2", "2", "2", "2"],
  ["diagnostika", "otoskop", "Otoskop z nastavki različnih velikosti", "", "", "1", ""],
  ["posebno", "barvnitrak", "Pediatrični barvni trak", "1", "1", "", ""],
  ["infuzije", "perfuzor", "Perfuzor z brizgo in sistemom", "1", "1", "", ""],
  ["diagnostika", "ultrazvok", "Prenosni ultrazvok", "", "1", "1", ""],
  ["dihala", "ventilator", "Prenosni ventilator (z možnostjo neinvazivne ventilacije - NIV) in maske za NIV", "1", "", "", ""],
  ["dihala", "videolar", "Prenosni videolaringoskop", "", "1", "", ""],
  ["posebno", "skarje", "Pripomoček z rezilom za hitro rezanje oblačil ali taktične škarje", "1", "1", "", ""],
  ["posebno", "intranazalno", "Pripomoček za intranazalno aplikacijo zdravil", "2", "2", "", ""],
  ["nosila", "transportotrok", "Pripomoček za transport otrok", "1", "", "", ""],
  ["rane", "cat", "Pripomoček za zaustavljanje krvavitev (kot CAT)", "2", "2", "2", "2"],
  ["infuzije", "aplikacija", "Pripomočki za aplikacijo zdravil intravensko, intramuskularno in subkutano", "večja", "večja", "večja", "večja"],
  ["infuzije", "iopot", "Pripomočki za vzpostavitev intraosalne poti za vse starostne skupine pacientov", "1", "1", "", ""],
  ["infuzije", "kanile", "Pripomočki za vzpostavitev intravenske poti (IVK 14 G – 24 G)", "večja", "večja", "večja", "večja"],
  ["diagnostika", "oksimeter", "Pulzni oksimeter", "", "", "", "1"],
  ["dihala", "rocniasp", "Ročni aspirator z aspiracijskimi cevkami", "", "", "", "1"],
  ["diagnostika", "tlak", "Ročni merilec krvnega tlaka z manšetami različnih obsegov", "1", "1", "1", "1"],
  ["infuzije", "hipo", "Set za hipodermoklizo", "", "1", "1", ""],
  ["posebno", "ngsonda", "Set za nazogastrično sondo", "(1)", "(1)", "1", ""],
  ["posebno", "nosnatamp", "Set za nosno tamponado", "2", "2", "2", ""],
  ["infuzije", "valvula", "Set za podkožno vensko valvulo", "", "", "1", ""],
  ["posebno", "porod", "Set za porod", "1", "1", "", ""],
  ["posebno", "novorojencek", "Set za oskrbo novorojenčka", "1", "1", "", ""],
  ["posebno", "urinski", "Set za urinsko kateterizacijo", "(1)", "(1)", "1", ""],
  ["kisik", "torbakisik", "Torba s prenosnim kisikom in pripomočki za aplikacijo kisika (lahko v sklopu zap. št. 18.)", "1", "1", "1", ""],
  ["torbe", "torbaotroci", "Torba z opremo in pripomočki za zdravstveno oskrbo otrok (lahko v sklopu zap. št. 18.)", "1", "1", "", ""],
  ["imob", "pas", "Enodelni pas s kovinsko zaponko", "5", "", "", "5"],
  ["imob", "vakuumopornice", "Komplet vakuumskih opornic", "1", "", "", "1"],
  ["imob", "aluopornica", "Oblazinjena aluminijasta opornica (tanko jedro iz aluminija, obdano z mehko peno)", "3", "3", "3", "3"],
  ["imob", "medenica", "Pas za imobilizacijo medenice na vzmet za odrasle in otroke (priporočena velikost L in S)", "2", "2", "", ""],
  ["imob", "dojencki", "Pripomoček za imobilizacijo dojenčkov", "1", "", "", ""],
  ["imob", "malootroci", "Pripomoček za imobilizacijo malih otrok", "1", "", "", ""],
  ["imob", "sedeci", "Pripomoček za imobilizacijo sedečega poškodovanca", "1", "", "", ""],
  ["imob", "ruta", "Trikotna ruta in ostali material za enkratno uporabo", "večja", "večja", "večja", "večja"],
  ["imob", "opora", "Univerzalna opora za glavo", "1", "", "", "1"],
  ["imob", "vratnaodrasli", "Univerzalna vratna opornica za odrasle", "2", "1", "", "2"],
  ["imob", "vratnaotroci", "Univerzalna vratna opornica za otroke", "1", "1", "", "1"],
  ["imob", "zajemalna", "Zajemalna nosila", "1", "", "", "1"],
  ["raztopine", "nacl10", "0,9 % NaCl 10 ali 20 ml", "4", "2", "2", ""],
  ["raztopine", "nacl100", "0,9 % NaCl 100 ml", "2", "1", "1", "1"],
  ["raztopine", "nacl500", "0,9 % NaCl 500 ml", "2", "1", "1", "1"],
  ["raztopine", "glukoza10", "10 % glukoza 500 ml (500 ml ali manj)", "1", "1", "1", ""],
  ["raztopine", "glukoza5", "5 % glukoza 100 ml", "1", "1", "1", ""],
  ["raztopine", "kristaloid", "balansiran kristaloid 500 ml", "2", "2", "", ""],
  ["raztopine", "ringer", "Ringer raztopina 500 ml", "2", "1", "", ""],
  ["vozilo", "olje", "Nivo olja", "1", "1", "1", "1"],
  ["vozilo", "adblue", "AdBlue", "1", "1", "1", "1"],
  ["vozilo", "brisalci", "Tekočina za brisalce", "1", "1", "1", "1"],
  ["vozilo", "gume", "Gume", "1", "1", "1", "1"],
  ["vozilo", "luci", "Luči in modre luči", "1", "1", "1", "1"],
  ["vozilo", "sirena", "Sirena", "1", "1", "1", "1"],
  ["vozilo", "cistoca", "Čistoča in razkuževanje", "1", "1", "1", "1"],
  ["kabina", "dmr", "Mobilna radijska postaja DMR (vgrajena, antena)", "1", "1", "1", "1"],
  ["kabina", "nosilecradio", "Nosilec za ročno radijsko postajo", "1", "1", "1", "1"],
  ["kabina", "gps", "GPS oddajnik vozila", "1", "1", "1", "1"],
  ["kabina", "tablica", "Tablični računalnik s programom za prikaz podatkov", "1", "1", "1", "1"],
  ["kabina", "navi", "Navigacijska naprava", "1", "1", "1", "1"],
  ["kabina", "tiskalnik", "Tiskalnik (opcijsko)", "1", "1", "1", "1"],
  ["kabina", "rocnaradio", "Ročna radijska postaja DMR (vsak član ekipe)", "1", "1", "1", "1"],
  ["kabina", "telefon", "Mobilni telefon IP68 (2 kosa, različna operaterja)", "1", "1", "1", "1"],
  ["kabina", "kljuci", "Ključi", "1", "1", "1", "1"],
  ["kabina", "dokumenti", "Dokumenti vozila", "1", "1", "1", "1"],
  ["kabina", "kartica", "Kartica za gorivo", "1", "1", "1", "1"],
  ["vgrajena", "kamera", "Kamera za nadzor bolniškega prostora", "1", "", "", ""],
  ["vgrajena", "grelec", "Grelec infuzijskih raztopin", "1", "1", "", "1"],
  ["vgrajena", "hladilnik", "Hladilnik infuzijskih raztopin", "1", "1", "", "1"],
  ["vgrajena", "ostri", "Zabojnik za ostre predmete", "1", "", "", ""],
  ["vgrajena", "celade", "Čelada za tehnično reševanje z vizirjem in naglavno lučko", "2", "2", "2", "2"],
  ["nosila", "postelja", "Nosila s tremi prečnimi in čezramenskimi pasovi", "1", "", "", "1"],
  ["nosila", "stol", "Kardiološki stol", "1", "", "", "1"],
  ["nosila", "stojalo", "Stojalo za infuzije na nosilih", "1", "", "", ""],
  ["kisik", "jeklenke", "Kisikovi jeklenki po 10 l z reducirnim ventilom", "2", "", "", "2"],
  ["kisik", "kmaskaodr", "Kisikova maska z rezervoarjem – odrasli", "1", "1", "1", ""],
  ["kisik", "kmaskaotr", "Kisikova maska z rezervoarjem – otroci", "1", "1", "1", ""],
  ["kisik", "venturiodr", "Venturi maska z nastavki – odrasli", "1", "1", "1", ""],
  ["kisik", "venturiotr", "Venturi maska z nastavki – otroci", "1", "1", "1", ""],
  ["kisik", "katodr", "Dvorogi nosni kateter – odrasli", "1", "1", "1", ""],
  ["kisik", "katotr", "Dvorogi nosni kateter – otroci", "1", "1", "1", ""],
  ["kisik", "inhodr", "Inhalacijska maska – odrasli", "1", "1", "1", ""],
  ["kisik", "inhotr", "Inhalacijska maska – otroci", "1", "1", "1", ""],
  ["kisik", "trahealna", "Pripomoček za aplikacijo kisika preko trahealne kanile", "1", "1", "1", ""],
  ["dihala", "laringoskop", "Laringoskop z lopaticami za odrasle in otroke", "V", "V", "V", "V"],
  ["dihala", "magill", "Magillove prijemalke različnih velikosti", "V", "V", "V", "V"],
  ["dihala", "ettubusi", "Endotrahealni tubusi različnih velikosti", "V", "V", "V", "V"],
  ["dihala", "vodilatubus", "Vodila za tubus različnih velikosti", "V", "V", "V", "V"],
  ["dihala", "fiksater", "Pripomoček za fiksacijo tubusa", "V", "V", "V", "V"],
  ["dihala", "dihbaloni", "Dihalni baloni različnih velikosti", "V", "V", "V", "V"],
  ["dihala", "obraznemaske", "Obrazne maske različnih velikosti", "V", "V", "V", "V"],
  ["dihala", "bakfilter", "Bakterijski filtri različnih velikosti", "V", "V", "V", "V"],
  ["dihala", "ustnozrelni", "Ustnožrelni tubusi različnih velikosti", "V", "V", "V", "V"],
  ["dihala", "supraglot", "Supraglotični pripomočki različnih velikosti (i-gel)", "V", "V", "V", "V"],
  ["dihala", "lidokainprsilo", "Lidokain pršilo", "V", "V", "V", "V"],
  ["dihala", "skalpel", "Skalpel", "V", "V", "V", "V"],
  ["dihala", "vodilogibko", "Vodilo za tubus z gibljivo konico", "", "1", "", ""],
  ["dihala", "konikotomija", "Set za konikotomijo", "", "1", "", ""],
  ["defi", "elektrode", "Elektrode za defibrilacijo (rok uporabe)", "1", "1", "1", "1"],
  ["defi", "ekg", "EKG-kabli", "1", "1", "1", ""],
  ["defi", "nibp", "Manšete za NIBP: dojenček, mali/velik otrok, odrasli, večji odrasli", "1", "1", "1", ""],
  ["defi", "spo2", "Senzorji SpO2 za vse starostne skupine", "1", "1", "1", ""],
  ["defi", "spco", "Merjenje SpCO (karboksimetrija)", "1", "1", "", ""],
  ["defi", "etco2", "Kapnografija EtCO2: tubusni in nosni senzor", "1", "1", "1", ""],
  ["defi", "ekg12", "12-kanalni EKG", "1", "1", "1", ""],
  ["defi", "kardioverzija", "Sinhrona kardioverzija in zunanja elektrostimulacija", "1", "1", "1", ""],
  ["defi", "temp", "Kontinuirana temperatura (ezofagealna/rektalna sonda)", "1", "1", "", ""],
  ["defi", "codetektor", "Detektor CO na monitorju/defibrilatorju", "1", "1", "1", ""],
  ["zascita", "razkuzilo", "Razkužilo", "1", "1", "1", "1"],
  ["zascita", "vrece", "Vreče za odpadke", "1", "1", "1", "1"]
];

const ZDRAVILA_VRSTICE = [
  ["zdravila", "acetilsalicilnakisli", "Acetilsalicilna kislina", "", "", "500 mg", "", ""],
  ["oralna", "aspirin", "Acetilsalicilna kislina", "tableta", "1000 mg", "1000 mg", "1000 mg", ""],
  ["zdravila", "adenozin", "Adenozin", "", "36 mg", "36 mg", "36 mg", ""],
  ["zdravila", "adrenalin", "Adrenalin", "", "10 mg", "10 mg", "6 mg", "10 mg"],
  ["zdravila", "amiodaron", "Amiodaron", "", "450 mg", "450 mg", "450 mg", "450 mg"],
  ["zdravila", "atropin", "Atropin", "", "3 mg", "3 mg", "3 mg", ""],
  ["oralna", "bisoprololaliparaleltableta", "Bisoprolol ali paralela", "tableta", "", "", "10 mg", ""],
  ["narkotiki", "bromazepamaliparaleltableta", "Bromazepam ali paralela", "tableta", "", "", "15 mg", ""],
  ["zdravila", "butilskopolamin", "Butilskopolamin", "", "", "20 mg", "20 mg", ""],
  ["zdravila", "ceftriaksonaliparale", "Ceftriakson ali paralela", "", "", "2000 mg", "2000 mg", ""],
  ["zdravila", "deksametazon", "Deksametazon", "", "8 mg", "8 mg", "8 mg", ""],
  ["narkotiki", "diazepam", "Diazepam", "", "20 mg", "20 mg", "20 mg", ""],
  ["narkotiki", "diazepamrektiola", "Diazepam", "rektiola", "15 mg", "15 mg", "15 mg", ""],
  ["narkotiki", "diazepamtableta", "Diazepam", "tableta", "", "20 mg", "20 mg", ""],
  ["oralna", "diklofenaksupozitorij", "Diklofenak", "supozitorij", "25 mg", "25 mg", "25 mg", ""],
  ["zdravila", "dobutamin", "Dobutamin", "", "", "250 mg", "", ""],
  ["narkotiki", "esketamin", "Esketamin", "", "200 mg", "400 mg", "", ""],
  ["zdravila", "etomidat", "Etomidat", "", "", "40 mg", "", ""],
  ["zdravila", "fenilefrin", "Fenilefrin", "", "10 mg", "10 mg", "", ""],
  ["oralna", "fenoterolinipratropiinhalacija", "Fenoterol in ipratropijev bromid", "inhalacija", "20 ml", "20 ml", "20 ml", ""],
  ["oralna", "fenoterolinipratropiprsilnik", "Fenoterol in ipratropijev bromid", "pršilnik", "10 ml", "10 ml", "10 ml", ""],
  ["narkotiki", "fentanil", "Fentanil", "", "", "0,3 mg", "0,3 mg", ""],
  ["zdravila", "flumazenil", "Flumazenil", "", "1 mg", "1 mg", "", ""],
  ["zdravila", "furosemid", "Furosemid", "", "40 mg", "40 mg", "40 mg", ""],
  ["oralna", "nitro", "Glicerintrinitrat", "pršilo", "13200 mg", "13200 mg", "13200 mg", ""],
  ["zdravila", "glukagon", "Glukagon", "", "2 mg", "2 mg", "2 mg", "1 mg"],
  ["zdravila", "glukoza", "Glukoza (vsaj 40 %)", "", "60 ml", "60 ml", "60 ml", "60 ml"],
  ["zdravila", "haloperidol", "Haloperidol", "", "10 mg", "10 mg", "10 mg", ""],
  ["zdravila", "heparin", "Heparin", "", "", "25.000 i.e.", "", ""],
  ["zdravila", "hidrokortizon", "Hidrokortizon", "", "200 mg", "200 mg", "200 mg", ""],
  ["zdravila", "humaniinsulinhitrode", "Humani insulin (hitrodelujoči)", "", "", "1000 i.e.", "1000 i.e.", ""],
  ["zdravila", "kalcijevglukonatalip", "Kalcijev glukonat ali paralela", "", "30 ml", "30 ml", "", ""],
  ["oralna", "kaptoprilaliparalelatableta", "Kaptopril ali paralela", "tableta", "25 mg", "25 mg", "25 mg", ""],
  ["zdravila", "ketoprofen", "Ketoprofen", "", "100 mg", "100 mg", "100 mg", ""],
  ["zdravila", "klemastin", "Klemastin", "", "4 mg", "4 mg", "4 mg", ""],
  ["zdravila", "levetiracetam", "Levetiracetam", "", "4500 mg", "4500 mg", "", ""],
  ["zdravila", "lidokain2", "Lidokain 2 %", "", "10 ml", "10 ml", "", ""],
  ["oralna", "loratadinaliparalelatableta", "Loratadin ali paralela", "tableta", "", "20 mg", "20 mg", ""],
  ["narkotiki", "lorazepam", "Lorazepam", "", "", "8 mg", "", ""],
  ["zdravila", "magnezijevsulfat25", "Magnezijev sulfat 25 %", "", "20 ml", "20 ml", "", ""],
  ["zdravila", "metamizol", "Metamizol", "", "2500 mg", "2500 mg", "2500 mg", "2500 mg"],
  ["zdravila", "metilprednizolon", "Metilprednizolon", "", "80 mg", "80 mg", "80 mg", ""],
  ["oralna", "metilprednizolontableta", "Metilprednizolon", "tableta", "", "64 mg", "64 mg", ""],
  ["zdravila", "metoklopramid", "Metoklopramid", "", "10 mg", "10 mg", "10 mg", ""],
  ["oralna", "metoksifluran999inhalator", "Metoksifluran 99,9 %", "inhalator", "3 ml", "3 ml", "", ""],
  ["zdravila", "esmololaliparalela", "Esmolol ali paralela", "", "", "500 mg", "", ""],
  ["narkotiki", "midazolam", "Midazolam", "", "50 mg", "50 mg", "10 mg", "10 mg"],
  ["narkotiki", "morfin", "Morfin", "", "", "20 mg", "20 mg", ""],
  ["zdravila", "naloksan", "Nalokson", "", "2 mg", "2 mg", "2 mg", ""],
  ["zdravila", "noradrenalin", "Noradrenalin", "", "", "20 mg", "", ""],
  ["zdravila", "oksitocin", "Oksitocin", "", "10 i.e.", "10 i.e.", "", ""],
  ["zdravila", "ondansetron", "Ondansetron", "", "4 mg", "4 mg", "4 mg", ""],
  ["zdravila", "pantoprazolaliparale", "Pantoprazol ali paralela", "", "80 mg", "80 mg", "80 mg", ""],
  ["zdravila", "paracetamol", "Paracetamol", "", "1000 mg", "1000 mg", "1000 mg", "1000 mg"],
  ["oralna", "paracetamoltableta", "Paracetamol", "tableta", "1000 mg", "1000 mg", "1000 mg", ""],
  ["oralna", "paracetamolsupozitorij", "Paracetamol", "supozitorij", "1000 mg", "1000 mg", "1000 mg", ""],
  ["narkotiki", "piritramid", "Piritramid", "", "30 mg", "30 mg", "15 mg", ""],
  ["zdravila", "propofol", "Propofol", "", "", "1000 mg", "", ""],
  ["zdravila", "rokuronijevbromid", "Rokuronijev bromid", "", "", "200 mg", "", ""],
  ["oralna", "salbutamol", "Salbutamol", "inhalacija", "20 ml", "20 ml", "20 ml", ""],
  ["oralna", "salbutamolprsilnik", "Salbutamol", "pršilnik", "10 ml", "10 ml", "10 ml", ""],
  ["zdravila", "somatostatinaliparal", "Somatostatin ali paralela", "", "3 mg", "3 mg", "", ""],
  ["zdravila", "suksametonij", "Suksametonij", "", "", "200 mg", "", ""],
  ["zdravila", "tietilperazin", "Tietilperazin", "", "6,5 mg", "6,5 mg", "6,5 mg", "6,5 mg"],
  ["zdravila", "tiopental", "Tiopental", "", "", "1000 mg", "", ""],
  ["zdravila", "tramadol", "Tramadol", "", "100 mg", "100 mg", "100 mg", ""],
  ["zdravila", "traneksaminskakislin", "Traneksaminska kislina", "", "1000 mg", "1000 mg", "", ""],
  ["zdravila", "urapidilaliparalela", "Urapidil ali paralela", "", "", "25 mg", "", ""]
];

// ======================================================================
//  KAJ IMATE V VOZILIH (po seznamih v vozilih 711, 712, 713)
//
//  Pravilnik določa učinkovino in količino; tukaj je zapisano, kateri izdelek
//  imate za to učinkovino. Vrstica: id zdravila: ['Izdelek in jakost', mg (ml, i.e.) v eni ampuli].
//  Aplikacija izračuna najmanjše število ampul po pravilniku, npr. adrenalin
//  10 mg pri 1 mg/ml = 10 ampul. Številka 0 pomeni, da se ampule ne računajo.
//  Zdravila, ki jih tu ni, pokažejo samo količino po pravilniku.
// ======================================================================
//  Zapis: id: { jakost (v eni ampuli/enoti), paralela (blagovna imena), enota (količina v eni enoti), ime (cel naslov, če ga želiš spremeniti) }
//  Naslov v aplikaciji = učinkovina + jakost (npr. »Lorazepam 4 mg«), pod njim pa (paralela) brez krepkega tiska.
const LOKALNO = {
  acetilsalicilnakisli: { jakost: '500 mg', paralela: 'Aspegic', enota: 500 },
  aspirin: { jakost: '500 mg', paralela: 'Aspirin Direct', enota: 500 },
  adenozin: { jakost: '6 mg', paralela: 'Adenocor', enota: 6 },
  adrenalin: { jakost: '1 mg/ml', paralela: 'Suprarenin', enota: 1 },
  amiodaron: { jakost: '150 mg', paralela: 'Amiocordin/Cordarone', enota: 150 },
  atropin: { jakost: '1 mg/ml', paralela: 'Atropin', enota: 1 },
  bromazepamaliparaleltableta: { jakost: '1,5 mg', paralela: 'Lexaurin', enota: 1.5 },
  butilskopolamin: { jakost: '20 mg', paralela: 'Buscopan', enota: 20 },
  deksametazon: { jakost: '4 mg', paralela: 'Dexamethazon', enota: 4 },
  diazepam: { jakost: '10 mg', paralela: 'Apaurin', enota: 10 },
  diazepamrektiola: { jakost: '10 mg', paralela: 'Stesolid', enota: 10 },
  diklofenaksupozitorij: { jakost: '25 mg', paralela: 'Voltaren', enota: 25 },
  esketamin: { jakost: '50 mg', paralela: 'Ketanest/Esketamin', enota: 50 },
  etomidat: { jakost: '20 mg', paralela: 'Etomidat/Hypnomidate', enota: 20 },
  fenoterolinipratropiinhalacija: { jakost: '20 ml', paralela: 'Berodual', enota: 20 },
  fentanil: { jakost: '50 µg/ml', paralela: 'Fentanyl', enota: 0.1 },
  flumazenil: { jakost: '0,5 mg', paralela: 'Anexate', enota: 0.5 },
  furosemid: { jakost: '20 mg', paralela: 'Edemid/Furosemid Hameln', enota: 20 },
  nitro: { jakost: '0,4 mg', paralela: 'Nitrolingual', enota: 0 },
  glukagon: { jakost: '1 mg', paralela: 'Glucagon/GlucaGen HypoKit', enota: 1 },
  glukoza: { ime: 'Glukoza 50 % 20 ml', paralela: 'Glukoza 50 %', enota: 20 },
  haloperidol: { jakost: '5 mg/ml', paralela: 'Haldol', enota: 5 },
  heparin: { jakost: '25.000 i.e./5 ml', paralela: 'Heparin Braun', enota: 0 },
  hidrokortizon: { jakost: '100 mg', paralela: 'Solu-Cortef', enota: 100 },
  kaptoprilaliparalelatableta: { jakost: '25 mg', paralela: 'Kaptopril', enota: 25 },
  ketoprofen: { jakost: '100 mg', paralela: 'Ketonal', enota: 100 },
  klemastin: { jakost: '2 mg', paralela: 'Tavegyl', enota: 2 },
  levetiracetam: { jakost: '500 mg', paralela: 'Keppra', enota: 500 },
  loratadinaliparalelatableta: { jakost: '10 mg', paralela: 'Claritine/Letizen', enota: 10 },
  lorazepam: { jakost: '4 mg', paralela: 'Temesta/Lorazepam', enota: 4 },
  magnezijevsulfat25: { ime: 'Magnezijev sulfat 50 % 10 ml', paralela: 'Magnezijev sulfat 50 %', enota: 20 },
  metamizol: { jakost: '2500 mg', paralela: 'Analgin', enota: 2500 },
  metilprednizolon: { jakost: '40 mg', paralela: 'Solu-Medrol', enota: 40 },
  metoklopramid: { jakost: '10 mg', paralela: 'Reglan', enota: 10 },
  metoksifluran999inhalator: { jakost: '3 ml', paralela: 'Pentrox', enota: 3 },
  midazolam: { jakost: '50 mg', paralela: 'Dormicum', enota: 50 },
  morfin: { jakost: '20 mg', paralela: 'Morfij', enota: 20 },
  naloksan: { jakost: '1,8 mg', paralela: 'Naloxon', enota: 1.8 },
  ondansetron: { jakost: '', paralela: 'Granisteron 1 mg/ml', enota: 0 },
  oksitocin: { jakost: '5 i.e.', paralela: 'Syntocinon', enota: 5 },
  pantoprazolaliparale: { jakost: '40 mg', paralela: 'Nolpaza/Pantoprazol', enota: 40 },
  paracetamol: { jakost: '1000 mg', paralela: 'Paracetamol', enota: 1000 },
  paracetamoltableta: { jakost: '500 mg', paralela: 'Daleron', enota: 500 },
  paracetamolsupozitorij: { jakost: '120 mg', paralela: 'Paracetamol', enota: 120 },
  piritramid: { jakost: '15 mg', paralela: 'Dipidolor/Piritramid', enota: 15 },
  propofol: { jakost: '200 mg', paralela: 'Propoven', enota: 200 },
  rokuronijevbromid: { jakost: '50 mg', paralela: 'Esmeron', enota: 50 },
  salbutamol: { jakost: '20 ml', paralela: 'Ventolin', enota: 20 },
  suksametonij: { jakost: '100 mg', paralela: 'Lystenon', enota: 100 },
  tietilperazin: { jakost: '6,5 mg', paralela: 'Torecan', enota: 6.5 },
  tramadol: { jakost: '100 mg', paralela: 'Tadol/Tramal', enota: 100 },
  traneksaminskakislin: { jakost: '500 mg', paralela: 'Ugurol', enota: 500 },
  urapidilaliparalela: { jakost: '25 mg', paralela: 'Ebrantyl', enota: 25 },
  bisoprololaliparaleltableta: { jakost: '10 mg', paralela: 'Concor COR/Byol/Borez', enota: 10 },
  ceftriaksonaliparale: { jakost: '2 g', paralela: 'Ceftriakson Lek/Ceftriaxone Pliva', enota: 2000 },
  diazepamtableta: { jakost: '10 mg', paralela: 'Apaurin', enota: 10 },
  dobutamin: { jakost: '250 mg', paralela: 'Dobutamin Hameln', enota: 250 },
  fenilefrin: { jakost: '10 mg', paralela: 'Phenylephrine Injection BP', enota: 10 },
  fenoterolinipratropiprsilnik: { jakost: '', paralela: 'Berodual N', enota: 0 },
  humaniinsulinhitrode: { jakost: '1000 i.e.', paralela: 'Actrapid', enota: 1000 },
  ibuprofen: { jakost: '400 mg', paralela: 'Ibubel/Ibuprofen Belupo/Brufen', enota: 400 },
  kalcijevglukonatalip: { jakost: '1 g/10 ml', paralela: 'Kalcijev glukonat B. Braun/S.A.L.F.', enota: 10 },
  lidokain2: { ime: 'Lidokain 2 % (10 ml)', paralela: 'Lidocaino Normon/Lidokain B. Braun', enota: 10 },
  metilprednizolontableta: { jakost: '16 mg', paralela: 'Medrol', enota: 16 },
  noradrenalin: { jakost: '20 mg/10 ml', paralela: 'Noradrenalin Kabi', enota: 20 },
  salbutamolprsilnik: { jakost: '100 µg', paralela: 'Ventolin', enota: 0 },
  somatostatinaliparal: { jakost: '3 mg', paralela: 'Somatostatina Normon', enota: 3 },
  tiopental: { jakost: '1 g', paralela: 'Thiopental VUAB/Inresa', enota: 1000 },
  esmololaliparalela: { jakost: '100 mg', paralela: 'Esmocard/Brevibloc', enota: 100 }
};
const stevilo = (q) => parseFloat(String(q).replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
// Merska enota iz količine (npr. '10 mg' -> 'mg', '25.000 i.e.' -> 'i.e.').
const merskaQ = (q) => String(q || '').replace(/[\d.,\s]+/g, ' ').trim();

// Naslov zdravila (učinkovina + jakost) in paralela (blagovna imena) za prikaz v obrazcu.
function nazivInParalela(osnovni, q, form, lk) {
  const jedro = (lk && lk.ime) || (osnovni.replace(/ ali paralela$/, '') + ' ' + (lk && lk.jakost ? lk.jakost : q));
  return { naziv: jedro + (form ? ' (' + form + ')' : ''), podnaslov: lk && lk.paralela ? '(' + lk.paralela + ')' : '' };
}

const kos = (q) => q === 'V' ? ' (zadostna količina)' : q === '(1)' ? ' (1; lahko v zavodu)' : q === '1' ? '' : ' (' + q + ' kos)';

function sestavi(vrsta) {
  const i = VRSTE.indexOf(vrsta);
  const skupine = Object.keys(NAZIVI).map(function (g) {
    return { id: g, naziv: NAZIVI[g], postavke: OPREMA.filter(function (r) { return r[0] === g && r[3 + i]; }).map(function (r) { return [r[1], r[2] + kos(r[3 + i])]; }) };
  }).filter(function (g) { return g.postavke.length; });
  const zdravila = Object.keys(NAZIVI_Z).map(function (g) {
    const o = { id: g, naziv: NAZIVI_Z[g], postavke: ZDRAVILA_VRSTICE.filter(function (r) { return r[0] === g && r[4 + i]; }).map(function (r) {
      const lk = LOKALNO[r[1]], q = r[4 + i], n = lk && lk.enota ? Math.ceil(stevilo(q) / lk.enota - 1e-9) : 0;
      const opis = nazivInParalela(r[2], q, r[3], lk);
      const p = [r[1], opis.naziv];
      p.push({ kolicina: true, najmanj: Math.max(1, n), podnaslov: opis.podnaslov, enota: lk && lk.enota ? lk.enota : 0, merska: merskaQ(q), jakost: (lk && (lk.jakost || lk.ime)) || '', ucinkovina: r[2].replace(/ ali paralela$/, '') });
      return p;
    }) };
    if (g === 'narkotiki') o.narkotik = true;
    return o;
  }).filter(function (g) { return g.postavke.length; });
  return { skupine: skupine, zdravila: zdravila };
}

const NRV = sestavi('nrv');
export const SKUPINE = NRV.skupine;
export const ZDRAVILA = NRV.zdravila;

// Naziv, paralela in podatki o enoti po id zdravila (za seznam ambulante in dodana zdravila).
export const MED_OPIS = {};
function opisZdravila(osnovni, q, form, lk) {
  const o = nazivInParalela(osnovni, q, form, lk);
  return { naziv: o.naziv, podnaslov: o.podnaslov, enota: lk && lk.enota ? lk.enota : 0, merska: merskaQ(q || (lk && lk.jakost) || ''), jakost: (lk && (lk.jakost || lk.ime)) || '', ucinkovina: String(osnovni || '').replace(/ ali paralela$/, '') };
}
ZDRAVILA_VRSTICE.forEach(function (r) {
  if (MED_OPIS[r[1]] || !LOKALNO[r[1]]) return;
  const q = r[4] || r[5] || r[6] || r[7] || '';
  MED_OPIS[r[1]] = opisZdravila(r[2], q, r[3], LOKALNO[r[1]]);
});

// Možnosti izmene
export const IZMENE = ['Dnevna', 'Nočna', '24 h'];

export const NAZIVI_SKUPIN = Object.assign({}, NAZIVI, NAZIVI_Z, {
  posebnovuz: 'Posebna oprema VUZ', posebnovdz: 'Posebna oprema VDZ', posebnorv: 'Posebna oprema RV',
  zdravilavuz: 'Dodatna zdravila VUZ', zdravilavdz: 'Dodatna zdravila VDZ', zdravilarv: 'Dodatna zdravila RV'
});

// Kaj se razlikuje od seznama za NRV (to uporablja aplikacija).
// Oprema in zdravila, ki jih NRV nima, se pokažejo v skupinah »Posebna oprema ...« in »Dodatna zdravila ...«.
export function razlika(vrsta) {
  const T = sestavi(vrsta), brez = [], dodaj = {}, dodajZdravila = {};
  const primerjaj = function (osn, nov, sep, cilj, kam) {
    const O = {}, N = {};
    const zapis = function (x) { return JSON.stringify(x.slice(1)); };
    osn.forEach(function (g) { g.postavke.forEach(function (x) { O[g.id + sep + x[0]] = zapis(x); }); });
    nov.forEach(function (g) { g.postavke.forEach(function (x) { N[g.id + sep + x[0]] = zapis(x); }); });
    Object.keys(O).forEach(function (k) { if (N[k] !== O[k]) brez.push(k); });
    nov.forEach(function (g) {
      g.postavke.forEach(function (x) {
        const k = g.id + sep + x[0];
        if (O[k] === zapis(x)) return;
        const id = O[k] ? g.id : kam(g);
        (cilj[id] = cilj[id] || []).push(O[k] ? [x[0] + vrsta, x[1]].concat(x.slice(2)) : x);
      });
    });
  };
  primerjaj(NRV.skupine, T.skupine, '.', dodaj, function () { return 'posebno' + vrsta; });
  primerjaj(NRV.zdravila, T.zdravila, '_', dodajZdravila, function (g) { return g.id === 'narkotiki' ? g.id : 'zdravila' + vrsta; });
  return { brez: brez, dodaj: dodaj, dodajZdravila: dodajZdravila };
}

// Oznaka vozila se ujema s ključem: povsem enaka, ali pa ključ (številka) nastopa v oznaki, npr. '712' ujame tudi 'NM-712'.
const ujema = (k, oznaka) => String(oznaka) === k || (/^[0-9]+$/.test(k) && new RegExp('(^|[^0-9])' + k + '([^0-9]|$)').test(String(oznaka)));
const najdi = (obj, oznaka) => Object.keys(obj).find(function (k) { return ujema(k, oznaka); });

// ======================================================================
//  VRSTA VOZILA ZA VSAKO VOZILO (po OZNAKI, kot je v aplikaciji)
//  Vrednosti: 'nrv' (privzeto), 'vuz', 'vdz', 'rv'
//  PRIMER (odstrani // pred vrstico):
//  'NM-12': 'rv',
// ======================================================================
export const VOZILA_PROFIL = {
  '711': 'nrv', '712': 'nrv', '713': 'nrv', '714': 'nrv',
  '710': 'vuz', '719': 'vuz'
};

// ======================================================================
//  IZJEME ZA POSAMEZNO VOZILO (neobvezno), povrh vrste vozila
//    brez:           'imob' (cela skupina), 'nosila.stol' (postavka), 'zdravila_atropin' (zdravilo)
//    dodaj:          { dihala: [['weinmann', 'Weinmann Standard']] }
//    dodajZdravila:  { zdravila: [['ketamin', 'Ketamin']] }
//  PRIMER (odstrani // pred vrsticami):
//  'NM-12': { brez: ['zdravila_atropin'], dodaj: { dihala: [['weinmann', 'Weinmann Standard']] } },
// ======================================================================
export const IZJEME = {
};

export const RAZLIKE = {};   // zastarelo, aplikacija uporablja razlikaZa()
export function razlikaZa(oznaka) {
  const kp = najdi(VOZILA_PROFIL, oznaka), kj = najdi(IZJEME, oznaka);
  if (kp === undefined && kj === undefined) return null;
  const p = kp !== undefined ? VOZILA_PROFIL[kp] : 'nrv', j = kj !== undefined ? IZJEME[kj] : {};
  const r = p !== 'nrv' ? razlika(p) : { brez: [], dodaj: {}, dodajZdravila: {} };
  r.brez = r.brez.concat(j.brez || []);
  ['dodaj', 'dodajZdravila'].forEach(function (k) {
    Object.keys(j[k] || {}).forEach(function (g) { r[k][g] = (r[k][g] || []).concat(j[k][g]); });
  });
  return r;
}

// ======================================================================
//  AMBULANTA
//
//  Seznam za predajo ambulante (vrsta »Ambulanta« pri dodajanju).
//  Enaka pravila kot zgoraj: ['id', 'Naziv'], id brez presledkov in šumnikov.
//  Narkotiki imajo količino in serijo, zdravila in tablete rok uporabe.
//  Razlike med ambulantami vpišeš v RAZLIKE po oznaki ambulante.
// ======================================================================
export const AMBULANTA = {
  skupine: [
    // Ta skupina se v predaji ambulante pokaže SAMO na dneh z opozorilom (glej OPOZORILA spodaj).
    { id: 'vikend', naziv: 'Nujni material pred zaprtjem laboratorija', samoOpozorilo: true, postavke: [
      ['cepiva', 'Cepiva (hladilnik, rok uporabe, količina)'],
      ['crp', 'CRP seti'],
      ['strep', 'Strep testi'],
      ['hitritesti', 'Hitri testi (gripa, COVID-19)'],
      ['epruvetelab', 'Epruvete in material za odvzem krvi'],
      ['tamponi', 'Tamponi za brise in transportni mediji'],
      ['urin', 'Testni trakovi za urin'],
      ['listici', 'Lističi za glukometer'],
      ['posode', 'Posode za kužnine in transportne vrečke']
    ]},
    { id: 'prostor', naziv: 'Prostor in čistoča', postavke: [
      ['ordinacija', 'Čistoča ordinacije'],
      ['povrsine', 'Površine razkužene'],
      ['odpadki', 'Koši in zabojnik za ostre predmete'],
      ['razkuzilo', 'Razkužilo in milo']
    ]},
    { id: 'racunalnik', naziv: 'Računalnik in pisarna', postavke: [
      ['racunalnik', 'Računalnik'],
      ['tiskalnik', 'Tiskalnik'],
      ['bralnik', 'Bralnik kartic'],
      ['telefon', 'Telefon'],
      ['kljuci', 'Ključi in dokumenti']
    ]},
    { id: 'hladilnik', naziv: 'Hladilnik', postavke: [
      ['delovanje', 'Hladilnik deluje'],
      ['temp', 'Temperatura 2–8 °C'],
      ['cistoca', 'Čistoča hladilnika']
    ]},
    { id: 'odvzem', naziv: 'Odvzem krvi in laboratorij', postavke: [
      ['epruvete', 'Epruvete'],
      ['igle', 'Igle'],
      ['brizge', 'Brizge'],
      ['podveze', 'Podveze'],
      ['tamponi', 'Tamponi in obliži']
    ]},
    { id: 'infuzije', naziv: 'Infuzijske raztopine in sistemi', postavke: [
      ['raztopine', 'Infuzijske raztopine (rok, količina)'],
      ['sistemi', 'Infuzijski sistemi'],
      ['kanile', 'Kanile']
    ]},
    { id: 'zascita', naziv: 'Zaščita', postavke: [
      ['rokS', 'Rokavice S'],
      ['rokM', 'Rokavice M'],
      ['rokL', 'Rokavice L'],
      ['maske', 'Maske'],
      ['predpasniki', 'Predpasniki']
    ]},
    // Oprema UC po Prilogi 4, točka 7 Pravilnika (UC = urgentni center). Količine prilagodi potrebam.
    { id: 'oprema', naziv: 'Oprema UC po pravilniku', postavke: [
      ['monpostaja', 'Centralna nadzorna monitorska postaja'],
      ['defi', 'Monitor/defibrilator s sodobnimi moduli (samotest OK)'],
      ['vitalni', 'Monitor vitalnih funkcij (EKG, NIBP, invazivni tlak, SpO2)'],
      ['ekg', 'EKG aparat'],
      ['aspirator', 'Električni aspirator'],
      ['stisi', 'Mehanska naprava za stise prsnega koša'],
      ['ventilator', 'Prenosni ventilator s sodobnimi moduli'],
      ['kisiksistem', 'Sistem za dovajanje kisika'],
      ['videolar', 'Videolaringoskop s standardnim naborom lopatic'],
      ['crpalka', 'Infuzijska črpalka'],
      ['perfuzor', 'Perfuzor'],
      ['grelnik', 'Grelnik infuzijskih raztopin (prenosni ali stacionarni)'],
      ['karboksi', 'Pulzni karboksioksimeter (senzorji različnih velikosti)'],
      ['ultrazvok', 'Ultrazvok (prenosni ali na vozičku)'],
      ['luc', 'Pregledna luč (na kolesih)'],
      ['radio', 'Fiksna radijska postaja'],
      ['tlak', 'Merilnik tlaka'],
      ['glukometer', 'Glukometer']
    ]},
    { id: 'diagnostika', naziv: 'Diagnostika (24 ur na dan, vse dni v letu)', postavke: [
      ['lab', 'Klinični laboratorij'],
      ['rtg', 'RTG aparat'],
      ['ct', 'CT aparat (vsaj v sklopu bolnišnice)']
    ]},
    { id: 'vozicki', naziv: 'Vozički in postelje', postavke: [
      ['dnevna', 'Dnevna postelja za opazovalnico'],
      ['kirurski', 'Voziček za kirurško oskrbo'],
      ['lezeci', 'Ležeči voziček za pregled pacienta'],
      ['sedeci', 'Sedeči voziček'],
      ['nega', 'Voziček za nego pacientov'],
      ['material', 'Voziček za pripomočke, material in zdravila'],
      ['reanimacija', 'Voziček za reanimacijsko opremo, pripomočke in material']
    ]}
  ],
  zdravila: [
    { id: 'narkotiki', naziv: 'Narkotiki', narkotik: true, postavke: [
      ['morfin', 'Morfin'],
      ['fentanil', 'Fentanil'],
      ['midazolam', 'Midazolam']
    ]},
    { id: 'zdravila', naziv: 'Zdravila', postavke: [
      ['adrenalin', 'Adrenalin'],
      ['atropin', 'Atropin'],
      ['glukoza', 'Glukoza'],
      ['naloksan', 'Naloksan'],
      ['salbutamol', 'Salbutamol']
    ]},
    { id: 'tablete', naziv: 'Tablete (tabletarij)', postavke: [
      ['aspirin', 'Acetilsalicilna kislina'],
      ['paracetamol', 'Paracetamol'],
      ['ibuprofen', 'Ibuprofen'],
      ['nitro', 'Nitroglicerin']
    ]}
  ]
};

// Naziv in paralela tudi za zdravila, ki so samo na seznamu ambulante (npr. ibuprofen).
AMBULANTA.zdravila.forEach(function (g) {
  g.postavke.forEach(function (p) {
    var lk = LOKALNO[p[0]]; if (!MED_OPIS[p[0]] && lk) MED_OPIS[p[0]] = opisZdravila(p[1], lk.jakost || '', '', lk);
  });
});

// ======================================================================
//  OPOZORILA ZA AMBULANTO: zaloga nujnega materiala pred zaprtjem laboratorija
//
//  Laboratorij ne dela ob sobotah, nedeljah in praznikih. Aplikacija zato
//  v predaji ambulante pokaže opozorilo (in skupino »Nujni material ...«):
//    - na zadnji delovni dan pred zaprtjem laboratorija: običajno petek,
//      če je petek praznik pa četrtek (enako pred prazniki med tednom),
//    - na praznik, ki pade na delovni dan,
//    - na prvi delovni dan po zaprtju: običajno ponedeljek.
//  Prazniki: 1. in 2. 1., 8. 2., velikonočni ponedeljek, 27. 4., 1. in 2. 5.,
//  25. 6., 15. 8., 31. 10., 1. 11., 25. in 26. 12. (preveri po zakonu).
// ======================================================================
export const OPOZORILA = {
  vklopljeno: true,
  material: 'cepiva, CRP seti, Strep testi, hitri testi, epruvete in material za odvzem',
  dodatniNedelovni: [],   // npr. '2027-12-24': dodaten dan, ko laboratorij ne dela
  odstraniPraznik: []     // npr. '2027-01-02': praznik, ki ga ne upoštevaš
};
const PRAZNIKI = ['01-01', '01-02', '02-08', '04-27', '05-01', '05-02', '06-25', '08-15', '10-31', '11-01', '12-25', '12-26'];
function velikonocna(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dan = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mes - 1, dan);
}
const p2 = (n) => (n < 10 ? '0' : '') + n;
const kljuc = (d) => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
const premik = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
function jePraznik(d) {
  const k = kljuc(d);
  if (OPOZORILA.odstraniPraznik.indexOf(k) >= 0) return false;
  if (OPOZORILA.dodatniNedelovni.indexOf(k) >= 0 || PRAZNIKI.indexOf(k.slice(5)) >= 0) return true;
  return kljuc(premik(velikonocna(d.getFullYear()), 1)) === k;
}
const vikend = (d) => d.getDay() === 0 || d.getDay() === 6;
const nedelovni = (d) => vikend(d) || jePraznik(d);
const V_DAN = ['v nedeljo', 'v ponedeljek', 'v torek', 'v sredo', 'v četrtek', 'v petek', 'v soboto'];
export function opozorilo(danes) {
  if (!OPOZORILA.vklopljeno) return null;
  const d = new Date(danes.getFullYear(), danes.getMonth(), danes.getDate());
  if (vikend(d)) return null;
  let n = 1; while (nedelovni(premik(d, n))) n++;
  const odprt = premik(d, n), dni = n - 1;
  const dnevi = dni === 1 ? 'dan' : dni === 2 ? 'dneva' : 'dni';
  const kdaj = V_DAN[odprt.getDay()] + ' ' + odprt.getDate() + '. ' + (odprt.getMonth() + 1) + '.';
  let praznikVZaprtju = jePraznik(d);
  for (let i = 1; i < n; i++) if (!vikend(premik(d, i)) && jePraznik(premik(d, i))) praznikVZaprtju = true;
  if (jePraznik(d)) return { nujno: true, naslov: 'Praznik: laboratorij ne dela', besedilo: 'Laboratorij je spet odprt ' + kdaj + ' Preveri zalogo nujnega materiala: ' + OPOZORILA.material + '.' };
  if (nedelovni(premik(d, 1))) {
    return { nujno: true, naslov: praznikVZaprtju ? (dni >= 3 ? 'Pred podaljšanim vikendom (praznik)' : 'Pred praznikom') : 'Pred vikendom',
      besedilo: 'Laboratorij ne dela ' + dni + ' ' + dnevi + ' (spet odprt ' + kdaj + '). Preveri in dopolni nujni material: ' + OPOZORILA.material + '.' + (nedelovni(premik(d, -1)) ? ' Preveri tudi, kaj je bilo porabljeno med zaprtjem.' : '') };
  }
  if (nedelovni(premik(d, -1))) return { nujno: false, naslov: d.getDay() === 1 ? 'Ponedeljek: preveri zalogo' : 'Prvi delovni dan po zaprtju', besedilo: 'Preveri, kaj je bilo porabljeno med zaprtjem laboratorija, in naroči manjkajoči material: ' + OPOZORILA.material + '.' };
  return null;
}

// ======================================================================
//  KISIK: jeklenke na vozilu in izračun zaloge
//
//  Ob predaji se vpiše tlak (bar) v vsaki jeklenki; aplikacija izračuna
//  zalogo: litri = (tlak - rezerva) x prostornina jeklenke, ure = litri / pretok.
//  PROSTORNINO (litri) vsake jeklenke preveri po napisu na jeklenki.
//  Prenosni respirator je OBVEZEN pri vozilih iz seznama respiratorObvezen
//  (po oznaki), pri ostalih je neobvezen. rezervaBar: tlak, ki ga ne šteješ
//  kot uporabnega (npr. 20). Izračun je teoretična ocena.
// ======================================================================
export const KISIK = {
  pretok: 15,
  rezervaBar: 0,
  respiratorObvezen: ['712', '713', '714', '719'],
  jeklenke: [
    { id: 'stac', naziv: 'Kisik 1', litri: 10 },
    { id: 'stac2', naziv: 'Kisik 2', litri: 10 },
    { id: 'prenosna', naziv: 'Prenosni kisik', litri: 2 },
    { id: 'rezerva', naziv: 'Prenosni respirator', litri: 2, neobvezno: true }
  ]
};
// Povsem drugačne jeklenke za posamezno vozilo (po oznaki), enak zapis kot zgoraj:
//  '715': [ { id: 'stac', naziv: 'Kisik 1', litri: 10 }, ... ],
export const KISIK_VOZILA = {
};
export function jeklenkeZa(oznaka) {
  const k = najdi(KISIK_VOZILA, oznaka);
  if (k !== undefined) return KISIK_VOZILA[k];
  const obv = KISIK.respiratorObvezen.some(function (x) { return ujema(x, oznaka); });
  return KISIK.jeklenke.map(function (j) { return j.id === 'rezerva' ? Object.assign({}, j, { neobvezno: !obv }) : j; });
}
