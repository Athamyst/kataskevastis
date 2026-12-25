/* Επικοινωνία με τα δεδομένα. Δύο υλοποιήσεις με τις ίδιες μεθόδους:
   Supabase (κανονική λειτουργία) και επίδειξη (localStorage, φανταστικά δεδομένα). */
(function () {
  var cfg = window.PLATFORM_CONFIG;
  var MAX_PHOTOS = 6;

  function fail(code) { var e = new Error(code); e.code = code; return e; }

  // ------------------------------------------------------------ Supabase
  function live() {
    var sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey);
    var bucket = sb.storage.from('pro-photos');

    async function ok(query) {
      var r = await query;
      if (r.error) {
        if (r.error.code === '23505' && /afm/.test(r.error.message)) throw fail('afm_taken');
        throw fail(r.error.message || 'server');
      }
      return r.data;
    }
    async function post(path, body, token) {
      var headers = { 'content-type': 'application/json' };
      if (token) headers.authorization = 'Bearer ' + token;
      var r = await fetch(path, { method: 'POST', headers: headers, body: JSON.stringify(body) });
      if (r.status === 429) throw fail('too_many');
      var data = await r.json().catch(function () { return {}; });
      if (!r.ok) throw fail(data.error || 'server');
      return data;
    }
    async function withPhotos(list) {
      var paths = list.flatMap(function (p) { return p.pro_photos.map(function (f) { return f.path; }); });
      var urls = {};
      if (paths.length) {
        (await ok(bucket.createSignedUrls(paths, 3600))).forEach(function (u) { if (u.signedUrl) urls[u.path] = u.signedUrl; });
      }
      return list.map(function (p) {
        return {
          id: p.id, display_name: p.display_name, about: p.about, years: p.years_experience, status: p.status,
          rating_avg: p.rating_avg, rating_count: p.rating_count,
          specialties: p.pro_specialties.map(function (s) { return s.specialty; }),
          areas: p.pro_areas.map(function (a) { return a.area; }),
          photos: p.pro_photos.map(function (f) { return { id: f.id, path: f.path, approved: f.approved, url: urls[f.path] || '' }; }),
          afm: p.pro_private && p.pro_private.afm, phone: p.pro_private && p.pro_private.phone,
          reason: p.pro_private && p.pro_private.status_reason, needs_review: p.pro_private && p.pro_private.needs_review
        };
      });
    }
    var PUBLIC = 'id, display_name, about, years_experience, status, rating_avg, rating_count, pro_specialties(specialty), pro_areas(area), pro_photos(id, path, approved)';
    var OWN = PUBLIC + ', pro_private(afm, phone, status_reason, needs_review)';
    var REQUEST = 'id, specialty, area, city, description, timing, budget, name, email, phone, status, created_at, confirmed_at, lat, lng';

    var api = {
      session: async function () {
        var s = (await sb.auth.getSession()).data.session;
        return s ? { id: s.user.id, email: s.user.email, token: s.access_token } : null;
      },
      sendCode: async function (email) {
        await ok(sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.origin + '/platforma/pinakas.html' } }));
      },
      verifyCode: async function (email, code) { await ok(sb.auth.verifyOtp({ email: email, token: code, type: 'email' })); },
      signOut: async function () { await sb.auth.signOut(); },
      isAdmin: async function () { return ok(sb.rpc('is_admin')); },

      searchPros: async function (f) {
        var q = sb.from('pros').select(PUBLIC + (f.specialty ? ', fs:pro_specialties!inner(specialty)' : '') + (f.area ? ', fa:pro_areas!inner(area)' : ''))
          .eq('status', 'approved').order('display_name').limit(100);
        if (f.specialty) q = q.eq('fs.specialty', f.specialty);
        if (f.area) q = q.eq('fa.area', f.area);
        return withPhotos(await ok(q));
      },
      getPro: async function (id) {
        if (!/^[0-9a-f-]{36}$/.test(id)) return null;
        return (await withPhotos(await ok(sb.from('pros').select(PUBLIC).eq('id', id).eq('status', 'approved'))))[0] || null;
      },
      proReviews: function (id) {
        return ok(sb.from('reviews').select('specialty, rating, body, author_name, created_at').eq('pro_id', id).eq('status', 'approved')
          .order('created_at', { ascending: false }).limit(100));
      },
      myProfile: async function () {
        var me = await api.session();
        return (await withPhotos(await ok(sb.from('pros').select(OWN).eq('id', me.id))))[0] || null;
      },
      saveProfile: function (p) {
        return ok(sb.rpc('save_profile', {
          p_display_name: p.display_name, p_about: p.about, p_years: p.years, p_afm: p.afm, p_phone: p.phone,
          p_specialties: p.specialties, p_areas: p.areas, p_terms_version: cfg.termsVersion
        }));
      },
      addPhoto: async function (blob) {
        var me = await api.session();
        var path = me.id + '/' + crypto.randomUUID() + '.jpg';
        await ok(bucket.upload(path, blob, { contentType: 'image/jpeg' }));
        try {
          await ok(sb.from('pro_photos').insert({ pro_id: me.id, path: path }));
        } catch (e) {
          await bucket.remove([path]);
          throw e;
        }
      },
      removePhoto: async function (photo) {
        await ok(bucket.remove([photo.path]));
        await ok(sb.from('pro_photos').delete().eq('id', photo.id));
      },
      deleteAccount: async function () {
        var me = await api.session();
        var files = await ok(bucket.list(me.id));
        if (files.length) await ok(bucket.remove(files.map(function (f) { return me.id + '/' + f.name; })));
        await ok(sb.rpc('delete_my_account'));
        await sb.auth.signOut({ scope: 'local' });
      },
      myRequests: async function () {
        var me = await api.session();
        var list = await ok(sb.from('request_matches').select('created_at, requests(' + REQUEST + ')').eq('pro_id', me.id)
          .order('created_at', { ascending: false }).limit(100));
        return list.map(function (m) { return m.requests; }).filter(Boolean);
      },

      createRequest: function (r) { return post('/api/request', r); },
      confirmRequest: function (token) { return post('/api/confirm', { token: token }); },
      reviewForm: function (token) { return post('/api/feedback', { token: token }); },
      sendReview: function (r) { return post('/api/feedback', r); },

      adminPros: async function () {
        return withPhotos(await ok(sb.from('pros').select(OWN).order('created_at', { ascending: false }).limit(500)));
      },
      adminRequests: function () {
        return ok(sb.from('requests').select(REQUEST + ', request_matches(pro_id)').order('created_at', { ascending: false }).limit(200))
          .then(function (l) { return l.map(function (r) { r.matches = r.request_matches.length; return r; }); });
      },
      review: async function (id, status, reason) {
        var me = await api.session();
        return post('/api/review', { pro: id, status: status, reason: reason }, me.token);
      },
      adminReviews: async function () {
        var list = await ok(sb.from('reviews').select('id, specialty, rating, body, author_name, status, status_reason, created_at, pros(display_name), requests(name, email, phone)')
          .order('created_at', { ascending: false }).limit(200));
        return list.map(function (r) { return Object.assign(r, { pro_name: r.pros.display_name, customer: r.requests, reason: r.status_reason }); });
      },
      decideReview: async function (id, status, reason) {
        var me = await api.session();
        return post('/api/feedback-review', { review: id, status: status, reason: reason }, me.token);
      }
    };
    return api;
  }

  // ------------------------------------------------------------ Επίδειξη
  function demo() {
    var KEY = 'platforma-epideixi';
    function seed() {
      function pro(id, name, about, years, specialties, areas, status) {
        return { id: id, display_name: name, about: about, years: years, specialties: specialties, areas: areas, photos: [],
          status: status || 'approved', needs_review: status === 'pending', afm: '000000000', phone: '2100000000', reason: null };
      }
      return {
        user: null,
        pros: [
          pro('d1', 'Δείγμα: Ανακαινίσεις Α', 'Φανταστικό προφίλ για επίδειξη. Ολική ανακαίνιση διαμερισμάτων, μπάνια και κουζίνες, με γραπτό χρονοδιάγραμμα και ένα πρόσωπο επικοινωνίας.', 14, ['anakainiseis', 'plakidia', 'elaiochromatismoi'], ['kentrikos-tomeas', 'voreios-tomeas', 'notios-tomeas']),
          pro('d2', 'Δείγμα: Μονώσεις Β', 'Φανταστικό προφίλ για επίδειξη. Θερμοπρόσοψη και στεγανοποίηση δωμάτων σε μονοκατοικίες και πολυκατοικίες.', 9, ['thermoprosopsi', 'steganopoiisi', 'thermomonosi'], ['anatoliki-attiki', 'voreios-tomeas', 'evvoia']),
          pro('d3', 'Δείγμα: Υδραυλικός Γ', 'Φανταστικό προφίλ για επίδειξη. Υδραυλικές εγκαταστάσεις, ενδοδαπέδια θέρμανση και αντλίες θερμότητας.', 21, ['ydravlikes-egkatastaseis', 'thermansi', 'antlies-thermotitas'], ['drama', 'kavala', 'xanthi']),
          pro('d4', 'Δείγμα: Τεχνική Εταιρεία Δ', 'Φανταστικό προφίλ για επίδειξη. Ανέγερση κατοικιών από τα θεμέλια έως το κλειδί στο χέρι.', 30, ['genikos-ergolavos', 'skyrodemata', 'chomatourgika'], ['thessaloniki', 'chalkidiki', 'kilkis']),
          pro('d5', 'Δείγμα: Ηλεκτρολόγος Ε', 'Φανταστικό προφίλ για επίδειξη που περιμένει έγκριση από τον διαχειριστή.', 6, ['ilektrologika', 'exypno-spiti'], ['peiraias'], 'pending')
        ],
        requests: [],
        reviews: [
          { id: 'k1', pro_id: 'd1', specialty: 'anakainiseis', rating: 5, body: 'Φανταστική κριτική για επίδειξη. Τελείωσαν στην ώρα τους και η τελική τιμή ήταν ίδια με την προσφορά.', author_name: 'Δείγμα Μ.', status: 'approved', created_at: '2026-11-20T10:00:00Z' },
          { id: 'k2', pro_id: 'd1', specialty: 'plakidia', rating: 3, body: 'Φανταστική κριτική για επίδειξη. Καλή δουλειά στα πλακάκια, αλλά με καθυστέρηση δύο εβδομάδων.', author_name: 'Δείγμα Ν.', status: 'approved', created_at: '2026-11-02T10:00:00Z' }
        ]
      };
    }
    var state;
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
    if (!state || !state.reviews) state = seed();
    function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
    function mine() { return state.pros.find(function (p) { return p.id === 'me'; }); }
    function copy(x) { return JSON.parse(JSON.stringify(x === undefined ? null : x)); }
    function publicView(p) { p = copy(p); p.photos = p.photos.filter(function (f) { return f.approved; }); return rated(p); }
    function rated(p) {
      var l = state.reviews.filter(function (r) { return r.pro_id === p.id && r.status === 'approved'; });
      p.rating_count = l.length;
      p.rating_avg = l.length ? Math.round(l.reduce(function (s, r) { return s + r.rating; }, 0) / l.length * 10) / 10 : null;
      return p;
    }
    function validAfm(v) {
      if (!/^\d{9}$/.test(v) || v === '000000000') return false;
      var sum = 0;
      for (var i = 0; i < 8; i++) sum += v[i] * Math.pow(2, 8 - i);
      return sum % 11 % 10 === +v[8];
    }

    return {
      demo: true,
      reset: function () { localStorage.removeItem(KEY); },
      session: async function () { return state.user ? { id: 'me', email: state.user } : null; },
      sendCode: async function (email) { state.pendingEmail = email; save(); },
      verifyCode: async function () { state.user = state.pendingEmail; save(); },
      signOut: async function () { state.user = null; save(); },
      isAdmin: async function () { return true; },
      searchPros: async function (f) {
        return state.pros.filter(function (p) {
          return p.status === 'approved' && (!f.specialty || p.specialties.includes(f.specialty)) && (!f.area || p.areas.includes(f.area));
        }).sort(function (a, b) { return a.display_name.localeCompare(b.display_name, 'el'); }).map(publicView);
      },
      getPro: async function (id) {
        var p = state.pros.find(function (x) { return x.id === id && x.status === 'approved'; });
        return p ? publicView(p) : null;
      },
      proReviews: async function (id) { return copy(state.reviews.filter(function (r) { return r.pro_id === id && r.status === 'approved'; })); },
      myProfile: async function () { return copy(mine()); },
      saveProfile: async function (p) {
        if (!validAfm(p.afm)) throw fail('pro_private_afm_valid');
        var old = mine();
        if (old && old.status === 'suspended') throw fail('suspended');
        var status = old && old.status === 'approved' && old.afm === p.afm ? 'approved' : 'pending';
        var next = Object.assign({ id: 'me', photos: [], reason: null }, old, copy(p), { status: status, needs_review: true });
        state.pros = state.pros.filter(function (x) { return x.id !== 'me'; }).concat(next);
        save();
        return status;
      },
      addPhoto: async function (blob) {
        var me = mine();
        if (me.photos.length >= MAX_PHOTOS) throw fail('too_many_photos');
        var url = await new Promise(function (done) { var r = new FileReader(); r.onload = function () { done(r.result); }; r.readAsDataURL(blob); });
        me.photos.push({ id: String(Date.now()), url: url, approved: false });
        try { save(); } catch (e) { me.photos.pop(); throw fail('demo_full'); }
      },
      removePhoto: async function (photo) { var me = mine(); me.photos = me.photos.filter(function (f) { return f.id !== photo.id; }); save(); },
      deleteAccount: async function () { state.pros = state.pros.filter(function (p) { return p.id !== 'me'; }); state.reviews = state.reviews.filter(function (r) { return r.pro_id !== 'me'; }); state.user = null; save(); },
      myRequests: async function () { return copy(state.requests.filter(function (r) { return r.to.includes('me'); })); },
      createRequest: async function (r) {
        var id = String(Date.now());
        state.requests.unshift(Object.assign({}, r, { id: id, status: 'unconfirmed', created_at: new Date().toISOString(), confirmed_at: null, to: [], matches: 0 }));
        save();
        return { ok: true, demoToken: id };
      },
      confirmRequest: async function (token) {
        var r = state.requests.find(function (x) { return x.id === token; });
        if (!r) throw fail('expired');
        if (r.confirmed_at) return { ok: true, already: true };
        r.to = state.pros.filter(function (p) { return p.status === 'approved' && p.specialties.includes(r.specialty) && p.areas.includes(r.area); })
          .sort(function (a, b) { return (b.id === r.preferred_pro) - (a.id === r.preferred_pro); }).slice(0, 5).map(function (p) { return p.id; });
        r.matches = r.to.length;
        r.status = r.matches ? 'sent' : 'unmatched';
        r.confirmed_at = new Date().toISOString();
        save();
        return { ok: true, count: r.matches, demoToken: r.matches ? r.id : null };
      },
      reviewForm: async function (token) {
        var r = state.requests.find(function (x) { return x.id === token && x.matches; });
        if (!r) throw fail('expired');
        return copy({ specialty: window.PLATFORM_CATALOG.specialtyName[r.specialty], date: r.confirmed_at, name: r.name, pros: r.to.map(function (id) {
          var v = state.reviews.find(function (x) { return x.request_id === token && x.pro_id === id; });
          return { id: id, name: state.pros.find(function (p) { return p.id === id; }).display_name, status: v ? v.status : null };
        }) });
      },
      sendReview: async function (d) {
        var r = state.requests.find(function (x) { return x.id === d.token; });
        state.reviews = state.reviews.filter(function (x) { return !(x.request_id === d.token && x.pro_id === d.pro); });
        state.reviews.unshift({ id: String(Date.now()), pro_id: d.pro, request_id: d.token, specialty: r.specialty, rating: d.rating, body: d.body, author_name: d.name, status: 'pending', created_at: new Date().toISOString() });
        save();
        return { ok: true };
      },
      adminPros: async function () { return copy(state.pros.slice().reverse()); },
      adminRequests: async function () { return copy(state.requests); },
      adminReviews: async function () {
        return copy(state.reviews).map(function (r) {
          var q = state.requests.find(function (x) { return x.id === r.request_id; }), p = state.pros.find(function (x) { return x.id === r.pro_id; });
          return Object.assign(r, { pro_name: p ? p.display_name : 'Διαγραμμένο προφίλ', customer: q || null });
        });
      },
      decideReview: async function (id, status, reason) {
        var r = state.reviews.find(function (x) { return x.id === id; });
        r.status = status;
        r.reason = status === 'rejected' ? reason : null;
        save();
        return { ok: true, emailed: true };
      },
      review: async function (id, status, reason) {
        var p = state.pros.find(function (x) { return x.id === id; });
        p.status = status;
        p.needs_review = false;
        p.reason = status === 'approved' ? null : reason;
        if (status === 'approved') p.photos.forEach(function (f) { f.approved = true; });
        save();
        return { ok: true, emailed: true };
      }
    };
  }

  window.PLATFORM_API = cfg.demo ? demo() : live();
  window.PLATFORM_API.MAX_PHOTOS = MAX_PHOTOS;
})();
