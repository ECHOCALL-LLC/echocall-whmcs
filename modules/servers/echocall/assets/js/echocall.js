/*
 * EchoCall client area for WHMCS, module 2.1.0.
 *
 * - "auto" theme: reads the background of the WHMCS page around the module
 *   and picks light or dark to match, falling back to the system setting.
 * - Forms marked data-ec-action post to the module with the per service
 *   token and show the answer in place. Without JavaScript nothing is sent.
 *
 * No dependencies, no inline handlers, works with a strict CSP.
 */
(function () {
    'use strict';

    var root = document.querySelector('.ec-root');
    if (!root) {
        return;
    }

    // ── Theme ────────────────────────────────────────────────────────────

    function pageBrightness() {
        var el = root.parentElement;
        while (el) {
            var match = /rgba?\(([^)]+)\)/.exec(window.getComputedStyle(el).backgroundColor || '');
            if (match) {
                var parts = match[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat);
                var alpha = parts.length > 3 ? parts[3] : 1;
                if (alpha > 0.5) {
                    return (0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]) / 255;
                }
            }
            el = el.parentElement;
        }
        return null;
    }

    var systemDark = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

    function applyScheme() {
        var theme = root.getAttribute('data-ec-theme');
        var dark;
        if (theme === 'dark' || theme === 'light') {
            dark = theme === 'dark';
        } else {
            var brightness = pageBrightness();
            dark = brightness === null ? !!(systemDark && systemDark.matches) : brightness < 0.5;
        }
        root.setAttribute('data-ec-scheme', dark ? 'dark' : 'light');
    }

    applyScheme();
    if (root.getAttribute('data-ec-theme') === 'auto') {
        // Themes with their own light and dark switch flip a class on html or body.
        if (window.MutationObserver) {
            var observer = new MutationObserver(applyScheme);
            observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-bs-theme', 'style'] });
            if (document.body) {
                observer.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-bs-theme', 'style'] });
            }
        }
        if (systemDark && systemDark.addEventListener) {
            systemDark.addEventListener('change', applyScheme);
        }
    }

    // ── Feedback ─────────────────────────────────────────────────────────

    var toast = root.querySelector('.ec-toast');
    var toastTimer = 0;
    var msgError = root.getAttribute('data-ec-msg-error') || 'Error';
    var msgSession = root.getAttribute('data-ec-msg-session') || msgError;
    var msgCopied = root.getAttribute('data-ec-msg-copied') || 'OK';

    function show(message, kind) {
        if (!toast) {
            return;
        }
        window.clearTimeout(toastTimer);
        toast.textContent = message;
        toast.setAttribute('data-kind', kind);
        toast.hidden = false;
        toastTimer = window.setTimeout(function () {
            toast.hidden = true;
        }, kind === 'error' ? 7000 : 4000);
    }

    function setBusy(form, busy) {
        form.setAttribute('aria-busy', busy ? 'true' : 'false');
        var controls = form.querySelectorAll('button, input, select');
        for (var i = 0; i < controls.length; i++) {
            controls[i].disabled = busy;
        }
    }

    // ── Actions ──────────────────────────────────────────────────────────

    var endpoint = root.getAttribute('data-ec-endpoint') || '';
    var token = root.getAttribute('data-ec-token') || '';
    var whmcsToken = root.getAttribute('data-ec-whmcs-token') || '';
    var lastSubmitter = null;

    root.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('button[type="submit"]') : null;
        lastSubmitter = button && root.contains(button) ? button : null;
    }, true);

    root.addEventListener('submit', function (event) {
        var form = event.target;
        if (!form || !form.hasAttribute || !form.hasAttribute('data-ec-action')) {
            return;
        }
        event.preventDefault();

        var question = form.getAttribute('data-ec-confirm');
        if (question && !window.confirm(question)) {
            return;
        }

        var data = new FormData(form);
        var submitter = event.submitter || lastSubmitter;
        if (submitter && submitter.name && form.contains(submitter)) {
            data.set(submitter.name, submitter.value);
        }
        data.set('ec_action', form.getAttribute('data-ec-action'));

        // A new call starts from a clean state: the last one's result goes.
        var panel = document.getElementById(form.getAttribute('data-ec-call') || '');
        if (panel) {
            panel.hidden = true;
            panel.removeAttribute('data-kind');
        }

        setBusy(form, true);
        post(data).then(function (result) {
            if (!result.body || typeof result.body !== 'object') {
                // WHMCS answered with a page, usually the login after the session ran out.
                show(msgSession, 'error');
                return;
            }
            if (!result.ok || !result.body.ok) {
                show(typeof result.body.error === 'string' ? result.body.error : msgError, 'error');
                return;
            }
            handle(form, result.body);
        }).catch(function () {
            show(msgError, 'error');
        }).then(function () {
            // A running call keeps its form closed until it is over.
            if (!form.hasAttribute('data-ec-hold')) {
                setBusy(form, false);
            }
        });
    });

    /** Posts to the module and reads the answer as JSON; body is null when WHMCS sent a page instead. */
    function post(data) {
        data.set('ec_token', token);
        if (whmcsToken) {
            data.set('token', whmcsToken);
        }
        return window.fetch(endpoint, {
            method: 'POST',
            body: data,
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
        }).then(function (response) {
            return response.text().then(function (text) {
                var body = null;
                try {
                    body = JSON.parse(text);
                } catch (e) {
                    body = null;
                }
                return { ok: response.ok, body: body };
            });
        });
    }

    function handle(form, body) {
        if (body.call && typeof body.call === 'object') {
            follow(form, body.call);
            return;
        }
        if (typeof body.redirect === 'string') {
            // Only ever the invoice of a top up.
            if (/^viewinvoice\.php\?id=\d+$/.test(body.redirect)) {
                window.location.href = body.redirect;
            }
            return;
        }
        if (typeof body.code === 'string') {
            var target = document.getElementById(form.getAttribute('data-ec-target') || '');
            var area = target ? target.querySelector('textarea') : null;
            if (area) {
                area.value = body.code;
                target.hidden = false;
                area.focus();
                area.select();
            }
            return;
        }
        if (typeof body.message === 'string') {
            show(body.message, 'ok');
        }
        if (body.reload) {
            window.setTimeout(function () {
                window.location.reload();
            }, 700);
        }
    }

    // ── A call in progress ───────────────────────────────────────────────

    var POLL_MS = 4000;
    var POLL_LIMIT = 1800; // two hours
    var LOST_AFTER = 3;

    /** Follows a placed call until it is over, then opens the form for the next one. */
    function follow(form, call) {
        var panel = document.getElementById(form.getAttribute('data-ec-call') || '');
        if (!panel) {
            return;
        }
        var text = panel.querySelector('.ec-call-text');
        var timer = panel.querySelector('.ec-call-timer');
        var hint = panel.querySelector('.ec-call-hint');
        var started = Date.now();
        var failures = 0;
        var polls = 0;
        var ticker = 0;

        function say(message) {
            // Only a new sentence is announced, never the same one again.
            if (text.textContent !== message) {
                text.textContent = message;
            }
        }

        function tick() {
            var seconds = Math.floor((Date.now() - started) / 1000);
            timer.textContent = Math.floor(seconds / 60) + ':' + ('0' + (seconds % 60)).slice(-2);
        }

        function finish(kind, message) {
            window.clearInterval(ticker);
            say(message);
            timer.textContent = '';
            hint.hidden = true;
            panel.setAttribute('data-kind', kind);
            form.removeAttribute('data-ec-hold');
            setBusy(form, false);
            var button = form.querySelector('[data-ec-label-again]');
            if (button) {
                button.textContent = button.getAttribute('data-ec-label-again');
            }
        }

        function lost() {
            finish('warning', panel.getAttribute('data-ec-msg-lost') || msgError);
        }

        function next() {
            if (polls >= POLL_LIMIT) {
                lost();
                return;
            }
            window.setTimeout(poll, POLL_MS);
        }

        function poll() {
            polls += 1;
            var data = new FormData();
            data.set('ec_action', 'call.status');
            data.set('call', String(call.id));
            post(data).then(function (result) {
                var state = result.body && result.ok && result.body.ok ? result.body.call : null;
                if (!state || typeof state.text !== 'string') {
                    throw new Error('status');
                }
                failures = 0;
                if (state.running) {
                    say(state.text);
                    next();
                    return;
                }
                finish(state.ok ? 'ok' : 'error', state.text);
            }).catch(function () {
                failures += 1;
                if (failures >= LOST_AFTER) {
                    lost();
                    return;
                }
                next();
            });
        }

        panel.removeAttribute('data-kind');
        panel.hidden = false;
        say(call.text);
        if (!call.running) {
            finish(call.ok ? 'ok' : 'error', call.text);
            return;
        }
        hint.hidden = false;
        form.setAttribute('data-ec-hold', 'true');
        setBusy(form, true);
        tick();
        ticker = window.setInterval(tick, 1000);
        // The form is closed now, so the place to be is the call itself.
        panel.setAttribute('tabindex', '-1');
        panel.focus();
        next();
    }

    // ── Copy ─────────────────────────────────────────────────────────────

    root.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-ec-copy]') : null;
        if (!button) {
            return;
        }
        var area = document.getElementById(button.getAttribute('data-ec-copy'));
        if (!area) {
            return;
        }
        var copied = function () {
            show(msgCopied, 'ok');
        };
        var fallback = function () {
            area.focus();
            area.select();
            try {
                if (document.execCommand('copy')) {
                    copied();
                }
            } catch (e) {
                // Selected, so the client can copy by hand.
            }
        };
        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(area.value).then(copied, fallback);
        } else {
            fallback();
        }
    });
})();
