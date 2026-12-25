// Κριτική πελάτη από τον προσωπικό του σύνδεσμο. Χωρίς βαθμολογία επιστρέφει τα στοιχεία της φόρμας, με βαθμολογία την υποβάλλει.
import { db, isConfigured, json, readJson, sha256 } from '../lib/platform.mjs';

const KNOWN = ['expired', 'own_review', 'already_reviewed'];

export default async (request) => {
  if (!isConfigured()) return json({ error: 'not_open' }, 503);
  const body = await readJson(request);
  if (typeof body?.token !== 'string' || body.token.length !== 43) return json({ error: 'invalid' }, 400);
  const p_hash = sha256(body.token);

  try {
    if (body.rating === undefined) {
      const form = await db('rpc/review_form', { body: { p_hash } });
      return form ? json(form) : json({ error: 'expired' }, 404);
    }
    if (body.consent !== true || typeof body.consent_version !== 'string') return json({ error: 'consent' }, 400);
    await db('rpc/submit_review', {
      body: {
        p_hash, p_pro: body.pro, p_rating: Number(body.rating), p_body: String(body.body ?? ''), p_name: String(body.name ?? ''),
        p_consent_version: body.consent_version.slice(0, 40),
      },
    });
    return json({ ok: true });
  } catch (error) {
    if (KNOWN.includes(error.message)) return json({ error: error.message }, 400);
    if (error.status >= 400 && error.status < 500 && error.status !== 401) return json({ error: 'invalid' }, 400);
    console.error('feedback: failed', error.message);
    return json({ error: 'server' }, 500);
  }
};

export const config = { path: '/api/feedback', method: 'POST' };
