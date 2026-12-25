// Κάθε πρωί: διαγραφή παλιών αιτημάτων, πρόσκληση για κριτική και σύνοψη στον διαχειριστή, μόνο όταν υπάρχει κάτι.
import { SITE, button, db, escapeHtml, isConfigured, newToken, sendEmails, sha256 } from '../lib/platform.mjs';

export default async () => {
  if (!isConfigured()) return;
  const s = await db('rpc/daily_maintenance', { body: {} });
  try {
    await askForReviews();
  } catch (error) {
    console.error('daily: review invitations failed', error.message);
  }
  if (!process.env.ADMIN_EMAIL || !Object.values(s).some(Boolean)) return;
  await sendEmails([{
    to: process.env.ADMIN_EMAIL,
    subject: `Πλατφόρμα: ${s.pending_pros} προφίλ και ${s.pending_reviews} κριτικές για έλεγχο, ${s.requests_24h} νέα αιτήματα`,
    html: `<ul><li>Προφίλ για έλεγχο: ${s.pending_pros}</li><li>Φωτογραφίες για έλεγχο: ${s.unapproved_photos}</li>
<li>Κριτικές για έλεγχο: ${s.pending_reviews}</li>
<li>Αιτήματα 24ώρου: ${s.requests_24h}</li><li>Χωρίς διαθέσιμο επαγγελματία: ${s.unmatched_24h}</li></ul>
${button(`${SITE}/platforma/diacheirisi.html`, 'Άνοιγμα διαχείρισης')}`,
  }]);
};

// Μία μόνο υπενθύμιση ανά αίτημα, 30 ημέρες μετά την επιβεβαίωση, σε όποιον δεν έχει γράψει ήδη κριτική.
async function askForReviews() {
  const before = new Date(Date.now() - 30 * 86400000).toISOString();
  const due = await db(
    `requests?status=eq.sent&review_asked_at=is.null&confirmed_at=lt.${before}&select=id,name,email,specialties(label),reviews(id)&order=confirmed_at&limit=50`,
    { method: 'GET' },
  );
  if (!due.length) return;
  const ask = due.filter((r) => !r.reviews.length).map((r) => ({ ...r, token: newToken() }));
  if (ask.length) {
    await db('review_invites', { body: ask.map((r) => ({ hash: sha256(r.token), request_id: r.id })) });
    await sendEmails(ask.map((r) => ({
      to: r.email,
      subject: 'Πώς πήγε η συνεργασία;',
      html: `<p>Γεια σου ${escapeHtml(r.name)},</p>
<p>Πριν από έναν μήνα έστειλες αίτημα για «${escapeHtml(r.specialties.label)}». Αν συνεργάστηκες με κάποιον από τους επαγγελματίες, γράψε μια σύντομη κριτική, θετική ή αρνητική. Βοηθά τον επόμενο που ψάχνει.</p>
${button(`${SITE}/platforma/kritiki.html#${r.token}`, 'Γράψε κριτική')}
<p>Δεν θα σου ξαναστείλουμε υπενθύμιση για αυτό το αίτημα.</p>`,
    })));
  }
  await db(`requests?id=in.(${due.map((r) => r.id).join(',')})`, { method: 'PATCH', body: { review_asked_at: new Date().toISOString() } });
}

export const config = { schedule: '0 5 * * *' };
