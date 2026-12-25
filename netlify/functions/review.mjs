// Απόφαση διαχειριστή για προφίλ. Το δικαίωμα το ελέγχει η βάση (is_admin), όχι αυτή η function.
import { button, db, escapeHtml, isConfigured, json, readJson, sendEmails, siteFor } from '../lib/platform.mjs';

const SUBJECT = {
  approved: 'Το προφίλ σου εγκρίθηκε',
  rejected: 'Το προφίλ σου χρειάζεται διορθώσεις',
  suspended: 'Το προφίλ σου τέθηκε σε αναστολή',
};

export default async (request) => {
  if (!isConfigured()) return json({ error: 'not_open' }, 503);
  const userToken = request.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!userToken) return json({ error: 'forbidden' }, 403);
  const body = await readJson(request);
  if (!body) return json({ error: 'invalid' }, 400);

  let pro;
  try {
    [pro] = await db('rpc/review_pro', {
      userToken,
      body: { p_pro: body.pro, p_status: body.status, p_reason: body.reason ?? '' },
    });
  } catch (error) {
    if (error.status === 401 || error.message === 'forbidden') return json({ error: 'forbidden' }, 403);
    return json({ error: error.message === 'reason_required' ? 'reason_required' : 'invalid' }, 400);
  }

  const reason = escapeHtml(body.reason ?? '');
  let emailed = true;
  try {
    await sendEmails([{
      to: pro.email,
      subject: SUBJECT[body.status],
      html: `<p>Γεια σου ${escapeHtml(pro.display_name)},</p>` + (body.status === 'approved'
        ? `<p>Το προφίλ σου είναι πλέον δημόσιο και μπορείς να λαμβάνεις αιτήματα.</p>${button(`${siteFor(request)}/platforma/pinakas.html`, 'Άνοιγμα πίνακα')}`
        : `<p>${body.status === 'rejected' ? 'Το προφίλ σου δεν δημοσιεύτηκε.' : 'Το προφίλ σου δεν εμφανίζεται πλέον.'} Αιτιολογία:</p>
<p style="white-space:pre-line"><b>${reason}</b></p>
<p>Αν διαφωνείς, απάντησε σε αυτό το email και θα το εξετάσουμε ξανά.</p>`),
    }]);
  } catch (error) {
    console.error('review: email failed', error.message);
    emailed = false;
  }
  return json({ ok: true, emailed });
};

export const config = { path: '/api/review', method: 'POST' };
