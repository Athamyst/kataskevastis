// Επιβεβαίωση αιτήματος: μοιράζεται σε έως 5 επαγγελματίες και ειδοποιούνται όλοι με email.
import { button, db, escapeHtml, isConfigured, json, newToken, readJson, sendEmails, sha256, siteFor } from '../lib/platform.mjs';

export default async (request) => {
  if (!isConfigured()) return json({ error: 'not_open' }, 503);
  const token = (await readJson(request))?.token;
  if (typeof token !== 'string' || token.length !== 43) return json({ error: 'invalid' }, 400);

  const reviewToken = newToken();
  let result;
  try {
    result = await db('rpc/confirm_request', { body: { p_hash: sha256(token), p_review_hash: sha256(reviewToken) } });
  } catch (error) {
    console.error('confirm: failed', error.message);
    return json({ error: 'server' }, 500);
  }
  if (!result) return json({ error: 'expired' }, 404);
  if (result.already) return json({ ok: true, already: true });

  const { pros, request: r } = result;
  const place = [r.area, r.city].filter(Boolean).join(', ');
  // Τα στοιχεία του πελάτη δεν μπαίνουν στο email. Ο επαγγελματίας τα βλέπει αφού συνδεθεί.
  const messages = pros.map((pro) => ({
    to: pro.email,
    subject: `Νέο αίτημα: ${r.specialty}, ${r.area}`,
    html: `<p>Γεια σου ${escapeHtml(pro.name)},</p>
<p>Έχεις νέο αίτημα για <b>${escapeHtml(r.specialty)}</b> (${escapeHtml(place)}).</p>
<blockquote style="border-left:3px solid #f26a1b;margin:0;padding-left:12px;white-space:pre-line">${escapeHtml(r.description)}</blockquote>
${button(`${siteFor(request)}/platforma/pinakas.html`, 'Δες τα στοιχεία επικοινωνίας')}`,
  }));
  messages.push({
    to: r.email,
    subject: pros.length ? 'Το αίτημά σου στάλθηκε' : 'Το αίτημά σου στο kataskevastis.gr',
    html: pros.length
      ? `<p>Γεια σου ${escapeHtml(r.name)},</p><p>Το αίτημά σου στάλθηκε σε:</p>
<ul>${pros.map((pro) => `<li>${escapeHtml(pro.name)}</li>`).join('')}</ul>
<p>Θα επικοινωνήσουν απευθείας μαζί σου. Ζήτησε γραπτή προσφορά και σύγκρινε πριν αποφασίσεις.</p>
<p>Κράτησε αυτό το email. Όταν τελειώσει η δουλειά, γράψε από εδώ κριτική για όποιον συνεργάστηκε μαζί σου:</p>
${button(`${siteFor(request)}/platforma/kritiki.html#${reviewToken}`, 'Γράψε κριτική')}`
      : `<p>Γεια σου ${escapeHtml(r.name)},</p><p>Δεν υπάρχει ακόμη διαθέσιμος επαγγελματίας για «${escapeHtml(r.specialty)}» στην περιοχή ${escapeHtml(r.area)}, οπότε το αίτημά σου δεν στάλθηκε σε κανέναν.</p>`,
  });
  try {
    await sendEmails(messages);
  } catch (error) {
    // Το αίτημα έχει ήδη μοιραστεί και φαίνεται στον πίνακα των επαγγελματιών.
    console.error('confirm: email failed', error.message);
  }
  return json({ ok: true, count: pros.length });
};

export const config = { path: '/api/confirm', method: 'POST' };
