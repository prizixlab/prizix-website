# PRIZIX inquiry security audit and release guide

Reviewed December 16, 2026 against main at `55a7df2`. The branch changes the homepage, dental inquiry and estimator submission paths together. Production is still on the browser-based delivery path.

## December 16 preview update

The GitHub production branch had advanced to `b97ecdd` beyond the original local audit baseline. The hardening branch now includes its service and article pages, robots.txt, sitemap.xml and store audit checkout links. The checkout links are ordinary external HTTPS links to Stripe. No payment credentials, browser SDK, checkout API or webhook appear in this revision. The earlier observations about absent payment links apply only to the original three-page review. The build now includes these newer routes and assets.

Vercel identifies main as the production branch for www.prizix.com. Cloudflare confirmed creation of PRIZIX Production with both requested hostnames, Managed mode and pre-clearance off. Vercel confirmed saving the production widget keys, allowed origins and hash secret. Deployment and real delivery verification are pending.

## Findings

| Severity | Evidence and impact | Disposition |
| --- | --- | --- |
| Critical | No confirmed critical finding in the reviewed scope. | Private dashboard settings and provider logs remain outside the verified scope. |
| High | All three pages use browser-side EmailJS sendForm with public service and template identifiers. There is no first-party backend, trusted validation, CAPTCHA, honeypot, persistent throttle or duplicate check in the original checkout. Public pages load the same SDK integrations. A script can contact the provider independently of the page. | Replaced all three delivery paths. Disabling the legacy public templates is an essential account-side release step. |
| Medium | GitHub reports main unprotected and the rulesets listing is empty. Direct changes to the production branch could ship without review when Git-driven deployment is enabled. | Owner should enable a pull request requirement and a passing security test check once configured in CI. |
| Medium | The production responses for all three pages lack CSP. The sampled homepage also lacks anti-framing and nosniff headers. | Added enforced CSP, frame denial, MIME sniffing protection, referrer and permissions policies. Production already sends HSTS. |
| Low | The homepage loads two major versions of EmailJS. All three pages trust CDN scripts referenced by major version without integrity pins. | Removed the SDK and CDN dependency. The managed Turnstile loader is now the only remote script. |
| Low | The original repository has no explicit output allowlist or environment-file exclusions. Internal documents could be published by a root-directory static deployment. | Build emits only public pages and assets. Upload exclusions cover local research, tests, secrets and Markdown. Actual prior publication was not verified. |

The spam is consistent with automated browser submissions or direct calls to EmailJS. No SMTP password is necessary for the site's existing browser flow. Provider logs are needed to attribute the observed messages or confirm acceptance under current account rules. The public EmailJS keys are identifiers. The audit did not attempt live sends. [EmailJS API](https://www.emailjs.com/docs/rest-api/send/)

The source contains no Stripe SDK, payment link, webhook or payment API. Read-only checks found no Stripe or checkout links on the three deployed pages. No purchase or payment session was initiated. Existing estimate amounts are client-calculated, advisory values. A submitted estimate is untrusted inquiry text.

The estimator's HTML rendering uses source-defined labels and computed drivers. Visitor text enters form values and plain-text mail. No executable path from inquiry fields or URL parameters to an HTML sink, SQL, or shell was identified. The new handler has fixed destinations, fixed Redis scripts, explicit field limits, a server-selected recipient and no arbitrary URL fetch. Static HTML on production advertises wildcard CORS. Public reading of these pages grants no delivery authority. The new route requires JSON and an exact allowed Origin matching the request URL, including on direct requests. An allowed Origin alone does not authorize delivery.

The 17 locally reachable commits contained 32 distinct blobs. A pattern scan found no recognized private keys, common provider secret formats or quoted secret assignments. GitHub reports zero open secret-scanning alerts, with secret scanning and push protection enabled. Dependabot security updates are disabled. The application has no npm dependencies or lockfile. The old remotely selected SDK versions could change independently of Git, so a historical dependency advisory result cannot be established from the checkout. Unreachable objects, unrecognized secret formats, provider-side configuration and organization-wide access are outside this result.

Production redirects the apex hostname to www on Vercel. Authenticated Vercel project inspection required a fresh login. The production branch mapping, environment scopes, dashboard overrides, team access, spend controls and deployment protection need owner verification. EmailJS template rules, send logs, auto-reply settings, Stripe account settings and external account MFA were also unverified.

## Implementation and files

| Path | Change |
| --- | --- |
| `index.html`, `dental/index.html`, `estimate/index.html` | Replace EmailJS with bounded fields, a screen-reader-excluded honeypot, verification widget and status feedback. Keep existing site links and SEO metadata. |
| `assets/contact.js` | Shared submission logic. Loads verification near the form, checks a token is available, keeps inputs on errors and renews verification after attempts. |
| `assets/estimate.js` | Extract existing calculator for CSP. Prepare the estimate details immediately before submission. |
| `api/contact.mjs` | Vercel Node handler, 48 KiB streaming cap, schema validation, Unicode and newline normalization, mandatory Turnstile Siteverify, hostname and action binding, Redis limits and server-side Resend delivery. |
| `scripts/build.mjs`, `vercel.json` | Static output allowlist, public site key injection, required configuration checks and response headers. |
| `.gitignore`, `.vercelignore` | Exclude local configuration and build output. Exclude private working material from deployment uploads. |
| `tests/contact.test.mjs`, `SECURITY-AUDIT.md` | Regression suite and release guide. |

The initial thresholds are 12 verification attempts per trusted Vercel IP per 10 minutes, 5 delivery attempts per IP per hour and 80 site-wide per 24-hour window. Invalid schema, missing tokens and filled honeypots are rejected before provider access. Redis keys use HMAC digests and expirations. The API separately consumes verified tokens and suppresses identical normalized inquiries from the same form for an hour. Concurrent deliveries and ambiguous retries use one provider idempotency key. The sender, recipient and subject are controlled by the server. [Vercel IP headers](https://vercel.com/docs/headers/request-headers) · [Siteverify](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) · [Resend idempotency](https://resend.com/docs/dashboard/emails/idempotency-keys)

## Configuration

1. In Cloudflare Dashboard → Turnstile → Add widget, choose the Free plan and Managed widget mode. Name it PRIZIX production, enter `www.prizix.com` and `prizix.com` as hostnames, and leave pre-clearance off. Save the site key and secret directly into Vercel. Create a separate Managed widget for the exact stable Vercel branch-preview hostname. Use that same hostname for preview testing. The form sets its action automatically. No DNS change or domain transfer is needed. [Widget setup](https://developers.cloudflare.com/turnstile/get-started/widget-management/dashboard/) · [Free plan](https://developers.cloudflare.com/turnstile/plans/)
2. Use an existing Upstash Redis database or create one on Free. Use its HTTPS REST endpoint and write-capable REST token. Choose a region near the function. Keep preview isolated with its own randomly generated hash secret if sharing a database. [Redis REST](https://upstash.com/docs/redis/features/restapi) · [Free limits](https://upstash.com/pricing/redis)
3. Use Resend Free with a sending-only API key and a fixed PRIZIX recipient. For production use a sender on an **already verified** domain. For a preview without DNS changes, the Resend testing sender can send to the account owner's own registered address. If PRIZIX has no verified production sender, production delivery through this adapter is blocked. An alternative is to adapt the server transport to the existing authorized business mailbox. Do not add DNS records for this rollout. [Send API](https://resend.com/docs/api-reference/emails/send-email) · [Testing sender restriction](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain) · [Free limits](https://resend.com/pricing)
4. In Vercel → PRIZIX project → Settings → Environment Variables, set the values below independently for Production and the intended Preview branch. Mark credentials sensitive. Save secret values directly in the dashboards. Use Node 24.x and the repository-root project with the Other framework preset. Ensure project overrides agree with the build command and output directory in vercel.json. Confirm the production branch is main before pushing a preview branch.

| Vercel variable | Value |
| --- | --- |
| TURNSTILE_SITE_KEY | Public site key for this environment. This is the sole value copied into HTML. |
| TURNSTILE_SECRET_KEY | Matching private widget secret |
| CONTACT_ORIGINS | Production value `https://www.prizix.com,https://prizix.com`. Preview value is the exact HTTPS preview origin, with no trailing slash. |
| CONTACT_HASH_SECRET | Independent random 32-byte or longer secret per environment, generated in a password manager |
| UPSTASH_REDIS_REST_URL | HTTPS REST URL from the database console |
| UPSTASH_REDIS_REST_TOKEN | Write-capable REST credential |
| RESEND_API_KEY | Sending-only server credential |
| CONTACT_FROM | Authorized sender email |
| CONTACT_TO | Single fixed inbox to receive inquiries |

## Verification

Run `node --test tests/contact.test.mjs` with Node 24. All 26 tests passed. They exercise the actual API handler with simulated external responses. Cases cover all three legitimate forms, honeypot, missing, invalid and expired tokens, hostname and action mismatches, replay, fresh-token duplicates, concurrent idempotency, IP and global limits, cross-origin requests, missing origin, methods, content types, email and control characters, malformed JSON, declared and streamed body size and provider failure/retry. A local static build with a placeholder site key passed.

Headless Chrome exercised each built page at 390 px mobile and 1440 px desktop with Vercel's proposed headers applied locally. Six flows completed, including estimator choices and delivery of the calculated range in the request. Simulated Turnstile and API responses were used. No page errors or CSP violations occurred in these flows. Local metadata, images, links, titles, H1s and structured data matched the base revision. One pre-existing dental link points to a missing `#fit` anchor.

Gzipped HTML decreased from 10,218 to 9,797 bytes on home, 6,403 to 6,161 on dental and 10,161 to approximately 5,790 on estimate. The shared JS adds approximately 1.5 KB compressed and the extracted estimator adds 4.3 KB on its page. Turnstile loads on form approach or focus. These are transfer-size and loading-path checks. Production Core Web Vitals, iOS Safari, real verification, Redis execution on the selected service, and inbox delivery still require a configured preview or field data.

## Release and rollback

1. Record the current production deployment ID and prepare a known-good hardened rollback build when available. Verify environment scopes and test with an isolated preview inbox. Deploy only the preview branch at this stage.
2. On the configured branch preview, submit one legitimate inquiry per form. Confirm the correct inbox, reply-to, estimator range and delivery event. Check the real widget on desktop and a mobile device. Verify the intended headers on pages and API responses, widget expiry/recovery, same-inquiry deduplication, URLs, site navigation and provider quotas. Keep production traffic untouched during verification.
3. Obtain explicit approval to merge and deploy. At the approved cutover, retire every public EmailJS template or service used by current and historical PRIZIX forms, including any linked auto-reply. Check identifiers privately against the old revisions. Avoid disabling integrations used by another property. Removing scripts from the new site leaves active provider templates reachable. Earlier retirement can stop the old route immediately but interrupts existing inquiries until the replacement goes live.
4. Verify a real inquiry reaches the intended mailbox after cutover. Monitor Vercel status counts for 403, 429 and 503, Turnstile outcomes, Redis limits and Resend deliveries/bounces. The application emits no inquiry bodies, IPs, tokens or secrets in logs.
5. If verification or delivery fails, prefer correcting configuration and redeploying the hardened revision. If a page regression requires instant rollback, use Vercel's recorded previous deployment after approval. Keep retired EmailJS routes disabled. Rolling back to the original site restores its presentation but leaves its forms unavailable. Restore service with the last working hardened build and its matching environment configuration.

Free-tier quotas, provider outages, shared-office IPs and the daily cap can temporarily block genuine inquiries. Solved challenges and distributed abuse can still produce spam or exhaust quota. Monitor real traffic before tuning thresholds. The inline-style allowance supports existing CSS and dynamic estimator presentation. Inline executable scripts remain blocked. [Turnstile CSP requirements](https://developers.cloudflare.com/turnstile/reference/content-security-policy/)
