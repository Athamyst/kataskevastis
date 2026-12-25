// Δοκιμή βάσης, δικαιωμάτων και functions πάνω σε τοπικό Supabase.
//   npx supabase start   (και εφαρμογή των supabase/migrations)
//   SUPABASE_URL=... SUPABASE_PUBLISHABLE_KEY=... SUPABASE_SECRET_KEY=... node --test tests/platform.test.mjs
// Γράφει δοκιμαστικά δεδομένα: μόνο σε τοπική βάση, ποτέ στην κανονική.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';

const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY: PUB, SUPABASE_SECRET_KEY: SECRET } = process.env;
if (!/127\.0\.0\.1|localhost/.test(SUPABASE_URL || '')) throw new Error('Μόνο σε τοπικό Supabase');

const outbox = [];
let mailFails = false;
const mail = createServer((req, res) => {
  let data = '';
  req.on('data', (c) => (data += c)).on('end', () => {
    if (!mailFails) outbox.push(...JSON.parse(data));
    res.writeHead(mailFails ? 500 : 200).end('{}');
  });
});

const api = (path, { token, key = PUB, ...init } = {}) => fetch(SUPABASE_URL + path, {
  ...init,
  headers: { apikey: key, ...(token ? { authorization: `Bearer ${token}` } : {}), 'content-type': 'application/json', ...init.headers },
});
const rows = async (path, token) => { const r = await api(`/rest/v1/${path}`, { token }); return r.ok ? r.json() : r.status; };
const rpc = async (name, body, token) => { const r = await api(`/rest/v1/rpc/${name}`, { method: 'POST', token, body: JSON.stringify(body) }); return { status: r.status, data: await r.json().catch(() => null) }; };

const run = Date.now();
async function user(name) {
  const email = `${name}-${run}@example.com`, password = 'local-test-only-1';
  const made = await (await api('/auth/v1/admin/users', { key: SECRET, method: 'POST', body: JSON.stringify({ email, password, email_confirm: true }) })).json();
  const login = await (await api('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) })).json();
  return { id: made.id, email, token: login.access_token };
}
function afm() {
  const d = '1' + String(Math.floor(Math.random() * 1e7)).padStart(7, '0');
  return d + ([...d].reduce((s, c, i) => s + c * 2 ** (8 - i), 0) % 11) % 10;
}
const profile = (over = {}) => ({
  p_display_name: 'Δοκιμή ΕΠΕ', p_about: 'Δοκιμαστική περιγραφή με αρκετούς χαρακτήρες.', p_years: 5, p_afm: afm(), p_phone: '2100000000',
  p_specialties: ['limenika-erga'], p_areas: ['ithaki'], p_terms_version: 'test', ...over,
});
const call = (handler, body, headers = {}) => handler(new Request('http://x/', { method: 'POST', body: JSON.stringify(body), headers }));
const customer = (over = {}) => ({
  specialty: 'limenika-erga', area: 'ithaki', city: '', description: 'Επισκευή μικρής προβλήτας 12 μέτρων.', timing: 'mina', budget: '',
  name: '<b>Πελάτης</b>', email: 'pelatis@example.com', phone: '690 000 0000', consent: true, consent_version: 'test', ...over,
});
const tokenFrom = (message) => message.html.match(/epivevaiosi\.html#([\w-]{43})/)[1];

const reviewTokenFrom = (message) => message.html.match(/kritiki\.html#([\w-]{43})/)[1];

let admin, pros, requestFn, confirmFn, reviewFn, feedbackFn, decideFn, dailyFn;

before(async () => {
  await new Promise((r) => mail.listen(0, r));
  Object.assign(process.env, { RESEND_API_URL: `http://127.0.0.1:${mail.address().port}`, RESEND_API_KEY: 'x', MAIL_FROM: 'x@example.com' });
  [requestFn, confirmFn, reviewFn, feedbackFn, decideFn, dailyFn] = await Promise.all(['request', 'confirm', 'review', 'feedback', 'feedback-review', 'daily'].map((f) => import(`../netlify/functions/${f}.mjs`).then((m) => m.default)));
  // Καθαρή αφετηρία για την ειδικότητα και την περιοχή της δοκιμής.
  for (const p of await rowsAsServer('pro_specialties?specialty=eq.limenika-erga&select=pro_id')) await api(`/auth/v1/admin/users/${p.pro_id}`, { key: SECRET, method: 'DELETE' });
  [admin, ...pros] = await Promise.all(['admin', ...Array.from({ length: 7 }, (_, i) => `pro${i}`)].map(user));
  await api('/rest/v1/admins', { key: SECRET, method: 'POST', body: JSON.stringify({ user_id: admin.id }) });
});
after(() => mail.close());
const rowsAsServer = async (path) => (await api(`/rest/v1/${path}`, { key: SECRET })).json();

test('ο επαγγελματίας υποβάλλει προφίλ και μένει κρυφό μέχρι την έγκριση', async () => {
  for (const p of pros) assert.deepEqual(await rpc('save_profile', profile(), p.token), { status: 200, data: 'pending' });
  assert.deepEqual(await rows(`pros?id=eq.${pros[0].id}`), []);
  assert.equal((await rows(`pros?id=eq.${pros[0].id}`, pros[0].token)).length, 1);
  assert.deepEqual(await rows(`pros?id=eq.${pros[0].id}`, pros[1].token), []);
});

test('η βάση απορρίπτει λάθος στοιχεία', async () => {
  const t = pros[0].token;
  assert.equal((await rpc('save_profile', profile({ p_afm: '123456789' }), t)).status, 400);
  assert.equal((await rpc('save_profile', profile({ p_areas: [] }), t)).data.message, 'bad_areas');
  assert.equal((await rpc('save_profile', profile({ p_specialties: ['den-yparchei'] }), t)).status, 409);
  assert.equal((await rpc('save_profile', profile({ p_terms_version: '' }), t)).data.message, 'terms_required');
  assert.ok((await rpc('save_profile', profile())).status >= 401);
});

test('κανείς δεν εγκρίνει τον εαυτό του', async () => {
  const t = pros[0].token;
  const patch = await api(`/rest/v1/pros?id=eq.${pros[0].id}`, { method: 'PATCH', token: t, body: '{"status":"approved"}' });
  assert.equal(patch.status, 403);
  assert.equal((await rpc('review_pro', { p_pro: pros[0].id, p_status: 'approved', p_reason: '' }, t)).data.message, 'forbidden');
  assert.equal((await api('/rest/v1/admins', { method: 'POST', token: t, body: JSON.stringify({ user_id: pros[0].id }) })).status, 403);
  assert.ok((await rpc('confirm_request', { p_hash: 'x' }, t)).status >= 401);
  assert.ok((await rpc('daily_maintenance', {}, t)).status >= 401);
  assert.equal((await call(reviewFn, { pro: pros[0].id, status: 'approved' }, { authorization: `Bearer ${t}` })).status, 403);
});

test('ο διαχειριστής εγκρίνει, με αιτιολογία όταν απορρίπτει', async () => {
  const auth = { authorization: `Bearer ${admin.token}` };
  assert.equal((await call(reviewFn, { pro: pros[6].id, status: 'rejected' }, auth)).status, 400);
  assert.equal((await call(reviewFn, { pro: pros[6].id, status: 'rejected', reason: 'Λείπει περιγραφή έργων.' }, auth)).status, 200);
  for (const p of pros.slice(0, 6)) assert.equal((await call(reviewFn, { pro: p.id, status: 'approved' }, auth)).status, 200);
  assert.equal(outbox.at(-1).to[0], pros[5].email);
  assert.equal((await rows('pros?select=id')).filter((p) => pros.some((x) => x.id === p.id)).length, 6);
});

test('ΑΦΜ και τηλέφωνο δεν τα βλέπει άλλος', async () => {
  assert.equal(await rows('pro_private?select=afm'), 401);
  assert.equal((await rows('pro_private?select=pro_id', pros[1].token)).length, 1);
  assert.ok((await rows('pro_private?select=pro_id', admin.token)).length >= 7);
});

test('φωτογραφίες: έως 6, μόνο δικές του, δημόσιες μετά την έγκριση', async () => {
  const [a, b] = pros;
  const put = (path, token) => api(`/storage/v1/object/pro-photos/${path}`, { method: 'POST', token, body: 'x', headers: { 'content-type': 'image/jpeg' } });
  const add = (path, token) => api('/rest/v1/pro_photos', { method: 'POST', token, body: JSON.stringify({ pro_id: a.id, path }) });
  assert.equal((await put(`${a.id}/1.jpg`, b.token)).ok, false);
  assert.equal((await put(`${a.id}/1.jpg`, a.token)).ok, true);
  assert.equal((await add(`${b.id}/1.jpg`, a.token)).ok, false);
  for (let i = 1; i <= 6; i++) assert.equal((await add(`${a.id}/${i}.jpg`, a.token)).status, 201);
  assert.equal((await add(`${a.id}/7.jpg`, a.token)).ok, false);
  const read = () => api(`/storage/v1/object/pro-photos/${a.id}/1.jpg`);
  assert.equal((await read()).ok, false);
  await call(reviewFn, { pro: a.id, status: 'approved' }, { authorization: `Bearer ${admin.token}` });
  assert.equal((await read()).ok, true);
});

let sentTo;
test('αίτημα: επιβεβαίωση με email και αποστολή σε 5, όχι σε 6', async () => {
  outbox.length = 0;
  assert.equal((await call(requestFn, customer())).status, 200);
  assert.equal(outbox.length, 1);
  assert.ok(!outbox[0].html.includes('<b>Πελάτης'));
  const token = tokenFrom(outbox[0]);
  const results = await Promise.all([1, 2].map(async () => (await call(confirmFn, { token })).json()));
  assert.equal(results.filter((r) => r.count === 5).length, 1);
  assert.equal(results.filter((r) => r.already).length, 1);
  const toPros = outbox.slice(1).filter((m) => m.to[0] !== 'pelatis@example.com');
  assert.equal(toPros.length, 5);
  assert.ok(toPros.every((m) => !m.html.includes('pelatis@example.com') && !m.html.includes('6900000000')));
  sentTo = toPros.map((m) => m.to[0]);
});

test('τα στοιχεία του πελάτη τα βλέπουν μόνο όσοι έλαβαν το αίτημα', async () => {
  const got = pros.find((p) => p.email === sentTo[0]);
  const not = pros.slice(0, 6).find((p) => !sentTo.includes(p.email));
  assert.equal((await rows('requests?select=phone', got.token))[0].phone, '6900000000');
  assert.deepEqual(await rows('requests?select=phone', not.token), []);
  assert.equal(await rows('requests?select=phone'), 401);
  assert.equal(await rows('requests?select=confirm_hash', got.token), 403);
  await call(reviewFn, { pro: got.id, status: 'suspended', reason: 'Δοκιμή αναστολής.' }, { authorization: `Bearer ${admin.token}` });
  assert.deepEqual(await rows('requests?select=phone', got.token), []);
  assert.equal((await rpc('save_profile', profile(), got.token)).data.message, 'suspended');

  outbox.length = 0;
  await call(requestFn, customer());
  await call(confirmFn, { token: tokenFrom(outbox[0]) });
  assert.ok(outbox.some((m) => m.to[0] === not.email), 'όποιος δεν πήρε το προηγούμενο έχει προτεραιότητα');
  assert.ok(!outbox.some((m) => m.to[0] === got.email));
});

test('ο επαγγελματίας που διάλεξε ο πελάτης το λαμβάνει πάντα', async () => {
  const p = pros.slice(0, 6).find((x) => x.email !== sentTo[0]);
  for (let i = 0; i < 3; i++) {
    outbox.length = 0;
    assert.equal((await call(requestFn, customer({ preferred_pro: p.id }))).status, 200);
    await call(confirmFn, { token: tokenFrom(outbox[0]) });
    assert.ok(outbox.some((m) => m.to[0] === p.email));
  }
  assert.equal((await call(requestFn, customer({ preferred_pro: 'x' }))).status, 400);
});

// Νέο επιβεβαιωμένο αίτημα: επιστρέφει τον σύνδεσμο κριτικής και τα στοιχεία της φόρμας.
async function confirmed(over) {
  outbox.length = 0;
  assert.equal((await call(requestFn, customer(over))).status, 200);
  assert.equal((await call(confirmFn, { token: tokenFrom(outbox[0]) })).status, 200);
  const token = reviewTokenFrom(outbox.findLast((m) => m.to[0] === (over?.email ?? 'pelatis@example.com')));
  return { token, form: await (await call(feedbackFn, { token })).json() };
}
const opinion = (over = {}) => ({ rating: 4, body: 'Τελείωσαν στην ώρα τους, καθαρή δουλειά.', name: 'Μαρία', consent: true, consent_version: 'test', ...over });

test('τοποθεσία: στρογγυλεύεται, είναι προαιρετική και τη βλέπει όποιος έλαβε το αίτημα', async () => {
  const mail = `topos-${run}@example.com`;
  const { form } = await confirmed({ email: mail, lat: 38.36512345, lng: 20.71987654 });
  const got = pros.find((p) => p.id === form.pros[0].id);
  const [r] = await rows(`requests?email=eq.${mail}&select=lat,lng`, got.token);
  assert.deepEqual(r, { lat: 38.365, lng: 20.72 });
  assert.equal((await call(requestFn, customer({ lat: 51.5, lng: 0 }))).status, 400);
});

test('κριτική: μόνο με σύνδεσμο, για επαγγελματία που έλαβε το αίτημα, και κρυφή μέχρι την έγκριση', async () => {
  const { token, form } = await confirmed();
  const pro = form.pros[0].id, other = [...pros, admin].find((p) => !form.pros.some((x) => x.id === p.id)).id;
  assert.equal((await call(feedbackFn, { token: 'a'.repeat(43) })).status, 404);
  const send = async (over) => { const r = await call(feedbackFn, { token, pro, ...opinion(over) }); return [r.status, (await r.json()).error]; };
  assert.deepEqual(await send({ pro: other }), [400, 'expired']);
  assert.deepEqual(await send({ rating: 6 }), [400, 'invalid']);
  assert.deepEqual(await send({ rating: 0 }), [400, 'invalid']);
  assert.deepEqual(await send({ body: 'μικρό' }), [400, 'invalid']);
  assert.deepEqual(await send({ consent: false }), [400, 'consent']);
  assert.deepEqual(await send(), [200, undefined]);
  assert.deepEqual(await send(), [400, 'already_reviewed']);

  const pub = `reviews?pro_id=eq.${pro}&select=id,rating`, summary = async () => (await rows(`pros?id=eq.${pro}&select=rating_avg,rating_count`))[0];
  assert.deepEqual(await rows(pub), []);
  assert.deepEqual(await rows(pub, pros.find((p) => p.id === pro).token), []);
  assert.deepEqual(await summary(), { rating_avg: null, rating_count: 0 });
  const [{ id }] = await rows(pub, admin.token);

  // Κανείς εκτός από τον διαχειριστή δεν αποφασίζει ή γράφει απευθείας.
  const mine = pros.find((p) => p.id === pro).token, auth = { authorization: `Bearer ${admin.token}` };
  assert.equal((await call(decideFn, { review: id, status: 'approved' }, { authorization: `Bearer ${mine}` })).status, 403);
  assert.equal((await api(`/rest/v1/reviews?id=eq.${id}`, { method: 'PATCH', token: mine, body: '{"status":"approved"}' })).status, 403);
  assert.equal((await api(`/rest/v1/reviews?id=eq.${id}`, { method: 'DELETE', token: mine })).status, 403);
  assert.equal((await api('/rest/v1/pros?id=eq.' + pro, { method: 'PATCH', token: mine, body: '{"rating_avg":5}' })).status, 403);
  assert.ok((await rpc('submit_review', { p_hash: 'x', p_pro: pro, p_rating: 5, p_body: 'x', p_name: 'x', p_consent_version: 'x' }, mine)).status >= 401);
  assert.ok((await rpc('review_form', { p_hash: 'x' })).status >= 401);
  assert.equal(await rows('review_invites?select=hash', admin.token), 403);

  // Απόρριψη με αιτιολογία, διόρθωση, δημοσίευση, απόσυρση.
  assert.equal((await call(decideFn, { review: id, status: 'rejected' }, auth)).status, 400);
  outbox.length = 0;
  assert.equal((await call(decideFn, { review: id, status: 'rejected', reason: 'Περιέχει τηλέφωνο τρίτου.' }, auth)).status, 200);
  assert.deepEqual(outbox.map((m) => m.to[0]), ['pelatis@example.com']);
  assert.deepEqual(await send({ rating: 2 }), [200, undefined]);
  outbox.length = 0;
  assert.equal((await call(decideFn, { review: id, status: 'approved' }, auth)).status, 200);
  assert.equal(outbox.length, 2);
  assert.deepEqual(await rows(pub), [{ id, rating: 2 }]);
  assert.equal(await rows('reviews?select=request_id'), 401);
  assert.deepEqual(await summary(), { rating_avg: 2, rating_count: 1 });
  assert.equal((await call(decideFn, { review: id, status: 'rejected', reason: 'Δοκιμή απόσυρσης κριτικής.' }, auth)).status, 200);
  assert.deepEqual(await rows(pub), []);
  assert.deepEqual(await summary(), { rating_avg: null, rating_count: 0 });
});

test('κριτική: όχι για τον εαυτό του, και μένει όταν σβηστεί το αίτημα', async () => {
  const self = pros.find((p) => p.email !== sentTo[0]);
  const a = await confirmed({ email: self.email, preferred_pro: self.id });
  assert.equal((await (await call(feedbackFn, { token: a.token, pro: self.id, ...opinion() })).json()).error, 'own_review');

  const mail = `menei-${run}@example.com`, b = await confirmed({ email: mail });
  await call(feedbackFn, { token: b.token, pro: b.form.pros[0].id, ...opinion({ name: 'Μένει' + run }) });
  await api(`/rest/v1/requests?email=eq.${mail}`, { key: SECRET, method: 'DELETE' });
  const [r] = await rowsAsServer(`reviews?author_name=eq.Μένει${run}&select=id,request_id`);
  assert.equal(r.request_id, null);
  assert.equal((await call(feedbackFn, { token: b.token })).status, 404);
  assert.equal((await call(decideFn, { review: r.id, status: 'approved' }, { authorization: `Bearer ${admin.token}` })).status, 200);
});

test('υπενθύμιση για κριτική: μία φορά, μετά από 30 ημέρες, όχι σε όποιον έγραψε ήδη', async () => {
  const [old, done, fresh] = ['palio', 'egine', 'neo'].map((n) => `${n}-${run}@example.com`);
  await confirmed({ email: old });
  const d = await confirmed({ email: done });
  await call(feedbackFn, { token: d.token, pro: d.form.pros[0].id, ...opinion() });
  await confirmed({ email: fresh });
  const past = JSON.stringify({ confirmed_at: new Date(Date.now() - 31 * 86400000).toISOString() });
  for (const m of [old, done]) await api(`/rest/v1/requests?email=eq.${m}`, { key: SECRET, method: 'PATCH', body: past });
  outbox.length = 0;
  await dailyFn();
  const asked = outbox.filter((m) => m.subject.includes('συνεργασία'));
  assert.deepEqual(asked.map((m) => m.to[0]), [old]);
  assert.equal((await call(feedbackFn, { token: reviewTokenFrom(asked[0]) })).status, 200);
  outbox.length = 0;
  await dailyFn();
  assert.equal(outbox.filter((m) => m.subject.includes('συνεργασία')).length, 0);
});

test('αίτημα: άκυρα στοιχεία, συγκατάθεση, bots, αποτυχία email, χωρίς επαγγελματία', async () => {
  outbox.length = 0;
  assert.equal((await call(requestFn, customer({ consent: false }))).status, 400);
  assert.equal((await call(requestFn, customer({ phone: 'abc' }))).status, 400);
  assert.equal((await call(requestFn, customer({ area: 'den-yparchei' }))).status, 400);
  assert.equal((await call(requestFn, customer({ website: 'spam' }))).status, 200);
  assert.equal(outbox.length, 0);
  assert.equal((await call(confirmFn, { token: 'a'.repeat(43) })).status, 404);

  mailFails = true;
  assert.equal((await call(requestFn, customer({ email: `fail-${run}@example.com` }))).status, 502);
  mailFails = false;
  assert.deepEqual(await rowsAsServer(`requests?email=eq.fail-${run}@example.com`), []);

  await call(requestFn, customer({ area: 'evrytania' }));
  assert.equal((await (await call(confirmFn, { token: tokenFrom(outbox[0]) })).json()).count, 0);
});

test('αλλαγή ΑΦΜ ζητά νέο έλεγχο και η διαγραφή σβήνει τα πάντα', async () => {
  const p = pros.slice(0, 6).find((x) => x.email !== sentTo[0]);
  assert.equal((await rpc('save_profile', profile(), p.token)).data, 'pending');
  assert.ok((await rpc('delete_my_account', {}, p.token)).status < 300);
  assert.deepEqual(await rowsAsServer(`pro_private?pro_id=eq.${p.id}`), []);
  assert.deepEqual(await rowsAsServer(`request_matches?pro_id=eq.${p.id}`), []);
});
