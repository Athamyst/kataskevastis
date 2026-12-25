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
  let emailKey = false;
  if (process.env.RESEND_API_KEY) {
    // Δεν στέλνει email. Κλειδί μόνο για αποστολή απαντά «restricted_api_key», άρα είναι έγκυρο.
    try {
      const res = await fetch('https://api.resend.com/domains', { headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}` } });
      emailKey = res.ok || (await res.json()).name === 'restricted_api_key';
    } catch {
      emailKey = false;
    }
  }
  return json({
    secretKeyPresent: Boolean(process.env.SUPABASE_SECRET_KEY),
    database,
    databaseStatus,
    emailKeyPresent: Boolean(process.env.RESEND_API_KEY),
    emailKey,
    mailFrom: Boolean(process.env.MAIL_FROM),
    adminEmail: Boolean(process.env.ADMIN_EMAIL),
  });
};

export const config = { path: '/api/health', method: 'GET' };
