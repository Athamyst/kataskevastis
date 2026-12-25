/* Ειδικότητες και περιοχές της πλατφόρμας επαγγελματιών.
   Οι ομάδες ακολουθούν τις κατηγορίες έργων των μητρώων εργοληπτών και κατασκευαστών (ΜΕΕΠ/ΜΕΚ).
   Μετά από κάθε αλλαγή τρέξε: node scripts/build-seed.mjs
   Τα κλειδιά (πρώτο στοιχείο) δεν αλλάζουν ποτέ, γιατί είναι αποθηκευμένα στη βάση. */
(function (root) {
  var SPECIALTIES = [
    { key: 'oikodomika', label: 'Οικοδομικά', items: [
      ['genikos-ergolavos', 'Γενικός εργολάβος οικοδομών'],
      ['anakainiseis', 'Ανακαινίσεις'],
      ['katedafiseis', 'Κατεδαφίσεις και καθαιρέσεις'],
      ['chomatourgika', 'Χωματουργικά και εκσκαφές'],
      ['skyrodemata', 'Σκυροδέματα, καλούπια, οπλισμός'],
      ['enischyseis', 'Επισκευές και ενισχύσεις φέροντα οργανισμού'],
      ['metallikes-kataskeves', 'Μεταλλικές κατασκευές'],
      ['xylines-kataskeves', 'Ξύλινες κατασκευές και στέγες'],
      ['keramoskepes', 'Κεραμοσκεπές'],
      ['toichopoiies', 'Τοιχοποιίες και επιχρίσματα'],
      ['xira-domisi', 'Γυψοσανίδες και ξηρά δόμηση'],
      ['plakidia', 'Πλακάκια και μάρμαρα'],
      ['dapeda', 'Ξύλινα και βιομηχανικά δάπεδα'],
      ['elaiochromatismoi', 'Ελαιοχρωματισμοί'],
      ['koufomata', 'Κουφώματα και υαλοπίνακες'],
      ['xylourgika', 'Κουζίνες, ντουλάπες, ξυλουργικά'],
      ['sidirourgika', 'Σιδηρουργικά, κάγκελα, περιφράξεις'],
      ['pergoles', 'Πέργκολες και σκίαστρα'],
      ['petra', 'Πέτρινες κατασκευές και barbeque']
    ] },
    { key: 'monoseis', label: 'Μονώσεις', items: [
      ['thermoprosopsi', 'Θερμοπρόσοψη'],
      ['steganopoiisi', 'Στεγανοποίηση δωμάτων και υπογείων'],
      ['thermomonosi', 'Θερμομόνωση στέγης και δώματος'],
      ['ichomonosi', 'Ηχομόνωση']
    ] },
    { key: 'ilektromichanologika', label: 'Ηλεκτρομηχανολογικά', items: [
      ['ilektrologika', 'Ηλεκτρολογικές εγκαταστάσεις'],
      ['ydravlikes-egkatastaseis', 'Υδραυλικές εγκαταστάσεις κτιρίων'],
      ['thermansi', 'Θέρμανση και ενδοδαπέδια'],
      ['klimatismos', 'Κλιματισμός και αερισμός'],
      ['fysiko-aerio', 'Εγκαταστάσεις φυσικού αερίου'],
      ['pyrasfaleia', 'Πυρασφάλεια'],
      ['anelkystires', 'Ανελκυστήρες']
    ] },
    { key: 'energeiaka', label: 'Βιομηχανικά και ενεργειακά', items: [
      ['fotovoltaika', 'Φωτοβολταϊκά και μπαταρίες'],
      ['antlies-thermotitas', 'Αντλίες θερμότητας'],
      ['iliakoi', 'Ηλιακοί θερμοσίφωνες'],
      ['viomichanika', 'Βιομηχανικές εγκαταστάσεις']
    ] },
    { key: 'ilektronika', label: 'Ηλεκτρονικός εξοπλισμός', items: [
      ['synagermoi', 'Συναγερμοί και κάμερες'],
      ['exypno-spiti', 'Έξυπνο σπίτι, δίκτυα, αυτοματισμοί']
    ] },
    { key: 'odopoiia', label: 'Οδοποιία και εξωτερικοί χώροι', items: [
      ['asfaltostroseis', 'Οδοποιία και ασφαλτοστρώσεις'],
      ['plakostroseis', 'Πλακοστρώσεις και κυβόλιθοι εξωτερικών χώρων']
    ] },
    { key: 'ydravlika', label: 'Υδραυλικά έργα', items: [
      ['diktya', 'Δίκτυα ύδρευσης, αποχέτευσης, ομβρίων'],
      ['viologikoi', 'Βιολογικοί καθαρισμοί και βόθροι'],
      ['pisines', 'Πισίνες']
    ] },
    { key: 'geotriseis', label: 'Γεωτρήσεις και γεωτεχνικά', items: [
      ['geotriseis-nerou', 'Γεωτρήσεις'],
      ['antistirixeis', 'Αντιστηρίξεις, πάσσαλοι, βελτίωση εδάφους']
    ] },
    { key: 'limenika', label: 'Λιμενικά και πλωτά έργα', items: [
      ['limenika-erga', 'Λιμενικά, υποβρύχια και πλωτά έργα']
    ] },
    { key: 'prasino', label: 'Πράσινο', items: [
      ['kipotechnika', 'Κήποι, φυτεύσεις, αυτόματο πότισμα']
    ] },
    { key: 'meletes', label: 'Μελέτες και επιβλέψεις', items: [
      ['politikos-michanikos', 'Πολιτικός μηχανικός'],
      ['architektonas', 'Αρχιτέκτονας'],
      ['michanologos-ilektrologos', 'Μηχανολόγος ή ηλεκτρολόγος μηχανικός'],
      ['topografos', 'Τοπογράφος'],
      ['geologos', 'Γεωλόγος ή γεωτεχνικός μηχανικός'],
      ['energeiakos-epitheoritis', 'Ενεργειακός επιθεωρητής']
    ] },
    { key: 'promitheies', label: 'Προμήθειες υλικών', items: [
      ['ylika', 'Προμηθευτής οικοδομικών υλικών']
    ] }
  ];

  /* Οι 74 περιφερειακές ενότητες (ν. 3852/2010). */
  var AREAS = [
    { key: 'attiki', label: 'Αττική', items: [
      ['kentrikos-tomeas', 'Κεντρικός Τομέας Αθηνών'], ['voreios-tomeas', 'Βόρειος Τομέας Αθηνών'],
      ['notios-tomeas', 'Νότιος Τομέας Αθηνών'], ['dytikos-tomeas', 'Δυτικός Τομέας Αθηνών'],
      ['peiraias', 'Πειραιάς'], ['anatoliki-attiki', 'Ανατολική Αττική'],
      ['dytiki-attiki', 'Δυτική Αττική'], ['nisoi-attikis', 'Νήσοι Αττικής']
    ] },
    { key: 'amth', label: 'Ανατολική Μακεδονία και Θράκη', items: [
      ['drama', 'Δράμα'], ['evros', 'Έβρος'], ['thasos', 'Θάσος'], ['kavala', 'Καβάλα'], ['xanthi', 'Ξάνθη'], ['rodopi', 'Ροδόπη']
    ] },
    { key: 'kentriki-makedonia', label: 'Κεντρική Μακεδονία', items: [
      ['thessaloniki', 'Θεσσαλονίκη'], ['imathia', 'Ημαθία'], ['kilkis', 'Κιλκίς'], ['pella', 'Πέλλα'],
      ['pieria', 'Πιερία'], ['serres', 'Σέρρες'], ['chalkidiki', 'Χαλκιδική']
    ] },
    { key: 'dytiki-makedonia', label: 'Δυτική Μακεδονία', items: [
      ['grevena', 'Γρεβενά'], ['kastoria', 'Καστοριά'], ['kozani', 'Κοζάνη'], ['florina', 'Φλώρινα']
    ] },
    { key: 'ipeiros', label: 'Ήπειρος', items: [
      ['arta', 'Άρτα'], ['thesprotia', 'Θεσπρωτία'], ['ioannina', 'Ιωάννινα'], ['preveza', 'Πρέβεζα']
    ] },
    { key: 'thessalia', label: 'Θεσσαλία', items: [
      ['karditsa', 'Καρδίτσα'], ['larisa', 'Λάρισα'], ['magnisia', 'Μαγνησία'], ['sporades', 'Σποράδες'], ['trikala', 'Τρίκαλα']
    ] },
    { key: 'ionia', label: 'Ιόνια Νησιά', items: [
      ['zakynthos', 'Ζάκυνθος'], ['ithaki', 'Ιθάκη'], ['kerkyra', 'Κέρκυρα'], ['kefallinia', 'Κεφαλληνία'], ['lefkada', 'Λευκάδα']
    ] },
    { key: 'dytiki-ellada', label: 'Δυτική Ελλάδα', items: [
      ['aitoloakarnania', 'Αιτωλοακαρνανία'], ['achaia', 'Αχαΐα'], ['ileia', 'Ηλεία']
    ] },
    { key: 'sterea', label: 'Στερεά Ελλάδα', items: [
      ['voiotia', 'Βοιωτία'], ['evvoia', 'Εύβοια'], ['evrytania', 'Ευρυτανία'], ['fthiotida', 'Φθιώτιδα'], ['fokida', 'Φωκίδα']
    ] },
    { key: 'peloponnisos', label: 'Πελοπόννησος', items: [
      ['argolida', 'Αργολίδα'], ['arkadia', 'Αρκαδία'], ['korinthia', 'Κορινθία'], ['lakonia', 'Λακωνία'], ['messinia', 'Μεσσηνία']
    ] },
    { key: 'voreio-aigaio', label: 'Βόρειο Αιγαίο', items: [
      ['ikaria', 'Ικαρία'], ['lesvos', 'Λέσβος'], ['limnos', 'Λήμνος'], ['samos', 'Σάμος'], ['chios', 'Χίος']
    ] },
    { key: 'notio-aigaio', label: 'Νότιο Αιγαίο', items: [
      ['andros', 'Άνδρος'], ['thira', 'Θήρα'], ['kalymnos', 'Κάλυμνος'], ['karpathos', 'Κάρπαθος'], ['kea-kythnos', 'Κέα και Κύθνος'],
      ['kos', 'Κως'], ['milos', 'Μήλος'], ['mykonos', 'Μύκονος'], ['naxos', 'Νάξος'], ['paros', 'Πάρος'],
      ['rodos', 'Ρόδος'], ['syros', 'Σύρος'], ['tinos', 'Τήνος']
    ] },
    { key: 'kriti', label: 'Κρήτη', items: [
      ['irakleio', 'Ηράκλειο'], ['lasithi', 'Λασίθι'], ['rethymno', 'Ρέθυμνο'], ['chania', 'Χανιά']
    ] }
  ];

  function index(groups) {
    var map = {};
    groups.forEach(function (g) { g.items.forEach(function (i) { map[i[0]] = i[1]; }); });
    return map;
  }
  root.PLATFORM_CATALOG = {
    specialties: SPECIALTIES, areas: AREAS,
    specialtyName: index(SPECIALTIES), areaName: index(AREAS)
  };
})(typeof window !== 'undefined' ? window : globalThis);
