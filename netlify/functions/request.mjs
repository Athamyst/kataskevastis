// Νέο αίτημα πελάτη: αποθηκεύεται ανεπιβεβαίωτο και στέλνεται σύνδεσμος επιβεβαίωσης.
import { button, db, escapeHtml, isConfigured, json, newToken, readJson, sendEmails, sha256, siteFor } from '../lib/platform.mjs';

const FIELDS = ['specialty', 'area', 'city', 'description', 'timing', 'budget', 'name', 'email', 'phone'];

export default async (request) => {
  if (!isConfigured()) return json({ error: 'not_open' }, 503);
  const body = await readJson(request);
  if (!body) return json({ error: 'invalid' }, 400);
  if (body.website) return json({ ok: true }); // πεδίο-παγίδα για bots
  if (body.consent !== true || typeof body.consent_version !== 'string') return json({ error: 'consent' }, 400);

  const row = { consent_version: body.consent_version.slice(0, 40) };
  for (const field of FIELDS) row[field] = String(body[field] ?? '').trim();
  row.phone = row.phone.replace(/[\s().-]/g, '');
  row.email = row.email.toLowerCase();
  if (Number.isFinite(body.lat) && Number.isFinite(body.lng)) Object.assign(row, { lat: body.lat, lng: body.lng });
  if (body.preferred_pro) row.preferred_pro = String(body.preferred_pro);

  const token = newToken();
  let saved;
  try {
    [saved] = await db('requests?select=id', {
      body: { ...row, confirm_hash: sha256(token) },
      headers: { prefer: 'return=representation' },
    });
  } catch (error) {
    // 22xxx/23xxx: κάποιο πεδίο δεν πέρασε τους ελέγχους της βάσης.
    if (/^2[23]/.test(error.code)) return json({ error: 'invalid' }, 400);
    console.error('request: insert failed', error.message);
    return json({ error: 'server' }, 500);
  }

  try {
    await sendEmails([{
      to: row.email,
      subject: 'Επιβεβαίωσε το αίτημά σου στο kataskevastis.gr',
      html: `<p>Γεια σου ${escapeHtml(row.name)},</p>
<p>Λάβαμε το αίτημά σου. Πάτησε το κουμπί για να το επιβεβαιώσεις. Μόνο μετά την επιβεβαίωση θα σταλεί σε έως 5 επαγγελματίες.</p>
${button(`${siteFor(request)}/platforma/epivevaiosi.html#${token}`, 'Επιβεβαίωση αιτήματος')}
<p>Αν δεν έκανες εσύ το αίτημα, αγνόησε αυτό το email. Θα διαγραφεί αυτόματα σε 7 ημέρες.</p>`,
    }]);
  } catch (error) {
    console.error('request: email failed', error.message);
    await db(`requests?id=eq.${saved.id}`, { method: 'DELETE' }).catch(() => {});
    return json({ error: 'email' }, 502);
  }
  return json({ ok: true });
};

export const config = {
  path: '/api/request',
  method: 'POST',
  rateLimit: { windowLimit: 5, windowSize: 180, aggregateBy: ['ip', 'domain'] },
};
