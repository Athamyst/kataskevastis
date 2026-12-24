// Έλεγχος ρυθμίσεων, μόνο στις προεπισκοπήσεις. Απαντά ναι/όχι και ποτέ δεν δείχνει τιμές.
import { db, isConfigured, json } from '../lib/platform.mjs';

export default async (request, context) => {
  if (context.deploy?.context !== 'deploy-preview') return json({ error: 'not_found' }, 404);
  let database = false;
  let databaseStatus = null;
  if (isConfigured()) {
    try {
      // Ο πίνακας requests διαβάζεται μόνο με το μυστικό κλειδί.
      await db('requests?select=id&limit=0', { method: 'GET' });
      database = true;
    } catch (error) {
      databaseStatus = error.status ?? 'network';
    }
  }
  return json({
    secretKeyPresent: Boolean(process.env.SUPABASE_SECRET_KEY),
    database,
    databaseStatus,
    email: Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM),
  });
};

export const config = { path: '/api/health', method: 'GET' };
