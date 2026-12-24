ΟΔΗΓΙΕΣ ΑΝΕΒΑΣΜΑΤΟΣ

Περιεχόμενο:
  index.html    Η κύρια σελίδα με τον υπολογιστή
  privacy.html  Πρότυπο πολιτικής απορρήτου (ΣΥΜΠΛΗΡΩΣΕ τα κίτρινα πεδία και έλεγξέ το με νομικό/λογιστή)
  robots.txt    Οδηγίες για τις μηχανές αναζήτησης

Πριν δημοσιεύσεις:
  1. Συμπλήρωσε το privacy.html (email επικοινωνίας, πάροχο, χρόνο φύλαξης· η προσωπική ταυτότητα και διεύθυνση δεν αναγράφονται σκόπιμα).
  2. Έλεγξε τις τιμές υλικών και εργασιών στο assets/prices.js.
  3. Το canonical δείχνει ήδη στο kataskevastis.gr.

Φόρμα αιτήματος προσφοράς: αφαιρέθηκε (Δεκέμβριος 2026). Δεν υπάρχει πλέον φόρμα επαφής στις σελίδες.

Δοκιμή τοπικά:
  Μπορείς να ανοίξεις το index.html απευθείας στον browser. Ο υπολογιστής δουλεύει. Η φόρμα δεν θα στείλει τίποτα εκτός φιλοξενίας.

Τιμές υπολογιστή (εργασία + υλικά):
  assets/prices.js      Τιμοκατάλογος υλικών και εργασιών. ΕΔΩ αλλάζεις τιμές (χωρίς ΦΠΑ, Αττική).
                        Κάθε τιμή είναι [από, έως] ή ένα ζεύγος ανά επίπεδο ποιότητας.
                        priceK = γενικός δείκτης (ΕΛΣΤΑΤ), materialsK / labourK = χωριστή αναπροσαρμογή.
                        Μετά την αλλαγή ενημέρωσε το updatedLabel.
  assets/calc-model.js  Συνταγές: ποιες εργασίες και πόσα υλικά ανά τ.μ. για κάθε τύπο έργου,
                        επιλογές (δάπεδα, κουφώματα, θέρμανση κ.λπ.), πρόσθετα και μονώσεις.
  Συνιστώμενη ενημέρωση: κάθε 3 μήνες με τον δείκτη ΕΛΣΤΑΤ (priceK) και έλεγχο 10-15 βασικών
  υλικών σε τιμοκαταλόγους προμηθευτών.

ΠΛΑΤΦΟΡΜΑ ΕΠΑΓΓΕΛΜΑΤΙΩΝ (/platforma/)

  platforma/                 Σελίδες, κώδικας browser (assets/), κατάλογος ειδικοτήτων (assets/catalog.js)
  netlify/functions/         Αιτήματα πελατών, επιβεβαίωση, εγκρίσεις, καθημερινός καθαρισμός
  supabase/migrations/       Βάση δεδομένων και κανόνες πρόσβασης
  tests/platform.test.mjs    Δοκιμές σε τοπικό Supabase

  Με demo: true στο platforma/assets/config.js τρέχει ως επίδειξη με φανταστικά δεδομένα.
  Με open: false δεν εμφανίζεται στο kataskevastis.gr, μόνο στις προεπισκοπήσεις.

  Ενεργοποίηση:
  1. ΕΓΙΝΕ 23/12/2026: Supabase project «kataskevastis» στη Φρανκφούρτη, με εφαρμοσμένα τα supabase/migrations.
  2. ΕΓΙΝΕ 24/12/2026: Supabase > Auth: Site URL https://kataskevastis.gr και redirect https://kataskevastis.gr/platforma/pinakas.html.
     Custom SMTP (Resend). Στα πρότυπα «Magic Link» και «Confirm signup» μπαίνει το supabase/templates/code.html.
  3. ΕΓΙΝΕ 24/12/2026: Netlify > Environment variables: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY,
     RESEND_API_KEY, MAIL_FROM, ADMIN_EMAIL.
     Έλεγχος σε προεπισκόπηση: /api/health (δείχνει μόνο ναι/όχι). Οι αλλαγές θέλουν νέο deploy.
  4. ΕΓΙΝΕ 24/12/2026: config.js: demo: false.
  5. Ο διαχειριστής συνδέεται μία φορά και το user id του μπαίνει στον πίνακα admins.
  6. Πριν το open: true: στοιχεία φορέα και έλεγχος δικηγόρου σε oroi.html και aporrito.html,
     νέο termsVersion, αφαίρεση του noindex, προσθήκη στο sitemap.xml.
