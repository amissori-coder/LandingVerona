/* ============================================================
   RADAR BANDI - il questionario
   ------------------------------------------------------------
   La pagina /bandi/radar/: l'impresa racconta l'investimento che
   vuole realizzare, da' i dati che i bandi guardano per primi (addetti,
   ricavi, polizza catastrofale, certificazioni...) e lascia i
   recapiti. Il questionario parte verso
   il servizio email con l'azione 'bandi-radar'
   (email-service/lib/radar-bandi.js), che salva la richiesta, la
   manda a chi segue i bandi e spedisce la ricevuta.

   Le risposte a scelta fissa viaggiano come CHIAVI (i value delle
   caselle e delle tendine): le etichette le mette il servizio, che
   accetta solo le chiavi che conosce.
   ============================================================ */
(function () {
    'use strict';

    var $ = function (id) { return document.getElementById(id); };
    var SERVIZIO = 'https://revilaw-email.vercel.app/api/iscrizione-nuova';
    var INFO = 'info@nextgenerationbusiness.it';
    var MAX_NOTE = 2000;

    var form = $('radarForm');
    if (!form) return;
    var campoNote = $('note');
    var contaNote = $('noteConta');
    var campoTempi = $('tempi');
    var notaTempi = $('tempiNota');
    var campoTelefono = $('telefono');
    var btnInvia = $('radarInvia');
    var erroreInvio = $('radarErrore');
    var gruppoAmbiti = $('ambitiGruppo');

    /* Da dove arriva chi compila (?origine=newsletter nel collegamento della
       newsletter): finisce nella richiesta, cosi' si sa quale canale lavora.
       Solo lettere minuscole, cifre e trattini. */
    var origine = (function () {
        try {
            var o = String(new URLSearchParams(location.search).get('origine') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 40);
            return o || 'radar';
        } catch (_) { return 'radar'; }
    })();

    /* Il tempo passato sul modulo (campo "ms"): un modulo compilato in un
       secondo e' un programma, e il servizio lo scarta. Si conta dal primo
       campo toccato, non da quando si apre la pagina. */
    var toccato = 0;
    function tocca() { if (!toccato) toccato = Date.now(); }
    ['focusin', 'input', 'change'].forEach(function (t) { form.addEventListener(t, tocca, true); });

    // ---------- i controlli dei campi ----------
    function errore(id, testo) {
        var campo = $(id);
        var el = $(id + 'Errore');
        if (el) el.textContent = testo || '';
        if (!campo) return;
        if (campo.type !== 'checkbox') campo.classList.toggle('errore', !!testo);
        if (testo) campo.setAttribute('aria-invalid', 'true'); else campo.removeAttribute('aria-invalid');
    }
    // le voci spuntate di un gruppo di caselle (ambiti, certificazioni, profilo)
    function spuntati(nome) {
        return Array.prototype.filter.call(form.querySelectorAll('input[name="' + nome + '"]'), function (c) { return c.checked; })
            .map(function (c) { return c.value; });
    }
    function ambitiScelti() { return spuntati('ambiti'); }
    /* La partita IVA: undici cifre con la cifra di controllo giusta, come la
       controlla il servizio (lib/radar-bandi.js). Davanti puo' esserci "IT". */
    function pivaValida(v) {
        var p = String(v || '').toUpperCase().replace(/[\s.\-]/g, '').replace(/^IT/, '');
        if (!/^\d{11}$/.test(p)) return false;
        var somma = 0;
        for (var i = 0; i < 10; i++) {
            var n = Number(p.charAt(i));
            if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
            somma += n;
        }
        return (10 - somma % 10) % 10 === Number(p.charAt(10));
    }
    function validaAmbiti() {
        var ok = ambitiScelti().length > 0;
        $('ambitiErrore').textContent = ok ? '' : 'Scegli almeno una voce.';
        gruppoAmbiti.classList.toggle('errore', !ok);
        return ok;
    }
    function contattoScelto() {
        var c = form.querySelector('input[name="contatto"]:checked');
        return c ? c.value : 'email';
    }
    function valida(campo) {
        if (campo.type === 'checkbox') {
            errore(campo.id, campo.checked ? '' : 'Per attivare il servizio serve il consenso al trattamento dei dati.');
            return campo.checked;
        }
        var v = campo.value.trim();
        if (campo.required && !v) { errore(campo.id, campo.tagName === 'SELECT' ? 'Scegli una voce.' : 'Campo obbligatorio.'); return false; }
        if (campo.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
            errore(campo.id, 'Scrivi un indirizzo email valido, per esempio nome@azienda.it.');
            return false;
        }
        if (campo.id === 'piva' && v && !pivaValida(v)) {
            errore(campo.id, 'La partita IVA non sembra corretta: sono 11 cifre. Controllala, oppure lascia il campo vuoto.');
            return false;
        }
        if (campo.type === 'tel') {
            if (!v && contattoScelto() === 'telefono') { errore(campo.id, 'Per essere richiamato lascia un numero di telefono.'); return false; }
            if (v && v.replace(/[^0-9]/g, '').length < 6) { errore(campo.id, 'Il numero di telefono non sembra completo.'); return false; }
        }
        errore(campo.id, '');
        return true;
    }
    Array.prototype.forEach.call(form.querySelectorAll('input, select, textarea'), function (campo) {
        if (campo.id === 'sito') return;
        if (campo.name === 'ambiti') { campo.addEventListener('change', function () { if (gruppoAmbiti.classList.contains('errore')) validaAmbiti(); }); return; }
        if (campo.name === 'contatto') { campo.addEventListener('change', telefonoRichiesto); return; }
        if (campo.name === 'certificazioni') { campo.addEventListener('change', function () { soloNessuna(campo); }); return; }
        if (campo.id === 'newsletter') { campo.addEventListener('change', confermaNewsletter); return; }
        if (campo.type === 'checkbox') { campo.addEventListener('change', function () { if (campo.required) valida(campo); }); return; }
        campo.addEventListener('blur', function () { if (campo.required || campo.value.trim()) valida(campo); });
        campo.addEventListener('input', function () { if (campo.classList.contains('errore')) valida(campo); });
        if (campo.tagName === 'SELECT') campo.addEventListener('change', function () { if (campo.classList.contains('errore')) valida(campo); });
    });

    // "Nessuna" e una certificazione insieme non dicono niente: resta l'ultima scelta
    function soloNessuna(toccata) {
        if (!toccata.checked) return;
        Array.prototype.forEach.call(form.querySelectorAll('input[name="certificazioni"]'), function (c) {
            if (c === toccata) return;
            if (toccata.value === 'nessuna' || c.value === 'nessuna') c.checked = false;
        });
    }

    /* La newsletter dei bandi e' un consenso a parte: appena lo si spunta, il
       riquadro dice che cosa succede (la mail con il pulsante di conferma). */
    function confermaNewsletter() {
        var si = $('newsletter').checked === true;
        $('newsletterConferma').hidden = !si;
        $('newsletterRiquadro').classList.toggle('radar-nl--scelta', si);
    }
    confermaNewsletter();   // il browser puo' ricordare la spunta quando si torna indietro

    // chi vuole essere chiamato deve lasciare il numero: l'etichetta lo dice
    function telefonoRichiesto() {
        var serve = contattoScelto() === 'telefono';
        $('telefonoFacoltativo').textContent = serve ? '*' : '(facoltativo)';
        if (serve) campoTelefono.setAttribute('aria-required', 'true'); else campoTelefono.removeAttribute('aria-required');
        if (campoTelefono.classList.contains('errore') || (serve && campoTelefono.value.trim())) valida(campoTelefono);
    }

    // l'avviso per chi ha gia' cominciato a spendere
    function avvisoTempi() { notaTempi.hidden = campoTempi.value !== 'avviato'; }
    campoTempi.addEventListener('change', avvisoTempi);
    avvisoTempi();

    // l'avviso per chi non ha ancora la polizza contro i rischi catastrofali
    var campoPolizza = $('polizza');
    var notaPolizza = $('polizzaNota');
    function avvisoPolizza() { notaPolizza.hidden = campoPolizza.value !== 'no'; }
    campoPolizza.addEventListener('change', avvisoPolizza);
    avvisoPolizza();

    function aggiornaConta() {
        var n = campoNote.value.length;
        contaNote.textContent = n + ' / ' + MAX_NOTE + ' caratteri';
        contaNote.classList.toggle('vicino', n > MAX_NOTE - 200);
    }
    campoNote.addEventListener('input', aggiornaConta);
    aggiornaConta();

    /* ---------- la casella "non sono un robot" ----------
       Cloudflare Turnstile, con la stessa chiave PUBBLICA degli altri moduli
       del sito e un'azione sua, 'bandi-radar': la segreta sta nel servizio
       (TURNSTILE_SECRET), che rifiuta il gettone nato per un altro modulo.
       La casella si vede SOLO quando Cloudflare chiede davvero un clic. Lo
       script si carica quando qualcuno comincia a compilare, non prima. */
    var TURNSTILE_CHIAVE = '0x4AAAAAAFZkLXVSuromvnHp';
    var turnstile = { chiesto: false, pronto: false, guasto: false, attese: [] };
    function conTurnstile(fn) {
        if (turnstile.pronto || turnstile.guasto) { fn(); return; }
        turnstile.attese.push(fn);
        if (turnstile.chiesto) return;
        turnstile.chiesto = true;
        var fatto = function () { turnstile.attese.splice(0).forEach(function (f) { f(); }); };
        window.ngbCaptchaRadar = function () { turnstile.pronto = true; fatto(); };
        var sc = document.createElement('script');
        sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=ngbCaptchaRadar';
        sc.async = true;
        sc.defer = true;
        sc.onerror = function () { turnstile.guasto = true; fatto(); };
        document.head.appendChild(sc);
    }
    var boxCaptcha = $('captcha');
    var captcha = { id: null, gettone: '', richiesto: false, attese: [] };
    function gettonePronto(g) {
        captcha.gettone = g || '';
        captcha.attese.splice(0).forEach(function (f) { f(captcha.gettone); });
    }
    function preparaCaptcha() {
        if (captcha.richiesto || !TURNSTILE_CHIAVE) return;
        captcha.richiesto = true;
        conTurnstile(function () {
            if (turnstile.guasto || !window.turnstile) { gettonePronto(''); return; }
            boxCaptcha.hidden = false;
            captcha.id = window.turnstile.render(boxCaptcha, {
                sitekey: TURNSTILE_CHIAVE, language: 'it', action: 'bandi-radar',
                appearance: 'interaction-only', size: 'flexible', theme: 'light',
                callback: gettonePronto,
                'expired-callback': function () { captcha.gettone = ''; },
                'error-callback': function () { captcha.gettone = ''; },
                'before-interactive-callback': function () { boxCaptcha.classList.add('captcha--visibile'); },
                'after-interactive-callback': function () { boxCaptcha.classList.remove('captcha--visibile'); }
            });
        });
    }
    // il gettone, aspettandolo al massimo `ms` millisecondi: '' se non arriva
    function aspettaGettone(ms) {
        if (!TURNSTILE_CHIAVE || turnstile.guasto) return Promise.resolve('');
        if (captcha.gettone) return Promise.resolve(captcha.gettone);
        return new Promise(function (fine) {
            var finito = function (g) { clearTimeout(t); fine(g); };
            var t = setTimeout(function () {
                captcha.attese = captcha.attese.filter(function (f) { return f !== finito; });
                fine('');
            }, ms);
            captcha.attese.push(finito);
        });
    }
    function rinnovaCaptcha() {
        captcha.gettone = '';
        if (captcha.id !== null && window.turnstile) window.turnstile.reset(captcha.id);
    }
    form.addEventListener('focusin', preparaCaptcha, true);

    // ---------- invio ----------
    var ETICHETTA = btnInvia.textContent;
    function inAttesa(testo) {
        btnInvia.disabled = !!testo;
        btnInvia.textContent = testo || ETICHETTA;
    }
    function vaiA(el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        if (el.focus) el.focus({ preventScroll: true });
    }
    function mostraErrore(testo) {
        erroreInvio.textContent = '';
        if (!testo) return;
        erroreInvio.appendChild(document.createTextNode(testo + ' '));
        // la strada di riserva: una mail gia' intestata, per chi non riesce a usare il modulo
        var a = document.createElement('a');
        a.href = 'mailto:' + INFO + '?subject=' + encodeURIComponent('Radar Bandi: il mio investimento');
        a.textContent = 'Oppure scrivici a ' + INFO + '.';
        erroreInvio.appendChild(a);
    }
    function grazie(nome, email, conNewsletter) {
        $('grazieNome').textContent = nome ? ', ' + nome : '';
        $('grazieEmail').textContent = email;
        $('grazieNewsletter').hidden = !conNewsletter;
        form.hidden = true;
        var fatta = $('radarAttivo');
        fatta.hidden = false;
        $('schedaRadar').scrollIntoView({ behavior: 'smooth', block: 'start' });
        try { fatta.focus({ preventScroll: true }); } catch (_) { /* vecchi browser */ }
    }

    var inCorso = false;
    form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (inCorso) return;
        mostraErrore('');
        tocca();

        var primo = null;
        if (!validaAmbiti()) primo = form.querySelector('input[name="ambiti"]');
        Array.prototype.forEach.call(form.querySelectorAll('select, input[type="text"], input[type="email"], input[type="tel"], textarea, #privacy'), function (campo) {
            if (campo.id === 'sito') return;
            if (!valida(campo) && !primo) primo = campo;
        });
        if (campoNote.value.length > MAX_NOTE) {
            errore('note', 'La descrizione è troppo lunga: al massimo ' + MAX_NOTE + ' caratteri.');
            if (!primo) primo = campoNote;
        }
        if (primo) { vaiA(primo); return; }

        inCorso = true;
        inAttesa(captcha.gettone || turnstile.guasto ? 'Invio in corso...' : 'Verifica in corso...');
        var valore = function (id) { return String(($(id) || {}).value || '').trim(); };
        var conNewsletter = $('newsletter').checked === true;

        aspettaGettone(15000).then(function (gettone) {
            // Turnstile c'e' ma il gettone non e' arrivato: di solito chiede un clic
            if (TURNSTILE_CHIAVE && !turnstile.guasto && window.turnstile && !gettone) {
                boxCaptcha.hidden = false;
                boxCaptcha.classList.add('captcha--visibile');
                mostraErrore('Completa la verifica di sicurezza qui sopra, poi premi di nuovo «Attiva Radar Bandi».');
                return null;
            }
            inAttesa('Invio in corso...');
            if (typeof window.gtag === 'function') window.gtag('event', 'invio_form', { pagina: 'Radar Bandi', origine: origine });
            return fetch(SERVIZIO, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
                body: JSON.stringify({
                    azione: 'bandi-radar',
                    ambiti: ambitiScelti(),
                    importo: valore('importo'), tempi: valore('tempi'), regione: valore('regione'),
                    note: campoNote.value.trim().slice(0, MAX_NOTE),
                    dimensione: valore('dimensione'), settore: valore('settore'),
                    ricavi: valore('ricavi'), polizza: valore('polizza'),
                    piva: valore('piva'), forma: valore('forma'), anni: valore('anni'), ateco: valore('ateco'),
                    certificazioni: spuntati('certificazioni'), certificazioniAltre: valore('certificazioniAltre'),
                    profilo: spuntati('profilo'), deminimis: valore('deminimis'), durc: valore('durc'),
                    nome: valore('nome'), cognome: valore('cognome'), azienda: valore('azienda'), ruolo: valore('ruolo'),
                    email: valore('email'), telefono: valore('telefono'), contatto: contattoScelto(),
                    privacy: $('privacy').checked === true,
                    newsletter: conNewsletter,
                    origine: origine,
                    captcha: gettone,
                    sito: $('sito').value,
                    ms: Date.now() - toccato
                })
            }).then(function (r) {
                return r.json().catch(function () { return {}; }).then(function (d) { d._stato = r.status; return d; });
            });
        }).then(function (d) {
            inCorso = false;
            if (d === null) { inAttesa(''); return; }   // la verifica di sicurezza non e' finita: gia' detto
            if (d.ok) { grazie(valore('nome'), valore('email'), conNewsletter); return; }
            rinnovaCaptcha();
            inAttesa('');
            if (d._stato === 429) {
                mostraErrore(d.msg || 'Abbiamo ricevuto troppe richieste ravvicinate da questa rete: riprova fra qualche minuto.');
                return;
            }
            if (d.captchaKo) {
                if (turnstile.guasto || !window.turnstile) {
                    boxCaptcha.hidden = true;
                    mostraErrore('La verifica di sicurezza di Cloudflare non si carica su questa rete o con le estensioni attive nel browser, e senza di essa il questionario non può partire.');
                    return;
                }
                boxCaptcha.hidden = false;
                mostraErrore('La verifica di sicurezza non è andata a buon fine: attendi qualche secondo e premi di nuovo «Attiva Radar Bandi». Se Cloudflare mostra una casella, spuntala.');
                return;
            }
            // l'errore accanto al campo che lo ha causato, quando si sa quale
            if (d.campo === 'ambiti') {
                $('ambitiErrore').textContent = d.msg || 'Scegli almeno una voce.';
                gruppoAmbiti.classList.add('errore');
                vaiA(form.querySelector('input[name="ambiti"]'));
                return;
            }
            var campo = d.campo && $(String(d.campo));
            if (campo && campo.form === form && campo.id !== 'sito') {
                errore(campo.id, d.msg || 'Controlla questo campo.');
                vaiA(campo);
                return;
            }
            mostraErrore(d.msg || 'Non siamo riusciti a inviare la richiesta. Riprova fra qualche minuto.');
        }).catch(function () {
            inCorso = false;
            rinnovaCaptcha();
            inAttesa('');
            mostraErrore('Il servizio non risponde in questo momento. Riprova fra qualche minuto.');
        });
    });
})();
