/*
  Σύνδεσμοι συνεργατών (affiliate) του kataskevastis.gr
  ------------------------------------------------------
  Εδώ μπαίνουν οι σύνδεσμοι που δίνει το δίκτυο (π.χ. Linkwise) για κάθε κατηγορία.
  - Άφησε κενό ('') όσους δεν έχεις ακόμη: η αντίστοιχη γραμμή δεν εμφανίζεται.
  - Αν μια ενότητα δεν έχει κανέναν σύνδεσμο, δεν εμφανίζεται καθόλου στη σελίδα.
  - store: το όνομα του καταστήματος, όπως θα φαίνεται στον επισκέπτη.
*/
window.KAFF = {
  pergola_alu:   { url: '', store: '' },  // Πέργκολες αλουμινίου έτοιμες
  pergola_wood:  { url: '', store: '' },  // Ξύλινες πέργκολες
  pergola_shade: { url: '', store: '' },  // Σκίαστρα, πανιά, τέντες
  fence_mesh:    { url: '', store: '' },  // Συρματοπλέγματα και πάσσαλοι
  fence_gate:    { url: '', store: '' },  // Αυλόπορτες
  fence_panel:   { url: '', store: '' },  // Πάνελ περίφραξης, καλαμωτές
  pool_equip:    { url: '', store: '' },  // Φίλτρα, αντλίες, χημικά πισίνας
  pool_above:    { url: '', store: '' },  // Υπέργειες πισίνες
  pool_cover:    { url: '', store: '' },  // Καλύμματα πισίνας
  roof_coat:     { url: '', store: '' },  // Ελαστομερή και πολυουρεθανικά στεγανωτικά
  roof_membrane: { url: '', store: '' },  // Ασφαλτικές μεμβράνες
  insul_board:   { url: '', store: '' },  // Θερμομονωτικές πλάκες (XPS, EPS, πετροβάμβακας)
  bbq_kit:       { url: '', store: '' },  // Ψησταριές, σχάρες, εξοπλισμός barbeque
  tools:         { url: '', store: '' }   // Εργαλεία
};

(function () {
  function init() {
    var cfg = window.KAFF || {};
    document.querySelectorAll('aside.aff').forEach(function (box) {
      var shown = 0;
      box.querySelectorAll('li[data-aff]').forEach(function (li) {
        var c = cfg[li.getAttribute('data-aff')];
        var a = li.querySelector('a');
        if (!c || !c.url || !/^https:\/\//.test(c.url) || !a) { li.remove(); return; }
        a.href = c.url;
        a.rel = 'sponsored nofollow noopener';
        a.target = '_blank';
        var s = li.querySelector('.store');
        if (s) s.textContent = c.store ? ' (' + c.store + ')' : '';
        shown++;
      });
      if (shown) box.hidden = false; else box.remove();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
