/*
  Σχηματική απεικόνιση των στοιχείων του υπολογιστή (SVG, χωρίς βιβλιοθήκες).
  Σχεδιάζεται από τις διαστάσεις που βάζει ο επισκέπτης και κλιμακώνεται ανάλογα.
  Δεν είναι σχέδιο ούτε φωτορεαλιστική εικόνα: δείχνει μόνο τάξη μεγέθους και βασικές επιλογές.
  Τα χρώματα και τα στυλ βρίσκονται στο assets/site.css (κλάσεις .v-*).
*/
(function (root) {
  const W_VB = 360, H_VB = 220, PAD = 22;
  const C30 = Math.cos(Math.PI / 6);
  const iso = (x, y, z) => [(x - y) * C30, (x + y) * 0.5 - z];
  const f1 = v => v.toFixed(1);
  const fmt = (v, d) => new Intl.NumberFormat('el-GR', { maximumFractionDigits: d == null ? 1 : d }).format(v);

  function Builder() { this.s = []; this.b = [1e9, 1e9, -1e9, -1e9]; }
  Builder.prototype.pt = function (p, r) {
    r = r || 0; const b = this.b;
    b[0] = Math.min(b[0], p[0] - r); b[1] = Math.min(b[1], p[1] - r); b[2] = Math.max(b[2], p[0] + r); b[3] = Math.max(b[3], p[1] + r);
  };
  Builder.prototype.poly = function (pts, cls) {
    pts.forEach(p => this.pt(p));
    this.s.push('<polygon class="' + cls + '" points="' + pts.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ') + '"/>');
  };
  Builder.prototype.line = function (a, b, cls) {
    this.pt(a); this.pt(b);
    this.s.push('<line class="' + cls + '" x1="' + f1(a[0]) + '" y1="' + f1(a[1]) + '" x2="' + f1(b[0]) + '" y2="' + f1(b[1]) + '"/>');
  };
  Builder.prototype.circle = function (c, r, cls) {
    this.pt(c, r);
    this.s.push('<circle class="' + cls + '" cx="' + f1(c[0]) + '" cy="' + f1(c[1]) + '" r="' + f1(r) + '"/>');
  };
  Builder.prototype.rect = function (x, y, w, h, cls) {
    this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], cls);
  };

  // Κουτί σε ισομετρική προβολή: μπροστινή όψη (y=D), δεξιά όψη (x=W) και οροφή
  function box(b, x0, y0, z0, W, D, H, wall, opts) {
    opts = opts || {};
    const P = (x, y, z) => iso(x0 + x, y0 + y, z0 + z);
    b.poly([P(W, 0, 0), P(W, D, 0), P(W, D, H), P(W, 0, H)], 'v-r ' + wall);
    b.poly([P(0, D, 0), P(W, D, 0), P(W, D, H), P(0, D, H)], 'v-f ' + wall);
    if (!opts.noTop) b.poly([P(0, 0, H), P(W, 0, H), P(W, D, H), P(0, D, H)], 'v-top');
    return P;
  }
  // Παράθυρο πάνω σε όψη: face 'f' (κατά x) ή 'r' (κατά y)
  function facade(b, P, face, W, D, u0, u1, z0, z1, cls) {
    const q = face === 'f' ? (u, z) => P(u, D, z) : (u, z) => P(W, u, z);
    b.poly([q(u0, z0), q(u1, z0), q(u1, z1), q(u0, z1)], cls);
  }

  function ground(b, x0, y0, W, D, m) {
    const P = (x, y) => iso(x, y, 0);
    b.poly([P(x0 - m, y0 - m), P(x0 + W + m, y0 - m), P(x0 + W + m, y0 + D + m), P(x0 - m, y0 + D + m)], 'v-ground');
  }

  // ---------- Κτήρια ----------
  function building(b, c) {
    const apt = c.type === 'apt';
    const fl = Math.max(1, c.floors || 1);
    const F = c.qty / fl;
    const W = Math.sqrt(F * (apt ? 1.8 : 1.4)), D = F / W;
    const FH = 3, H = FH * fl;
    ground(b, 0, 0, W, D, 1.5);
    // Αποθήκες (μικρά κουτιά πίσω από το κτήριο) και θέσεις στάθμευσης (στο έδαφος μπροστά, ή διακεκομμένες στο υπόγειο)
    const ex = c.extras || {}, ns = Math.min(Math.round(ex.store || 0), 10), pc = Math.min(Math.round(ex.parkCov || 0), 12), po = Math.min(Math.round(ex.parkOpen || 0), 12), pu = Math.min(Math.round(ex.parkUnder || 0), 12);
    const extra = [];
    const bay = (i, y, z, cls) => { const x = i * 2.6; b.poly([iso(x, y, z), iso(x + 2.4, y, z), iso(x + 2.4, y + 5, z), iso(x, y + 5, z)], cls); };
    for (let i = 0; i < po; i++) bay(i, D + 1.2, 0, 'v-bay');
    for (let i = 0; i < pc; i++) { bay(i, D + 1.2 + (po ? 6 : 0), 0, 'v-bay v-bay-cov'); }
    if (ns) extra.push(ns + (ns === 1 ? ' αποθήκη' : ' αποθήκες'));
    if (pc) extra.push(pc + ' στεγασμένες θέσεις');
    if (po) extra.push(po + ' ανοιχτές θέσεις');
    if (pu) extra.push(pu + ' θέσεις υπογείου (διακεκομμένες)');
    const P = box(b, 0, 0, 0, W, D, H, 'v-plaster');
    // ζώνες ορόφων και παράθυρα
    for (let i = 0; i < fl; i++) {
      const z = i * FH;
      if (i > 0) { b.line(P(0, D, z), P(W, D, z), 'v-band'); b.line(P(W, D, z), P(W, 0, z), 'v-band'); }
      const nf = Math.max(1, Math.round(W / (apt ? 2.6 : 3.2))), nr = Math.max(1, Math.round(D / 3.2));
      for (let k = 0; k < nf; k++) {
        const u = (k + 0.5) * W / nf;
        const door = i === 0 && k === 0;
        facade(b, P, 'f', W, D, u - 0.55, u + 0.55, z + (door ? 0.05 : 0.9), z + (door ? 2.2 : 2.1), door ? 'v-door' : 'v-win');
      }
      for (let k = 0; k < nr; k++) {
        const u = (k + 0.5) * D / nr;
        facade(b, P, 'r', W, D, u - 0.55, u + 0.55, z + 0.9, z + 2.1, 'v-win');
      }
    }
    if ((c.opts.roof) === 'tiled') {
      const rh = Math.min(W, D) * 0.32;
      b.poly([P(W, 0, H), P(W, D, H), P(W, D / 2, H + rh)], 'v-r v-plaster');
      b.poly([P(0, D / 2, H + rh), P(W, D / 2, H + rh), P(W, 0, H), P(0, 0, H)], 'v-roof2');
      b.poly([P(0, D, H), P(W, D, H), P(W, D / 2, H + rh), P(0, D / 2, H + rh)], 'v-roof');
    } else {
      const m = 0.25;
      b.poly([P(-m, -m, H), P(W + m, -m, H), P(W + m, D + m, H), P(-m, D + m, H)], 'v-slab');
    }
    for (let i = 0; i < pu; i++) bay(i, 1, -0.05, 'v-bay v-bay-under');
    for (let i = 0; i < ns; i++) box(b, W + 1.4, i * 2.8, 0, 2.4, 2.4, 2.4, 'v-store');
    return { cap: (apt ? 'Κάτοψη περίπου ' : 'Κάτοψη περίπου ') + fmt(W) + ' × ' + fmt(D) + ' μ. · ' + fl + (fl === 1 ? ' όροφος' : ' όροφοι') + ' · ύψος ≈ ' + fmt(H, 0) + ' μ.' + (extra.length ? ' · ' + extra.join(', ') : ''), k: apt ? 6 : 11 };
  }

  // ---------- Ανακαίνιση: κάτοψη με χώρους ----------
  function reno(b, c) {
    const A = c.qty, W = Math.sqrt(A * 1.4), D = A / W, o = c.opts;
    b.rect(0, 0, W, D, 'v-plan');
    const baths = Math.min(o.baths || 0, 6), bs = 2.3;
    for (let i = 0; i < baths; i++) b.rect(0.15 + (i % 3) * (bs + 0.1), 0.15 + Math.floor(i / 3) * (bs + 0.1), bs, bs, 'v-bath');
    const km = Math.min(o.kitchen || 0, Math.max(0, W - 1));
    if (km > 0) b.rect(W - km - 0.15, D - 0.75, km, 0.6, 'v-kitchen');
    const wn = Math.min(o.windows || 0, 40);
    for (let i = 0; i < wn; i++) {
      const t = (i + 0.5) / wn, per = 2 * (W + D); let d = t * per, x, y, w, h;
      if (d < W) { x = d - 0.6; y = -0.12; w = 1.2; h = 0.24; }
      else if ((d -= W) < D) { x = W - 0.12; y = d - 0.6; w = 0.24; h = 1.2; }
      else if ((d -= D) < W) { x = W - d - 0.6; y = D - 0.12; w = 1.2; h = 0.24; }
      else { d -= W; x = -0.12; y = D - d - 0.6; w = 0.24; h = 1.2; }
      b.rect(x, y, w, h, 'v-win');
    }
    const dn = Math.min(o.doors || 0, 20);
    for (let i = 0; i < dn; i++) b.circle([1 + (i + 0.5) * (W - 2) / dn, D * 0.5 + (i % 2 ? 0.8 : -0.8)], 0.45, 'v-door');
    const ac = Math.min(o.ac || 0, 12);
    for (let i = 0; i < ac; i++) b.circle([(i + 0.5) * W / ac, D * 0.5], 0.3, 'v-ac');
    const bits = [];
    if (baths) bits.push(baths + ' μπάνια');
    if (km > 0) bits.push('κουζίνα ' + fmt(km) + ' μ.');
    if (wn) bits.push(wn + ' κουφώματα');
    if (dn) bits.push(dn + ' πόρτες');
    if (ac) bits.push(ac + ' κλιματιστικά');
    return { cap: 'Κάτοψη ≈ ' + fmt(W) + ' × ' + fmt(D) + ' μ.' + (bits.length ? ' · ' + bits.join(', ') : ''), k: 14 };
  }

  // ---------- Μικροκατασκευές ----------
  function bbq(b, c) {
    const s = { small: 1.2, mid: 2, large: 3 }[c.opts.size] || 2;
    const n = Math.max(1, Math.min(Math.round(c.qty), 20)), shown = Math.min(n, 3);
    const cls = c.opts.clad === 'plaster' ? 'v-plaster' : 'v-stone';
    const bw = Math.min(1.4, s * 0.7), gap = 1.2;
    for (let i = 0; i < shown; i++) {
      const x = i * (s + 0.4 + gap);
      b.rect(x - 0.1, -0.12, s + 0.2, 0.12, 'v-slab');
      b.rect(x, 0, bw, 0.95, 'v-f ' + cls);
      b.rect(x + 0.1, 0.95, bw - 0.2, 0.95, 'v-f ' + cls);
      b.rect(x + 0.3, 1.1, bw - 0.6, 0.55, 'v-fire');
      b.rect(x + bw / 2 - 0.2, 1.9, 0.4, 1.0, 'v-f ' + cls);
      if (s > bw + 0.1) { b.rect(x + bw, 0, s - bw, 0.9, 'v-f ' + cls); b.rect(x + bw - 0.05, 0.9, s - bw + 0.05, 0.1, 'v-top'); }
    }
    return { cap: (n === 1 ? 'Χτιστό barbeque, μήκος ≈ ' : n + ' barbeque, μήκος ≈ ') + fmt(s) + ' μ. (όψη)', k: 60, flat: true };
  }
  function pergola(b, c) {
    const A = c.qty, W = Math.sqrt(A * 1.3), D = A / W, H = 2.6, o = c.opts;
    ground(b, 0, 0, W, D, 0.8);
    const P = (x, y, z) => iso(x, y, z), top = [P(0, 0, H), P(W, 0, H), P(W, D, H), P(0, D, H)];
    const fr = 'v-frame ' + (o.frame === 'wood' ? 'v-wood' : o.frame === 'steel' ? 'v-steel' : 'v-alu');
    b.line(P(0, 0, 0), P(0, 0, H), fr); b.line(P(W, 0, 0), P(W, 0, H), fr); b.line(P(0, D, 0), P(0, D, H), fr);
    if (o.cover === 'polycarb' || o.cover === 'awning') b.poly(top, o.cover === 'awning' ? 'v-awning' : 'v-poly');
    const ns = o.cover === 'reed' ? Math.round(W / 0.12) : o.cover === 'louvers' ? Math.round(W / 0.3) : Math.round(W / 0.7);
    if (o.cover !== 'polycarb' && o.cover !== 'awning') for (let i = 0; i <= ns; i++) { const x = W * i / ns; b.line(P(x, 0, H), P(x, D, H), o.cover === 'louvers' ? 'v-louver' : o.cover === 'reed' ? 'v-reed' : fr); }
    b.line(top[0], top[1], fr); b.line(top[1], top[2], fr); b.line(top[2], top[3], fr); b.line(top[3], top[0], fr);
    b.line(P(W, D, 0), P(W, D, H), fr);
    return { cap: 'Πέργκολα ≈ ' + fmt(W) + ' × ' + fmt(D) + ' μ., ύψος ≈ 2,6 μ.', k: 18 };
  }
  function fence(b, c) {
    const L = c.qty, kind = c.opts.kind || 'rail', h = kind === 'stone' ? 1.2 : kind === 'mesh' ? 1.5 : 1.8;
    const np = Math.max(2, Math.round(L / 2.5) + 1), gates = Math.min(c.opts.gates || 0, 6);
    b.rect(0, -0.05, L, 0.05, 'v-slab');
    if (kind === 'stone') b.rect(0, 0, L, h, 'v-f v-stone');
    if (kind === 'rail') b.rect(0, 0, L, 0.6, 'v-f v-plaster');
    if (kind === 'mesh') { for (let x = 0; x <= L; x += Math.max(0.35, L / 80)) b.line([x, 0], [x, h], 'v-mesh'); b.line([0, h * 0.5], [L, h * 0.5], 'v-mesh'); }
    for (let i = 0; i < np; i++) {
      const x = L * i / (np - 1);
      b.line([x, 0], [x, h], 'v-frame v-steel');
      if (kind === 'rail') b.line([x, 0.6], [x, h], 'v-bar');
    }
    if (kind === 'rail') { b.line([0, h], [L, h], 'v-frame v-steel'); b.line([0, 0.65], [L, 0.65], 'v-frame v-steel'); }
    for (let i = 0; i < gates; i++) { const x = L * (i + 1) / (gates + 1) - 1.5; b.rect(Math.max(0, x), 0, Math.min(3, L), h * 0.95, 'v-gate'); }
    return { cap: 'Περίφραξη ' + fmt(L, 0) + ' μ.μ., ύψος ≈ ' + fmt(h) + ' μ. (όψη)' + (gates ? ' · ' + gates + ' αυλόπορτες' : ''), k: 30, flat: true };
  }
  function shed(b, c) {
    const A = c.qty, W = Math.sqrt(A * 1.3), D = A / W, H = 2.3, kind = c.opts.kind || 'wood';
    ground(b, 0, 0, W, D, 0.8);
    const P = box(b, 0, 0, 0, W, D, H, kind === 'wood' ? 'v-wood' : kind === 'metal' ? 'v-metal' : 'v-plaster', { noTop: true });
    facade(b, P, 'f', W, D, W * 0.12, W * 0.12 + 0.9, 0, 2.0, 'v-door');
    b.poly([iso(-0.2, -0.2, H + 0.5), iso(W + 0.2, -0.2, H + 0.5), iso(W + 0.2, D + 0.2, H), iso(-0.2, D + 0.2, H)], 'v-roof');
    return { cap: 'Αποθήκη ≈ ' + fmt(W) + ' × ' + fmt(D) + ' μ.', k: 30 };
  }
  function pool(b, c) {
    const A = c.qty, W = Math.sqrt(A * 1.9), D = A / W, m = 0.5;
    b.rect(-m, -m, W + 2 * m, D + 2 * m, 'v-coping');
    b.rect(0, 0, W, D, 'v-water');
    for (let i = 1; i < 4; i++) b.line([W * 0.1, D * i / 4], [W * 0.9, D * i / 4], 'v-ripple');
    b.circle([W - 0.4, D * 0.5], 0.22, 'v-ladder');
    return { cap: 'Πισίνα ≈ ' + fmt(W) + ' × ' + fmt(D) + ' μ. (κάτοψη)', k: 18 };
  }

  const DRAW = { house: building, apt: building, reno, bbq, pergola, fence, shed, pool };

  function barLength(pxPerM) {
    const steps = [0.5, 1, 2, 5, 10, 20, 50, 100, 200];
    for (const s of steps) if (s * pxPerM >= 50) return s;
    return 200;
  }

  function render(svg, capEl, c) {
    const key = c.type === 'small' ? c.smallItem : c.type;
    const ghost = !(c.qty > 0);
    const cc = ghost ? { type: 'house', qty: 100, floors: 1, opts: {} } : c;
    const b = new Builder();
    const info = DRAW[ghost ? 'house' : key](b, cc);
    const bb = b.b.slice();
    const fy = info.flat ? -1 : 1;                    // όψεις: ο άξονας y δείχνει προς τα πάνω
    if (fy < 0) { const t = bb[1]; bb[1] = -bb[3]; bb[3] = -t; }
    const w = Math.max(1e-3, bb[2] - bb[0]), h = Math.max(1e-3, bb[3] - bb[1]);
    const fit = Math.min((W_VB - 2 * PAD) / w, (H_VB - 2 * PAD - 14) / h);
    const sc = Math.min(fit, info.k);
    const tx = W_VB / 2 - (bb[0] + w / 2) * sc, ty = (H_VB - 14) / 2 - (bb[1] + h / 2) * sc;
    let out = '<g class="' + (ghost ? 'ghost' : '') + '" transform="translate(' + f1(tx) + ' ' + f1(ty) + ') scale(' + sc.toFixed(3) + ' ' + (fy * sc).toFixed(3) + ')">' + b.s.join('') + '</g>';
    if (!ghost) {
      // κλίμακα: για ισομετρικές όψεις 1 μ. στον άξονα ≈ 0,87 px ανά μονάδα, εδώ δίνουμε απλή ένδειξη κατά τον οριζόντιο άξονα
      const pm = info.flat || key === 'reno' || key === 'pool' ? sc : sc * C30;
      const L = barLength(pm), px = L * pm;
      out += '<g class="v-scale"><line x1="14" y1="' + (H_VB - 14) + '" x2="' + f1(14 + px) + '" y2="' + (H_VB - 14) + '"/><line x1="14" y1="' + (H_VB - 18) + '" x2="14" y2="' + (H_VB - 10) + '"/><line x1="' + f1(14 + px) + '" y1="' + (H_VB - 18) + '" x2="' + f1(14 + px) + '" y2="' + (H_VB - 10) + '"/><text x="' + f1(20 + px) + '" y="' + (H_VB - 10) + '">' + fmt(L) + ' μ.</text></g>';
    }
    svg.innerHTML = out;
    capEl.textContent = ghost ? 'Βάλε τα στοιχεία του έργου και θα εμφανιστεί εδώ μια σχηματική απεικόνιση σε κλίμακα.' : info.cap;
  }

  root.KVIZ = { render };
})(window);
