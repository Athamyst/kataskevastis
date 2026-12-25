/* Λογική των σελίδων της πλατφόρμας. Κάθε σελίδα δηλώνει το όνομά της στο <body data-page>. */
(function () {
  var api = window.PLATFORM_API, cfg = window.PLATFORM_CONFIG, cat = window.PLATFORM_CATALOG;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.from((el || document).querySelectorAll(s)); };
  var params = new URLSearchParams(location.search);

  var TIMING = { amesa: 'Άμεσα', mina: 'Μέσα στον επόμενο μήνα', trimino: 'Σε 1 έως 3 μήνες', arg: 'Αργότερα, μαζεύω τιμές' };
  var STATUS = { pending: 'Περιμένει έγκριση', approved: 'Δημόσιο', rejected: 'Χρειάζεται διορθώσεις', suspended: 'Σε αναστολή' };
  var REQUEST_STATUS = { unconfirmed: 'Ανεπιβεβαίωτο', sent: 'Στάλθηκε', unmatched: 'Χωρίς διαθέσιμο επαγγελματία' };
  var REVIEW_STATUS = { pending: 'Περιμένει έγκριση', approved: 'Δημόσια', rejected: 'Απορρίφθηκε' };
  var ERRORS = {
    afm_taken: 'Υπάρχει ήδη λογαριασμός με αυτό το ΑΦΜ.',
    pro_private_afm_valid: 'Το ΑΦΜ δεν είναι σωστό. Έλεγξε τα 9 ψηφία.',
    pro_private_phone_check: 'Το τηλέφωνο δεν είναι σωστό.',
    suspended: 'Ο λογαριασμός είναι σε αναστολή. Γράψε μας στο info@kataskevastis.gr.',
    too_many_photos: 'Μπορείς να έχεις έως ' + api.MAX_PHOTOS + ' φωτογραφίες.',
    demo_full: 'Η επίδειξη κρατά λίγες φωτογραφίες στον browser. Δοκίμασε μικρότερη.',
    bad_photo: 'Το αρχείο δεν διαβάζεται ως φωτογραφία. Δοκίμασε JPG ή PNG.',
    too_many: 'Πολλές προσπάθειες. Δοκίμασε ξανά σε λίγα λεπτά.',
    invalid: 'Κάποιο πεδίο δεν είναι σωστό. Έλεγξε email και τηλέφωνο.',
    consent: 'Χρειάζεται η συγκατάθεσή σου για να σταλεί το αίτημα.',
    email: 'Δεν μπορέσαμε να στείλουμε email σε αυτή τη διεύθυνση. Έλεγξέ την και δοκίμασε ξανά.',
    expired: 'Ο σύνδεσμος δεν ισχύει πια. Στείλε νέο αίτημα.',
    own_review: 'Δεν μπορείς να γράψεις κριτική για το δικό σου προφίλ.',
    already_reviewed: 'Έχεις ήδη γράψει κριτική για αυτόν τον επαγγελματία.',
    forbidden: 'Δεν έχεις πρόσβαση σε αυτή την ενέργεια.',
    reason_required: 'Γράψε αιτιολογία με τουλάχιστον 10 χαρακτήρες.'
  };

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function errorText(e) {
    var hit = Object.keys(ERRORS).find(function (k) { return e.code === k || (/_/.test(k) && String(e.message).includes(k)); });
    if (!hit) console.error(e);
    return hit ? ERRORS[hit] : 'Κάτι πήγε στραβά. Δοκίμασε ξανά σε λίγο.';
  }
  function say(el, text, kind) { el.textContent = text; el.className = 'msg ' + (kind || 'error'); el.hidden = !text; }
  function date(v) { return new Date(v).toLocaleDateString('el-GR', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function names(slugs, map) { return slugs.map(function (s) { return map[s] || s; }); }
  function chips(list) { return '<ul class="chips">' + list.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'; }
  function options(groups, only) {
    return groups.map(function (g) {
      var items = g.items.filter(function (i) { return !only || only.includes(i[0]); });
      return items.length ? '<optgroup label="' + esc(g.label) + '">' + items.map(function (i) {
        return '<option value="' + i[0] + '">' + esc(i[1]) + '</option>';
      }).join('') + '</optgroup>' : '';
    }).join('');
  }
  function fillSelect(select, groups, value, only) {
    select.insertAdjacentHTML('beforeend', options(groups, only));
    if (value && select.querySelector('option[value="' + CSS.escape(value) + '"]')) select.value = value;
  }
  // Εκτελεί μια ενέργεια με το κουμπί κλειδωμένο, ώστε να μη σταλεί δύο φορές.
  async function busy(btn, msg, work) {
    if (btn.disabled) return;
    btn.disabled = true;
    say(msg, '');
    try { await work(); } catch (e) { say(msg, errorText(e)); } finally { btn.disabled = false; }
  }
  function photosHtml(photos, name) {
    return photos.length ? '<div class="photos">' + photos.map(function (f, i) {
      return '<a href="' + esc(f.url) + '" target="_blank" rel="noopener"><img src="' + esc(f.url) + '" alt="Έργο ' + (i + 1) + ', ' + esc(name) + '" loading="lazy"></a>';
    }).join('') + '</div>' : '';
  }
  function years(n) { return n == null ? '' : n === 1 ? '1 έτος εμπειρίας' : n + ' έτη εμπειρίας'; }

  function stars(n) { return '<span class="stars" role="img" aria-label="' + n + ' στα 5">' + '★★★★★☆☆☆☆☆'.slice(5 - n, 10 - n) + '</span>'; }
  function score(p) {
    if (!p.rating_count) return '';
    return '<span class="score"><span class="stars" aria-hidden="true">★</span> ' + esc(Number(p.rating_avg).toLocaleString('el-GR', { minimumFractionDigits: 1 })) + ' στα 5 (' +
      (p.rating_count === 1 ? '1 κριτική' : p.rating_count + ' κριτικές') + ')</span>';
  }

  var pages = {
    katalogos: async function () {
      var form = $('#filters'), out = $('#results'), count = $('#count'), turn = 0;
      fillSelect(form.specialty, cat.specialties, params.get('eidikotita'));
      fillSelect(form.area, cat.areas, params.get('perioxi'));
      async function show() {
        var mine = ++turn, f = { specialty: form.specialty.value, area: form.area.value };
        var q = new URLSearchParams();
        if (f.specialty) q.set('eidikotita', f.specialty);
        if (f.area) q.set('perioxi', f.area);
        history.replaceState(null, '', location.pathname + (q.size ? '?' + q : ''));
        var ask = '/platforma/aitima.html' + (q.size ? '?' + q : '');
        $('#ask').href = ask;
        var list = await api.searchPros(f);
        if (mine !== turn) return; // ήρθε νεότερη αναζήτηση
        count.textContent = list.length === 1 ? '1 επαγγελματίας' : list.length + ' επαγγελματίες';
        out.innerHTML = list.length ? list.map(function (p) {
          return '<a class="card pro-card" href="/platforma/profil.html?id=' + esc(p.id) + '">' +
            (p.photos[0] ? '<img src="' + esc(p.photos[0].url) + '" alt="" loading="lazy">' : '') +
            '<span class="t">' + esc(p.display_name) + '</span>' +
            score(p) +
            '<span class="d">' + esc([years(p.years), names(p.areas.slice(0, 3), cat.areaName).join(', ') + (p.areas.length > 3 ? ' και άλλες ' + (p.areas.length - 3) : '')].filter(Boolean).join(' · ')) + '</span>' +
            chips(names(p.specialties.slice(0, 4), cat.specialtyName)) +
            '<span class="go">Δες το προφίλ</span></a>';
        }).join('') : '<div class="panel empty"><h2>Δεν βρέθηκε επαγγελματίας</h2><p>Δοκίμασε διπλανή περιοχή ή συγγενική ειδικότητα.</p></div>';
      }
      form.addEventListener('change', function () { show().catch(function (e) { count.textContent = errorText(e); }); });
      form.addEventListener('submit', function (e) { e.preventDefault(); });
      await show();
    },

    profil: async function () {
      var p = await api.getPro(params.get('id') || '');
      var out = $('#profile'), reviews = p ? await api.proReviews(p.id) : [];
      if (!p) { out.innerHTML = '<h2>Το προφίλ δεν βρέθηκε</h2><p>Ίσως δεν είναι πια δημόσιο. <a href="/platforma/">Επιστροφή στον κατάλογο</a></p>'; return; }
      document.title = p.display_name + ' | kataskevastis.gr';
      $('h1').textContent = p.display_name;
      $('#sub').textContent = years(p.years);
      out.innerHTML = '<h2>Περιγραφή</h2><p class="pre">' + esc(p.about) + '</p>' +
        (p.photos.length ? '<h2>Έργα</h2>' + photosHtml(p.photos, p.display_name) : '') +
        '<h2>Ειδικότητες</h2>' + chips(names(p.specialties, cat.specialtyName)) +
        '<h2>Περιοχές</h2>' + chips(names(p.areas, cat.areaName)) +
        '<h2 id="kritikes">Κριτικές</h2>' + (reviews.length ? '<p>' + score(p) + '</p>' + reviews.map(function (r) {
          return '<article class="opinion">' + stars(r.rating) + ' <b>' + esc(r.author_name) + '</b><p class="d">' + esc(cat.specialtyName[r.specialty]) + ' · ' + date(r.created_at) +
            '</p><p class="pre">' + esc(r.body) + '</p></article>';
        }).join('') : '<p>Δεν υπάρχουν κριτικές ακόμη.</p>') +
        '<p class="note">Κριτική γράφει μόνο όποιος έστειλε αίτημα που έφτασε στον επαγγελματία. Δεν ελέγχουμε αν έγινε τελικά το έργο. Κάθε κριτική εξετάζεται πριν δημοσιευτεί, και δημοσιεύουμε θετικές και αρνητικές. <a href="/platforma/oroi.html#kritikes">Κανόνες</a></p>' +
        '<div class="cta-box"><p>Θέλεις προσφορά;</p><a class="btn" href="/platforma/aitima.html?pro=' + esc(p.id) + '">Στείλε αίτημα</a></div>' +
        '<p class="note">Τα στοιχεία του προφίλ τα δηλώνει ο επαγγελματίας. Ζήτησε άδειες, ασφάλιση και γραπτή προσφορά πριν συμφωνήσεις. ' +
        '<a href="mailto:info@kataskevastis.gr?subject=' + encodeURIComponent('Αναφορά προφίλ ' + p.id) + '">Αναφορά προφίλ</a></p>';
    },

    aitima: async function () {
      var form = $('#request'), msg = $('#msg');
      var pro = params.get('pro') ? await api.getPro(params.get('pro')) : null;
      fillSelect(form.specialty, cat.specialties, params.get('eidikotita') || (pro && pro.specialties.length === 1 && pro.specialties[0]), pro && pro.specialties);
      fillSelect(form.area, cat.areas, params.get('perioxi') || (pro && pro.areas.length === 1 && pro.areas[0]), pro && pro.areas);
      if (pro) {
        $('#chosen').hidden = false;
        $('#chosen').textContent = 'Το αίτημα θα σταλεί στον επαγγελματία «' + pro.display_name + '» και σε έως 4 ακόμη με την ίδια ειδικότητα στην περιοχή σου.';
      }
      var place = null, picker, state = $('#mapState');
      function picked(p) {
        place = p;
        $('#mapClear').disabled = !p;
        state.textContent = p ? 'Η τοποθεσία επιλέχθηκε. Σύρε την πινέζα για να τη διορθώσεις.' : 'Πάτησε στον χάρτη για να βάλεις πινέζα. Μετά μπορείς να τη σύρεις.';
      }
      $('#openMap').addEventListener('click', async function () {
        var btn = this;
        btn.hidden = true;
        $('#mapBox').hidden = false;
        try { picker = await window.PLATFORM_MAP.picker($('#map'), form.area.value, picked); } catch (e) {
          btn.hidden = false;
          $('#mapBox').hidden = true;
          say(msg, 'Ο χάρτης δεν φόρτωσε. Δοκίμασε ξανά ή στείλε το αίτημα χωρίς αυτόν.');
        }
      });
      form.area.addEventListener('change', function () { if (picker) picker.moveTo(form.area.value); });
      $('#mapCenter').addEventListener('click', function () { if (picker) picker.pickCenter(); });
      $('#mapClear').addEventListener('click', function () { if (picker) picker.clear(); });
      $('#mapHere').addEventListener('click', function () {
        if (!picker) return;
        var denied = function () { state.textContent = 'Δεν βρέθηκε η θέση σου. Βάλε την πινέζα με το χέρι.'; };
        if (!navigator.geolocation) return denied();
        state.textContent = 'Αναζήτηση θέσης…';
        navigator.geolocation.getCurrentPosition(function (g) { picker.set({ lat: g.coords.latitude, lng: g.coords.longitude }); }, denied, { timeout: 10000 });
      });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        busy($('button[type=submit]', form), msg, async function () {
          var data = Object.fromEntries(new FormData(form));
          if (place) Object.assign(data, place);
          data.consent = form.consent.checked;
          data.consent_version = cfg.termsVersion;
          if (pro) data.preferred_pro = pro.id;
          var r = await api.createRequest(data);
          form.hidden = true;
          $('#sent').hidden = false;
          $('#sentTo').textContent = data.email;
          if (r.demoToken) { $('#demoConfirm').hidden = false; $('#demoConfirm a').href = '/platforma/epivevaiosi.html#' + r.demoToken; }
          $('#sent').focus();
        });
      });
    },

    epivevaiosi: async function () {
      var btn = $('#confirm'), msg = $('#msg'), token = location.hash.slice(1);
      if (!token) { btn.hidden = true; say(msg, ERRORS.expired); return; }
      btn.addEventListener('click', function () {
        busy(btn, msg, async function () {
          var r = await api.confirmRequest(token);
          btn.hidden = true;
          $('#lead').hidden = true;
          say(msg, r.already ? 'Το αίτημα έχει ήδη επιβεβαιωθεί.'
            : r.count === 0 ? 'Το αίτημα επιβεβαιώθηκε, αλλά δεν υπάρχει ακόμη διαθέσιμος επαγγελματίας για αυτή την ειδικότητα και περιοχή. Δεν στάλθηκε σε κανέναν.'
            : r.count === 1 ? 'Το αίτημα στάλθηκε σε 1 επαγγελματία. Θα επικοινωνήσει απευθείας μαζί σου.'
            : 'Το αίτημα στάλθηκε σε ' + r.count + ' επαγγελματίες. Θα επικοινωνήσουν απευθείας μαζί σου.', 'ok');
          if (r.demoToken) msg.insertAdjacentHTML('beforeend', ' <a href="/platforma/kritiki.html#' + esc(r.demoToken) + '">Επίδειξη: γράψε κριτική</a>');
        });
      });
    },

    kritiki: async function () {
      var form = $('#feedback'), msg = $('#msg'), token = location.hash.slice(1), info;
      try { info = await api.reviewForm(token); } catch (e) {
        say(msg, e.code === 'expired' || e.code === 'invalid' ? 'Ο σύνδεσμος δεν ισχύει πια. Χρησιμοποίησε αυτόν που σου στείλαμε με email.' : errorText(e));
        return;
      }
      function draw() {
        var open = info.pros.filter(function (p) { return !p.status || p.status === 'rejected'; });
        form.pro.length = 1;
        open.forEach(function (p) { form.pro.add(new Option(p.name, p.id)); });
        if (open.length === 1) form.pro.value = open[0].id;
        form.hidden = !open.length;
        return open.length;
      }
      $('#about').textContent = 'Αίτημα: ' + info.specialty + ', ' + date(info.date);
      form.name.value = info.name.trim().split(/\s+/)[0].slice(0, 60);
      if (!draw()) say(msg, 'Έχεις ήδη γράψει κριτική για αυτό το αίτημα. Σε ευχαριστούμε.', 'ok');
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        busy($('button[type=submit]', form), msg, async function () {
          var data = Object.fromEntries(new FormData(form));
          await api.sendReview({ token: token, pro: data.pro, rating: +data.rating, body: data.body.trim(), name: data.name.trim(),
            consent: form.consent.checked, consent_version: cfg.termsVersion });
          info.pros.find(function (p) { return p.id === data.pro; }).status = 'pending';
          form.body.value = '';
          form.consent.checked = false;
          $$('[name=rating]', form).forEach(function (i) { i.checked = false; });
          var left = draw();
          say(msg, 'Η κριτική στάλθηκε. Θα τη δούμε πριν δημοσιευτεί και θα σου στείλουμε email.' + (left ? ' Αν συνεργάστηκες και με άλλον, μπορείς να γράψεις και για αυτόν.' : ''), 'ok');
          msg.focus();
        });
      });
    },

    syndesi: async function () {
      if (await api.session()) { location.replace('/platforma/pinakas.html'); return; }
      var step1 = $('#emailForm'), step2 = $('#codeForm'), msg = $('#msg'), email;
      step1.addEventListener('submit', function (e) {
        e.preventDefault();
        busy($('button', step1), msg, async function () {
          email = step1.email.value.trim();
          await api.sendCode(email);
          step1.hidden = true;
          step2.hidden = false;
          $('#codeTo').textContent = email;
          step2.code.focus();
        });
      });
      step2.addEventListener('submit', function (e) {
        e.preventDefault();
        busy($('button', step2), msg, async function () {
          try { await api.verifyCode(email, step2.code.value.trim()); } catch (err) {
            say(msg, 'Ο κωδικός δεν είναι σωστός ή έληξε.');
            return;
          }
          location.href = '/platforma/pinakas.html';
        });
      });
      $('#again').addEventListener('click', function () { step2.hidden = true; step1.hidden = false; say(msg, ''); step1.email.focus(); });
    },

    pinakas: async function () {
      var me = await api.session();
      if (!me) { location.replace('/platforma/syndesi.html'); return; }
      $('#who').textContent = me.email;
      $('#signout').addEventListener('click', async function () { await api.signOut(); location.href = '/platforma/'; });
      var form = $('#profileForm'), msg = $('#msg'), photoMsg = $('#photoMsg');

      function checklist(box, groups, name) {
        box.innerHTML = groups.map(function (g) {
          return '<details><summary>' + esc(g.label) + ' <span class="n"></span></summary><div class="checks">' + g.items.map(function (i) {
            return '<label><input type="checkbox" name="' + name + '" value="' + i[0] + '"><span>' + esc(i[1]) + '</span></label>';
          }).join('') + '</div></details>';
        }).join('');
        box.addEventListener('change', function () { counts(box); });
      }
      function counts(box) {
        $$('details', box).forEach(function (d) { var n = $$('input:checked', d).length; $('.n', d).textContent = n ? '(' + n + ')' : ''; });
      }
      function checked(name) { return $$('input[name=' + name + ']:checked', form).map(function (i) { return i.value; }); }
      checklist($('#specialties'), cat.specialties, 'specialties');
      checklist($('#areas'), cat.areas, 'areas');

      var profile;
      function showStatus() {
        var box = $('#status');
        box.className = 'panel status ' + (profile ? profile.status : 'new');
        box.innerHTML = !profile ? '<h2>Συμπλήρωσε το προφίλ σου</h2><p>Μόλις το υποβάλεις, το ελέγχουμε και σου στέλνουμε email. Μετά την έγκριση αρχίζεις να λαμβάνεις αιτήματα.</p>'
          : '<h2>' + STATUS[profile.status] + '</h2>' + (
            profile.status === 'pending' ? '<p>Το προφίλ σου ελέγχεται. Θα λάβεις email μόλις δημοσιευτεί. Στο μεταξύ μπορείς να προσθέσεις φωτογραφίες.</p>'
            : profile.status === 'approved' ? '<p>Το προφίλ σου εμφανίζεται στον κατάλογο. <a href="/platforma/profil.html?id=' + esc(profile.id) + '">Δες το</a></p>'
            : '<p>Αιτιολογία: <b>' + esc(profile.reason) + '</b></p><p>Αν διαφωνείς, γράψε μας στο info@kataskevastis.gr.</p>');
      }
      function showPhotos() {
        $('#photosPanel').hidden = !profile;
        if (!profile) return;
        $('#photoList').innerHTML = profile.photos.map(function (f, i) {
          return '<figure><img src="' + esc(f.url) + '" alt="Φωτογραφία έργου ' + (i + 1) + '"><figcaption>' + (f.approved ? 'Δημόσια' : 'Περιμένει έγκριση') +
            '</figcaption><button type="button" class="ghost" data-remove="' + i + '">Αφαίρεση</button></figure>';
        }).join('');
        $('#addPhoto').hidden = profile.photos.length >= api.MAX_PHOTOS;
      }
      async function load() { profile = await api.myProfile(); showStatus(); showPhotos(); }

      await load();
      if (profile) {
        form.display_name.value = profile.display_name;
        form.about.value = profile.about;
        form.years.value = profile.years == null ? '' : profile.years;
        form.afm.value = profile.afm;
        form.phone.value = profile.phone;
        form.terms.checked = true;
        ['specialties', 'areas'].forEach(function (n) {
          $$('input[name=' + n + ']', form).forEach(function (i) { i.checked = profile[n].includes(i.value); });
          counts($('#' + n));
        });
      }
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        busy($('button[type=submit]', form), msg, async function () {
          var s = checked('specialties'), a = checked('areas');
          if (!s.length || s.length > 10) return say(msg, 'Διάλεξε 1 έως 10 ειδικότητες.');
          if (!a.length) return say(msg, 'Διάλεξε τουλάχιστον μία περιοχή.');
          var status = await api.saveProfile({
            display_name: form.display_name.value.trim(), about: form.about.value.trim(), years: form.years.value === '' ? null : +form.years.value,
            afm: form.afm.value.trim(), phone: form.phone.value.replace(/[\s().-]/g, ''), specialties: s, areas: a
          });
          await load();
          say(msg, status === 'approved' ? 'Οι αλλαγές αποθηκεύτηκαν.' : 'Το προφίλ υποβλήθηκε για έλεγχο.', 'ok');
        });
      });

      // Μικραίνει τη φωτογραφία στον browser. Έτσι αφαιρούνται και τα κρυφά στοιχεία της (π.χ. τοποθεσία GPS).
      async function shrink(file) {
        var img;
        try { img = await createImageBitmap(file); } catch (e) { var err = new Error('bad_photo'); err.code = 'bad_photo'; throw err; }
        var k = Math.min(1, (api.demo ? 700 : 1600) / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return new Promise(function (done) { c.toBlob(done, 'image/jpeg', 0.82); });
      }
      $('#photoInput').addEventListener('change', async function () {
        var input = this, files = Array.from(input.files);
        input.disabled = true;
        say(photoMsg, 'Ανεβαίνει…', 'info');
        try {
          for (var i = 0; i < files.length; i++) await api.addPhoto(await shrink(files[i]));
          say(photoMsg, '');
        } catch (e) { say(photoMsg, errorText(e)); }
        await load();
        input.value = '';
        input.disabled = false;
      });
      $('#photoList').addEventListener('click', function (e) {
        var i = e.target.dataset.remove;
        if (i === undefined) return;
        busy(e.target, photoMsg, async function () { await api.removePhoto(profile.photos[i]); await load(); });
      });

      var del = $('#deleteForm');
      del.addEventListener('submit', function (e) {
        e.preventDefault();
        busy($('button', del), $('#deleteMsg'), async function () { await api.deleteAccount(); location.href = '/platforma/'; });
      });

      $('#requests').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-map]');
        if (!btn) return;
        var box = $('.map', btn.closest('.req')), p = btn.dataset.map.split(',');
        box.hidden = false;
        btn.hidden = true;
        window.PLATFORM_MAP.show(box, { lat: +p[0], lng: +p[1] }).catch(function () { box.hidden = true; btn.hidden = false; });
      });
      var list = await api.myRequests();
      $('#requests').innerHTML = list.length ? list.map(function (r) {
        return '<article class="req"><h3>' + esc(cat.specialtyName[r.specialty]) + '</h3><p class="d">' +
          esc([cat.areaName[r.area], r.city, date(r.confirmed_at)].filter(Boolean).join(' · ')) + '</p><p class="pre">' + esc(r.description) + '</p>' +
          '<dl><dt>Πότε</dt><dd>' + esc(TIMING[r.timing]) + '</dd>' + (r.budget ? '<dt>Προϋπολογισμός</dt><dd>' + esc(r.budget) + '</dd>' : '') +
          '<dt>Όνομα</dt><dd>' + esc(r.name) + '</dd><dt>Τηλέφωνο</dt><dd><a href="tel:' + esc(r.phone) + '">' + esc(r.phone) + '</a></dd>' +
          '<dt>Email</dt><dd><a href="mailto:' + esc(r.email) + '">' + esc(r.email) + '</a></dd></dl>' +
          (r.lat == null ? '' : '<div class="actions"><button type="button" class="ghost" data-map="' + r.lat + ',' + r.lng + '">Δες την τοποθεσία</button><a class="btn ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' + r.lat + ',' + r.lng + '">Άνοιγμα στο Google Maps</a></div><div class="map" hidden></div>') + '</article>';
      }).join('') : '<p class="note">Δεν έχεις αιτήματα ακόμη.' + (profile && profile.status === 'approved' ? ' Μόλις έρθει ένα, θα λάβεις email.' : ' Θα αρχίσουν να έρχονται μετά την έγκριση του προφίλ σου.') + '</p>';
    },

    diacheirisi: async function () {
      var me = await api.session();
      if (!api.demo && (!me || !(await api.isAdmin()))) { $('#admin').innerHTML = '<div class="panel empty"><h2>Δεν έχεις πρόσβαση</h2><p><a href="/platforma/syndesi.html">Σύνδεση</a></p></div>'; return; }
      var pros = [], filter = 'review';
      function needs(p) { return p.status === 'pending' || (p.status === 'approved' && (p.needs_review || p.photos.some(function (f) { return !f.approved; }))); }
      function draw() {
        var list = filter === 'review' ? pros.filter(needs) : pros;
        $$('[data-filter]').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.filter === filter); });
        $('#nReview').textContent = pros.filter(needs).length;
        $('#nAll').textContent = pros.length;
        $('#pros').innerHTML = list.length ? list.map(function (p) {
          return '<article class="panel review" data-id="' + esc(p.id) + '"><header><h3>' + esc(p.display_name) + '</h3><span class="tag ' + p.status + '">' + STATUS[p.status] + '</span></header>' +
            '<p class="d">ΑΦΜ ' + esc(p.afm) + ' · ' + esc(p.phone) + (p.years == null ? '' : ' · ' + years(p.years)) + '</p><p class="pre">' + esc(p.about) + '</p>' +
            chips(names(p.specialties, cat.specialtyName)) + '<p class="d">' + esc(names(p.areas, cat.areaName).join(', ')) + '</p>' + photosHtml(p.photos, p.display_name) +
            (p.reason ? '<p class="d">Αιτιολογία: ' + esc(p.reason) + '</p>' : '') +
            '<label class="lbl" for="r-' + esc(p.id) + '">Αιτιολογία (για απόρριψη ή αναστολή)</label><textarea id="r-' + esc(p.id) + '" rows="2" maxlength="600"></textarea>' +
            '<p class="msg" hidden></p><div class="actions">' +
            '<button type="button" data-act="approved">' + (p.status === 'approved' ? 'Έγκριση αλλαγών' : 'Έγκριση') + '</button>' +
            (p.status === 'approved' || p.status === 'suspended' ? '' : '<button type="button" class="ghost" data-act="rejected">Ζήτα διορθώσεις</button>') +
            (p.status === 'suspended' ? '' : '<button type="button" class="ghost" data-act="suspended">Αναστολή</button>') + '</div></article>';
        }).join('') : '<p class="panel empty">Κανένα προφίλ δεν περιμένει έλεγχο.</p>';
      }
      async function load() { pros = await api.adminPros(); draw(); }
      $$('[data-filter]').forEach(function (b) { b.addEventListener('click', function () { filter = b.dataset.filter; draw(); }); });
      $('#pros').addEventListener('click', function (e) {
        var act = e.target.dataset.act;
        if (!act) return;
        var card = e.target.closest('.review'), msg = $('.msg', card), reason = $('textarea', card).value.trim();
        busy(e.target, msg, async function () {
          if (act !== 'approved' && reason.length < 10) return say(msg, ERRORS.reason_required);
          var r = await api.review(card.dataset.id, act, reason);
          await load();
          say($('#adminMsg'), r.emailed ? 'Αποθηκεύτηκε και στάλθηκε email στον επαγγελματία.' : 'Αποθηκεύτηκε, αλλά το email δεν στάλθηκε.', r.emailed ? 'ok' : 'error');
        });
      });
      await load();

      var reviews = [];
      async function loadReviews() {
        reviews = await api.adminReviews();
        reviews.sort(function (a, b) { return (b.status === 'pending') - (a.status === 'pending'); }); // πρώτα όσες περιμένουν
        $('#nReviews').textContent = reviews.filter(function (r) { return r.status === 'pending'; }).length;
        $('#reviews').innerHTML = reviews.length ? reviews.map(function (r) {
          return '<article class="panel review" data-id="' + esc(r.id) + '"><header><h3>' + esc(r.pro_name) + '</h3><span class="tag ' + r.status + '">' + REVIEW_STATUS[r.status] + '</span></header>' +
            '<p>' + stars(r.rating) + ' <b>' + esc(r.author_name) + '</b></p><p class="pre">' + esc(r.body) + '</p>' +
            '<p class="d">' + esc(cat.specialtyName[r.specialty]) + ' · ' + date(r.created_at) + '</p>' +
            '<p class="d">' + (r.customer ? 'Πελάτης: ' + esc([r.customer.name, r.customer.email, r.customer.phone].join(' · ')) : 'Το αίτημα έχει διαγραφεί.') + '</p>' +
            (r.reason ? '<p class="d">Αιτιολογία: ' + esc(r.reason) + '</p>' : '') +
            (r.status === 'rejected' ? '' : '<label class="lbl" for="k-' + esc(r.id) + '">Αιτιολογία (για απόρριψη)</label><textarea id="k-' + esc(r.id) + '" rows="2" maxlength="600"></textarea>') +
            '<p class="msg" hidden></p><div class="actions">' +
            (r.status === 'approved' ? '' : '<button type="button" data-act="approved">Δημοσίευση</button>') +
            (r.status === 'rejected' ? '' : '<button type="button" class="ghost" data-act="rejected">' + (r.status === 'approved' ? 'Απόσυρση' : 'Απόρριψη') + '</button>') + '</div></article>';
        }).join('') : '<p class="panel empty">Δεν υπάρχουν κριτικές ακόμη.</p>';
      }
      $('#reviews').addEventListener('click', function (e) {
        var act = e.target.dataset.act;
        if (!act) return;
        var card = e.target.closest('.review'), msg = $('.msg', card), box = $('textarea', card), reason = act === 'rejected' ? box.value.trim() : '';
        busy(e.target, msg, async function () {
          if (act === 'rejected' && reason.length < 10) return say(msg, ERRORS.reason_required);
          var r = await api.decideReview(card.dataset.id, act, reason);
          await loadReviews();
          say($('#reviewMsg'), r.emailed ? 'Αποθηκεύτηκε και στάλθηκαν τα email.' : 'Αποθηκεύτηκε, αλλά τα email δεν στάλθηκαν.', r.emailed ? 'ok' : 'error');
        });
      });
      await loadReviews();

      var reqs = await api.adminRequests();
      $('#reqs').innerHTML = reqs.length ? '<div class="tablewrap"><table><thead><tr><th>Ημερομηνία</th><th>Εργασία</th><th>Περιοχή</th><th>Κατάσταση</th><th class="n">Αποδέκτες</th></tr></thead><tbody>' + reqs.map(function (r) {
        return '<tr><td>' + date(r.created_at) + '</td><td>' + esc(cat.specialtyName[r.specialty]) + '</td><td>' + esc(cat.areaName[r.area]) + '</td><td>' + REQUEST_STATUS[r.status] + '</td><td class="n">' + r.matches + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<p class="note">Δεν υπάρχουν αιτήματα ακόμη.</p>';
    }
  };

  // ------------------------------------------------------------ εκκίνηση
  var bar = $('.topbar'), menu = $('.menu-btn', bar);
  menu.addEventListener('click', function () { menu.setAttribute('aria-expanded', bar.classList.toggle('open')); });

  var main = $('#main'), page = document.body.dataset.page;
  if (!cfg.open && /(^|\.)kataskevastis\.gr$/.test(location.hostname)) {
    $('.subnav').hidden = true;
    main.innerHTML = '<div class="container"><div class="panel empty"><h2>Ο χώρος επαγγελματιών δεν έχει ανοίξει ακόμη</h2><p>Άφησε το email σου και θα σε ενημερώσουμε.</p><a class="btn" href="/epaggelmaties.html">Εγγραφή ενδιαφέροντος</a></div></div>';
    return;
  }
  if (api.demo) {
    $('#demoBar').hidden = false;
    $('#demoReset').addEventListener('click', function () { api.reset(); location.href = '/platforma/'; });
  }
  if (pages[page]) pages[page]().catch(function (e) {
    main.insertAdjacentHTML('afterbegin', '<div class="container"><p class="msg error" role="alert">' + esc(errorText(e)) + '</p></div>');
  });
})();
