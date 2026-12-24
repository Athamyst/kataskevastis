/* Ρυθμίσεις πλατφόρμας. Και οι δύο τιμές Supabase είναι δημόσιες (publishable key).
   Το secret key ΔΕΝ μπαίνει ποτέ εδώ, μόνο στις μεταβλητές περιβάλλοντος του Netlify.
   demo: true σημαίνει επίδειξη με φανταστικά δεδομένα, χωρίς επαφή με τη βάση.
   open: false σημαίνει ότι στο kataskevastis.gr φαίνεται μήνυμα «δεν έχει ανοίξει ακόμη». */
window.PLATFORM_CONFIG = {
  supabaseUrl: 'https://gbmmeomkpjcbgphybvqu.supabase.co',
  supabaseKey: 'sb_publishable_XNehiZJIeTD1PSM9E2bxkg_rbWVW_U4',
  demo: false,
  open: false,
  termsVersion: '2026-12-sxedio'
};
