(() => {
    const form = document.querySelector('form[data-source]');
    const button = form.querySelector('button[type="submit"]');
    const status = document.getElementById('form-message');
    const widget = form.querySelector('[data-verification]');
    let widgetId;
    let loading;
    let sending = false;

    function notice(message) {
        status.textContent = message;
        status.style.display = 'block';
    }

    function load() {
        if (loading) return loading;
        loading = new Promise((resolve, reject) => {
            if (window.turnstile) return resolve();
            const script = document.createElement('script');
            script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
            const fail = () => { script.remove(); reject(new Error()); };
            const timer = setTimeout(fail, 15000);
            script.onload = () => { clearTimeout(timer); resolve(); };
            script.onerror = () => { clearTimeout(timer); fail(); };
            document.head.append(script);
        }).then(() => {
            widgetId = window.turnstile.render(widget, {
                sitekey: widget.dataset.sitekey, action: form.dataset.source,
                size: widget.clientWidth < 300 ? 'compact' : 'flexible',
                'response-field': false,
                'error-callback': () => { notice('Verification failed. Please retry the security check.'); },
                callback: () => { if (status.textContent.includes('security check')) notice(''); }
            });
        }).catch(() => {
            loading = undefined;
            notice('Verification could not load. Check your connection and try Send again.');
        });
        return loading;
    }

    const observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load(); }
    }, { rootMargin: '350px' });
    observer.observe(widget);
    form.addEventListener('focusin', load, { once: true });
    form.addEventListener('submit', async event => {
        event.preventDefault();
        if (sending || !form.dispatchEvent(new Event('prepare-inquiry', { cancelable: true }))) return;
        sending = true;
        button.disabled = true;
        let submitted = false;
        try {
            await load();
            if (widgetId === undefined) return;
            const token = window.turnstile.getResponse(widgetId);
            if (!token) { notice('Please complete the security check, then send again.'); return; }
            const data = new FormData(form);
            const body = { source: form.dataset.source, token };
            for (const field of ['from_name', 'company', 'website', 'reply_to', 'message', 'fax']) body[field] = data.get(field);
            submitted = true;
            notice('Sending…');
            const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
            if (response.ok && (await response.json()).ok === true) {
                form.reset();
                notice(form.dataset.source === 'estimate' ? 'Sent. PRIZIX will review your estimate and follow up.' : 'Sent!');
            } else {
                const messages = { 403: 'Please complete a fresh security check and try again.',
                    422: 'Check your name, email address and message, then try again.',
                    429: 'Too many submissions. Please try again later.', 413: 'Please shorten your message and try again.' };
                notice(messages[response.status] || 'Delivery could not be confirmed. Please try again later.');
            }
        } catch { notice('Delivery could not be confirmed. Please try again later.'); }
        finally {
            if (submitted) window.turnstile.reset(widgetId);
            sending = false;
            button.disabled = false;
        }
    });
})();
