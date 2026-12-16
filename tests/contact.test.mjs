import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/contact.mjs';

const origin = 'https://www.prizix.com';
const sample = { source: 'contact', token: 'sample', from_name: 'Zoë', company: '', website: '',
    reply_to: 'visitor@example.com', message: 'Could we discuss a project?', fax: '' };
const store = new Map();
let deliveries, verification, outage;
function submit(fields = {}, headers = {}, method = 'POST', raw) {
    const request = new Request(origin + '/api/contact', { method, headers: { origin,
        'content-type': 'application/json', 'x-vercel-forwarded-for': '192.0.2.1', ...headers },
        body: method === 'GET' ? undefined : raw ?? JSON.stringify({ ...sample, ...fields }) });
    return handler.fetch(request);
}
beforeEach(() => {
    Object.assign(process.env, { CONTACT_ORIGINS: origin, TURNSTILE_SECRET_KEY: 'fixture', CONTACT_HASH_SECRET: 'fixture',
        UPSTASH_REDIS_REST_URL: 'https://redis.invalid', UPSTASH_REDIS_REST_TOKEN: 'fixture',
        CONTACT_FROM: 'sender@example.com', CONTACT_TO: 'office@example.com', RESEND_API_KEY: 'fixture' });
    store.clear(); deliveries = []; outage = '';
    verification = { success: true, hostname: 'www.prizix.com', action: 'contact' };
    mock.method(globalThis, 'fetch', async (url, options) => {
        const payload = JSON.parse(options.body);
        if (url.includes(outage) && outage) throw new Error('offline');
        if (url.includes('siteverify')) return Response.json(verification);
        if (url.includes('resend.com')) {
            deliveries.push({ payload, id: options.headers['Idempotency-Key'] });
            return Response.json({ id: 'fixture' });
        }
        assert.equal(url, process.env.UPSTASH_REDIS_REST_URL);
        const [cmd, script, , key, arg] = payload;
        if (cmd === 'SET') { store.set(script, payload[2]); return Response.json({ result: 'OK' }); }
        const value = script.includes('INCR') ? (store.get(key) || 0) + 1 : store.get(key) || arg;
        store.set(key, value);
        return Response.json({ result: value });
    });
});
afterEach(() => mock.restoreAll());

for (const source of ['contact', 'dental', 'estimate']) test('valid ' + source, async () => {
    verification.action = source;
    assert.equal((await submit({ source })).status, 200);
    assert.equal(deliveries.length, 1);
    assert.deepEqual(deliveries[0].payload.to, ['office@example.com']);
    assert.equal(deliveries[0].payload.html, undefined);
});
for (const [label, fields, headers, expected] of [
    ['honeypot', { fax: 'filled' }, {}, 400], ['missing token', { token: undefined }, {}, 403],
    ['foreign origin', {}, { origin: 'https://example.org' }, 403], ['no origin', {}, { origin: '' }, 403],
    ['HTML form POST', {}, { 'content-type': 'application/x-www-form-urlencoded' }, 415],
    ['recipient override', { to: 'other@example.org' }, {}, 400], ['bad email', { reply_to: 'a@b' }, {}, 422],
    ['line injection', { from_name: 'a\nb' }, {}, 422], ['empty message', { message: '  ' }, {}, 422],
    ['field too long', { message: 'x'.repeat(7001) }, {}, 422], ['large body', { message: 'x'.repeat(50000) }, {}, 413],
    ['declared size', {}, { 'content-length': '50000' }, 413], ['missing trusted IP', {}, { 'x-vercel-forwarded-for': '' }, 503]
]) test(label, async () => {
    assert.equal((await submit(fields, headers)).status, expected); assert.equal(deliveries.length, 0);
});
for (const [label, response] of Object.entries({
    invalid: { success: false, 'error-codes': ['invalid-input-response'] },
    expired: { success: false, 'error-codes': ['timeout-or-duplicate'] }, hostname: { hostname: 'example.com' }, action: { action: 'estimate' }
})) test(label, async () => {
    Object.assign(verification, response);
    assert.equal((await submit()).status, 403); assert.equal(deliveries.length, 0);
});
test('method and malformed JSON', async () => {
    assert.equal((await submit({}, {}, 'GET')).status, 405);
    assert.equal((await submit({}, {}, 'POST', '{')).status, 400);
});
test('replay and fresh-token duplicate', async () => {
    assert.equal((await submit()).status, 200);
    assert.equal((await submit()).status, 403);
    assert.equal((await submit({ token: 'fresh' })).status, 200);
    assert.equal(deliveries.length, 1);
});
test('concurrent duplicate uses one provider idempotency key', async () => {
    const results = await Promise.all([submit(), submit({ token: 'fresh' })]);
    assert.ok(results.every(r => r.status === 200)); assert.equal(new Set(deliveries.map(x => x.id)).size, 1);
});
test('persistent attempt and delivery limits', async () => {
    verification.success = false;
    for (let i = 0; i < 12; i++) assert.equal((await submit()).status, 403);
    assert.equal((await submit()).status, 429); store.clear(); verification.success = true;
    for (let i = 0; i < 6; i++) assert.equal((await submit({ token: String(i), message: String(i) })).status, i === 5 ? 429 : 200);
});
test('provider outages and retry after failure', async () => {
    for (outage of ['redis.invalid', 'siteverify', 'resend.com']) assert.equal((await submit()).status, 503);
    outage = ''; assert.equal((await submit({ token: 'fresh' })).status, 200);
    assert.equal(deliveries.length, 1);
});
test('distributed daily limit', async () => {
    for (let i = 0; i <= 80; i++) {
        const response = await submit({ token: String(i), message: String(i) }, { 'x-vercel-forwarded-for': '192.0.2.' + (i + 1) });
        assert.equal(response.status, i < 80 ? 200 : 429);
    }
    assert.equal(deliveries.length, 80);
});
