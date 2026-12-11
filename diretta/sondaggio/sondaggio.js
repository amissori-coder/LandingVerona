/* ============================================================
   La pagina del SONDAGGIO DOPO L'EVENTO e della richiesta di un
   incontro B2B in videocall (/diretta/sondaggio/)
   ------------------------------------------------------------
   Si apre dai due pulsanti dell'email dopo l'evento
   (email-service/lib/diretta-dopo.js), con il collegamento PERSONALE:
   ?e=<evento>&t=<persona>.<firma> (e &b2b=1#b2b per «Chiedi un incontro
   B2B», che apre gia' la richiesta). Niente password: la firma del
   servizio dice di chi e' la risposta. Il servizio
   (api/diretta-sondaggio.js) risponde a due azioni: 'leggi' (l'evento,
   il nome, le risposte gia' date) e 'invia'.
   Quattro voti da 1 a 5, un commento, i temi per un prossimo incontro,
   e la richiesta di B2B (di che cosa, il testo e quando, facoltativo).
   Le domande sono facoltative, ma almeno una risposta o la richiesta
   ci vuole; I DATI DI CHI RISPONDE (nome, cognome, email, telefono,
   azienda, ruolo) sono obbligatori a ogni invio: 'leggi' li propone
   gia' scritti (dall'ultima risposta o dall'iscrizione). Lo stesso
   controllo lo fa il servizio. Si puo' tornare e cambiare le risposte (vale l'ultima);
   ogni richiesta di B2B parte subito per email ai professionisti, al
   massimo tre per persona.
   Tutto quello che arriva dal servizio entra come testo (textContent).
   ============================================================ */
(function () {
    'use strict';

    var cfg = window.NGB_DIRETTA_CONFIG || {};
    var VOTI = ['complessivo', 'utilita', 'relatori', 'collegamento'];
    // i dati di chi risponde, tutti obbligatori: [campo, se manca] (come CAMPI_CONTATTI del servizio)
    var CONTATTI = [
        ['nome', 'Scrivi il tuo nome.'],
        ['cognome', 'Scrivi il tuo cognome.'],
        ['email', 'Scrivi la tua email.'],
        ['telefono', 'Scrivi il tuo numero di telefono.'],
        ['azienda', 'Scrivi il nome della tua azienda.'],
        ['ruolo', 'Scrivi il tuo ruolo in azienda.']
    ];
    var RE_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    var RE_TELEFONO = /^[\d +().\/-]{6,40}$/;
    var $ = function (s) { return document.querySelector(s); };
    var stato = { e: '', t: '', dati: null, inviando: false };

    function parametri() {
        var out = {};
        String(location.search || '').replace(/^\?/, '').split('&').forEach(function (coppia) {
            if (!coppia) return;
            var i = coppia.indexOf('=');
            var k = i < 0 ? coppia : coppia.slice(0, i);
            var v = i < 0 ? '' : coppia.slice(i + 1);
            try { out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (_) { /* parametro rovinato: si salta */ }
        });
        return out;
    }

    function messaggio(sel, testo, tipo) {
        var n = $(sel);
        if (!n) return;
        n.textContent = testo || '';
        if (tipo) n.setAttribute('data-tipo', tipo); else n.removeAttribute('data-tipo');
    }

    function assistenza() {
        var a = (cfg.assistenza && cfg.assistenza.email) || 'info@nextgenerationbusiness.it';
        document.querySelectorAll('[data-assistenza-link]').forEach(function (el) { el.setAttribute('href', 'mailto:' + a); });
        return a;
    }

    function chiama(azione, dati) {
        var corpo = JSON.stringify(Object.assign({ azione: azione, e: stato.e, t: stato.t }, dati || {}));
        return fetch(String(cfg.servizio || '') + '/diretta-sondaggio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: corpo,
            referrerPolicy: 'no-referrer'
        }).then(function (r) {
            return r.json().catch(function () { return null; }).then(function (j) {
                if (!r.ok || !j || j.ok !== true) {
                    var e = new Error((j && j.msg) || 'Il servizio non risponde: riprova tra qualche minuto.');
                    e.stato = r.status;
                    e.codice = j && j.codice;
                    throw e;
                }
                return j;
            });
        }, function () {
            var e = new Error('Connessione assente o servizio non raggiungibile: controlla la rete e riprova.');
            e.stato = 0;
            throw e;
        });
    }

    /* ---------- i voti: cinque pulsanti per domanda ---------- */
    function disegnaVoti() {
        document.querySelectorAll('.voto').forEach(function (f) {
            var chiave = f.getAttribute('data-voto');
            var scelte = f.querySelector('.voto-scelte');
            for (var i = 1; i <= 5; i++) {
                var l = document.createElement('label');
                var inp = document.createElement('input');
                inp.type = 'radio';
                inp.name = 'voto-' + chiave;
                inp.value = String(i);
                inp.setAttribute('aria-label', i + ' su 5');
                var s = document.createElement('span');
                s.textContent = String(i);
                s.setAttribute('aria-hidden', 'true');
                l.appendChild(inp);
                l.appendChild(s);
                scelte.appendChild(l);
            }
        });
    }
    function votiScelti() {
        var out = {};
        VOTI.forEach(function (k) {
            var x = document.querySelector('input[name="voto-' + k + '"]:checked');
            out[k] = x ? Number(x.value) : null;
        });
        return out;
    }
    function mettiVoti(voti) {
        VOTI.forEach(function (k) {
            var v = voti && voti[k];
            document.querySelectorAll('input[name="voto-' + k + '"]').forEach(function (inp) { inp.checked = Number(inp.value) === v; });
        });
    }

    /* ---------- i dati di chi risponde ---------- */
    function campoContatto(k) { return document.getElementById('contatto-' + k); }
    function mettiContatti(c) {
        if (!c) return;
        CONTATTI.forEach(function (x) {
            var inp = campoContatto(x[0]);
            if (inp && c[x[0]] != null) inp.value = String(c[x[0]]);
            if (inp) inp.removeAttribute('aria-invalid');
        });
    }
    function contattiScritti() {
        var out = {};
        CONTATTI.forEach(function (x) { out[x[0]] = String(campoContatto(x[0]).value || '').replace(/\s+/g, ' ').trim(); });
        return out;
    }
    // il primo campo che non va, nell'ordine della pagina -> { campo, testo }, o null se va tutto bene
    function erroreContatti(c) {
        for (var i = 0; i < CONTATTI.length; i++) {
            var k = CONTATTI[i][0];
            if (!c[k]) return { campo: k, testo: CONTATTI[i][1] };
            if (k === 'email' && !RE_EMAIL.test(c.email)) return { campo: 'email', testo: 'L\'email non sembra valida: controllala.' };
            if (k === 'telefono' && (!RE_TELEFONO.test(c.telefono) || c.telefono.replace(/\D/g, '').length < 6)) {
                return { campo: 'telefono', testo: 'Il numero di telefono non sembra valido: solo cifre, spazi e +.' };
            }
        }
        return null;
    }
    function segnaCampo(campo) {
        var inp = campoContatto(campo);
        if (!inp) return false;
        inp.setAttribute('aria-invalid', 'true');
        try { inp.focus(); } catch (_) { /* vecchi browser */ }
        return true;
    }

    /* ---------- il B2B ---------- */
    function apriB2b(aperto) {
        $('#b2b-vuole').checked = !!aperto;
        $('#b2b-vuole').setAttribute('aria-expanded', String(!!aperto));
        $('#b2b-campi').hidden = !aperto;
    }
    function svuotaB2b() {
        $('#b2b-richiesta').value = '';
        $('#b2b-quando').value = '';
        var primo = document.querySelector('input[name="argomento"][value="webinar"]');
        if (primo) primo.checked = true;
        apriB2b(false);
    }
    function dataLeggibile(ms) {
        try {
            return new Intl.DateTimeFormat('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
        } catch (_) { return ''; }
    }
    function disegnaRichieste(d) {
        var richieste = (d && d.richieste) || [];
        var max = (d && d.maxRichieste) || 3;
        var gia = $('#b2b-gia');
        var riga = $('#riga-b2b-vuole');
        if (!richieste.length) { gia.hidden = true; riga.hidden = false; return; }
        var ultima = richieste[richieste.length - 1];
        var quando = ultima && ultima.quando ? ' il ' + dataLeggibile(ultima.quando) : '';
        if (richieste.length >= max) {
            gia.textContent = 'Hai già chiesto un incontro' + quando + ': ti contatteremo presto ai recapiti che ci hai lasciato.';
            riga.hidden = true;
            apriB2b(false);
        } else {
            gia.textContent = 'Hai già chiesto un incontro' + quando + ': ti contatteremo presto. Se vuoi aggiungere qualcosa, scrivi una nuova richiesta qui sotto.';
            riga.hidden = false;
        }
        gia.hidden = false;
    }

    function mostraModulo(d) {
        var titolo = (d.evento && d.evento.titolo) || '';
        if (titolo) $('#titolo-evento').textContent = titolo;
        $('#sondaggio-titolo').textContent = d.nome ? 'Ciao ' + d.nome + ', com\'è andata?' : 'Com\'è andata?';
        var sotto = titolo ? 'Il tuo parere su «' + titolo + '»' + (d.evento.giorno ? ', ' + d.evento.giorno : '') + '.' : 'Il tuo parere sul webinar.';
        if (d.prova) sotto = 'PROVA: le risposte non si mescolano a quelle vere, e la richiesta di B2B arriva solo a te. ' + sotto;
        $('#sondaggio-sottotitolo').textContent = sotto;
        if (d.risposta) {
            mettiVoti(d.risposta.voti);
            $('#campo-commento').value = d.risposta.commento || '';
            $('#campo-temi').value = d.risposta.temi || '';
            messaggio('#msg-sondaggio', 'Hai già risposto' + (d.risposta.aggiornato ? ' il ' + dataLeggibile(d.risposta.aggiornato) : '')
                + ': se vuoi, cambia le risposte e premi di nuovo «Invia».', 'info');
        } else messaggio('#msg-sondaggio', '');
        mettiContatti(d.contatti);
        disegnaRichieste(d);
        $('#grazie').hidden = true;
        $('#form-sondaggio').hidden = false;
    }

    function mostraGrazie(d) {
        var testo = d.b2b
            ? 'Abbiamo ricevuto le tue risposte. La tua richiesta di incontro B2B è arrivata ai nostri professionisti: ti contatteranno ai recapiti che ci hai lasciato per fissare la videocall.'
            : 'Abbiamo ricevuto le tue risposte: ci aiutano a preparare i prossimi incontri.';
        if (d.prova) testo = 'PROVA: ' + testo + ' (La richiesta di prova è arrivata solo a te.)';
        $('#grazie-testo').textContent = testo;
        $('#form-sondaggio').hidden = true;
        messaggio('#msg-sondaggio', '');
        $('#grazie').hidden = false;
        try { $('#grazie').focus(); } catch (_) { /* vecchi browser */ }
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { window.scrollTo(0, 0); }
    }

    function invia(ev) {
        ev.preventDefault();
        if (stato.inviando) return;
        messaggio('#msg-invio', '');
        var voti = votiScelti();
        var commento = $('#campo-commento').value;
        var temi = $('#campo-temi').value;
        var vuole = $('#b2b-vuole').checked && !$('#riga-b2b-vuole').hidden;
        var argomento = document.querySelector('input[name="argomento"]:checked');
        var b2b = {
            vuole: vuole,
            argomento: argomento ? argomento.value : 'webinar',
            richiesta: $('#b2b-richiesta').value,
            disponibilita: $('#b2b-quando').value
        };
        var qualcosa = VOTI.some(function (k) { return voti[k] != null; }) || commento.trim() || temi.trim() || vuole;
        if (!qualcosa) { messaggio('#msg-invio', 'Rispondi almeno a una domanda, o chiedi un incontro B2B.', 'errore'); return; }
        if (vuole && b2b.richiesta.trim().length < 10) {
            messaggio('#msg-invio', 'Scrivi in qualche parola che cosa vorresti approfondire nell\'incontro.', 'errore');
            $('#b2b-richiesta').focus();
            return;
        }
        var contatti = contattiScritti();
        var sbagliato = erroreContatti(contatti);
        if (sbagliato) {
            messaggio('#msg-invio', sbagliato.testo, 'errore');
            segnaCampo(sbagliato.campo);
            return;
        }
        var btn = $('#btn-invia');
        stato.inviando = true;
        btn.disabled = true;
        btn.setAttribute('aria-busy', 'true');
        $('#btn-invia .btn-testo').textContent = 'Invio in corso…';
        chiama('invia', { voti: voti, commento: commento, temi: temi, b2b: b2b, contatti: contatti }).then(function (d) {
            stato.dati = d;
            svuotaB2b();
            disegnaRichieste(d);
            mostraGrazie(d);
        }, function (e) {
            messaggio('#msg-invio', e.message, 'errore');
            // il servizio dice quale campo non va (il suo codice e' il nome del campo)
            if (e.codice) segnaCampo(e.codice);
        }).then(function () {
            stato.inviando = false;
            btn.disabled = false;
            btn.removeAttribute('aria-busy');
            $('#btn-invia .btn-testo').textContent = 'Invia';
        });
    }

    function avvia() {
        var a = assistenza();
        disegnaVoti();
        $('#b2b-vuole').addEventListener('change', function () {
            apriB2b(this.checked);
            if (this.checked) $('#b2b-richiesta').focus();
        });
        $('#form-sondaggio').addEventListener('submit', invia);
        CONTATTI.forEach(function (x) {
            campoContatto(x[0]).addEventListener('input', function () { this.removeAttribute('aria-invalid'); });
        });
        $('#btn-modifica').addEventListener('click', function () {
            if (stato.dati) mostraModulo(stato.dati);
            try { $('#sondaggio-titolo').scrollIntoView({ block: 'start' }); } catch (_) { /* vecchi browser */ }
        });

        var p = parametri();
        stato.e = String(p.e || '');
        stato.t = String(p.t || '');
        if (!stato.e || !stato.t || !cfg.servizio) {
            $('#sondaggio-sottotitolo').textContent = '';
            messaggio('#msg-sondaggio', 'Il collegamento non è completo: aprilo di nuovo dal pulsante dell\'email. Se non funziona, scrivi a ' + a + '.', 'errore');
            return;
        }
        chiama('leggi').then(function (d) {
            stato.dati = d;
            mostraModulo(d);
            if (p.b2b === '1' && !$('#riga-b2b-vuole').hidden) {
                apriB2b(true);
                try { $('#b2b').scrollIntoView({ block: 'start' }); } catch (_) { /* vecchi browser */ }
                try { $('#b2b-richiesta').focus({ preventScroll: true }); } catch (_) { /* vecchi browser */ }
            }
        }, function (e) {
            $('#sondaggio-sottotitolo').textContent = '';
            messaggio('#msg-sondaggio', e.message, 'errore');
        });
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', avvia);
    else avvia();
})();
