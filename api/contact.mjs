import { createHmac, randomUUID } from 'node:crypto';
import { isIP } from 'node:net';

const maximumBytes = 48 * 1024;
const sources = new Set(['contact', 'dental', 'estimate']);
const limits = { from_name: 120, reply_to: 254, website: 500, company: 200, message: 7000 };
const counter = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n";
const reservation = "local id=redis.call('GET',KEYS[1]); if id then return id end; redis.call('SET',KEYS[1],ARGV[1],'EX',3600); return ARGV[1]";

class Rejection extends Error {
    constructor(status) { super(); this.status = status; }
}
function reject(status) { throw new Rejection(status); }

async function readBody(request) {
    if (Number(request.headers.get('content-length')) > maximumBytes) reject(413);
    const reader = request.body?.getReader();
    if (!reader) reject(400);
    const chunks = [];
    let size = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maximumBytes) {
            void reader.cancel();
            reject(413);
        }
        chunks.push(value);
    }
    try { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))); }
    catch { reject(400); }
}

function validate(body) {
    if (!body || !sources.has(body.source) || Object.keys(body).some(key =>
        !Object.hasOwn(limits, key) && !['source', 'token', 'fax'].includes(key))) reject(400);
    if (body.fax !== '') reject(400);
    if (typeof body.token !== 'string' || !body.token || body.token.length > 2048) reject(403);
    const fields = {};
    for (const [name, limit] of Object.entries(limits)) {
        const raw = body[name];
        if (typeof raw !== 'string' || raw.length > limit) reject(422);
        const clean = raw.normalize('NFC').replace(/\r\n/g, '\n').trim();
        const controls = name === 'message' ? /[\x00-\x08\x0b-\x1f\x7f]/ : /[\x00-\x1f\x7f]/;
        if (controls.test(clean)) reject(422);
        fields[name] = clean;
    }
    if (!fields.from_name || !fields.message || !/^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/u.test(fields.reply_to)) reject(422);
    return fields;
}

async function post(url, body, headers = {}) {
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers },
        body: JSON.stringify(body), redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error('Upstream unavailable');
    return response.json();
}

async function redis(command) {
    const reply = await post(process.env.UPSTASH_REDIS_REST_URL, command,
        { Authorization: 'Bearer ' + process.env.UPSTASH_REDIS_REST_TOKEN });
    if (reply.error || reply.result == null) throw new Error('Storage unavailable');
    return reply.result;
}

async function withinLimit(key, seconds, maximum) {
    const count = await redis(['EVAL', counter, 1, key, seconds]);
    if (!Number.isSafeInteger(count) || count < 1) reject(503);
    if (count > maximum) reject(429);
}

function key(kind, value) {
    return 'prizix:' + kind + ':' + createHmac('sha256', process.env.CONTACT_HASH_SECRET).update(value).digest('hex');
}

async function submit(request) {
    if (request.method !== 'POST') reject(405);
    const origin = request.headers.get('origin');
    const allowed = (process.env.CONTACT_ORIGINS || '').split(',').map(value => value.trim());
    if (!origin || !allowed.includes(origin) || origin !== new URL(request.url).origin) reject(403);
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') reject(415);
    const body = await readBody(request);
    const fields = validate(body);
    for (const name of ['TURNSTILE_SECRET_KEY', 'CONTACT_HASH_SECRET', 'UPSTASH_REDIS_REST_URL',
        'UPSTASH_REDIS_REST_TOKEN', 'RESEND_API_KEY', 'CONTACT_FROM', 'CONTACT_TO']) {
        if (!process.env[name]) reject(503);
    }
    const ip = request.headers.get('x-vercel-forwarded-for');
    if (!isIP(ip || '')) reject(503);
    await withinLimit(key('attempt', ip), 600, 12);
    const check = await post('https://challenges.cloudflare.com/turnstile/v0/siteverify',
        { secret: process.env.TURNSTILE_SECRET_KEY, response: body.token, remoteip: ip });
    if (check.success !== true || check.hostname !== new URL(origin).hostname || check.action !== body.source) reject(403);
    // Atomically consume each token even during simultaneous Siteverify responses.
    const used = await redis(['EVAL', counter, 1, key('token', body.token), 360]);
    if (used !== 1) reject(403);
    const fingerprint = key('inquiry', JSON.stringify([body.source, ...Object.values(fields)]));
    // Concurrent workers and ambiguous delivery retries share the same provider idempotency key.
    const id = await redis(['EVAL', reservation, 1, fingerprint, randomUUID()]);
    if (id === 'sent') return;
    await withinLimit(key('delivery', ip), 3600, 5);
    await withinLimit(key('daily', 'all'), 86400, 80);
    const mail = await post('https://api.resend.com/emails', {
        from: process.env.CONTACT_FROM, to: [process.env.CONTACT_TO], reply_to: fields.reply_to,
        subject: 'PRIZIX inquiry (' + body.source + ')',
        text: [fields.from_name, fields.reply_to, fields.company, fields.website, '', fields.message].join('\n')
    }, { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Idempotency-Key': id });
    if (!mail.id) reject(503);
    await redis(['SET', fingerprint, 'sent', 'EX', 3600]);
}

export default {
    async fetch(request) {
        let status = 200;
        try { await submit(request); }
        catch (error) { status = error instanceof Rejection ? error.status : 503; }
        const headers = { 'Cache-Control': 'no-store' };
        if (status === 405) headers.Allow = 'POST';
        return Response.json({ ok: status === 200 }, { status, headers });
    }
};
