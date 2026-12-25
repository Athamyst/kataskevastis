// Κοινά βοηθητικά για τις functions της πλατφόρμας. Χωρίς εξαρτήσεις npm.
import { createHash, randomBytes } from 'node:crypto';

export const SITE = process.env.URL || 'https://kataskevastis.gr';

// Στις προεπισκοπήσεις οι σύνδεσμοι των email μένουν στην ίδια προεπισκόπηση.
export const siteFor = (request) => {
  const { origin } = new URL(request.url);
  return /^https:\/\/deploy-preview-\d+--kataskevastis\.netlify\.app$/.test(origin) ? origin : SITE;
};

export const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

export const isConfigured = () => Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

export const sha256 = (value) => createHash('sha256').update(value).digest('hex');

export const newToken = () => randomBytes(32).toString('base64url');

export const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function readJson(request) {
  const text = await request.text();
  if (text.length > 20000) return null;
  try {
    const body = JSON.parse(text);
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

// Κλήση στη βάση. Χωρίς userToken τρέχει με δικαιώματα server.
export async function db(path, { method = 'POST', body, userToken, headers = {} } = {}) {
  const res = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: userToken ? process.env.SUPABASE_PUBLISHABLE_KEY : process.env.SUPABASE_SECRET_KEY,
      ...(userToken ? { authorization: `Bearer ${userToken}` } : {}),
      'content-type': 'application/json',
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw Object.assign(new Error(data?.message || `db ${res.status}`), { code: data?.code, status: res.status });
  return data;
}

export async function sendEmails(messages) {
  if (!messages.length) return;
  const res = await fetch(`${process.env.RESEND_API_URL || 'https://api.resend.com'}/emails/batch`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(messages.map(({ to, subject, html }) => ({
      from: process.env.MAIL_FROM,
      reply_to: 'info@kataskevastis.gr',
      to: [to],
      subject,
      html: layout(html),
    }))),
  });
  if (!res.ok) throw new Error(`email ${res.status}: ${await res.text()}`);
}

export const button = (href, label) =>
  `<p style="margin:24px 0"><a href="${escapeHtml(href)}" style="background:#c9520d;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">${escapeHtml(label)}</a></p>`;

const layout = (html) =>
  `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#111a24;max-width:560px">${html}
<p style="font-size:13px;color:#5a6876;border-top:1px solid #dfe4ea;padding-top:12px;margin-top:28px">kataskevastis.gr · info@kataskevastis.gr · <a href="${SITE}/privacy.html">Πολιτική απορρήτου</a></p></div>`;
