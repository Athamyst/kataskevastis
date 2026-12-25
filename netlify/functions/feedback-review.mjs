// Απόφαση διαχειριστή για κριτική. Το δικαίωμα το ελέγχει η βάση (is_admin), όχι αυτή η function.
import { button, db, escapeHtml, isConfigured, json, readJson, sendEmails, siteFor } from '../lib/platform.mjs';

export default async (request) => {
  if (!isConfigured()) return json({ error: 'not_open' }, 503);
  const userToken = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!userToken) return json({ error: 'forbidden' }, 403);
  const body = await readJson(request);
  if (!body) return json({ error: 'invalid' }, 400);

  let r;
  try {
    [r] = await db('rpc/decide_review', { userToken, body: { p_review: body.review, p_status: body.status, p_reason: body.reason ?? '' } });
  } catch (error) {
    if (error.status === 401 || error.message === 'forbidden') return json({ error: 'forbidden' }, 403);
    return json({ error: error.message === 'reason_required' ? 'reason_required' : 'invalid' }, 400);
  }

  const profile = `${siteFor(request)}/platforma/profil.html?id=${r.pro_id}`;
  const messages = [];
  if (body.status === 'approved') {
    messages.push({
      to: r.pro_email,
      subject: 'Νέα κριτική στο προφίλ σου',
      html: `<p>Γεια σου ${escapeHtml(r.pro_name)},</p><p>Δημοσιεύτηκε νέα κριτική πελάτη στο προφίλ σου.</p>${button(profile, 'Δες την κριτική')}
<p>Αν θεωρείς ότι είναι ψευδής ή προσβλητική, απάντησε σε αυτό το email με τον λόγο και θα την εξετάσουμε ξανά.</p>`,
    });
  }
  // Ο πελάτης έχει email μόνο όσο υπάρχει το αίτημά του (12 μήνες).
  if (r.author_email) {
    messages.push({
      to: r.author_email,
      subject: body.status === 'approved' ? 'Η κριτική σου δημοσιεύτηκε' : 'Η κριτική σου δεν δημοσιεύεται',
      html: `<p>Γεια σου ${escapeHtml(r.author_name)},</p>` + (body.status === 'approved'
        ? `<p>Η κριτική σου για «${escapeHtml(r.pro_name)}» είναι πλέον δημόσια. Σε ευχαριστούμε.</p>${button(profile, 'Δες την κριτική')}`
        : `<p>Η κριτική σου για «${escapeHtml(r.pro_name)}» δεν εμφανίζεται στο προφίλ. Αιτιολογία:</p>
<p style="white-space:pre-line"><b>${escapeHtml(body.reason)}</b></p>
<p>Μπορείς να τη διορθώσεις και να την ξαναστείλεις από τον ίδιο σύνδεσμο. Αν διαφωνείς, απάντησε σε αυτό το email.</p>`),
    });
  }
  let emailed = true;
  try {
    await sendEmails(messages);
  } catch (error) {
    console.error('feedback-review: email failed', error.message);
    emailed = false;
  }
  return json({ ok: true, emailed });
};

export const config = { path: '/api/feedback-review', method: 'POST' };
