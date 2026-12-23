/* Ρυθμίσεις πλατφόρμας. Και οι δύο τιμές Supabase είναι δημόσιες (publishable key).
   Το secret key ΔΕΝ μπαίνει ποτέ εδώ, μόνο στις μεταβλητές περιβάλλοντος του Netlify.
   Κενό supabaseUrl: η πλατφόρμα τρέχει ως επίδειξη με φανταστικά δεδομένα.
   open: false σημαίνει ότι στο kataskevastis.gr φαίνεται μήνυμα «δεν έχει ανοίξει ακόμη». */
window.PLATFORM_CONFIG = {
  supabaseUrl: '',
  supabaseKey: '',
  open: false,
  termsVersion: '2026-12-sxedio'
};
