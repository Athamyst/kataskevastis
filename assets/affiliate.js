/*
  Σύνδεσμοι συνεργατών (affiliate) του kataskevastis.gr, δίκτυο Linkwise
  ----------------------------------------------------------------------
  Ο σύνδεσμος φτιάχνεται αυτόματα με τη μορφή του Linkwise:
    https://go.linkwi.se/z/<πρόγραμμα>/<KAFF_ID>/?lnkurl=<σελίδα καταστήματος>
  - KAFF_ID: ο κωδικός συνεργάτη στο Linkwise.
  - KAFF_PROG: ο κωδικός προγράμματος κάθε καταστήματος (π.χ. '12345-0'),
    όπως φαίνεται σε έναν σύνδεσμο του καταστήματος στο Linkwise.
    Κενό ('') = το κατάστημα δεν έχει εγκριθεί ακόμη, οι γραμμές του δεν εμφανίζονται.
  - Σε κάθε κατηγορία: store = κλειδί του καταστήματος, dest = σελίδα του καταστήματος.
    Αν μπει έτοιμος σύνδεσμος στο url, χρησιμοποιείται αυτός όπως είναι.
  - Αν μια ενότητα δεν έχει κανέναν ενεργό σύνδεσμο, δεν εμφανίζεται καθόλου.
*/
window.KAFF_ID = 'CD28665';

window.KAFF_PROG = {
  vidaxl:    '14113-3',  // vidaXL (εγκεκριμένο 21/12/2026)
  '24home':  '11532-1',  // 24home (εγκεκριμένο 21/12/2026)
  polihome:  '',  // Polihome
  spitishop: '10814-1'   // Spitishop (εγκεκριμένο 21/12/2026)
};

window.KAFF_STORES = {
  vidaxl:    { name: 'vidaXL',    home: 'https://www.vidaxl.gr/' },
  '24home':  { name: '24home',    home: 'https://www.24home.gr/' },
  polihome:  { name: 'Polihome',  home: 'https://www.polihome.gr/' },
  spitishop: { name: 'Spitishop', home: 'https://www.spitishop.gr/' }
};

window.KAFF = {
  pergola_alu:   { store: 'vidaxl', dest: 'https://www.vidaxl.gr/catalogsearch/result?q=%CF%80%CE%AD%CF%81%CE%B3%CE%BA%CE%BF%CE%BB%CE%B1+%CE%B1%CE%BB%CE%BF%CF%85%CE%BC%CE%B9%CE%BD%CE%AF%CE%BF%CF%85', url: '' },  // Πέργκολες αλουμινίου έτοιμες
  pergola_wood:  { store: 'vidaxl', dest: 'https://www.vidaxl.gr/catalogsearch/result?q=%CF%80%CE%AD%CF%81%CE%B3%CE%BA%CE%BF%CE%BB%CE%B1+%CE%BE%CF%8D%CE%BB%CE%B9%CE%BD%CE%B7', url: '' },  // Ξύλινες πέργκολες
  pergola_shade: { store: 'vidaxl', dest: 'https://www.vidaxl.gr/catalogsearch/result?q=%CF%80%CE%B1%CE%BD%CE%AF+%CF%83%CE%BA%CE%AF%CE%B1%CF%83%CE%B7%CF%82', url: '' },  // Σκίαστρα, πανιά, τέντες
  fence_mesh:    { store: 'vidaxl', dest: 'https://www.vidaxl.gr/g/502984/plegma', url: '' },  // Συρματοπλέγματα και πάσσαλοι
  fence_gate:    { store: 'vidaxl', dest: 'https://www.vidaxl.gr/g/1788/ayloportes', url: '' },  // Αυλόπορτες
  fence_panel:   { store: 'vidaxl', dest: 'https://www.vidaxl.gr/g/502973/panel-frachti', url: '' },  // Πάνελ περίφραξης, καλαμωτές
  pool_equip:    { store: 'vidaxl', dest: 'https://www.vidaxl.gr/g/2832/axesoyar-pisinas-spa', url: '' },  // Φίλτρα, αντλίες, χημικά πισίνας
  pool_above:    { store: 'vidaxl', dest: 'https://www.vidaxl.gr/g/2810/pisines', url: '' },  // Υπέργειες πισίνες
  pool_cover:    { store: '', dest: '', url: '' },  // Καλύμματα πισίνας
  roof_coat:     { store: '',       dest: '', url: '' },  // Ελαστομερή και πολυουρεθανικά στεγανωτικά
  roof_membrane: { store: '',       dest: '', url: '' },  // Ασφαλτικές μεμβράνες
  insul_board:   { store: '',       dest: '', url: '' },  // Θερμομονωτικές πλάκες (XPS, EPS, πετροβάμβακας)
  bbq_kit:       { store: 'vidaxl', dest: 'https://www.vidaxl.gr/catalogsearch/result?q=%CF%88%CE%B7%CF%83%CF%84%CE%B1%CF%81%CE%B9%CE%AC', url: '' },  // Ψησταριές, σχάρες, εξοπλισμός barbeque
  tools:         { store: 'vidaxl',       dest: 'https://www.vidaxl.gr/g/1167/ergaleia', url: '' },  // Εργαλεία
  garden_furniture: { store: '24home', dest: 'https://www.24home.gr/372/el/Epipla-Kipou--Verantas/', url: '' },  // Έπιπλα κήπου και βεράντας
  garden_umbrella:  { store: '24home', dest: 'https://www.24home.gr/668/el/Xaplostres--Ompreles/', url: '' }     // Ομπρέλες και ξαπλώστρες
};

window.kaffLink = function (c) {
  if (!c) return '';
  if (c.url) return /^https:\/\//.test(c.url) ? c.url : '';
  var st = (window.KAFF_STORES || {})[c.store];
  var prog = (window.KAFF_PROG || {})[c.store];
  var id = window.KAFF_ID;
  if (!st || !prog || !id || !/^[0-9]+-[0-9]+$/.test(prog)) return '';
  var dest = c.dest || st.home;
  if (!/^https:\/\//.test(dest)) return '';
  return 'https://go.linkwi.se/z/' + prog + '/' + encodeURIComponent(id) + '/?lnkurl=' + encodeURIComponent(dest);
};

(function () {
  function init() {
    var cfg = window.KAFF || {};
    document.querySelectorAll('aside.aff').forEach(function (box) {
      var shown = 0;
      box.querySelectorAll('li[data-aff]').forEach(function (li) {
        var c = cfg[li.getAttribute('data-aff')];
        var a = li.querySelector('a');
        var href = window.kaffLink(c);
        if (!href || !a) { li.remove(); return; }
        a.href = href;
        a.rel = 'sponsored nofollow noopener';
        a.target = '_blank';
        var s = li.querySelector('.store');
        var st = (window.KAFF_STORES || {})[c.store];
        var name = st ? st.name : (c.store || '');
        if (s) s.textContent = name ? ' (' + name + ')' : '';
        shown++;
      });
      if (shown) box.hidden = false; else box.remove();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
