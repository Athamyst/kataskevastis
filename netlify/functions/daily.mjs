// Κάθε πρωί: διαγραφή παλιών αιτημάτων και σύνοψη στον διαχειριστή, μόνο όταν υπάρχει κάτι.
import { SITE, button, db, isConfigured, sendEmails } from '../lib/platform.mjs';

export default async () => {
  if (!isConfigured()) return;
  const s = await db('rpc/daily_maintenance', { body: {} });
  if (!process.env.ADMIN_EMAIL || !Object.values(s).some(Boolean)) return;
  await sendEmails([{
    to: process.env.ADMIN_EMAIL,
    subject: `Πλατφόρμα: ${s.pending_pros} προφίλ για έλεγχο, ${s.requests_24h} νέα αιτήματα`,
    html: `<ul><li>Προφίλ για έλεγχο: ${s.pending_pros}</li><li>Φωτογραφίες για έλεγχο: ${s.unapproved_photos}</li>
<li>Αιτήματα 24ώρου: ${s.requests_24h}</li><li>Χωρίς διαθέσιμο επαγγελματία: ${s.unmatched_24h}</li></ul>
${button(`${SITE}/platforma/diacheirisi.html`, 'Άνοιγμα διαχείρισης')}`,
  }]);
};

export const config = { schedule: '0 5 * * *' };
