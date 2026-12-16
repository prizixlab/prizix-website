import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';

const sitekey = process.env.TURNSTILE_SITE_KEY || '';
if (!/^[A-Za-z0-9_-]{10,100}$/.test(sitekey)) throw new Error('Set TURNSTILE_SITE_KEY before building.');
if (process.env.VERCEL_ENV === 'production' && /^\d+x0+/.test(sitekey)) throw new Error('Production requires a real widget.');
if (process.env.VERCEL) {
    for (const name of ['TURNSTILE_SECRET_KEY', 'CONTACT_HASH_SECRET', 'UPSTASH_REDIS_REST_URL',
        'UPSTASH_REDIS_REST_TOKEN', 'RESEND_API_KEY', 'CONTACT_FROM', 'CONTACT_TO', 'CONTACT_ORIGINS']) {
        if (!process.env[name]) throw new Error('Missing required configuration ' + name);
    }
    if (process.env.VERCEL_ENV === 'production' && /^\d+x0+/.test(process.env.TURNSTILE_SECRET_KEY)) {
        throw new Error('Production requires a real verification secret.');
    }
}
for (const dir of ['dist', 'dist/dental', 'dist/estimate']) await mkdir(dir, { recursive: true });
for (const file of ['index.html', 'dental/index.html', 'estimate/index.html']) {
    const html = await readFile(file, 'utf8');
    await writeFile('dist/' + file, html.replace('__TURNSTILE_SITE_KEY__', sitekey));
}
for (const file of ['assets', 'favicon.svg', 'prizix-social-preview.png', 'robots.txt', 'sitemap.xml',
    'about', 'ai-search-visibility', 'insights', 'shopify', 'store-audit', 'website-redesign']) await cp(file, 'dist/' + file, { recursive: true });
