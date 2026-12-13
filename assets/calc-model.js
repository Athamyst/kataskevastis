/*
  Μοντέλο υπολογισμού kataskevastis.gr
  Κάθε έργο είναι μια λίστα εργασιών (items). Κάθε εργασία έχει:
    ph   ενότητα (π.χ. Δάπεδα), l: περιγραφή, u: μονάδα
    q    συνάρτηση που δίνει την ποσότητα από τα στοιχεία του χρήστη (ctx)
    lab  κωδικός εργασίας στον τιμοκατάλογο (assets/prices.js) και πολλαπλασιαστής
    mats υλικά: [κωδικός υλικού, ποσότητα υλικού ανά μονάδα εργασίας]
    direct [από, έως] ανά μονάδα για κατ' αποκοπή στοιχεία, με ms = μερίδιο υλικών
  Οι τιμές υλικών και εργασιών βρίσκονται ΜΟΝΟ στο assets/prices.js.
*/
(function (root) {
  const sqrt = Math.sqrt, max = Math.max, min = Math.min, round = Math.round, ceil = Math.ceil;

  // ---------- Γεωμετρία: εκτίμηση επιφανειών από τ.μ. και ορόφους ----------
  function geo(c) {
    const A = c.qty, f = max(1, c.floors || 1);
    const apt = c.type === 'apt';
    const F = A / f;                         // κάτοψη
    const P = 4.5 * sqrt(F);                 // περίμετρος κάτοψης
    const extGross = P * 3.1 * f;            // εξωτερικοί τοίχοι (μικτό)
    const win = (apt ? 0.15 : 0.16) * A;     // κουφώματα (m²)
    const extNet = max(0, extGross - win);
    const intW = (apt ? 0.8 : 0.9) * A;      // εσωτερικοί τοίχοι (μία όψη)
    return { A, f, F, P, extGross, win, extNet, intW };
  }
  const o = (c, id) => c.opts[id];

  // ---------- Κοινά δομικά στοιχεία νέων κτηρίων ----------
  const FLOORS = {
    tile:     { l: 'Πλακάκι πορσελανάτο', mats: [['tileFloor', 1.08], ['adhesive', 5], ['grout', 0.4]], lab: 'tiling' },
    laminate: { l: 'Laminate', mats: [['laminate', 1.07]], lab: 'laminLab' },
    lvt:      { l: 'Βινυλικό LVT/SPC', mats: [['lvt', 1.06]], lab: 'laminLab' },
    wood:     { l: 'Ξύλινο δάπεδο', mats: [['wood', 1.07]], lab: 'woodLab' },
    marble:   { l: 'Μάρμαρο', mats: [['marble', 1.08], ['adhesive', 6]], lab: 'marbleLab' }
  };
  const WINDOWS = { alu: { l: 'Αλουμίνιο θερμοδιακοπής', m: 'winAlu' }, pvc: { l: 'PVC', m: 'winPvc' }, wood: { l: 'Ξύλινα', m: 'winWood' } };
  const floorChoices = Object.entries(FLOORS).map(([v, x]) => ({ v, l: x.l }));
  const winChoices = Object.entries(WINDOWS).map(([v, x]) => ({ v, l: x.l }));

  function bathItems(n, reno) {
    return [
      { ph: 'Μπάνια και κουζίνα', l: 'Είδη υγιεινής', u: 'σετ', q: n, mats: [['sanitary', 1]], lab: ['bathLab', reno ? 1.4 : 1] },
      { ph: 'Μπάνια και κουζίνα', l: 'Πλακάκια τοίχου μπάνιου', u: 'm²', q: c => n(c) * 22, mats: [['tileWall', 1.08], ['adhesive', 5], ['grout', 0.4]], lab: ['wallTiling', 1] },
      { ph: 'Μπάνια και κουζίνα', l: 'Δάπεδο και στεγάνωση μπάνιου', u: 'm²', q: c => n(c) * 5, mats: [['tileFloor', 1.08], ['adhesive', 5], ['waterproof', 2.4]], lab: ['tiling', 1.2] }
    ];
  }

  function newBuild(apt) {
    const units = c => apt ? max(1, o(c, 'units') || 1) : 1;
    return [
      { ph: 'Εκσκαφές και θεμελίωση', l: 'Εκσκαφές, θεμελίωση, μηχανήματα', u: 'm²', q: c => geo(c).F, lab: ['earthworks', 1] },
      { ph: 'Φέρων οργανισμός', l: 'Σκυρόδεμα', u: 'm³', q: c => c.qty * (apt ? 0.52 : 0.6), mats: [['concrete', 1]], lab: ['pour', 1] },
      { ph: 'Φέρων οργανισμός', l: 'Οπλισμός', u: 'kg', q: c => c.qty * (apt ? 0.52 : 0.6) * 105, mats: [['rebar', 1]], lab: ['rebarLab', 1] },
      { ph: 'Φέρων οργανισμός', l: 'Ξυλότυποι', u: 'm²', q: c => c.qty * (apt ? 0.52 : 0.6) * 5.5, mats: [['formwork', 1]], lab: ['formLab', 1] },
      { ph: 'Τοιχοποιίες και επιχρίσματα', l: 'Τοιχοποιίες', u: 'm²', q: c => { const g = geo(c); return g.extNet * 1.5 + g.intW; }, mats: [['brick', 1]], lab: ['masonry', 1] },
      { ph: 'Τοιχοποιίες και επιχρίσματα', l: 'Θερμομόνωση τοίχων (ελάχιστη ΚΕΝΑΚ)', u: 'm²', q: c => geo(c).extNet, mats: [['xps5', 1]], lab: ['insLab', 1] },
      { ph: 'Τοιχοποιίες και επιχρίσματα', l: 'Επιχρίσματα', u: 'm²', q: c => { const g = geo(c); return g.extNet * 2 + g.intW * 2 + g.A; }, mats: [['plaster', 30]], lab: ['plastering', 1] },
      { ph: 'Στέγη ή δώμα', l: 'Δώμα: μόνωση, στεγάνωση, κλίσεις', u: 'm²', q: c => o(c, 'roof') === 'flat' ? geo(c).F * 1.1 : 0, mats: [['xps5', 2], ['membrane', 2], ['screed', 1]], lab: ['roofFlat', 1] },
      { ph: 'Στέγη ή δώμα', l: 'Κεραμοσκεπή με μόνωση', u: 'm²', q: c => o(c, 'roof') === 'tiled' ? geo(c).F * 1.3 : 0, mats: [['roofwood', 1], ['rooftile', 1], ['xps5', 2]], lab: ['roofTiled', 1] },
      { ph: 'Δάπεδα', l: 'Γεμίσματα και τσιμεντοκονίες', u: 'm²', q: c => c.qty, mats: [['screed', 1]], lab: ['screeding', 1] },
      { ph: 'Δάπεδα', l: c => 'Δάπεδο: ' + FLOORS[o(c, 'floor')].l, u: 'm²', q: c => max(0, c.qty * 0.85 - (o(c, 'baths') || 0) * 5), mats: c => FLOORS[o(c, 'floor')].mats, lab: c => [FLOORS[o(c, 'floor')].lab, 1] },
      { ph: 'Κουφώματα και πόρτες', l: c => 'Κουφώματα: ' + WINDOWS[o(c, 'win')].l, u: 'm²', q: c => geo(c).win, mats: c => [[WINDOWS[o(c, 'win')].m, 1]], lab: ['winLab', 1] },
      { ph: 'Κουφώματα και πόρτες', l: 'Εσωτερικές πόρτες', u: 'τεμ.', q: c => round(c.qty / (apt ? 22 : 20)), mats: [['doorIn', 1]], lab: ['doorLab', 1] },
      { ph: 'Κουφώματα και πόρτες', l: 'Πόρτες ασφαλείας', u: 'τεμ.', q: c => units(c) + (apt ? 1 : 0), mats: [['doorSec', 1]], lab: ['doorLab', 1] },
      ...bathItems(c => o(c, 'baths') || 0, false),
      { ph: 'Μπάνια και κουζίνα', l: 'Κουζίνα', u: 'μ.', q: c => units(c) * min(8, 3.5 + c.qty / units(c) / 50), mats: [['kitchen', 1]], lab: ['kitchenLab', 1] },
      { ph: 'Ηλεκτρολογικά και υδραυλικά', l: 'Ηλεκτρολογική εγκατάσταση', u: 'm²', q: c => c.qty, mats: [['elecMat', 1]], lab: ['elecLab', 1] },
      { ph: 'Ηλεκτρολογικά και υδραυλικά', l: 'Υδραυλική εγκατάσταση και αποχέτευση', u: 'm²', q: c => c.qty, mats: [['plumbMat', 1]], lab: ['plumbLab', 1] },
      ...heatingItems(units),
      { ph: 'Λοιπές εργασίες', l: 'Ικριώματα και οργάνωση εργοταξίου', u: 'm²', q: c => geo(c).extGross, direct: [8, 13], ms: 0.2 },
      { ph: 'Λοιπές εργασίες', l: 'Μάρμαρα (ποδιές, κατωκάσια, σκάλες)', u: 'm²', q: c => c.qty, mats: [['sills', 1]], lab: ['marbleLab', 0.12] },
      { ph: 'Λοιπές εργασίες', l: 'Κάγκελα μπαλκονιών', u: 'μ.', q: c => c.qty * 0.12, mats: [['railing', 1]], lab: ['fenceLab', 0.6] },
      { ph: 'Λοιπές εργασίες', l: 'Εσωτερική σκάλα', u: 'τεμ.', q: c => apt ? 0 : max(0, (c.floors || 1) - 1), direct: [3500, 7000], ms: 0.6 },
      { ph: 'Λοιπές εργασίες', l: 'Εντοιχισμένες ντουλάπες', u: 'τεμ.', q: c => round(c.qty / 35), mats: [['wardrobe', 1]], lab: ['doorLab', 1.5] },
      { ph: 'Λοιπές εργασίες', l: 'Συνδέσεις με δίκτυα (ρεύμα, νερό, αποχέτευση)', u: 'παροχή', q: units, direct: [1500, 3000], ms: 0.4 },
      { ph: 'Ασφαλιστικές εισφορές', l: 'Ένσημα ΕΦΚΑ οικοδομής', u: 'm²', q: c => c.qty, direct: [80, 120], ms: 0 },
      { ph: 'Βαφές', l: 'Χρωματισμοί εσωτερικοί και εξωτερικοί', u: 'm²', q: c => { const g = geo(c); return g.extNet * 2 + g.intW * 2 + g.A; }, mats: [['paint', 0.22], ['primer', 0.1]], lab: ['painting', 1] }
    ];
  }

  function heatingItems(units) {
    const PH = 'Θέρμανση και ψύξη';
    const kw = c => max(units(c) * 5, c.qty * 0.06);
    return [
      { ph: PH, l: 'Αντλία θερμότητας', u: 'kW', q: c => /^hp/.test(o(c, 'heat')) ? kw(c) : 0, mats: [['hpUnit', 1]] },
      { ph: PH, l: 'Θερμαντικά σώματα', u: 'm²', q: c => ['hpRad', 'boiler'].includes(o(c, 'heat')) ? c.qty : 0, mats: [['radiator', 1]], lab: ['heatLab', 1] },
      { ph: PH, l: 'Ενδοδαπέδια θέρμανση', u: 'm²', q: c => o(c, 'heat') === 'hpFloor' ? c.qty : 0, mats: [['underfloor', 1]], lab: ['heatLab', 1.2] },
      { ph: PH, l: 'Λέβητας', u: 'τεμ.', q: c => o(c, 'heat') === 'boiler' ? units(c) : 0, mats: [['boiler', 1]] },
      { ph: PH, l: 'Κλιματιστικά inverter', u: 'τεμ.', q: c => o(c, 'heat') === 'ac' ? ceil(c.qty / 25) : (o(c, 'heat') === 'none' ? 0 : 0), mats: [['acUnit', 1]], lab: ['acLab', 1] }
    ];
  }

  // ---------- Ανακαίνιση ----------
  const RENO_FLOORS = Object.assign({ none: { l: 'Χωρίς αλλαγή' }, polish: { l: 'Τρίψιμο υπάρχοντος', mats: [], lab: 'polish' } }, FLOORS);
  const reno = [
    { ph: 'Αποξηλώσεις', l: 'Αποξηλώσεις', u: 'm²', q: c => o(c, 'demo') ? c.qty : 0, lab: ['demo', 1] },
    { ph: 'Αποξηλώσεις', l: 'Απομάκρυνση μπάζων', u: 'm²', q: c => o(c, 'demo') ? c.qty : 0, lab: ['debris', 1] },
    { ph: 'Επισκευές και βαφές', l: 'Μικροεπισκευές', u: 'm²', q: c => o(c, 'repairs') ? c.qty : 0, lab: ['repairs', 1] },
    { ph: 'Επισκευές και βαφές', l: 'Βαφή τοίχων και οροφών', u: 'm²', q: c => o(c, 'paint') ? c.qty * 3.4 : 0, mats: [['paint', 0.22], ['primer', 0.1], ['putty', 0.3]], lab: ['paintReno', 1] },
    { ph: 'Επισκευές και βαφές', l: 'Ψευδοροφή γυψοσανίδας', u: 'm²', q: c => o(c, 'ceiling') || 0, mats: [['gypsum', 1], ['paint', 0.22]], lab: ['dryLab', 1] },
    { ph: 'Δάπεδα', l: c => 'Δάπεδο: ' + RENO_FLOORS[o(c, 'floor')].l, u: 'm²', q: c => o(c, 'floor') === 'none' ? 0 : max(0, c.qty * 0.85 - (o(c, 'baths') || 0) * 5), mats: c => RENO_FLOORS[o(c, 'floor')].mats || [], lab: c => [RENO_FLOORS[o(c, 'floor')].lab, 1] },
    ...bathItems(c => o(c, 'baths') || 0, true),
    { ph: 'Μπάνια και κουζίνα', l: 'Κουζίνα', u: 'μ.', q: c => o(c, 'kitchen') || 0, mats: [['kitchen', 1]], lab: ['kitchenLab', 1] },
    { ph: 'Ηλεκτρολογικά και υδραυλικά', l: c => o(c, 'elec') === 'full' ? 'Νέα ηλεκτρολογική εγκατάσταση' : 'Ηλεκτρολογικά: νέος πίνακας και μερική αλλαγή', u: 'm²', q: c => o(c, 'elec') === 'full' ? c.qty : o(c, 'elec') === 'partial' ? c.qty * 0.45 : 0, mats: [['elecMat', 1]], lab: ['elecLab', 1.1] },
    { ph: 'Ηλεκτρολογικά και υδραυλικά', l: 'Νέα υδραυλική εγκατάσταση', u: 'm²', q: c => o(c, 'plumb') ? c.qty : 0, mats: [['plumbMat', 0.8]], lab: ['plumbLab', 1.1] },
    { ph: 'Κουφώματα και πόρτες', l: c => 'Κουφώματα: ' + WINDOWS[o(c, 'win')].l, u: 'm²', q: c => (o(c, 'windows') || 0) * 2, mats: c => [[WINDOWS[o(c, 'win')].m, 1]], lab: ['winLab', 1.25] },
    { ph: 'Κουφώματα και πόρτες', l: 'Εσωτερικές πόρτες', u: 'τεμ.', q: c => o(c, 'doors') || 0, mats: [['doorIn', 1]], lab: ['doorLab', 1] },
    { ph: 'Κουφώματα και πόρτες', l: 'Πόρτα ασφαλείας', u: 'τεμ.', q: c => o(c, 'secDoor') ? 1 : 0, mats: [['doorSec', 1]], lab: ['doorLab', 1.3] },
    { ph: 'Θέρμανση και ψύξη', l: 'Κλιματιστικά inverter', u: 'τεμ.', q: c => o(c, 'ac') || 0, mats: [['acUnit', 1]], lab: ['acLab', 1] }
  ];

  // ---------- Μικροκατασκευές ----------
  const BBQ = { small: { l: 'Μικρό (έως 1,2 μ.)', s: 1 }, mid: { l: 'Μεσαίο με πάγκο (περίπου 2 μ.)', s: 1.6 }, large: { l: 'Μεγάλο με πάγκο και νεροχύτη (3 μ. και άνω)', s: 2.4 } };
  const FRAMES = { wood: { l: 'Ξύλινη', m: 'timber' }, alu: { l: 'Αλουμινίου', m: 'aluFrame' }, steel: { l: 'Μεταλλική', m: 'steelFrame' } };
  const COVERS = { none: { l: 'Χωρίς κάλυψη' }, reed: { l: 'Καλαμωτή', m: 'reed' }, polycarb: { l: 'Πολυκαρβονικό', m: 'polycarb' }, awning: { l: 'Πτυσσόμενη τέντα', m: 'awning' }, louvers: { l: 'Βιοκλιματική (περσίδες)', m: 'louvers' } };
  const FENCES = { mesh: { l: 'Συρματόπλεγμα με πασσάλους' }, rail: { l: 'Τοιχίο 60 εκ. με κάγκελο' }, stone: { l: 'Πέτρινο τοιχίο 1,2 μ.' } };
  const SHEDS = { wood: { l: 'Ξύλινη προκατασκευασμένη' }, metal: { l: 'Μεταλλική' }, masonry: { l: 'Χτιστή με πλάκα' } };
  const POOLF = { mosaic: { l: 'Ψηφίδα' }, liner: { l: 'Μεμβράνη PVC (liner)' } };
  const ch = obj => Object.entries(obj).map(([v, x]) => ({ v, l: x.l }));
  const bs = c => BBQ[o(c, 'size')].s;
  const poolP = c => 4.24 * sqrt(c.qty);
  const poolShell = c => c.qty + poolP(c) * 1.5;

  const small = {
    bbq: [
      { ph: 'Θεμελίωση', l: 'Βάση από οπλισμένο σκυρόδεμα', u: 'm³', q: c => c.qty * 0.35 * bs(c), mats: [['concrete', 1], ['rebar', 60]], lab: ['pour', 1.5] },
      { ph: 'Κατασκευή', l: 'Κτίσιμο σώματος', u: 'm²', q: c => c.qty * 3.5 * bs(c), mats: [['block', 1]], lab: ['masonry', 1.2] },
      { ph: 'Κατασκευή', l: 'Εστία με πυρότουβλα', u: 'σετ', q: c => c.qty, mats: [['firebrick', 1]], lab: ['bbqLab', 1] },
      { ph: 'Εξοπλισμός', l: 'Σχάρες, πόρτα, καπνοδόχος', u: 'σετ', q: c => c.qty, mats: [['bbqKit', 1]] },
      { ph: 'Εξοπλισμός', l: 'Πάγκος', u: 'μ.', q: c => c.qty * 1.2 * bs(c), mats: [['worktop', 1]] },
      { ph: 'Επένδυση', l: 'Επένδυση με πέτρα', u: 'm²', q: c => o(c, 'clad') === 'stone' ? c.qty * 4 * bs(c) : 0, mats: [['stone', 1], ['adhesive', 8]], lab: ['stoneLab', 1] },
      { ph: 'Επένδυση', l: 'Σοβάς και βαφή', u: 'm²', q: c => o(c, 'clad') === 'plaster' ? c.qty * 4 * bs(c) : 0, mats: [['plaster', 30], ['paint', 0.3]], lab: ['plastering', 1.5] }
    ],
    pergola: [
      { ph: 'Θεμελίωση', l: 'Βάσεις κολώνων', u: 'm³', q: c => c.qty * 0.04, mats: [['concrete', 1]], lab: ['pour', 3] },
      { ph: 'Σκελετός', l: c => 'Σκελετός: ' + FRAMES[o(c, 'frame')].l, u: 'm²', q: c => c.qty, mats: c => [[FRAMES[o(c, 'frame')].m, 1]], lab: ['pergLab', 1] },
      { ph: 'Κάλυψη', l: c => 'Κάλυψη: ' + COVERS[o(c, 'cover')].l, u: 'm²', q: c => o(c, 'cover') === 'none' ? 0 : c.qty, mats: c => [[COVERS[o(c, 'cover')].m, 1]], lab: c => ['coverLab', o(c, 'cover') === 'louvers' ? 4 : 1] }
    ],
    fence: [
      { ph: 'Θεμελίωση', l: 'Εκσκαφή θεμελίου', u: 'm³', q: c => o(c, 'kind') === 'mesh' ? 0 : c.qty * 0.25, lab: ['excav', 1] },
      { ph: 'Θεμελίωση', l: c => o(c, 'kind') === 'mesh' ? 'Βάσεις πασσάλων' : 'Θεμέλιο και δοκάρι από σκυρόδεμα', u: 'm³', q: c => c.qty * (o(c, 'kind') === 'mesh' ? 0.02 : o(c, 'kind') === 'stone' ? 0.2 : 0.16), mats: c => o(c, 'kind') === 'mesh' ? [['concrete', 1]] : [['concrete', 1], ['rebar', 85]] },
      { ph: 'Τοιχίο', l: 'Τοιχίο από τσιμεντόλιθους', u: 'm²', q: c => o(c, 'kind') === 'mesh' ? 0 : c.qty * (o(c, 'kind') === 'stone' ? 1.2 : 0.6), mats: [['block', 1]] },
      { ph: 'Τοιχίο', l: 'Επίχρισμα τοιχίου', u: 'm²', q: c => o(c, 'kind') === 'rail' ? c.qty * 1.3 : o(c, 'kind') === 'stone' ? c.qty * 1.3 : 0, mats: [['plaster', 30]] },
      { ph: 'Τοιχίο', l: 'Κατασκευή τοιχίου (ξυλότυποι, κτίσιμο, σοβάς)', u: 'μ.', q: c => o(c, 'kind') === 'mesh' ? 0 : c.qty, lab: c => ['fenceLab', o(c, 'kind') === 'stone' ? 1.4 : 1] },
      { ph: 'Τοιχίο', l: 'Επένδυση με πέτρα (εξωτερική όψη)', u: 'm²', q: c => o(c, 'kind') === 'stone' ? c.qty * 1.2 : 0, mats: [['stone', 1], ['adhesive', 8]], lab: ['stoneLab', 1] },
      { ph: 'Πλέγμα ή κάγκελο', l: 'Κάγκελο', u: 'μ.', q: c => o(c, 'kind') === 'rail' ? c.qty : 0, mats: [['railing', 1]] },
      { ph: 'Πλέγμα ή κάγκελο', l: 'Συρματόπλεγμα με πασσάλους', u: 'μ.', q: c => o(c, 'kind') === 'mesh' ? c.qty : 0, mats: [['wireMesh', 1]], lab: ['meshLab', 1] },
      { ph: 'Αυλόπορτες', l: 'Αυλόπορτες', u: 'τεμ.', q: c => o(c, 'gates') || 0, mats: [['gate', 1]], lab: ['doorLab', 3] }
    ],
    shed: [
      { ph: 'Θεμελίωση', l: 'Πλάκα βάσης από σκυρόδεμα', u: 'm³', q: c => c.qty * 0.13, mats: [['concrete', 1], ['rebar', 60]], lab: ['pour', 2] },
      { ph: 'Κατασκευή', l: c => 'Αποθήκη: ' + SHEDS[o(c, 'kind')].l, u: 'm²', q: c => o(c, 'kind') === 'masonry' ? 0 : c.qty, mats: c => [[o(c, 'kind') === 'wood' ? 'shedWood' : 'shedMetal', 1]], lab: ['shedLab', 1] },
      { ph: 'Κατασκευή', l: 'Τοιχοποιία', u: 'm²', q: c => o(c, 'kind') === 'masonry' ? 10 * sqrt(c.qty) : 0, mats: [['block', 1]], lab: ['masonry', 1.1] },
      { ph: 'Κατασκευή', l: 'Πλάκα οροφής με μόνωση', u: 'm²', q: c => o(c, 'kind') === 'masonry' ? c.qty * 1.15 : 0, mats: [['concrete', 0.16], ['rebar', 14], ['formwork', 1], ['membrane', 1]], lab: ['formLab', 1.3] },
      { ph: 'Κατασκευή', l: 'Επιχρίσματα και βαφή', u: 'm²', q: c => o(c, 'kind') === 'masonry' ? 20 * sqrt(c.qty) : 0, mats: [['plaster', 30], ['paint', 0.22]], lab: ['plastering', 1.4] },
      { ph: 'Κατασκευή', l: 'Πόρτα και παράθυρο', u: 'τεμ.', q: c => o(c, 'kind') === 'masonry' ? 1 : 0, mats: [['doorSec', 0.7], ['winAlu', 1]], lab: ['doorLab', 2] }
    ],
    pool: [
      { ph: 'Εκσκαφές', l: 'Εκσκαφή και απομάκρυνση χωμάτων', u: 'm³', q: c => c.qty * 1.6 * 1.3, lab: ['excav', 1] },
      { ph: 'Λεκάνη από σκυρόδεμα', l: 'Σκυρόδεμα λεκάνης', u: 'm³', q: c => poolShell(c) * 0.25 + c.qty * 0.1, mats: [['concrete', 1]], lab: ['pour', 1.3] },
      { ph: 'Λεκάνη από σκυρόδεμα', l: 'Οπλισμός', u: 'kg', q: c => (poolShell(c) * 0.25 + c.qty * 0.1) * 95, mats: [['rebar', 1]], lab: ['rebarLab', 1.2] },
      { ph: 'Λεκάνη από σκυρόδεμα', l: 'Ξυλότυποι', u: 'm²', q: c => poolShell(c) * 1.3, mats: [['formwork', 1]], lab: ['formLab', 1.3] },
      { ph: 'Στεγάνωση και επένδυση', l: c => 'Στεγάνωση και ' + POOLF[o(c, 'finish')].l.toLowerCase(), u: 'm²', q: poolShell, mats: c => o(c, 'finish') === 'liner' ? [['poolLiner', 1.1]] : [['waterproof', 2.5], ['poolFinish', 1.05]], lab: ['waterproofLab', 1] },
      { ph: 'Στεγάνωση και επένδυση', l: 'Στέψη και περιμετρικό δάπεδο', u: 'μ.', q: poolP, mats: [['coping', 1]], lab: ['tiling', 1.5] },
      { ph: 'Μηχανολογικός εξοπλισμός', l: 'Μηχανοστάσιο, ηλεκτρολογικά, συνδέσεις', u: 'τεμ.', q: 1, direct: [3000, 5500], ms: 0.5 },
      { ph: 'Μηχανολογικός εξοπλισμός', l: 'Φίλτρο, αντλία, σωληνώσεις, φωτισμός', u: 'σετ', q: c => max(0.8, c.qty / 30), mats: [['poolEquip', 1]], lab: ['poolLab', 1] }
    ]
  };

  // ---------- Δομή επιλογών ανά τύπο έργου ----------
  const OPTIONS = {
    house: [
      { id: 'floor', l: 'Δάπεδα κύριων χώρων', kind: 'select', choices: floorChoices, def: c => ['tile', 'tile', 'marble'][c.tier] },
      { id: 'win', l: 'Κουφώματα', kind: 'select', choices: winChoices, def: 'alu' },
      { id: 'heat', l: 'Θέρμανση', kind: 'select', choices: [{ v: 'hpRad', l: 'Αντλία θερμότητας με καλοριφέρ' }, { v: 'hpFloor', l: 'Αντλία θερμότητας με ενδοδαπέδια' }, { v: 'boiler', l: 'Λέβητας πετρελαίου με καλοριφέρ' }, { v: 'ac', l: 'Μόνο κλιματιστικά inverter' }, { v: 'none', l: 'Χωρίς σύστημα' }], def: c => ['hpRad', 'hpRad', 'hpFloor'][c.tier] },
      { id: 'roof', l: 'Στέγαση', kind: 'select', choices: [{ v: 'flat', l: 'Δώμα (ταράτσα)' }, { v: 'tiled', l: 'Κεραμοσκεπή' }], def: 'flat' },
      { id: 'baths', l: 'Μπάνια και WC', kind: 'num', unit: 'τεμ.', max: 8, def: c => max(1, round(c.qty / 70)) }
    ],
    apt: [
      { id: 'units', l: 'Διαμερίσματα', kind: 'num', unit: 'τεμ.', max: 80, def: c => max(2, round(c.qty / 95)) },
      { id: 'baths', l: 'Μπάνια και WC (σύνολο)', kind: 'num', unit: 'τεμ.', max: 120, def: c => round(max(2, round(c.qty / 95)) * 1.3) },
      { id: 'floor', l: 'Δάπεδα διαμερισμάτων', kind: 'select', choices: floorChoices, def: c => ['tile', 'tile', 'marble'][c.tier] },
      { id: 'win', l: 'Κουφώματα', kind: 'select', choices: winChoices, def: 'alu' },
      { id: 'heat', l: 'Θέρμανση', kind: 'select', choices: [{ v: 'hpRad', l: 'Αντλίες θερμότητας με καλοριφέρ' }, { v: 'hpFloor', l: 'Αντλίες θερμότητας με ενδοδαπέδια' }, { v: 'ac', l: 'Μόνο κλιματιστικά inverter' }, { v: 'none', l: 'Χωρίς σύστημα' }], def: c => ['hpRad', 'hpRad', 'hpFloor'][c.tier] },
      { id: 'roof', l: 'Στέγαση', kind: 'select', choices: [{ v: 'flat', l: 'Δώμα (ταράτσα)' }, { v: 'tiled', l: 'Κεραμοσκεπή' }], def: 'flat' }
    ],
    reno: [
      { id: 'demo', l: 'Αποξηλώσεις και μπάζα', kind: 'check', def: c => c.tier > 0 },
      { id: 'repairs', l: 'Μικροεπισκευές', kind: 'check', def: true },
      { id: 'paint', l: 'Βάψιμο σε όλο το σπίτι', kind: 'check', def: true },
      { id: 'floor', l: 'Δάπεδα', kind: 'select', choices: ch(RENO_FLOORS), def: c => ['laminate', 'tile', 'wood'][c.tier] },
      { id: 'baths', l: 'Ανακαίνιση μπάνιου', kind: 'num', unit: 'τεμ.', max: 6, def: c => c.tier > 0 ? 1 : 0 },
      { id: 'kitchen', l: 'Νέα κουζίνα', kind: 'num', unit: 'μ. πάγκου', max: 15, def: c => c.tier > 0 ? 4 : 0 },
      { id: 'elec', l: 'Ηλεκτρολογικά', kind: 'select', choices: [{ v: 'none', l: 'Χωρίς αλλαγή' }, { v: 'partial', l: 'Νέος πίνακας και μερική αλλαγή' }, { v: 'full', l: 'Πλήρης αλλαγή' }], def: c => ['none', 'full', 'full'][c.tier] },
      { id: 'plumb', l: 'Νέα υδραυλικά', kind: 'check', def: c => c.tier > 0 },
      { id: 'doors', l: 'Εσωτερικές πόρτες', kind: 'num', unit: 'τεμ.', max: 20, def: c => c.tier > 0 ? round(c.qty / 18) : 0 },
      { id: 'secDoor', l: 'Πόρτα ασφαλείας', kind: 'check', def: c => c.tier === 2 },
      { id: 'windows', l: 'Νέα κουφώματα (περίπου 2 m² το καθένα)', kind: 'num', unit: 'τεμ.', max: 40, def: c => c.tier === 2 ? round(c.qty / 12) : 0 },
      { id: 'win', l: 'Τύπος κουφωμάτων', kind: 'select', choices: winChoices, def: 'alu', show: c => (o(c, 'windows') || 0) > 0 },
      { id: 'ceiling', l: 'Ψευδοροφή γυψοσανίδας', kind: 'num', unit: 'm²', max: 400, def: c => c.tier === 2 ? round(c.qty * 0.3) : 0 },
      { id: 'ac', l: 'Κλιματιστικά inverter', kind: 'num', unit: 'τεμ.', max: 12, def: 0 }
    ],
    bbq: [
      { id: 'size', l: 'Μέγεθος', kind: 'select', choices: ch(BBQ), def: 'mid' },
      { id: 'clad', l: 'Φινίρισμα', kind: 'select', choices: [{ v: 'stone', l: 'Επένδυση με πέτρα' }, { v: 'plaster', l: 'Σοβάς και βαφή' }], def: 'stone' }
    ],
    pergola: [
      { id: 'frame', l: 'Σκελετός', kind: 'select', choices: ch(FRAMES), def: c => ['wood', 'alu', 'alu'][c.tier] },
      { id: 'cover', l: 'Κάλυψη', kind: 'select', choices: ch(COVERS), def: c => ['polycarb', 'awning', 'louvers'][c.tier] }
    ],
    fence: [
      { id: 'kind', l: 'Τύπος περίφραξης', kind: 'select', choices: ch(FENCES), def: 'rail' },
      { id: 'gates', l: 'Αυλόπορτες', kind: 'num', unit: 'τεμ.', max: 6, def: 0 }
    ],
    shed: [{ id: 'kind', l: 'Τύπος', kind: 'select', choices: ch(SHEDS), def: c => ['wood', 'wood', 'masonry'][c.tier] }],
    pool: [{ id: 'finish', l: 'Επένδυση λεκάνης', kind: 'select', choices: ch(POOLF), def: 'mosaic' }]
  };

  // Αποθήκες και θέσεις στάθμευσης: συνταγές ανά τεμάχιο (ποσότητες ανά αποθήκη ή θέση), με τιμές υλικών και εργασίας
  const STORE = {
    id: 'store', l: 'Αποθήκες (≈ 6 τ.μ. η καθεμία)', kind: 'num', u: 'τεμ.', max: 40,
    items: [
      { l: 'Τοιχοποιία', u: 'm²', per: 26, mats: [['block', 1]], lab: ['masonry', 1] },
      { l: 'Επιχρίσματα', u: 'm²', per: 52, mats: [['plaster', 30]], lab: ['plastering', 1] },
      { l: 'Δάπεδο', u: 'm²', per: 6, mats: [['screed', 1]], lab: ['screeding', 1] },
      { l: 'Βαφή', u: 'm²', per: 40, mats: [['paint', 0.22], ['primer', 0.1]], lab: ['painting', 1] },
      { l: 'Πόρτα', u: 'τεμ.', per: 1, mats: [['doorIn', 1]], lab: ['doorLab', 1] },
      { l: 'Ηλεκτρολογικά', u: 'm²', per: 6, mats: [['elecMat', 1]], lab: ['elecLab', 1] }
    ],
    note: 'Περιλαμβάνει: τοιχοποιία, επιχρίσματα, δάπεδο, βαφή, πόρτα και απλά ηλεκτρολογικά. Δεν περιλαμβάνει: ράφια, θέρμανση ή επένδυση με πλακάκια.'
  };
  const PARK_COV = {
    id: 'parkCov', l: 'Θέσεις στάθμευσης στεγασμένες (πυλωτή ή ισόγειο, ≈ 12,5 τ.μ. η καθεμία)', kind: 'num', u: 'θέσεις', max: 80,
    items: [
      { l: 'Πλάκα δαπέδου από σκυρόδεμα', u: 'm³', per: 1.9, mats: [['concrete', 1]], lab: ['pour', 1] },
      { l: 'Τσιμεντοκονία δαπέδου', u: 'm²', per: 12.5, mats: [['screed', 1]], lab: ['screeding', 1] },
      { l: 'Βαφές και διαγράμμιση', u: 'm²', per: 12.5, mats: [['paint', 0.2]], lab: ['painting', 1] },
      { l: 'Φωτισμός (απλά φωτιστικά και παροχή)', u: 'm²', per: 5, mats: [['elecMat', 1]], lab: ['elecLab', 1] }
    ],
    note: 'Περιλαμβάνει: πλάκα δαπέδου από σκυρόδεμα, τσιμεντοκονία, βαφές και διαγράμμιση, απλό φωτισμό. Δεν περιλαμβάνει: στέγαση, κολώνες, πόρτα γκαράζ ή φορτιστή ηλεκτρικού αυτοκινήτου.'
  };
  const PARK_OPEN = {
    id: 'parkOpen', l: 'Θέσεις στάθμευσης ανοιχτές (στην αυλή, ≈ 12,5 τ.μ. η καθεμία)', kind: 'num', u: 'θέσεις', max: 80,
    items: [
      { l: 'Εκσκαφή και προετοιμασία', u: 'm³', per: 3.75, lab: ['excav', 1] },
      { l: 'Υπόβαση από σκύρα (25 εκ.)', u: 'm³', per: 3.1, mats: [['gravel', 1]], lab: ['compact', 1] },
      { l: 'Κυβόλιθοι ή πλάκες πλακόστρωσης', u: 'm²', per: 13, mats: [['paver', 1]], lab: ['paving', 1] }
    ],
    note: 'Περιλαμβάνει: εκσκαφή, υπόβαση από σκύρα και πλακόστρωση με κυβόλιθους ή πλάκες. Δεν περιλαμβάνει: αποστράγγιση, κράσπεδα, πόρτα αυλής ή στέγαστρο.'
  };
  const PARK_UNDER = { id: 'parkUnder', l: 'Θέσεις στάθμευσης σε υπόγειο γκαράζ (≈ 25 τ.μ. με διαδρόμους)', kind: 'num', u: 'θέσεις', direct: [16250, 23750], ms: 0.5, max: 100,
    note: 'Περιλαμβάνει: εκσκαφή, τοιχία και πλάκα σκυροδέματος, στεγάνωση, διάδρομο και ράμπα, με τιμή υπογείου ανά τ.μ. Δεν περιλαμβάνει: ειδική αντιστήριξη εκσκαφής, αντλίες νερού ή αυτόματη πόρτα. Αν έχεις ήδη βάλει «Υπόγειο γκαράζ», μην το μετρήσεις δύο φορές.' };

  // Πρόσθετα κατ' αποκοπή (ms = μερίδιο υλικών)
  const EXTRAS = {
    house: [
      { id: 'bsmt', l: 'Υπόγειο', kind: 'num', u: 'τ.μ.', direct: [600, 950], ms: 0.5, max: 400, note: 'Περιλαμβάνει: εκσκαφή, τοιχία και πλάκα σκυροδέματος, στεγάνωση και βασικό δάπεδο. Δεν περιλαμβάνει: ειδική αντιστήριξη, φινιρίσματα χώρου ή εξοπλισμό.' },
      { id: 'pool', l: 'Πισίνα', kind: 'check', direct: [28000, 50000], ms: 0.55, note: 'Περιλαμβάνει: λεκάνη από σκυρόδεμα, επένδυση και βασικό μηχανολογικό εξοπλισμό. Δεν περιλαμβάνει: περιβάλλοντα χώρο, θέρμανση νερού ή κάλυμμα.' },
      { id: 'pv', l: 'Φωτοβολταϊκό 5 kW', kind: 'check', direct: [6000, 9500], ms: 0.75, note: 'Περιλαμβάνει: πάνελ, inverter, βάσεις και τοποθέτηση. Δεν περιλαμβάνει: μπαταρία, αναβάθμιση παροχής ή διαδικασίες σύνδεσης με το δίκτυο.' },
      { id: 'lift', l: 'Ασανσέρ', kind: 'check', direct: [18000, 30000], ms: 0.7, note: 'Περιλαμβάνει: ασανσέρ με τοποθέτηση και βασική καμπίνα. Δεν περιλαμβάνει: ετήσια συντήρηση ή ειδική καμπίνα.' },
      { id: 'yard', l: 'Διαμόρφωση αυλής και περίφραξη', kind: 'check', direct: [8000, 25000], ms: 0.5, note: 'Περιλαμβάνει: χωματουργικά, πλακόστρωση και περίφραξη σε τυπική αυλή. Δεν περιλαμβάνει: φύτευση, πότισμα ή κατασκευές όπως πέργκολα.' },
      STORE, PARK_COV, PARK_OPEN
    ],
    apt: [
      { id: 'bsmt', l: 'Υπόγειο γκαράζ', kind: 'num', u: 'τ.μ.', direct: [650, 950], ms: 0.5, max: 5000, note: 'Περιλαμβάνει: εκσκαφή, τοιχία και πλάκα σκυροδέματος, στεγάνωση, διάδρομο και ράμπα. Δεν περιλαμβάνει: ειδική αντιστήριξη εκσκαφής, αντλίες νερού ή αυτόματες πόρτες.' },
      { id: 'lift', l: 'Ασανσέρ', kind: 'num', u: 'τεμ.', direct: [22000, 35000], ms: 0.7, max: 10, note: 'Περιλαμβάνει: ασανσέρ με τοποθέτηση και βασική καμπίνα. Δεν περιλαμβάνει: ετήσια συντήρηση ή ειδική καμπίνα.' },
      { id: 'common', l: 'Κοινόχρηστοι χώροι (είσοδος, κλιμακοστάσιο, θυροτηλέφωνα)', kind: 'check', def: true, direct: [12000, 30000], ms: 0.55, note: 'Περιλαμβάνει: είσοδο, κλιμακοστάσιο και θυροτηλέφωνα σε τυπική πολυκατοικία. Δεν περιλαμβάνει: πολυτελή φινιρίσματα ή θέρμανση κοινοχρήστων.' },
      { id: 'pv', l: 'Φωτοβολταϊκό κοινοχρήστων', kind: 'check', direct: [8000, 18000], ms: 0.75, note: 'Περιλαμβάνει: πάνελ, inverter, βάσεις και τοποθέτηση για τα κοινόχρηστα. Δεν περιλαμβάνει: μπαταρία ή διαδικασίες σύνδεσης με το δίκτυο.' },
      STORE, PARK_COV, PARK_OPEN, PARK_UNDER
    ],
    reno: [], small: []
  };

  // Αναβαθμισμένες μονώσεις
  const INS = {
    house: [
      { id: 'roof', l: 'Επιπλέον θερμομόνωση δώματος ή στέγης (+5 εκ.)', kind: 'auto', u: 'τ.μ.', q: c => geo(c).F * 1.1, mats: [['xps5', 1]], lab: ['insLab', 1] },
      { id: 'facade', l: 'Εξωτερική θερμομόνωση τοίχων (θερμοπρόσοψη)', kind: 'auto', u: 'τ.μ.', q: c => geo(c).extNet, mats: [['eps10', 1], ['etics', 1]], lab: ['eticsLab', 1] },
      { id: 'floor', l: 'Μόνωση δαπέδου ισογείου ή πυλωτής', kind: 'auto', u: 'τ.μ.', q: c => geo(c).F, mats: [['xps5', 1]], lab: ['insLab', 1] }
    ],
    reno: [
      { id: 'roof', l: 'Θερμομόνωση και στεγάνωση δώματος (τελευταίος όροφος)', kind: 'num', u: 'τ.μ.', max: 400, mats: [['xps5', 2], ['membrane', 2], ['screed', 1]], lab: ['roofFlat', 1.2] },
      { id: 'facade', l: 'Εξωτερική θερμομόνωση τοίχων (θερμοπρόσοψη)', kind: 'num', u: 'τ.μ.', max: 1500, mats: [['eps10', 1], ['etics', 1]], lab: ['eticsLab', 1.15] },
      { id: 'inner', l: 'Εσωτερική θερμομόνωση τοίχων (γυψοσανίδα)', kind: 'num', u: 'τ.μ.', max: 500, mats: [['rockwool', 1], ['paint', 0.22]], lab: ['dryLab', 1] }
    ],
    small: []
  };
  INS.apt = INS.house;

  const RECIPES = { house: newBuild(false), apt: newBuild(true), reno, small };

  // ---------- Υπολογισμός ----------
  const TIER_LAB = [0.95, 1, 1.1];
  const OVERHEAD = { house: [0.15, 0.22], apt: [0.15, 0.22], reno: [0.15, 0.22], small: [0.1, 0.16] };
  const val = (x, c) => typeof x === 'function' ? x(c) : x;
  function price(entry, tier) {
    const p = entry.p;
    return Array.isArray(p[0]) ? p[tier] : p;
  }

  function run(c, P) {
    const tier = c.tier;
    const regLab = c.regionK, regMat = 1 + (c.regionK - 1) * 0.5;
    const K = (P.priceK || 1) * c.siteK;
    const key = c.type === 'small' ? c.smallItem : c.type;
    const labK = TIER_LAB[tier] * (P.labourK || 1) * ((P.labourCal || {})[key] || 1) * regLab * K;
    const matK = (P.materialsK || 1) * regMat * K;
    const items = c.type === 'small' ? RECIPES.small[c.smallItem] : RECIPES[c.type];
    const out = [];   // { ph, l, q, u, lab:[lo,hi], mat:[lo,hi], mats:[{id,qty,lo,hi}] }
    const add = (it, q, ph) => {
      if (!(q > 0)) return;
      const row = { ph, l: val(it.l, c), q, u: it.u, lab: [0, 0], mat: [0, 0], mats: [] };
      if (it.direct) {
        const ms = it.ms == null ? 0.5 : it.ms;
        row.lab = [q * it.direct[0] * (1 - ms) * labK / TIER_LAB[tier], q * it.direct[1] * (1 - ms) * labK / TIER_LAB[tier]];
        row.mat = [q * it.direct[0] * ms * matK, q * it.direct[1] * ms * matK];
      }
      const lab = val(it.lab, c);
      if (lab && lab[0]) {
        const L = P.labour[lab[0]];
        if (!L) throw new Error('Άγνωστη εργασία ' + lab[0]);
        const [a, b] = price(L, tier);
        row.lab[0] += q * lab[1] * a * labK; row.lab[1] += q * lab[1] * b * labK;
      }
      for (const [mid, per] of (val(it.mats, c) || [])) {
        const M = P.materials[mid];
        if (!M) throw new Error('Άγνωστο υλικό ' + mid);
        const [a, b] = price(M, tier);
        const mq = q * per;
        const lo = mq * a * matK, hi = mq * b * matK;
        row.mat[0] += lo; row.mat[1] += hi;
        row.mats.push({ id: mid, l: M.l, u: M.u, qty: mq, lo, hi });
      }
      out.push(row);
    };
    for (const it of items) add(it, val(it.q, c), it.ph);
    for (const e of (EXTRAS[c.type] || [])) {
      const n = Number(c.extras[e.id]) || 0;
      if (!(n > 0)) continue;
      if (e.items) { const k = Math.round(n); e.items.forEach(it => add({ l: e.l.replace(/ \(.*$/, '') + ' (' + k + '): ' + it.l, mats: it.mats, lab: it.lab, u: it.u }, k * it.per, 'Πρόσθετα')); }
      else add({ l: e.l + (e.kind === 'num' ? ' (' + round(n) + ' ' + e.u + ')' : ''), direct: e.direct, ms: e.ms }, n, 'Πρόσθετα');
    }
    for (const e of (INS[c.type] || [])) {
      const v = Number(c.ins[e.id]) || 0;
      if (!(v > 0)) continue;
      const q = e.kind === 'auto' ? e.q(c) : v;
      add({ l: e.l + ' (' + round(q) + ' ' + e.u + ')', mats: e.mats, lab: e.lab }, q, 'Μονώσεις');
    }
    return out;
  }

  function calc(s, P, region, siteK) {
    const c = { type: s.type, tier: s.tier, qty: Math.max(0, Number(s.qty) || 0), floors: s.floors, opts: s.opts || {}, extras: s.extras || {}, ins: s.ins || {}, smallItem: s.smallItem, regionK: region, siteK };
    const rows = c.qty > 0 ? run(c, P) : [];
    // ομαδοποίηση ανά ενότητα
    const phases = [];
    for (const r of rows) {
      let ph = phases.find(p => p.ph === r.ph);
      if (!ph) { ph = { ph: r.ph, lab: [0, 0], mat: [0, 0], rows: [] }; phases.push(ph); }
      ph.lab[0] += r.lab[0]; ph.lab[1] += r.lab[1]; ph.mat[0] += r.mat[0]; ph.mat[1] += r.mat[1]; ph.rows.push(r);
    }
    const sum = (k, i) => rows.reduce((a, r) => a + r[k][i], 0);
    const lab = [sum('lab', 0), sum('lab', 1)], mat = [sum('mat', 0), sum('mat', 1)];
    const ohP = (P.overhead || {})[c.type] || OVERHEAD[c.type];
    const oh = [(lab[0] + mat[0]) * ohP[0], (lab[1] + mat[1]) * ohP[1]];
    const sub = [lab[0] + mat[0] + oh[0], lab[1] + mat[1] + oh[1]];
    // υλικά: συγκεντρωτικά ανά κωδικό
    const matMap = {};
    rows.forEach(r => r.mats.forEach(m => {
      const x = matMap[m.id] || (matMap[m.id] = { id: m.id, l: m.l, u: m.u, qty: 0, lo: 0, hi: 0 });
      x.qty += m.qty; x.lo += m.lo; x.hi += m.hi;
    }));
    const materials = Object.values(matMap).sort((a, b) => (b.lo + b.hi) - (a.lo + a.hi));
    return { phases, lab, mat, oh, sub, materials, qty: c.qty };
  }

  // Αρχικές τιμές επιλογών για τον τύπο έργου
  function defaults(key, ctx) {
    const res = {};
    const zero = !(ctx.qty > 0);   // χωρίς έκταση όλες οι αριθμητικές τιμές και τα τικ είναι μηδέν
    (OPTIONS[key] || []).forEach(op => { res[op.id] = zero && op.kind === 'num' ? 0 : zero && op.kind === 'check' ? false : val(op.def, ctx); });
    return res;
  }

  const api = { calc, defaults, OPTIONS, EXTRAS, INS, OVERHEAD, geo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.KMODEL = api;
})(typeof window !== 'undefined' ? window : this);
