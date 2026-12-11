/* ============================================================
   LA PAGINA DELLA DIRETTA (/diretta/) e la reimpostazione della
   password (/diretta/reimposta.html)
   ------------------------------------------------------------
   Chi entra qui vede una cosa sola: la diretta dell'evento a cui e'
   iscritto. Il percorso:

     accesso (email + password)
       -> il servizio su Vercel verifica e risponde con un gettone
          (api/diretta-accesso, azione 'entra')
       -> accesso a Firebase con quel gettone (signInWithCustomToken)
       -> UNA lettura del proprio profilo e UN SOLO ascolto continuo
          (onSnapshot) sul documento dell'evento: titolo, orari,
          stato, video. Nient'altro resta in ascolto.
       -> attesa (conto alla rovescia) / diretta (video) / pausa /
          fine, secondo lo stato che la regia cambia dalla gestione.
          La pagina passa da una vista all'altra da sola, senza
          ricaricare: quando la regia manda in onda, il video compare.

   PERCHE' COSI'.
   - 1000 persone collegate insieme: il video lo trasmette la web TV
     (il suo canale streaming), non il nostro sito;
     Firebase porta solo un documento piccolo (l'evento) a ciascuno
     e riceve un segnale di presenza al massimo ogni 60 secondi per
     persona, con partenze sparse a caso (mai 1000 scritture nello
     stesso secondo). Vedi "PRESENZA" piu' sotto.
   - Il link del video non sta nel codice pubblico: il suo
     identificativo arriva dentro il documento dell'evento, che
     Firestore consegna solo agli iscritti, e solo mentre si e' in
     onda (DECISIONI D6). Anche l'indirizzo del player di Azoto: il
     suo iframe si crea solo per chi e' entrato, e solo in onda.
   - Niente HTML costruito con i dati: nomi, titoli, programma,
     avvisi e risposte del servizio finiscono nella pagina solo come
     testo (textContent). Le icone sono gia' scritte in index.html.
   - La sessione resta aperta sul dispositivo (persistenza locale di
     Firebase): chi chiude e riapre la pagina non rifa' l'accesso.

   Il video ha due modalita', scelte dalla regia per ogni evento
   (eventi.tipoPlayer; vedi IL VIDEO: DUE MODALITA'):
     A) il player di Azoto in un iframe: player-azoto.js
        (window.NGBPlayerAzoto), con i comandi di Azoto;
     B) il flusso diretto (.m3u8) nel nostro <video>: player-webtv.js
        (window.NGBPlayer), con i nostri comandi; ricollegamento, link
        di riserva e link firmati sono qui sotto (IL VIDEO E I NOSTRI
        COMANDI).
   La configurazione (progetto Firebase, indirizzo del servizio,
   modulo di iscrizione, modalita' prove) e' in config.js.
   Si entra con l'EMAIL con cui ci si e' iscritti (niente nomi utente):
   l'email si confronta come nel servizio, senza spazi prima e dopo e
   tutta minuscola (normalizzaEmail, qui sotto).

   Tutti gli ID usati qui sono elencati nel contratto (sezione 6) e
   le prove (diretta/prove/pagina.prova.js) li usano.
   ============================================================ */
(function () {
    'use strict';

    const CFG = window.NGB_DIRETTA_CONFIG || null;
    const PAGINA = document.body.getAttribute('data-pagina') || 'diretta';

    // cosa resta nel browser (localStorage): mai password, mai gettoni
    const CHIAVE_SESSIONE = 'ngbDirettaSessione';   // identificativo del dispositivo per "un solo dispositivo"
    const CHIAVE_EMAIL = 'ngbDirettaEmail';         // per riproporre l'email all'accesso
    const CHIAVE_SEGNALE = 'ngbDirettaPresenza';    // ultimo segnale di presenza (fra schede e ricariche)
    // sessionStorage: quante volte di fila l'SDK di Firebase non si e' scaricato (per allungare le attese)
    const CHIAVE_RIPROVA_SDK = 'ngbDirettaRiprovaSdk';

    const PAGINA_EVENTO_VALIDA = /^\/[a-z0-9_/-]*\/?$/;
    const ID_EVENTO_VALIDO = /^[a-z0-9-]{3,41}$/;
    const SESSIONE_VALIDA = /^[A-Za-z0-9_-]{1,40}$/;

    /* iPhone e iPad (anche l'iPad che si presenta come un Mac): il volume
       si regola solo con i tasti del dispositivo, e lo schermo intero di un
       riquadro qualsiasi non esiste (si usa lo pseudo schermo intero). */
    const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent || '')
        || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || navigator.userAgent || ''));

    /* Un TELEFONO: schermo touch, senza mouse, con il lato corto sotto i 600
       px (i tablet no). Con il player di Azoto, sul telefono lo schermo
       intero lo fa il SUO pulsante ⛶ (su iPhone apre il player del
       telefono, su Android lo schermo intero vero, che gira da solo in
       orizzontale): il nostro riquadro a schermo intero attorno al player
       di un altro sito (ruotato di 90 gradi su iPhone) bloccava il video e
       spostava i tocchi. Qui niente nostro pulsante: un'indicazione sotto
       il video e, girando il telefono, il video che si allarga da solo. */
    const TELEFONO = (() => {
        try {
            const lato = Math.min(screen.width || 0, screen.height || 0);
            return window.matchMedia('(hover: none) and (pointer: coarse)').matches && lato > 0 && lato < 600;
        } catch (e) { return false; }
    })();

    /* ---------------------------------------------------------------
       PICCOLI ATTREZZI
       --------------------------------------------------------------- */
    const $ = id => document.getElementById(id);
    const archivio = {
        leggi(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
        scrivi(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* navigazione privata: pazienza */ } },
        togli(k) { try { localStorage.removeItem(k); } catch (e) { /* idem */ } }
    };
    function testo(el, t) {
        if (typeof el === 'string') el = $(el);
        if (el) el.textContent = t == null ? '' : String(t);
    }
    function mostra(el, si) {
        if (typeof el === 'string') el = $(el);
        if (el) el.hidden = !si;
    }
    function codiceDi(e) { return String((e && e.code) || ''); }
    function ms(v) {
        if (!v) return 0;
        if (typeof v === 'number') return v;
        if (typeof v.toMillis === 'function') return v.toMillis();
        if (typeof v.seconds === 'number') return v.seconds * 1000;
        const n = Date.parse(v);
        return isNaN(n) ? 0 : n;
    }
    function casuale(max) {
        max = Math.max(0, Math.floor(max));
        if (!max) return 0;
        try {
            const a = new Uint32Array(1);
            crypto.getRandomValues(a);
            return a[0] % (max + 1);
        } catch (e) { return Math.floor(Math.random() * (max + 1)); }
    }
    function idCasuale(byte) {
        const a = new Uint8Array(byte);
        try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < byte; i++) a[i] = Math.floor(Math.random() * 256); }
        return Array.prototype.map.call(a, b => ('0' + b.toString(16)).slice(-2)).join('');
    }
    function due(n) { return (n < 10 ? '0' : '') + n; }
    function parametro(nome) {
        try { return new URLSearchParams(location.search).get(nome) || ''; } catch (e) { return ''; }
    }
    /* L'evento nel collegamento (?e=): l'identificativo oppure, per quelli con
       il nome della piattaforma del video (per esempio prova-youtube), il suo
       codice "c." + base64url: nel link non si legge da dove arriva il video.
       La stessa regola del servizio (diretta-comune.js, eventoNelLink). */
    function eventoDalLink(v) {
        const s = String(v || '').trim();
        if (s.indexOf('c.') !== 0) return s;
        try {
            let b = s.slice(2).replace(/-/g, '+').replace(/_/g, '/');
            while (b.length % 4) b += '=';
            const id = atob(b);
            return ID_EVENTO_VALIDO.test(id) ? id : '';
        } catch (e) { return ''; }
    }
    function eventoNelLink(id) {
        const s = String(id || '');
        if (!/you-?tu|azoto|(?:^|-)castr(?:-|$)/.test(s)) return s;
        return 'c.' + btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    /* L'email: UNA regola per pagina, gestione e servizio (email-service,
       indirizzi/{email}): spazi prima e dopo tolti, tutto minuscolo.
       Nient'altro: i punti degli indirizzi Gmail restano come sono. */
    function normalizzaEmail(t) {
        return String(t == null ? '' : t).trim().toLowerCase();
    }
    /* Solo la forma (qualcosa@dominio.it): evita una chiamata inutile a chi
       scrive il nome invece dell'indirizzo. Se l'email e' giusta decide
       sempre il servizio, con la sua validazione. */
    function sembraEmail(e) {
        return e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
    }
    // l'email normalizzata, oppure '' se non ha la forma di un indirizzo
    function emailPulita(valore) {
        const e = normalizzaEmail(valore);
        return sembraEmail(e) ? e : '';
    }
    /* L'email usata l'ultima volta su questo dispositivo (localStorage), per
       riproporla. I collegamenti delle email NON portano l'indirizzo della
       persona (finirebbe nei registri e nella cronologia): solo ?e=<evento>
       e ?dimenticata=1. */
    function emailRicordata() {
        return emailPulita(archivio.leggi(CHIAVE_EMAIL) || '');
    }
    function annuncia(t) {
        const el = $('annuncio');
        if (!el) return;
        el.textContent = '';
        setTimeout(() => { el.textContent = t; }, 60);
    }
    /* Toglie dall'indirizzo i parametri gia' usati (?u=, ?dimenticata=1):
       una ricarica non deve rifare la stessa domanda. */
    function togliParametri(nomi) {
        try {
            const u = new URL(location.href);
            let cambiato = false;
            nomi.forEach(n => { if (u.searchParams.has(n)) { u.searchParams.delete(n); cambiato = true; } });
            if (cambiato) history.replaceState(history.state, '', u.pathname + (u.search || '') + u.hash);
        } catch (e) { /* browser molto vecchio: resta com'e' */ }
    }

    /* ---------- ora italiana ---------- */
    const FORMATO_ROMA = (() => {
        try {
            return new Intl.DateTimeFormat('en-GB', {
                timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
            });
        } catch (e) { return null; }
    })();
    function adessoRoma() {
        const d = new Date();
        if (!FORMATO_ROMA || typeof FORMATO_ROMA.formatToParts !== 'function') {
            return { data: '', minuti: d.getHours() * 60 + d.getMinutes() };
        }
        const p = {};
        FORMATO_ROMA.formatToParts(d).forEach(x => { p[x.type] = x.value; });
        return { data: p.year + '-' + p.month + '-' + p.day, minuti: (Number(p.hour) % 24) * 60 + Number(p.minute) };
    }
    function minutiDa(ora) {
        const m = /^(\d{1,2})[.:](\d{2})$/.exec(String(ora || '').trim());
        return m ? Number(m[1]) * 60 + Number(m[2]) : null;
    }
    // "09:00" -> "9.00", come scrive il sito
    function oraLeggibile(hhmm) {
        const m = /^(\d{1,2})[.:](\d{2})$/.exec(String(hhmm || '').trim());
        return m ? String(Number(m[1])) + '.' + m[2] : '';
    }
    // "2026-10-02" -> "venerdì 2 ottobre 2026"
    function dataLeggibile(ev) {
        try {
            const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ev.data || ''));
            const opzioni = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
            if (m) {
                const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
                return new Intl.DateTimeFormat('it-IT', Object.assign({ timeZone: 'UTC' }, opzioni)).format(d);
            }
            if (ms(ev.inizio)) return new Intl.DateTimeFormat('it-IT', Object.assign({ timeZone: 'Europe/Rome' }, opzioni)).format(new Date(ms(ev.inizio)));
        } catch (e) { /* senza Intl: niente data estesa */ }
        return '';
    }

    /* ---------------------------------------------------------------
       FIREBASE (SDK modulare 11.6.1 da gstatic, caricato con import())
       --------------------------------------------------------------- */
    const fb = { app: null, auth: null, A: null, F: null, db: null, promessaF: null };

    function indirizzoSdk(nome) {
        return 'https://www.gstatic.com/firebasejs/' + ((CFG && CFG.versioneFirebase) || '11.6.1') + '/' + nome + '.js';
    }
    function configurata() {
        return !!(CFG && CFG.firebase && (CFG.emulatori || (CFG.firebase.apiKey && CFG.firebase.apiKey !== 'DA_COMPILARE')));
    }

    async function preparaAuth() {
        const moduli = await Promise.all([import(indirizzoSdk('firebase-app')), import(indirizzoSdk('firebase-auth'))]);
        const appMod = moduli[0];
        const A = moduli[1];
        fb.A = A;
        /* DUE SESSIONI SEPARATE, come due app di Firebase (ognuna salva la
           sua nel browser): quella dei partecipanti, l'app predefinita (anche
           della pagina del relatore), e quella dei gestori, l'app "gestione"
           (gestione.js). Qui si usa la seconda solo per l'anteprima del
           gestore (?anteprima=, «Vedi come un partecipante»). Con una
           sessione sola, chi aveva la gestione aperta e nello stesso browser
           entrava qui come partecipante veniva buttato fuori («La sessione è
           scaduta»): la gestione vedeva un utente che non era un gestore e
           chiudeva la sessione, che era anche questa. */
        fb.app = ID_EVENTO_VALIDO.test(parametro('anteprima'))
            ? appMod.initializeApp(CFG.firebase, 'gestione')
            : appMod.initializeApp(CFG.firebase);
        /* initializeAuth e non getAuth: getAuth porta con se' il codice per gli
           accessi con finestra (Google, ecc.) che su telefono scarica script di
           apis.google.com, inutili qui e vietati dalla CSP. La persistenza e'
           locale: la sessione sopravvive alla chiusura della pagina. */
        fb.auth = A.initializeAuth(fb.app, {
            persistence: [A.indexedDBLocalPersistence, A.browserLocalPersistence, A.browserSessionPersistence]
        });
        fb.auth.languageCode = 'it';
        if (CFG.emulatori) A.connectAuthEmulator(fb.auth, CFG.emulatori.auth, { disableWarnings: true });
        return A;
    }

    /* Firestore serve solo dopo l'accesso: si scarica in parallelo, senza
       far aspettare la schermata di accesso. */
    function preparaFirestore() {
        if (!fb.promessaF) {
            fb.promessaF = import(indirizzoSdk('firebase-firestore')).then(F => {
                if (!fb.db) {
                    fb.db = F.initializeFirestore(fb.app, { ignoreUndefinedProperties: true });
                    if (CFG.emulatori) F.connectFirestoreEmulator(fb.db, CFG.emulatori.firestore.host, Number(CFG.emulatori.firestore.porta));
                    // i rifiuti attesi (segnale troppo vicino al precedente) non sono errori da mostrare in console
                    try { F.setLogLevel('error'); } catch (e) { /* versioni diverse */ }
                }
                fb.F = F;
                return F;
            }, e => { fb.promessaF = null; throw e; });
        }
        return fb.promessaF;
    }

    /* Chiamata al servizio su Vercel (di norma api/diretta-accesso; il link
       firmato dell'anteprima del gestore viene da api/diretta-gestione).
       Mai la password nei log: qui non si registra niente; la risposta
       torna sempre come oggetto. */
    async function chiamaServizio(dati, idToken, funzione) {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), 20000) : null;
        try {
            const intestazioni = { 'Content-Type': 'application/json' };
            if (idToken) intestazioni.Authorization = 'Bearer ' + idToken;
            const r = await fetch(CFG.servizio + '/' + (funzione || 'diretta-accesso'), {
                method: 'POST', headers: intestazioni, body: JSON.stringify(dati),
                cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined
            });
            let j = null;
            try { j = await r.json(); } catch (e) { j = null; }
            if (!j || typeof j !== 'object') j = { ok: false, codice: 'servizio' };
            j.statoHttp = r.status;
            return j;
        } catch (e) {
            return { ok: false, codice: 'rete', statoHttp: 0 };
        } finally {
            if (timer) clearTimeout(timer);
        }
    }

    /* ---------------------------------------------------------------
       ASSISTENZA (in tutte le viste in cui qualcuno puo' bloccarsi)
       --------------------------------------------------------------- */
    function assistenza() {
        const a = (CFG && CFG.assistenza) || {};
        const email = /^[^\s@<>"']+@[^\s@<>"']+\.[a-z]{2,}$/i.test(String(a.email || '')) ? String(a.email) : 'info@nextgenerationbusiness.it';
        const telefono = String(a.telefono || '').replace(/[^\d+ ]/g, '').trim();
        return { email: email, telefono: telefono };
    }
    function preparaAssistenza() {
        const a = assistenza();
        document.querySelectorAll('[data-assistenza-link]').forEach(el => el.setAttribute('href', 'mailto:' + a.email));
        document.querySelectorAll('[data-aiuto]').forEach(el => {
            el.textContent = '';
            el.appendChild(document.createTextNode('Serve aiuto? Scrivi a '));
            const posta = document.createElement('a');
            posta.href = 'mailto:' + a.email;
            posta.textContent = a.email;
            el.appendChild(posta);
            if (a.telefono) {
                el.appendChild(document.createTextNode(' oppure chiama il '));
                const tel = document.createElement('a');
                tel.href = 'tel:' + a.telefono.replace(/\s/g, '');
                tel.textContent = a.telefono;
                el.appendChild(tel);
            }
            el.appendChild(document.createTextNode('.'));
        });
    }

    /* ---------------------------------------------------------------
       VISTE
       --------------------------------------------------------------- */
    let vista = 'caricamento';
    // lo schermo e il gioco dell'attesa (vedi mostraMentreAspetti)
    const mentreAspetti = { vetrina: null };
    function mostraVista(nome, opzioni) {
        const cambiata = vista !== nome;
        vista = nome;
        document.body.setAttribute('data-vista', nome);
        document.querySelectorAll('[data-vista-di]').forEach(el => { el.hidden = el.getAttribute('data-vista-di') !== nome; });
        aggiornaTestata();
        posizionaAvvisoConnessione();
        posizionaDomande();
        if (nome !== 'diretta') esciSchermoIntero();
        if (nome !== 'attesa') fermaMentreAspetti();
        if (cambiata) window.scrollTo(0, 0);
        if (opzioni && opzioni.fuoco) {
            const t = document.querySelector('#vista-' + nome + ' [data-fuoco]');
            if (t) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
        }
    }

    function aggiornaTestata() {
        const conPersona = !!(stato.utente && stato.nomePersona) && ['accesso', 'dimenticata', 'caricamento'].indexOf(vista) < 0;
        mostra('blocco-persona', conPersona);
        testo('nome-persona', stato.nomePersona);
        mostra('avviso-anteprima', stato.anteprima && conPersona);
        // in anteprima il pulsante chiude solo l'anteprima (vedi chiudiAnteprima)
        const etichettaEsci = stato.anteprima ? 'Chiudi l\'anteprima' : 'Esci';
        if ($('btn-esci-testo').textContent !== etichettaEsci) testo('btn-esci-testo', etichettaEsci);

        /* L'avviso a tutti della regia (R7). Sta in cima alla pagina e, a
           schermo intero, anche nella striscia sotto il video (la testata li'
           non si vede). Le due scritte non sono "regioni live": un'area che
           compare gia' piena molti lettori di schermo non la annunciano, quindi
           il testo nuovo si annuncia a parte, una volta. */
        const avviso = stato.evento && conPersona ? String(stato.evento.avviso || '').trim().slice(0, 200) : '';
        if ($('avviso-evento-testo').textContent !== avviso) {
            testo('avviso-evento-testo', avviso);
            testo('avviso-intero-testo', avviso);
        }
        mostra('avviso-evento', !!avviso);
        $('avviso-intero').setAttribute('data-attivo', avviso ? '1' : '0');
        if (avviso && avviso !== stato.avvisoMostrato) annuncia('Avviso: ' + avviso);
        stato.avvisoMostrato = avviso;
        const s = stato.evento && conPersona ? stato.evento.stato : '';
        const badge = $('stato-evento');
        badge.setAttribute('data-stato', s || '');
        const testi = { in_onda: 'IN DIRETTA', programmato: 'In programma', pausa: 'In pausa', terminato: vista === 'differita' ? 'Differita' : 'Terminata' };
        testo('stato-evento-testo', testi[s] || '');
        badge.hidden = !testi[s];
        const titolo = stato.evento && conPersona ? String(stato.evento.titolo || 'Diretta').trim() : 'La diretta degli eventi';
        if ($('titolo-evento').textContent !== titolo) testo('titolo-evento', titolo);
    }

    /* Messaggi a tutta pagina. Tipi fissi, testi scritti qui (mai HTML). */
    const MESSAGGI = {
        'non-configurata': {
            titolo: 'Diretta non ancora configurata',
            testo: 'La pagina della diretta sarà attiva nei giorni dell\'evento. Torna più tardi.'
        },
        'browser': {
            titolo: 'Il browser non è aggiornato',
            testo: 'Il browser non è aggiornato: prova con Chrome, Safari, Edge o Firefox recenti.'
        },
        'rete': {
            titolo: 'Non riusciamo a caricare la diretta',
            testo: 'Controlla la connessione a internet e riprova.',
            azione: 'Riprova', fai: () => location.reload()
        },
        // i componenti della pagina (da gstatic) non sono arrivati: quasi sempre la rete
        'sdk-rete': {
            titolo: 'Non riusciamo a caricare la diretta',
            testo: 'La connessione a internet sembra assente o molto lenta. Riproviamo da soli tra pochi secondi: resta su questa pagina.',
            azione: 'Riprova adesso', fai: () => location.reload()
        },
        'disattivato': {
            titolo: 'Il tuo accesso è stato disattivato',
            testo: 'Se pensi che sia un errore, scrivi all\'assistenza.',
            azione: 'Torna all\'accesso', fai: () => mostraAccesso()
        },
        'altro-dispositivo': {
            titolo: 'Hai aperto la diretta da un altro dispositivo',
            testo: 'Per questo evento si può seguire la diretta da un solo dispositivo alla volta. Se vuoi guardarla qui, accedi di nuovo: l\'altro dispositivo verrà scollegato.',
            azione: 'Accedi di nuovo qui', fai: () => mostraAccesso()
        },
        'accedi-di-nuovo': {
            titolo: 'Accedi di nuovo',
            testo: 'I permessi del tuo account sono cambiati. Accedi di nuovo con la tua email e la tua password.',
            azione: 'Vai all\'accesso', fai: () => mostraAccesso()
        },
        'nessun-evento': {
            titolo: 'Nessuna diretta per te in questo momento',
            testo: 'Il tuo account non risulta iscritto a nessun evento. Se ti sei iscritto da poco, scrivi all\'assistenza.'
        },
        // l'iscrizione all'evento e' stata annullata (dal sito) o il gestore l'ha tolta: vedi motivoRifiuto
        'evento-tolto': {
            titolo: 'Non sei più iscritto a questa diretta',
            testo: 'La tua iscrizione a questo evento è stata annullata, e con lei l\'accesso alla diretta. Se è un errore, iscriviti di nuovo dal sito o scrivi all\'assistenza.',
            azione: 'Torna all\'accesso', fai: () => mostraAccesso()
        },
        'evento-assente': {
            titolo: 'Evento non trovato',
            testo: 'L\'evento non è più disponibile. Se pensi che sia un errore, scrivi all\'assistenza.'
        },
        'anteprima-negata': {
            titolo: 'Anteprima non disponibile',
            testo: 'Non è stato possibile aprire l\'anteprima di questo evento: entra nella gestione con questo browser e riprova da «Vedi come un partecipante».'
        }
    };
    function mostraMessaggio(tipo) {
        const m = MESSAGGI[tipo] || MESSAGGI.rete;
        testo('messaggio-titolo', m.titolo);
        testo('messaggio-testo', m.testo);
        const b = $('btn-messaggio-azione');
        if (m.azione) {
            testo(b, m.azione);
            b.onclick = m.fai;
            b.hidden = false;
        } else {
            b.onclick = null;
            b.hidden = true;
        }
        mostraVista('messaggio', { fuoco: true });
    }

    /* ---------------------------------------------------------------
       STATO DELLA PAGINA
       --------------------------------------------------------------- */
    const stato = {
        utente: null,             // l'utente Firebase collegato
        nomePersona: '',          // nome e cognome (o l'email) nella testata
        email: '',                // l'email della persona collegata (normalizzata)
        anteprima: false,         // un gestore che guarda come un partecipante
        idEvento: '',
        evento: null,             // i dati dell'evento (dall'ascolto)
        annullaAscolto: null,
        generazione: 0,           // ogni cambio di utente invalida i lavori in corso
        sessioneIniziata: false,  // in questa pagina c'e' stato un utente collegato
        motivoUscita: null,       // null | 'esci' | 'messaggio'
        appenaEntrato: false,
        /* L'identificativo di questo dispositivo per "un solo dispositivo",
           tenuto ANCHE in memoria: se il browser non concede localStorage
           (cookie e dati dei siti bloccati), la sessione non deve cambiare a
           ogni segnale di presenza (le regole la confrontano ogni volta). */
        sessione: '',
        // l'evento scelto dal servizio all'accesso: la pagina lo preferisce,
        // cosi' "un solo dispositivo" vale sull'evento che la persona guarda
        eventoAccesso: '',
        avvisoMostrato: '',
        timerConto: null,
        timerProgramma: null,
        firmaProgramma: ''
    };

    function smettiDiAscoltare() {
        if (stato.annullaAscolto) { try { stato.annullaAscolto(); } catch (e) { /* gia' chiuso */ } }
        stato.annullaAscolto = null;
    }
    function fermaTutto() {
        smettiDiAscoltare();
        fermaPresenza();
        fermaDomande();
        fermaConto();
        clearInterval(stato.timerProgramma);
        stato.timerProgramma = null;
        distruggiPlayer();
        distruggiDifferita();
        stato.evento = null;
        stato.idEvento = '';
        stato.firmaProgramma = '';
        rete.daCache = false;
        aggiornaConnessione();
    }

    /* ---------------------------------------------------------------
       ACCESSO
       --------------------------------------------------------------- */
    const accesso = { inCorso: false, attesaFino: 0, timerAttesa: null, errori: 0 };

    function msg(id, t, tipo) {
        const el = $(id);
        if (!el) return;
        el.textContent = t || '';
        if (tipo) el.setAttribute('data-tipo', tipo); else el.removeAttribute('data-tipo');
    }

    function mostraAccesso(opzioni) {
        opzioni = opzioni || {};
        mostraVista('accesso', { fuoco: false });
        const campo = $('email');
        // l'ultima email usata qui (il campo gia' scritto resta com'e')
        if (!campo.value) campo.value = emailRicordata();
        $('campo-password').value = '';
        if (!accesso.attesaFino) {
            if (opzioni.messaggio) msg('msg-accesso', opzioni.messaggio, opzioni.tipo || 'info');
            else msg('msg-accesso', '');
        }
        ripristinaBottoneEntra();
        // sul computer il cursore e' gia' nel campo giusto; sul telefono no: la
        // tastiera che si apre da sola coprirebbe le spiegazioni della carta
        if (!puntatoreGrossolano()) {
            const bersaglio = campo.value ? $('campo-password') : campo;
            try { bersaglio.focus({ preventScroll: true }); } catch (e) { bersaglio.focus(); }
        }
    }
    function puntatoreGrossolano() {
        try { return window.matchMedia('(pointer: coarse)').matches; } catch (e) { return false; }
    }

    function mostraDimenticata() {
        mostraVista('dimenticata', { fuoco: false });
        const campo = $('email-dimenticata');
        // l'email gia' scritta nell'accesso; dal link "password dimenticata"
        // delle email (?dimenticata=1) l'accesso non si e' visto: l'ultima
        // email usata su questo dispositivo
        if (!campo.value) campo.value = $('email').value.trim() || emailRicordata();
        esitoDimenticata('');
        if (!puntatoreGrossolano()) { try { campo.focus({ preventScroll: true }); } catch (e) { campo.focus(); } }
    }

    /* «Non sei ancora iscritto? Iscriviti qui.»: il collegamento va al modulo
       di iscrizione, config.iscrizione (un percorso del sito o un indirizzo
       https). La pagina lo sa PRIMA dell'accesso, senza leggere Firestore.
       Senza un indirizzo accettabile le frasi restano nascoste. */
    function indirizzoIscrizione() {
        const v = String((CFG && CFG.iscrizione) || '').trim();
        return /^\/(?!\/)[^\s"<>\\]*$/.test(v) || /^https:\/\/[^\s"<>\\]+$/i.test(v) ? v : '';
    }
    function preparaIscrizione() {
        const indirizzo = indirizzoIscrizione();
        document.querySelectorAll('[data-iscrizione-link]').forEach(a => { if (indirizzo) a.setAttribute('href', indirizzo); });
        // la frase dell'accesso c'e' sempre (sotto il pulsante); quella di
        // «Password dimenticata?» compare con la risposta (esitoDimenticata)
        document.querySelectorAll('[data-iscrizione]').forEach(p => { p.hidden = !indirizzo; });
    }

    function ripristinaBottoneEntra() {
        const b = $('btn-entra');
        if (accesso.attesaFino) return;
        b.disabled = false;
        testo(b.querySelector('.btn-testo'), 'Entra');
    }

    function durata(s) {
        s = Math.max(0, Math.ceil(s));
        const m = Math.floor(s / 60);
        return m ? m + ':' + due(s % 60) : s + ' s';
    }

    /* Troppi tentativi: il bottone resta spento e conta i secondi. Il
       messaggio (letto dai lettori di schermo) si scrive una volta sola;
       il conto scorre sul bottone, che non viene annunciato a ogni secondo. */
    function avviaAttesaAccesso(secondi) {
        secondi = Math.max(1, Math.min(3600, Number(secondi) || 60));
        accesso.attesaFino = Date.now() + secondi * 1000;
        msg('msg-accesso', 'Troppi tentativi non riusciti: per sicurezza devi aspettare prima di riprovare. '
            + 'Se non ricordi la password, usa «Password dimenticata?» qui sotto.', 'errore');
        const b = $('btn-entra');
        b.disabled = true;
        const giro = () => {
            const resto = (accesso.attesaFino - Date.now()) / 1000;
            if (resto <= 0) {
                clearInterval(accesso.timerAttesa);
                accesso.timerAttesa = null;
                accesso.attesaFino = 0;
                ripristinaBottoneEntra();
                msg('msg-accesso', 'Ora puoi riprovare.', 'info');
                return;
            }
            testo(b.querySelector('.btn-testo'), 'Riprova tra ' + durata(resto));
        };
        clearInterval(accesso.timerAttesa);
        accesso.timerAttesa = setInterval(giro, 1000);
        giro();
    }

    async function entra() {
        if (accesso.inCorso || accesso.attesaFino) return;
        const campo = $('email');
        const campoPw = $('campo-password');
        const email = normalizzaEmail(campo.value);
        const password = campoPw.value;
        if (!email) { msg('msg-accesso', 'Scrivi la tua email.', 'errore'); campo.focus(); return; }
        if (!sembraEmail(email)) {
            msg('msg-accesso', 'Scrivi l\'indirizzo email completo con cui ti sei iscritto, per esempio mario.rossi@esempio.it.', 'errore');
            campo.focus();
            return;
        }
        if (!password) { msg('msg-accesso', 'Scrivi la password.', 'errore'); campoPw.focus(); return; }

        accesso.inCorso = true;
        const b = $('btn-entra');
        b.disabled = true;
        testo(b.querySelector('.btn-testo'), 'Accesso in corso…');
        msg('msg-accesso', '');
        /* L'evento del link dell'email (&e=, R4) va anche al servizio: e' su
           quello che il servizio decide "un solo dispositivo". Senza, con due
           eventi il servizio potrebbe decidere su un evento e la pagina
           mostrare l'altro. */
        const dalLink = eventoDalLink(parametro('e'));
        const r = await chiamaServizio({
            azione: 'entra', email: email, password: password,
            idEvento: ID_EVENTO_VALIDO.test(dalLink) ? dalLink : undefined
        });
        if (r.ok && r.token) {
            ricordaSessione(r.sessione);
            stato.eventoAccesso = ID_EVENTO_VALIDO.test(String(r.idEvento || '')) ? String(r.idEvento) : '';
            archivio.scrivi(CHIAVE_EMAIL, emailPulita(r.email) || email);
            // nel campo resta l'email come e' andata al servizio (riproposta dopo «Esci»)
            campo.value = email;
            stato.appenaEntrato = true;
            accesso.errori = 0;
            try {
                await fb.A.signInWithCustomToken(fb.auth, r.token);
                campoPw.value = '';
                // da qui prosegue onAuthStateChanged
            } catch (e) {
                stato.appenaEntrato = false;
                msg('msg-accesso', 'Non è stato possibile completare l\'accesso. Riprova tra qualche secondo.', 'errore');
            }
        } else {
            erroreAccesso(r);
        }
        accesso.inCorso = false;
        if (vista === 'accesso') ripristinaBottoneEntra();
    }

    function erroreAccesso(r) {
        const codice = String(r.codice || '');
        if (codice === 'attendi' || r.statoHttp === 429) { accesso.errori++; avviaAttesaAccesso(r.attesaSecondi); return; }
        if (codice === 'disattivato') {
            msg('msg-accesso', 'Il tuo accesso è stato disattivato. Scrivi all\'assistenza.', 'errore');
            return;
        }
        /* password giusta, ma di un account di un ALTRO evento rispetto al link
           (ogni evento ha i suoi partecipanti: la stessa email puo' avere un
           account per evento). Il servizio dice di quale evento sono. */
        if (codice === 'altro-evento') {
            msg('msg-accesso', r.msg && String(r.msg).length < 400 ? String(r.msg) : MSG_ALTRO_EVENTO, 'errore');
            $('campo-password').select();
            return;
        }
        // password giusta, ma la persona non e' (piu') iscritta a nessun evento
        // (per esempio dopo «Togli da questo evento» in gestione)
        if (codice === 'nessun-evento') {
            msg('msg-accesso', 'Non risulti iscritto a nessuna diretta. Scrivi all\'assistenza.', 'errore');
            return;
        }
        if (codice === 'credenziali' || r.statoHttp === 401) {
            accesso.errori++;
            let t = 'Email o password non corretti.';
            const rimasti = Number(r.rimasti);
            if (r.rimasti != null && isFinite(rimasti) && rimasti > 0 && rimasti <= 3) {
                t += rimasti === 1 ? ' Ti resta un tentativo, poi dovrai attendere qualche minuto.'
                    : ' Ti restano ' + rimasti + ' tentativi, poi dovrai attendere qualche minuto.';
            }
            // dopo due errori, i due sbagli piu' comuni (DECISIONI R5)
            if (accesso.errori >= 2) {
                t += ' Usa l\'indirizzo email con cui ti sei iscritto, lo stesso a cui è arrivata la password.'
                    + ' La password distingue maiuscole e minuscole: copiala dall\'email.';
            }
            t += ' Se il problema continua, scrivi all\'assistenza.';
            msg('msg-accesso', t, 'errore');
            $('campo-password').select();
            return;
        }
        // il servizio spiega perche' (lento, oppure molti accessi insieme dalla stessa rete)
        if (codice === 'riprova') { msg('msg-accesso', (r.msg && String(r.msg).length < 200 ? String(r.msg) : 'Il servizio è lento: riprova tra qualche secondo.'), 'errore'); return; }
        if (codice === 'rete') {
            msg('msg-accesso', 'Non riusciamo a raggiungere il servizio: controlla la connessione a internet e riprova.', 'errore');
            return;
        }
        msg('msg-accesso', 'Errore del servizio: riprova tra poco. Se il problema continua, scrivi all\'assistenza.', 'errore');
    }

    /* La risposta di «Password dimenticata?» e' SEMPRE la stessa, iscritto
       o no (non si rivela chi e' iscritto): e' il messaggio del servizio
       (email-service, 'password-dimenticata'), scritto qui uguale. Sotto,
       la frase per chi non e' ancora iscritto. */
    const RISPOSTA_DIMENTICATA = 'Se l\'indirizzo è iscritto alla diretta, tra poco ricevi un\'email con il collegamento '
        + 'per scegliere una nuova password. Controlla anche nella cartella Spam o Promozioni.';
    function esitoDimenticata(t, tipo) {
        msg('msg-dimenticata', t, tipo);
        mostra('frase-iscrizione-dimenticata', tipo === 'ok' && !!indirizzoIscrizione());
    }

    async function inviaReimpostazione() {
        const campo = $('email-dimenticata');
        const email = normalizzaEmail(campo.value);
        if (!email) { esitoDimenticata('Scrivi la tua email.', 'errore'); campo.focus(); return; }
        if (!sembraEmail(email)) {
            esitoDimenticata('Scrivi l\'indirizzo email completo con cui ti sei iscritto, per esempio mario.rossi@esempio.it.', 'errore');
            campo.focus();
            return;
        }
        const b = $('btn-invia-reset');
        if (b.disabled) return;
        b.disabled = true;
        testo(b.querySelector('.btn-testo'), 'Invio in corso…');
        esitoDimenticata('');
        // l'evento della pagina: la stessa email puo' avere un account per ogni evento, si reimposta quello di questo
        const delLink = eventoDalLink(parametro('e'));
        const r = await chiamaServizio({ azione: 'password-dimenticata', email: email, idEvento: ID_EVENTO_VALIDO.test(delLink) ? delLink : undefined });
        b.disabled = false;
        testo(b.querySelector('.btn-testo'), 'Invia il collegamento');
        if (r.ok) {
            esitoDimenticata(RISPOSTA_DIMENTICATA, 'ok');
        } else if (r.codice === 'rete') {
            esitoDimenticata('Non riusciamo a raggiungere il servizio: controlla la connessione a internet e riprova.', 'errore');
        } else {
            esitoDimenticata('In questo momento non riusciamo a inviare il collegamento: riprova tra qualche minuto.', 'errore');
        }
    }

    function preparaModuli() {
        $('form-accesso').addEventListener('submit', e => { e.preventDefault(); entra(); });
        $('email').addEventListener('input', () => {
            if (!accesso.attesaFino && $('msg-accesso').getAttribute('data-tipo') === 'errore') msg('msg-accesso', '');
        });
        $('btn-mostra-password').addEventListener('click', () => {
            const pw = $('campo-password');
            const visibile = pw.type === 'password';
            pw.type = visibile ? 'text' : 'password';
            const b = $('btn-mostra-password');
            b.setAttribute('aria-pressed', String(visibile));
            b.setAttribute('aria-label', visibile ? 'Nascondi la password' : 'Mostra la password');
        });
        $('link-dimenticata').addEventListener('click', e => { e.preventDefault(); mostraDimenticata(); });
        $('form-dimenticata').addEventListener('submit', e => { e.preventDefault(); inviaReimpostazione(); });
        $('link-torna-accesso').addEventListener('click', e => { e.preventDefault(); togliParametri(['dimenticata']); mostraAccesso(); });
    }

    /* ---------------------------------------------------------------
       CHI E' COLLEGATO
       --------------------------------------------------------------- */
    // nella testata: nome e cognome, oppure l'email se mancano
    function nomeDaMostrare(p) {
        return [p.nome, p.cognome].map(x => String(x || '').trim()).filter(Boolean).join(' ')
            || normalizzaEmail(p.emailNorm || p.email);
    }

    async function gestisciUtente(utente) {
        const gen = ++stato.generazione;
        fermaTutto();
        stato.utente = utente || null;
        stato.anteprima = false;

        if (!utente) {
            sdkCaricato(); // la vista di accesso non usa Firestore
            stato.nomePersona = '';
            stato.email = '';
            stato.sessione = '';
            stato.eventoAccesso = '';
            const motivo = stato.motivoUscita;
            stato.motivoUscita = null;
            if (motivo === 'messaggio') {
                // resta il messaggio gia' mostrato (account disattivato, altro dispositivo...)
                stato.sessioneIniziata = false;
                aggiornaTestata();
                return;
            }
            if (motivo !== 'esci' && stato.sessioneIniziata) {
                // T9: la sessione e' finita da sola (password cambiata, account disattivato...)
                stato.sessioneIniziata = false;
                mostraAccesso({ messaggio: 'La sessione è scaduta: accedi di nuovo.', tipo: 'info' });
                return;
            }
            stato.sessioneIniziata = false;
            // l'anteprima e' del gestore entrato nella gestione (la sua sessione): senza, qui non si entra come partecipante
            if (ID_EVENTO_VALIDO.test(parametro('anteprima'))) { mostraMessaggio('anteprima-negata'); return; }
            if (parametro('dimenticata') === '1') mostraDimenticata();
            else mostraAccesso();
            return;
        }

        stato.sessioneIniziata = true;
        stato.motivoUscita = null;
        mostraVista('caricamento');
        preparaFirestore().catch(() => { /* gestito sotto */ });

        // Il token si rinnova subito (se l'account e' stato disattivato o la
        // password e' cambiata, qui ce ne si accorge); senza rete si usa quello
        // che c'e': la pagina deve aprirsi anche con una connessione ballerina.
        let risultato = null;
        try {
            risultato = await utente.getIdTokenResult(!stato.appenaEntrato);
        } catch (e) {
            if (codiceDi(e) === 'auth/network-request-failed') {
                try { risultato = await utente.getIdTokenResult(false); } catch (e2) { risultato = null; }
            }
            if (!risultato) {
                if (gen !== stato.generazione) return;
                // accesso non piu' valido: T9
                stato.appenaEntrato = false;
                try { await fb.A.signOut(fb.auth); } catch (e3) { /* gia' fuori */ }
                return;
            }
        }
        stato.appenaEntrato = false;
        if (gen !== stato.generazione) return;
        const claims = (risultato && risultato.claims) || {};

        if (claims.gestore === true) { avviaGestore(utente, claims, gen); return; }
        await avviaPartecipante(utente, claims, gen);
    }

    /* Le letture iniziali: senza rete si riprova da soli ogni 5 secondi,
       con l'avviso di connessione (la pagina non resta bianca). */
    async function conRiprova(fn, gen) {
        const pulisci = () => { if (rete.erroreLettura) { rete.erroreLettura = false; aggiornaConnessione(); } };
        for (;;) {
            try {
                const r = await fn();
                pulisci();
                return r;
            } catch (e) {
                const c = codiceDi(e);
                const diRete = c === 'unavailable' || c === 'deadline-exceeded' || (!c && navigator.onLine === false);
                if (!diRete) { pulisci(); throw e; }
                rete.erroreLettura = true;
                aggiornaConnessione();
                await new Promise(r => setTimeout(r, 5000));
                if (gen !== stato.generazione) { pulisci(); throw new Error('superato'); }
            }
        }
    }

    function avviaGestore(utente, claims, gen) {
        stato.nomePersona = claims.email || utente.email || 'Gestore';
        const id = parametro('anteprima');
        if (!ID_EVENTO_VALIDO.test(id)) {
            sdkCaricato();
            mostraVista('gestore', { fuoco: true });
            return;
        }
        // anteprima: la stessa pagina dei partecipanti, senza presenze
        stato.anteprima = true;
        stato.nomePersona = 'Anteprima (gestore)';
        preparaFirestore().then(() => {
            sdkCaricato();
            if (gen !== stato.generazione) return;
            ascoltaEvento(id, true, gen);
        }, e => { if (gen === stato.generazione) sdkNonCaricato(e); });
    }

    async function avviaPartecipante(utente, claims, gen) {
        let F;
        try { F = await preparaFirestore(); } catch (e) { if (gen === stato.generazione) sdkNonCaricato(e); return; }
        sdkCaricato();
        if (gen !== stato.generazione) return;

        let profilo;
        try {
            profilo = await conRiprova(() => F.getDoc(F.doc(fb.db, 'partecipanti', utente.uid)), gen);
        } catch (e) {
            if (gen !== stato.generazione) return;
            if (codiceDi(e) === 'permission-denied') { await esciConMessaggio('accedi-di-nuovo'); return; }
            mostraMessaggio('rete');
            return;
        }
        if (gen !== stato.generazione) return;
        const p = profilo.exists() ? profilo.data() : null;
        if (!p) { await esciConMessaggio('nessun-evento'); return; }
        if (p.stato === 'disattivato') { await esciConMessaggio('disattivato'); return; }

        stato.nomePersona = nomeDaMostrare(p);
        stato.email = emailPulita(p.emailNorm || p.email);
        if (stato.email) archivio.scrivi(CHIAVE_EMAIL, stato.email);
        /* I collegamenti delle email non dicono piu' chi e' la persona (niente
           indirizzi negli URL): la domanda «Sei collegato come...» di quando
           il link portava ?u= non serve piu'. Il vecchio ?u= si toglie. */
        togliParametri(['u']);

        const eventi = eventiDelProfilo(p);
        // senza eventi: se ha annullato l'iscrizione dal sito, lo si dice cosi'
        if (!eventi.length) { mostraMessaggio(p.annullatoDalSito && Object.keys(p.annullatoDalSito).length ? 'evento-tolto' : 'nessun-evento'); return; }
        // il link porta a un evento che non e' di questo account: niente altro evento al suo posto
        const delLink = eventoDalLink(parametro('e'));
        if (ID_EVENTO_VALIDO.test(delLink) && eventi.indexOf(delLink) < 0) { await esciPerAltroEvento(); return; }

        /* T8: il profilo dice che la persona e' iscritta, il suo token no
           (i permessi sono cambiati da poco): si chiede al servizio di
           allinearli, poi si rinnova il token. */
        const nelToken = Array.isArray(claims.eventi) ? claims.eventi : [];
        const candidati = eventi.slice(0, 5);
        if (candidati.some(id => nelToken.indexOf(id) < 0)) {
            const esito = await aggiornaPermessi();
            if (gen !== stato.generazione) return;
            if (esito === 'disattivato') { await esciConMessaggio('disattivato'); return; }
            // se non riesce, si prova comunque: l'ascolto dell'evento dira' se serve rientrare
        }

        const id = await scegliEvento(F, eventi, p.idEvento, gen);
        if (gen !== stato.generazione) return;
        // il relatore dell'evento va alla sua pagina (vedi IL RELATORE, qui sotto)
        if (eRelatoreDi(p, id) && parametro('vista') !== 'diretta') { vaiAllaPaginaDelRelatore(id); return; }
        ascoltaEvento(id, false, gen);
    }

    /* IL RELATORE. Un partecipante segnato come relatore dell'evento
       (gestione, scheda Partecipanti) non resta qui: va alla pagina del
       relatore (/diretta/relatore/), con la stessa sessione, a leggere le
       domande. Lo dice il suo profilo (relatoreDi, lo scrive il servizio
       quando la regia lo segna); per chi e' stato segnato prima che il
       profilo lo dicesse, lo dice 'mie' (DOMANDE AL RELATORE). Con
       ?vista=diretta (il pulsante «Guarda la diretta» della sua pagina)
       resta qui e vede la diretta come gli altri, con la strada per tornare
       alle domande al posto del modulo. */
    function eRelatoreDi(p, id) { return !!p && Array.isArray(p.relatoreDi) && p.relatoreDi.indexOf(id) >= 0; }
    function vaiAllaPaginaDelRelatore(id) {
        mostraVista('caricamento');
        const q = ID_EVENTO_VALIDO.test(String(id || '')) ? '?e=' + encodeURIComponent(eventoNelLink(id)) : '';
        location.replace('/diretta/relatore/' + q);
    }

    // gli eventi del profilo (i profili di prima avevano solo idEvento)
    function eventiDelProfilo(p) {
        const eventi = p && Array.isArray(p.eventi) ? p.eventi.filter(x => ID_EVENTO_VALIDO.test(String(x))) : [];
        if (!eventi.length && p && ID_EVENTO_VALIDO.test(String(p.idEvento || ''))) return [p.idEvento];
        return eventi;
    }
    /* Le regole hanno rifiutato l'evento anche con i permessi rinnovati:
       perche'? Lo dice il proprio profilo (lo scrive il server): account
       disattivato, oppure l'evento non e' piu' fra i suoi (iscrizione
       annullata dal sito, tolta dal gestore: il server lo chiude subito,
       anche per il token di prima). Altrimenti, come sempre, «Accedi di
       nuovo». -> il tipo di messaggio */
    async function motivoRifiuto(id) {
        try {
            const s = await fb.F.getDoc(fb.F.doc(fb.db, 'partecipanti', fb.auth.currentUser.uid));
            const p = s.exists() ? s.data() : null;
            if (!p || p.stato === 'disattivato') return 'disattivato';
            if (eventiDelProfilo(p).indexOf(id) < 0) return 'evento-tolto';
        } catch (e) { /* profilo non leggibile: la sessione va rifatta */ }
        return 'accedi-di-nuovo';
    }

    /* Piu' eventi: in onda > il prossimo in programma > il piu' recente.
       Il link dell'email (&e=) ha la precedenza se e' uno dei suoi (R4). */
    async function scegliEvento(F, eventi, idPreferito, gen) {
        // prima il link dell'email, poi l'evento su cui il servizio ha deciso all'accesso
        const preferito = [eventoDalLink(parametro('e')), stato.eventoAccesso].filter(x => ID_EVENTO_VALIDO.test(x) && eventi.indexOf(x) >= 0)[0];
        if (preferito) return preferito;
        if (eventi.length <= 1) return eventi[0];
        const candidati = eventi.slice(0, 5);
        const letti = await Promise.all(candidati.map(id =>
            F.getDoc(F.doc(fb.db, 'eventi', id)).then(s => (s.exists() ? Object.assign({ id: id }, s.data()) : null), () => null)));
        if (gen !== stato.generazione) return eventi[0];
        const validi = letti.filter(Boolean);
        if (!validi.length) return eventi.indexOf(idPreferito) >= 0 ? idPreferito : eventi[0];
        const inOnda = validi.filter(e => e.stato === 'in_onda' || e.stato === 'pausa');
        if (inOnda.length) return inOnda[0].id;
        const adesso = Date.now();
        const prossimi = validi.filter(e => e.stato === 'programmato' && ms(e.fine) > adesso)
            .sort((a, b) => ms(a.inizio) - ms(b.inizio));
        if (prossimi.length) return prossimi[0].id;
        return validi.slice().sort((a, b) => ms(b.inizio) - ms(a.inizio))[0].id;
    }

    /* 'ok' | 'disattivato' | 'riprova' (rete o intoppo del servizio: non
       si esce, si riprova) | 'errore' (sessione da rifare) */
    async function aggiornaPermessi() {
        const u = fb.auth && fb.auth.currentUser;
        if (!u) return 'errore';
        const diRete = e => codiceDi(e) === 'auth/network-request-failed';
        let token;
        try { token = await u.getIdToken(); } catch (e) { return diRete(e) ? 'riprova' : 'errore'; }
        const r = await chiamaServizio({ azione: 'aggiorna-permessi' }, token);
        if (!r.ok) {
            if (r.codice === 'disattivato') return 'disattivato';
            if (r.codice === 'riprova' || r.codice === 'rete' || r.statoHttp === 0 || r.statoHttp >= 500) return 'riprova';
            return 'errore';
        }
        try { await u.getIdToken(true); } catch (e) { return diRete(e) ? 'riprova' : 'errore'; }
        return 'ok';
    }

    function dimenticaSessione() {
        archivio.togli(CHIAVE_SESSIONE);
        stato.sessione = '';
        stato.eventoAccesso = '';
    }

    async function esci() {
        stato.motivoUscita = 'esci';
        fermaTutto();
        dimenticaSessione();
        try { if (fb.auth) await fb.A.signOut(fb.auth); } catch (e) { /* fuori comunque */ }
        stato.utente = null;
        stato.nomePersona = '';
        mostraAccesso();
    }

    /* Anteprima del gestore: la sessione di Firebase e' la stessa della
       gestione (stessa app, stesso browser: e' cosi' che l'anteprima si apre
       senza un nuovo accesso). Un signOut qui chiuderebbe anche la regia
       aperta nell'altra scheda, magari durante la diretta: il pulsante
       invece chiude solo l'anteprima. */
    function chiudiAnteprima() {
        try { window.close(); } catch (e) { /* non chiudibile: sotto */ }
        // una scheda aperta a mano (non da «Vedi come un partecipante») il
        // browser non la lascia chiudere: si torna alla gestione
        setTimeout(() => { if (!window.closed) location.href = '/diretta/gestione/'; }, 300);
    }

    /* Il link porta a un evento (&e=) che non e' fra quelli dell'account
       aperto su questo dispositivo: e' l'account di un altro evento (ogni
       evento ha i suoi partecipanti, e la stessa email puo' avere un account
       per evento). Non si apre un altro evento al posto di quello
       dell'invito: si esce, e la pagina chiede di entrare con le credenziali
       di questa diretta. */
    const MSG_ALTRO_EVENTO = 'Su questo dispositivo eri entrato con le credenziali di un altro evento. '
        + 'Per questa diretta entra con l\'email e la password che hai ricevuto per questo evento.';
    async function esciPerAltroEvento() {
        stato.motivoUscita = 'messaggio';
        fermaTutto();
        dimenticaSessione();
        stato.nomePersona = '';
        mostraAccesso({ messaggio: MSG_ALTRO_EVENTO, tipo: 'info' });
        try { if (fb.auth && fb.auth.currentUser) await fb.A.signOut(fb.auth); else stato.motivoUscita = null; }
        catch (e) { stato.motivoUscita = null; }
    }

    async function esciConMessaggio(tipo) {
        stato.motivoUscita = 'messaggio';
        fermaTutto();
        dimenticaSessione();
        mostraMessaggio(tipo);
        try { if (fb.auth && fb.auth.currentUser) await fb.A.signOut(fb.auth); else stato.motivoUscita = null; }
        catch (e) { stato.motivoUscita = null; }
    }

    /* ---------------------------------------------------------------
       L'EVENTO: UN SOLO ASCOLTO CONTINUO
       --------------------------------------------------------------- */
    function ascoltaEvento(id, permessiGiaRinnovati, gen) {
        smettiDiAscoltare();
        stato.idEvento = id;
        const F = fb.F;
        stato.annullaAscolto = F.onSnapshot(F.doc(fb.db, 'eventi', id), { includeMetadataChanges: true }, snap => {
            if (gen !== stato.generazione) return;
            segnaCache(snap.metadata.fromCache);
            if (!snap.exists()) {
                if (!snap.metadata.fromCache) mostraMessaggio('evento-assente');
                return;
            }
            aggiornaEvento(snap.data());
        }, async err => {
            if (gen !== stato.generazione) return;
            stato.annullaAscolto = null;
            if (codiceDi(err) === 'permission-denied') {
                if (stato.anteprima) { mostraMessaggio('anteprima-negata'); return; }
                if (!permessiGiaRinnovati) {
                    // T8: un solo nuovo tentativo dopo aver riallineato i permessi
                    const esito = await aggiornaPermessi();
                    if (gen !== stato.generazione) return;
                    if (esito === 'ok') { ascoltaEvento(id, true, gen); return; }
                    if (esito === 'riprova') {
                        // rete o servizio momentaneamente giu': non si esce, si riprova tra poco
                        rete.erroreLettura = true;
                        aggiornaConnessione();
                        setTimeout(() => {
                            if (gen !== stato.generazione) return;
                            rete.erroreLettura = false;
                            ascoltaEvento(id, false, gen);
                        }, 5000);
                        return;
                    }
                    const perche = esito === 'disattivato' ? 'disattivato' : await motivoRifiuto(id);
                    if (gen !== stato.generazione) return;
                    await esciConMessaggio(perche);
                    return;
                }
                // i permessi erano gia' stati rinnovati: il profilo dice perche' no
                const motivo = await motivoRifiuto(id);
                if (gen !== stato.generazione) return;
                await esciConMessaggio(motivo);
                return;
            }
            // altro errore (raro): si riprova tra poco, con l'avviso di connessione
            rete.erroreLettura = true;
            aggiornaConnessione();
            setTimeout(() => {
                if (gen !== stato.generazione) return;
                rete.erroreLettura = false;
                ascoltaEvento(id, permessiGiaRinnovati, gen);
            }, 5000);
        });
    }

    function aggiornaEvento(d) {
        stato.evento = d;
        const titolo = String(d.titolo || 'Diretta').trim();
        document.title = titolo + ' · Diretta | Next Generation Business';
        // la modalita' del video (A: Azoto, B: flusso) vale anche fuori onda: comandi e consigli giusti
        impostaModoPagina(modoDi(d));
        aggiornaDettagli(d);
        aggiornaProgramma(d, false);
        aggiornaLinkEvento(d.paginaEvento);
        if (!stato.anteprima) avviaPresenza();

        const primaVolta = vista === 'caricamento';
        // la differita c'e' solo a diretta terminata, se la regia la mostra
        if (!conDifferita(d)) distruggiDifferita();
        if (d.stato === 'in_onda') entraInDiretta(d, primaVolta);
        else if (d.stato === 'pausa') mostraPausa(d, primaVolta);
        else if (d.stato === 'terminato') mostraFine(d, primaVolta);
        else mostraAttesa(d, primaVolta);
        aggiornaDomande(d);
        aggiornaTestata();
    }

    function aggiornaDettagli(d) {
        const data = dataLeggibile(d);
        const oi = oraLeggibile(d.oraInizio);
        const of = oraLeggibile(d.oraFine);
        let quando = data;
        if (oi && of) quando += (quando ? ' · ' : '') + 'dalle ' + oi + ' alle ' + of + ' (ora italiana)';
        else if (oi) quando += (quando ? ' · ' : '') + 'alle ' + oi + ' (ora italiana)';
        testo('attesa-quando', quando);
        mostra('attesa-quando-riga', !!quando);
        const luogo = String(d.luogo || '').trim();
        testo('attesa-luogo', luogo);
        mostra('attesa-luogo-riga', !!luogo);
        testo('fine-titolo-evento', String(d.titolo || 'l\'evento'));
        testo('differita-titolo-evento', String(d.titolo || 'l\'evento'));
    }

    function aggiornaLinkEvento(percorso) {
        const valido = typeof percorso === 'string' && PAGINA_EVENTO_VALIDA.test(percorso) && percorso.length < 120;
        ['link-pagina-evento', 'fine-link-evento', 'differita-link-evento'].forEach(id => {
            const a = $(id);
            if (valido) a.setAttribute('href', percorso);
            a.hidden = !valido;
        });
        mostra('piede-evento-sep', valido);
    }

    /* Il programma: disegnato solo se cambia (l'ascolto riceve anche eventi
       che non toccano il programma). Durante la diretta si evidenzia la voce
       in corso, ricalcolata ogni minuto. */
    function aggiornaProgramma(d, forza) {
        const voci = Array.isArray(d.programma) ? d.programma.slice(0, 40) : [];
        const adesso = adessoRoma();
        const firma = JSON.stringify([voci, d.stato, d.data, d.oraFine, adesso.data, adesso.minuti]);
        if (!forza && firma === stato.firmaProgramma) return;
        stato.firmaProgramma = firma;
        disegnaProgramma($('programma'), voci, d, adesso);
        disegnaProgramma($('programma-diretta'), voci, d, adesso);
        mostra('carta-programma', voci.length > 0);
        mostra('carta-programma-diretta', voci.length > 0);
    }
    function disegnaProgramma(el, voci, d, adesso) {
        el.textContent = '';
        const oggi = (d.stato === 'in_onda' || d.stato === 'pausa') && d.data && d.data === adesso.data;
        const fine = minutiDa(d.oraFine);
        voci.forEach((v, i) => {
            const li = document.createElement('li');
            li.className = 'voce-programma';
            const ora = document.createElement('span');
            ora.className = 'voce-ora';
            ora.textContent = String((v && v.ora) || '').slice(0, 10);
            const titolo = document.createElement('span');
            titolo.className = 'voce-titolo';
            titolo.textContent = String((v && v.titolo) || '').slice(0, 160);
            li.appendChild(ora);
            li.appendChild(titolo);
            if (oggi) {
                const da = minutiDa(v && v.ora);
                const succ = i + 1 < voci.length ? minutiDa(voci[i + 1] && voci[i + 1].ora) : fine;
                if (da != null && adesso.minuti >= da && (succ == null || adesso.minuti < succ)) {
                    li.classList.add('in-corso');
                    li.setAttribute('aria-current', 'true');
                    const e = document.createElement('span');
                    e.className = 'etichetta-in-corso';
                    e.textContent = 'In corso';
                    titolo.appendChild(e);
                }
            }
            el.appendChild(li);
        });
    }

    /* ---------- attesa ---------- */
    function mostraAttesa(d, primaVolta) {
        distruggiPlayer();
        clearInterval(stato.timerProgramma);
        stato.timerProgramma = null;
        if (vista !== 'attesa') mostraVista('attesa', { fuoco: primaVolta });
        avviaConto();
        mostraMentreAspetti();
    }
    /* MENTRE ASPETTI (vetrina.js): nella fascia del titolo lo schermo con
       la vetrina del sito (il video della home, i temi, gli approfondimenti,
       Milano, le interviste, le sedi) e sopra il conto alla rovescia
       all'inizio della diretta, lo stesso del conto grande. Gira solo con
       l'attesa aperta: mostraVista la ferma quando si cambia vista (anche
       il video). Senza vetrina.js l'attesa resta com'era. (Lo stato,
       mentreAspetti, e' con le viste: mostraVista lo usa da subito.) */
    function mostraMentreAspetti() {
        const V = window.NGBVetrina;
        if (!V || typeof V.crea !== 'function') return;
        try {
            if (!mentreAspetti.vetrina) {
                const p = (CFG && CFG.prove) || null;
                mentreAspetti.vetrina = V.crea($('schermo-attesa'), {
                    secondiVoce: p && p.vetrinaSecondi > 0 ? p.vetrinaSecondi : 0
                });
            }
            mentreAspetti.vetrina.mostra(eventoSigla());
            $('schermo-attesa').hidden = false;
            // la fascia del titolo con il quadrante: i testi a sinistra (sul telefono sopra), il quadrante dal bordo
            document.querySelector('#vista-attesa .fascia-scura').classList.add('con-quadrante');
        } catch (e) {
            console.warn('[diretta] mentre aspetti:', e);
        }
    }
    function fermaMentreAspetti() { if (mentreAspetti.vetrina) mentreAspetti.vetrina.ferma(); }
    function fermaConto() { clearInterval(stato.timerConto); stato.timerConto = null; }
    // una cifra del conto alla rovescia: se cambia, il numero nuovo scende al suo posto (diretta.css, .scatta)
    function cifra(id, v) {
        const el = $(id);
        if (!el || el.textContent === v) return;
        el.textContent = v;
        el.classList.remove('scatta');
        void el.offsetWidth;
        el.classList.add('scatta');
    }
    function avviaConto() {
        if (!stato.timerConto) stato.timerConto = setInterval(aggiornaConto, 1000);
        aggiornaConto();
    }
    function aggiornaConto() {
        const d = stato.evento;
        const inizio = d ? ms(d.inizio) : 0;
        const conto = $('conto-alla-rovescia');
        if (!inizio) {
            conto.hidden = true;
            testo('attesa-titolo', 'La diretta non è ancora iniziata');
            return;
        }
        const resto = inizio - Date.now();
        if (resto <= 0) {
            // l'ora d'inizio e' passata e la regia non e' ancora in onda: il conto resta a zero (le cifre pulsano), il titolo lo dice
            conto.hidden = false;
            conto.classList.add('imminente');
            ['conto-giorni', 'conto-ore', 'conto-minuti', 'conto-secondi'].forEach(id => cifra(id, '00'));
            if ($('attesa-titolo').textContent !== 'La diretta sta per iniziare') testo('attesa-titolo', 'La diretta sta per iniziare');
            return;
        }
        conto.hidden = false;
        conto.classList.remove('imminente');
        const s = Math.floor(resto / 1000);
        cifra('conto-giorni', due(Math.floor(s / 86400)));
        cifra('conto-ore', due(Math.floor((s % 86400) / 3600)));
        cifra('conto-minuti', due(Math.floor((s % 3600) / 60)));
        cifra('conto-secondi', due(s % 60));
        if ($('attesa-titolo').textContent !== 'La diretta inizia tra') testo('attesa-titolo', 'La diretta inizia tra');
    }

    /* ---------- pausa dell'evento (decisa dalla regia) ---------- */
    function mostraPausa(d, primaVolta) {
        distruggiPlayer();
        fermaConto();
        const ripresa = oraLeggibile(d.ripresa);
        testo('pausa-titolo', ripresa ? 'Pausa: si riprende alle ' + ripresa : 'Pausa');
        testo('pausa-testo', ripresa ? 'La diretta riprende alle ' + ripresa + ' (ora italiana).' : 'La diretta riprende a breve.');
        if (vista !== 'pausa') {
            mostraVista('pausa', { fuoco: primaVolta });
            if (!primaVolta) annuncia(ripresa ? 'Pausa: si riprende alle ' + ripresa + '.' : 'La diretta è in pausa.');
        }
    }

    /* ---------- fine ---------- */
    function mostraFine(d, primaVolta) {
        // la differita, se la regia la mostra: al posto della fine
        if (conDifferita(d)) { mostraDifferita(d, primaVolta); return; }
        distruggiDifferita();
        distruggiPlayer();
        fermaConto();
        clearInterval(stato.timerProgramma);
        stato.timerProgramma = null;
        if (vista !== 'fine') {
            const daDifferita = vista === 'differita';
            mostraVista('fine', { fuoco: primaVolta });
            if (!primaVolta) annuncia(daDifferita ? 'La differita non è più disponibile.' : 'La diretta è terminata.');
        }
    }

    /* ---------------------------------------------------------------
       LA DIFFERITA
       ---------------------------------------------------------------
       Finita la diretta, la regia puo' mettere la registrazione: il video
       su Mux, il video salvato su Castr o un video di YouTube (gestione,
       Regia, «Webinar o differita»). L'evento la porta solo a diretta terminata e in
       modalita' differita: differitaId (il player, gia' normalizzato dal
       servizio con sorgente-video.js, perDifferita; il link non e' mai
       altrove) e differita (si'/no). Con differitaId la fine diventa la
       vista 'differita'.
       MUX E CASTR: il player della piattaforma (player-azoto.js, come per
       la diretta; con l'opzione differita, che fa valere anche il player
       di Mux) con i SUOI comandi (play, pausa, barra, audio, schermo
       intero): il riquadro e' «semplice» (i nostri comandi si tolgono,
       resta il nostro «Schermo intero»), il video parte quando la persona
       preme play (il valore e' senza autoplay), niente punto ricordato (i
       tempi sono del player). Sulla vista data-piattaforma="mux" o
       "castr": il CSS mostra i testi .dif-suoi, per i comandi del video.
       Se in 15 secondi la pagina del player non arriva, «La differita sta
       arrivando» con «Ricarica il video».
       YOUTUBE: il player di YouTube (player-youtube.js) in modalita' differita, con i NOSTRI
       comandi (play e pausa, la barra del tempo, 10 secondi indietro e
       avanti, audio, volume, schermo intero e le scorciatoie da tastiera).
       Ognuno la guarda per conto suo: parte quando la persona preme
       «Guarda la differita» (o il play), si ferma e riprende, va avanti e
       indietro. Su questo dispositivo riparte dal punto in cui si era
       interrotta: localStorage, per evento e persona, con i soli secondi e
       un'impronta del video (con un video nuovo si riparte dall'inizio);
       finita, si ricomincia dall'inizio. Nessun segnale di presenza
       (nellaFinestra: fuori dalla diretta), quindi presenze, ascolti e
       stampa restano quelli della diretta. Se la regia la toglie, torna la
       fine. */
    const CHIAVE_DIFFERITA = 'ngbDirettaDifferita';   // + ':' evento ':' persona -> { u: impronta del video, s: secondi }
    const DIFFERITA_SALVA_MS = 5000;                  // ogni quanto si ricorda il punto, mentre va
    const DIFFERITA_SALTO_S = 10;                     // indietro e avanti (pulsanti e frecce)
    const differita = {
        player: null,
        url: '',
        stato: '',                // quello che dice player-youtube.js (onStato)
        semplice: false,          // YouTube non risponde ai messaggi, o il video e' di Mux o di Castr: i comandi sono i suoi
        suoi: false,              // il video e' di Mux o di Castr: player-azoto.js, con i comandi del suo player
        errore: '',               // '' | 'video' (YouTube non la mostra) | 'link'
        audio: { muto: true, volume: 100 },
        timer: null,
        trascinando: false,       // la persona tiene il dito sulla barra del tempo
        ultimoSalvataggio: 0
    };
    // le parole per i lettori di schermo (aria-describedby del riquadro): i tasti dipendono dal player
    const AIUTO_DIFFERITA = {
        youtube: 'Scorciatoie da tastiera, con il lettore selezionato: Spazio mette in pausa e riprende, frecce a sinistra e a destra 10 secondi indietro e avanti, F schermo intero, M attiva o disattiva l\'audio, frecce su e giù per il volume.',
        suoi: 'Play, pausa, audio e il punto del video si regolano con i comandi del player del video. Scorciatoia da tastiera, con il lettore selezionato: F schermo intero.'
    };
    function conDifferita(d) {
        if (!d || d.stato !== 'terminato') return false;
        const url = String(d.differitaId || '');
        if (!eDifferitaUrl(url)) return false;
        const P = piattaformaDifferita(url) === 'youtube' ? window.NGBPlayerYouTube : window.NGBPlayerAzoto;
        return !!(P && typeof P.crea === 'function');
    }
    // un'impronta del video (non il link): il punto salvato vale solo per lo stesso video
    function improntaVideo(url) {
        let h = 5381;
        for (let i = 0; i < url.length; i++) h = ((h * 33) ^ url.charCodeAt(i)) >>> 0;
        return h.toString(36);
    }
    function chiaveDifferita() {
        const uid = stato.utente && stato.utente.uid ? String(stato.utente.uid) : '';
        return CHIAVE_DIFFERITA + ':' + stato.idEvento + ':' + uid;
    }
    function puntoSalvato(url) {
        try {
            const v = JSON.parse(archivio.leggi(chiaveDifferita()) || 'null');
            const s = v && v.u === improntaVideo(url) ? Number(v.s) : 0;
            return Number.isFinite(s) && s > 0 ? s : 0;
        } catch (e) { return 0; }
    }
    // il punto in cui si e' (alla fine si dimentica: la prossima volta dall'inizio)
    function salvaPunto() {
        const p = differita.player;
        if (!p || differita.suoi || !differita.url || !stato.idEvento || !stato.utente) return;
        differita.ultimoSalvataggio = Date.now();
        if (differita.stato === 'fine') { archivio.togli(chiaveDifferita()); return; }
        // ancora da far partire: resta il punto di prima
        if (!(typeof p.inRiproduzione === 'function' && p.inRiproduzione()) && differita.stato !== 'pausa') return;
        const s = Math.floor(Number(p.tempo()) || 0);
        if (s > 0) archivio.scrivi(chiaveDifferita(), JSON.stringify({ u: improntaVideo(differita.url), s: s }));
    }

    function mostraDifferita(d, primaVolta) {
        // il player della diretta non serve piu' (senza toccare lo schermo intero della differita)
        if (modoVideo || azoto.player || video.player) { distruggiAzoto(); distruggiFlusso(); modoVideo = ''; }
        fermaConto();
        clearInterval(stato.timerProgramma);
        stato.timerProgramma = null;
        if (vista !== 'differita') {
            mostraVista('differita', { fuoco: primaVolta });
            if (!primaVolta) annuncia(piattaformaDifferita(String(d.differitaId || '')) !== 'youtube'
                ? 'La differita è disponibile: premi play nel video per vederla.'
                : 'La differita è disponibile: premi «Guarda la differita» per vederla.');
        }
        aggiornaDifferita(d);
    }
    function aggiornaDifferita(d) {
        const url = String(d.differitaId || '');
        const titolo = String(d.titolo || 'Diretta').trim();
        const piattaforma = piattaformaDifferita(url);
        const suoi = piattaforma !== 'youtube';
        // da YouTube a Mux o Castr (o il contrario): il player di prima si toglie del tutto
        // (da Castr a Mux resta lo stesso: carica() fa l'iframe nuovo)
        if (differita.player && differita.suoi !== suoi) distruggiDifferita();
        $('vista-differita').setAttribute('data-piattaforma', piattaforma);
        testo('aiuto-differita', suoi ? AIUTO_DIFFERITA.suoi : AIUTO_DIFFERITA.youtube);
        if (!differita.player) creaDifferita(suoi);
        if (!differita.player) return;
        if (url === differita.url) {
            if (typeof differita.player.aggiornaTitolo === 'function') differita.player.aggiornaTitolo(titolo);
            return;
        }
        // un video nuovo (o il primo): l'iframe si ricrea, dal punto salvato per questo video (con YouTube)
        if (differita.url) salvaPunto();
        // con Mux e Castr i comandi sono i suoi: il riquadro e' «semplice» da subito
        Object.assign(differita, { url: url, stato: '', semplice: suoi, errore: '' });
        $('riquadro-differita').setAttribute('data-semplice', suoi ? '1' : '0');
        mostraDifferitaLenta(false);
        aggiornaSchermoDifferita();
        differita.player.carica(url, { titolo: titolo });
        aggiornaComandiDifferita();
    }
    function creaDifferita(suoi) {
        if (suoi) return creaDifferitaSuoPlayer();
        const P = window.NGBPlayerYouTube;
        if (!P || typeof P.crea !== 'function') return null;
        differita.suoi = false;
        differita.audio = { muto: true, volume: 100 };
        differita.player = P.crea($('differita-player'), {
            differita: true,
            // il punto di ripresa: letto una volta, a ogni video nuovo
            posizione: () => puntoSalvato(differita.url),
            onPronto: () => { mostraDifferitaLenta(false); },
            onStato: st => {
                const prima = differita.stato;
                differita.stato = st;
                if (st === 'semplice' && !differita.semplice) {
                    differita.semplice = true;
                    $('riquadro-differita').setAttribute('data-semplice', '1');
                }
                if (st === 'video' || st === 'avvia' || st === 'fine') mostraDifferitaLenta(false);
                if (st === 'fine' && prima !== 'fine') { salvaPunto(); annuncia('La differita è finita.'); }
                if (st === 'pausa') salvaPunto();
                aggiornaComandiDifferita();
            },
            onAudio: a => { differita.audio = { muto: !!a.muto, volume: Number(a.volume) || 0 }; aggiornaComandiDifferita(); },
            onErrore: e => {
                const c = String((e && e.codice) || '');
                if (c === 'lento') { mostraDifferitaLenta(true); return; }
                differita.errore = c || 'video';
                mostraDifferitaLenta(false);
                aggiornaSchermoDifferita();
                aggiornaComandiDifferita();
            }
        });
        clearInterval(differita.timer);
        differita.timer = setInterval(battitoDifferita, 500);
        return differita.player;
    }
    /* Il video su Mux o salvato su Castr: il loro player (player-azoto.js,
       con l'opzione differita: vale anche il player di Mux) con i suoi
       comandi. Nessun battito: il tempo e la ripresa sono del player. */
    function creaDifferitaSuoPlayer() {
        const P = window.NGBPlayerAzoto;
        if (!P || typeof P.crea !== 'function') return null;
        differita.suoi = true;
        differita.player = P.crea($('differita-player'), {
            etichetta: 'Differita',
            differita: true,
            onPronto: () => { mostraDifferitaLenta(false); },
            onErrore: e => {
                const c = String((e && e.codice) || '');
                if (c === 'lento') { mostraDifferitaLenta(true); return; }
                differita.errore = c || 'video';
                mostraDifferitaLenta(false);
                aggiornaSchermoDifferita();
                aggiornaComandiDifferita();
            }
        });
        return differita.player;
    }
    function distruggiDifferita() {
        if (!differita.player && !differita.timer) return;
        salvaPunto();
        clearInterval(differita.timer);
        if (differita.player) { try { differita.player.distruggi(); } catch (e) { /* gia' distrutto */ } }
        Object.assign(differita, { player: null, url: '', stato: '', semplice: false, suoi: false, errore: '', timer: null, trascinando: false });
        const r = $('riquadro-differita');
        if (r) r.setAttribute('data-semplice', '0');
        mostraDifferitaLenta(false);
        aggiornaSchermoDifferita();
    }
    // ogni mezzo secondo: il tempo sotto il video e, ogni tanto, il punto salvato
    function battitoDifferita() {
        if (!differita.player) return;
        aggiornaTempoDifferita();
        if (Date.now() - differita.ultimoSalvataggio >= DIFFERITA_SALVA_MS) salvaPunto();
    }
    // YouTube non la mostra (privata, tolta, non incorporabile): un messaggio al posto del video
    function aggiornaSchermoDifferita() {
        const e = differita.errore;
        if (e) {
            testo('differita-schermo-titolo', 'La differita non è disponibile');
            testo('differita-schermo-testo', 'Il video non si riesce a mostrare in questo momento. Riprova più tardi ricaricando la pagina.');
        }
        mostra('differita-schermo', !!e);
    }
    function mostraDifferitaLenta(si) {
        const el = $('differita-lento');
        if (!el || el.hidden === !si) return;
        el.hidden = !si;
        testo('differita-lento-testo', '');
        if (si) setTimeout(() => { if (!el.hidden) testo('differita-lento-testo', 'La differita sta arrivando, attendi qualche secondo'); }, 60);
    }
    function ricaricaDifferita() {
        if (!differita.player || !differita.url) return;
        const conFuoco = $('differita-lento').contains(document.activeElement);
        mostraDifferitaLenta(false);
        differita.player.ricarica();
        annuncia('Ricarico il video.');
        if (conFuoco) { try { $('riquadro-differita').focus({ preventScroll: true }); } catch (e) { /* niente */ } }
    }

    // i comandi: play o pausa, audio, volume (il tempo lo aggiorna battitoDifferita)
    function aggiornaComandiDifferita() {
        const p = differita.player;
        const attivo = !!(p && differita.url && !differita.errore && !differita.semplice);
        const va = attivo && typeof p.inRiproduzione === 'function' && p.inRiproduzione();
        const play = $('btn-differita-play');
        play.setAttribute('data-stato', va ? 'riproduzione' : 'pausa');
        const etichetta = va ? 'Metti in pausa'
            : differita.stato === 'fine' ? 'Guarda dall\'inizio'
                : differita.stato === 'pausa' ? 'Riprendi' : 'Guarda la differita';
        play.setAttribute('aria-label', etichetta);
        play.setAttribute('title', etichetta);
        play.disabled = !attivo || differita.stato === 'caricamento' || differita.stato === '';
        const a = differita.audio;
        const muto = $('btn-differita-muto');
        muto.setAttribute('data-muto', a.muto ? '1' : '0');
        muto.setAttribute('aria-pressed', a.muto ? 'true' : 'false');
        muto.setAttribute('aria-label', a.muto ? 'Audio disattivato: premi per attivarlo' : 'Audio attivo: premi per disattivarlo');
        muto.disabled = !attivo;
        const vol = $('differita-volume');
        const valore = a.muto ? 0 : a.volume;
        if (document.activeElement !== vol) vol.value = String(valore);
        vol.setAttribute('aria-valuetext', a.muto ? 'Audio disattivato' : 'Volume ' + valore + ' per cento');
        vol.disabled = !attivo;
        aggiornaTempoDifferita();
    }
    function aggiornaTempoDifferita() {
        const p = differita.player;
        const attivo = !!(p && differita.url && !differita.errore && !differita.semplice);
        const durata = attivo ? Math.floor(Number(p.durata()) || 0) : 0;
        const r = $('differita-posizione');
        const conBarra = attivo && durata > 0;
        r.disabled = !conBarra;
        $('btn-differita-indietro').disabled = !conBarra;
        $('btn-differita-avanti').disabled = !conBarra;
        if (!conBarra) {
            if ($('differita-durata').textContent !== '--:--') testo('differita-durata', '--:--');
            return;
        }
        if (r.max !== String(durata)) r.max = String(durata);
        if (differita.trascinando) return;
        const t = Math.min(durata, Math.max(0, Math.floor(Number(p.tempo()) || 0)));
        if (r.value !== String(t)) r.value = String(t);
        etichetteTempo(t, durata);
    }
    function etichetteTempo(t, durata) {
        const scritto = durataDvr(t);
        if ($('differita-tempo').textContent !== scritto) testo('differita-tempo', scritto);
        const totale = durataDvr(durata);
        if ($('differita-durata').textContent !== totale) testo('differita-durata', totale);
        const parlato = durataParlata(t) + ' su ' + durataParlata(durata);
        const r = $('differita-posizione');
        if (r.getAttribute('aria-valuetext') !== parlato) r.setAttribute('aria-valuetext', parlato);
    }
    // play e pausa: nel gestore del clic (il browser concede l'audio solo cosi')
    function alternaDifferita() {
        const p = differita.player;
        if (!p || differita.errore || differita.semplice) return;
        if (p.inRiproduzione()) p.pausa(); else p.riproduci();
        aggiornaComandiDifferita();
    }
    function saltaDifferita(secondi) {
        const p = differita.player;
        if (!p || differita.errore || differita.semplice || !(p.durata() > 0)) return;
        p.vaiA((Number(p.tempo()) || 0) + secondi);
        aggiornaComandiDifferita();
    }
    function alternaMutoDifferita() {
        const p = differita.player;
        if (!p || differita.errore || differita.semplice) return;
        if (differita.audio.muto) p.attivaAudio(); else p.muto();
    }
    function volumeDifferita(passo) {
        const p = differita.player;
        if (!p || differita.errore || differita.semplice) return;
        const v = Math.max(0, Math.min(100, (differita.audio.muto ? 0 : differita.audio.volume) + passo));
        if (v === 0) { p.muto(); return; }
        if (differita.audio.muto) p.attivaAudio();
        p.volume(v);
    }
    function preparaDifferita() {
        $('btn-differita-play').addEventListener('click', alternaDifferita);
        $('btn-differita-indietro').addEventListener('click', () => saltaDifferita(-DIFFERITA_SALTO_S));
        $('btn-differita-avanti').addEventListener('click', () => saltaDifferita(DIFFERITA_SALTO_S));
        $('btn-differita-muto').addEventListener('click', alternaMutoDifferita);
        $('btn-differita-intero').addEventListener('click', alternaSchermoIntero);
        $('btn-differita-ricarica').addEventListener('click', ricaricaDifferita);
        // la barra del tempo: le scritte seguono il dito, il salto avviene al rilascio (o a ogni tasto)
        const r = $('differita-posizione');
        r.addEventListener('input', e => {
            differita.trascinando = true;
            const durata = Number(e.target.max) || 0;
            etichetteTempo(Number(e.target.value) || 0, durata);
        });
        r.addEventListener('change', e => {
            differita.trascinando = false;
            if (differita.player && !differita.semplice && !differita.errore) differita.player.vaiA(Number(e.target.value) || 0);
            aggiornaComandiDifferita();
        });
        ['pointerup', 'pointercancel', 'blur'].forEach(n => r.addEventListener(n, () => { setTimeout(() => { differita.trascinando = false; }, 0); }));
        $('differita-volume').addEventListener('input', e => {
            const p = differita.player;
            if (!p || differita.errore || differita.semplice) return;
            const v = Number(e.target.value) || 0;
            if (v === 0) { p.muto(); return; }
            if (differita.audio.muto) p.attivaAudio();
            p.volume(v);
        });
        $('area-differita').addEventListener('click', fuocoAlRiquadro);
        // la pagina si chiude o va in secondo piano: il punto si ricorda
        window.addEventListener('pagehide', salvaPunto);
        document.addEventListener('visibilitychange', () => { if (document.hidden) salvaPunto(); });
    }

    /* ---------- diretta ---------- */
    function entraInDiretta(d, primaVolta) {
        fermaConto();
        if (vista !== 'diretta') {
            mostraVista('diretta', { fuoco: primaVolta });
            if (!primaVolta) annuncia('La diretta è cominciata.');
            aggiornaComandi();
        }
        if (!stato.timerProgramma) {
            stato.timerProgramma = setInterval(() => { if (stato.evento) aggiornaProgramma(stato.evento, false); }, 30000);
        }
        aggiornaVideo(d);
    }

    /* ---------------------------------------------------------------
       IL VIDEO: DUE MODALITA'
       ---------------------------------------------------------------
       La regia sceglie per ogni evento come arriva il video
       (eventi.tipoPlayer):
         A) 'azoto'  il player della web TV Azoto dentro un iframe
                     (player-azoto.js, window.NGBPlayerAzoto). E' la
                     modalita' predefinita. Play, volume, qualita' (e
                     l'eventuale logo) sono di Azoto; di nostro, sotto il
                     video, solo «Schermo intero» e la nota fissa per chi
                     ha problemi. Sopra e sotto il riquadro solo la nostra
                     grafica (titolo, «IN DIRETTA», nome, «Esci»).
         B) 'flusso' il flusso diretto (.m3u8) nel NOSTRO player
                     (player-webtv.js, window.NGBPlayer), con i nostri
                     comandi, il ricollegamento, la riserva e i link
                     firmati: tutto come prima (IL VIDEO E I NOSTRI
                     COMANDI, qui sotto).
       Il passaggio da una all'altra (anche in piena diretta) e il cambio
       d'indirizzo arrivano dall'unico ascolto dell'evento, come ogni
       altra cosa: il player dell'altra modalita' si toglie del tutto
       (timer, link firmati, iframe) e si crea quello nuovo, senza
       ricaricare la pagina. Lo schermo intero resta: il riquadro e' lo
       stesso, e cambia solo il suo aspetto. Sulla pagina la modalita' e'
       la classe html.modo-azoto / html.modo-flusso: il CSS mostra i
       comandi e i consigli giusti (anche nell'attesa, prima della
       diretta), e le scorciatoie da tastiera la seguono.
       Gli eventi di prima (senza tipoPlayer): 'azoto' se il link in onda
       e' un indirizzo di Azoto, altrimenti 'flusso'.

       MODALITA' A, IN PRATICA. L'iframe esiste SOLO in onda: attesa,
       pausa e fine sono le nostre schermate, e uscendo di onda l'iframe
       si distrugge (nessuno vede la schermata vuota della web TV). In
       onda senza indirizzo: «Il video sta per arrivare»; con un
       indirizzo che non e' di Azoto: «Video non disponibile». Niente sta
       mai SOPRA l'iframe: bloccherebbe i comandi di Azoto, gli unici. Se
       in 15 secondi la pagina di Azoto non arriva, SOTTO il riquadro
       compare «La diretta sta arrivando, attendi qualche secondo» con
       «Ricarica il video» (ricrea solo l'iframe); sparisce appena la
       pagina arriva. Niente ricollegamento automatico: la pagina di
       Azoto riprova da sola in caso d'errore, e mille iframe ricaricati
       nello stesso momento peserebbero su Azoto proprio quando fatica.
       Un nuovo indirizzo dalla regia ricrea l'iframe; lo stesso
       indirizzo (un aggiornamento dell'evento che non lo tocca) no.
       --------------------------------------------------------------- */
    let modoVideo = '';           // il player nella vista della diretta: 'azoto' | 'flusso' | '' (nessuno)
    const azoto = {
        player: null,
        url: '',                  // l'indirizzo in uso (eventi.videoId, in onda)
        titolo: '',
        errore: '',               // '' | 'link' (indirizzo non di Azoto) | 'player' (player-azoto.js non caricato) | 'video' (YouTube non lo mostra)
        /* Con il video di YouTube il player e' player-youtube.js: la
           registrazione che sembra una diretta (vedi LA REGISTRAZIONE CHE
           SEMBRA UNA DIRETTA, qui sotto). */
        youtube: false,           // il player in uso e' quello di YouTube
        /* Con il player di Castr (una diretta vera, con i suoi comandi) a
           «Vai in onda» c'e' prima la sigla, e l'iframe si crea quando la
           sigla finisce (vedi LA SIGLA D'APERTURA). */
        castr: false,             // l'indirizzo in uso e' il player di Castr
        castrPronto: false,       // l'iframe di Castr ha caricato la sua pagina (load)
        semplice: false,          // YouTube non risponde ai messaggi: i comandi sono i suoi (niente nostri)
        ytStato: '',              // quello che dice player-youtube.js (onStato): 'video' = si vede
        audio: { muto: true, volume: 100 }
    };
    const TESTO_LENTO = 'La diretta sta arrivando, attendi qualche secondo';
    // la descrizione del riquadro per i lettori di schermo (aria-describedby), secondo la modalita'
    const AIUTO_TASTI = {
        flusso: 'Scorciatoie da tastiera, con il lettore selezionato: Spazio mette in pausa e riprende, F schermo intero, M attiva o disattiva l\'audio, frecce su e giù per il volume.',
        azoto: 'Scorciatoia da tastiera, con il lettore selezionato: F schermo intero. Play, audio e qualità si regolano con i comandi del player della diretta.',
        youtube: 'Scorciatoie da tastiera, con il lettore selezionato: F schermo intero, M attiva o disattiva l\'audio, frecce su e giù per il volume.'
    };

    /* L'indirizzo e' di un player di Azoto? La regola e' una sola, in
       sorgente-video.js (eAzoto: un indirizzo https, porta normale, solo
       gli host di HOST_AZOTO), la stessa del servizio e di player-azoto.js. */
    function eAzoto(url) {
        const V = window.NGBSorgenteVideo;
        if (typeof url !== 'string' || !url || !V || typeof V.eAzoto !== 'function') return false;
        try { return V.eAzoto(url) === true; } catch (e) { return false; }
    }
    // l'indirizzo e' il player di YouTube? (la regola e' quella di sorgente-video.js)
    function eYouTubeUrl(url) {
        const V = window.NGBSorgenteVideo;
        if (typeof url !== 'string' || !url || !V || typeof V.eYouTube !== 'function') return false;
        try { return V.eYouTube(url) === true; } catch (e) { return false; }
    }
    // l'indirizzo e' il player di Castr? (la regola e' quella di sorgente-video.js)
    function eCastrUrl(url) {
        const V = window.NGBSorgenteVideo;
        if (typeof url !== 'string' || !url || !V || typeof V.eCastr !== 'function') return false;
        try { return V.eCastr(url) === true; } catch (e) { return false; }
    }
    // l'indirizzo e' il player di Mux? (solo per la differita; la regola e' quella di sorgente-video.js)
    function eMuxUrl(url) {
        const V = window.NGBSorgenteVideo;
        if (typeof url !== 'string' || !url || !V || typeof V.eMux !== 'function') return false;
        try { return V.eMux(url) === true; } catch (e) { return false; }
    }
    // la differita con quale player: 'mux' e 'castr' (il loro, con i suoi comandi) o 'youtube' (i nostri comandi)
    function piattaformaDifferita(url) {
        if (eMuxUrl(url)) return 'mux';
        if (eCastrUrl(url)) return 'castr';
        return 'youtube';
    }
    // l'indirizzo e' il video di una differita, di Mux, di Castr o di YouTube? (sorgente-video.js, eDifferita)
    function eDifferitaUrl(url) {
        const V = window.NGBSorgenteVideo;
        if (typeof url !== 'string' || !url || !V) return false;
        if (typeof V.eDifferita !== 'function') return eYouTubeUrl(url);
        try { return V.eDifferita(url) === true; } catch (e) { return false; }
    }
    // il player di YouTube con i NOSTRI comandi (non quello "semplice")
    function youtubeAttivo() {
        return modoVideo === 'azoto' && azoto.youtube && !!azoto.player && !azoto.semplice;
    }
    // il player di Castr (i suoi comandi; prima del video la sigla)
    function castrAttivo() {
        return modoVideo === 'azoto' && azoto.castr && !azoto.youtube && !!azoto.player;
    }
    // un player con la sigla d'apertura: YouTube o Castr
    function siglaPossibile() { return youtubeAttivo() || castrAttivo(); }

    /* ---------------------------------------------------------------
       LA REGISTRAZIONE CHE SEMBRA UNA DIRETTA
       ---------------------------------------------------------------
       Con il video di YouTube tutti vedono lo stesso punto, quello in cui
       "si e'" adesso: lo dice l'evento (onda, scritto dal servizio a ogni
       «In onda» e «Pausa» della regia, e inizioVideo, da dove parte la
       registrazione; vedi email-service/lib/diretta-dati.js, ondaDopo):
           inizioVideo + onda.secondi + (adesso - onda.da)
       Un evento in onda da prima che esistesse onda conta da
       statoAggiornato. player-youtube.js lo chiede con posizione() e ci
       torna da solo se resta indietro; quando cambia (la regia riprende,
       cambia il punto di partenza) la pagina gli dice sincronizza(). */
    let ondaEvento = null;        // { secondi, da (ms o null), inizio }
    function aggiornaOnda(d) {
        const o = d && d.onda && typeof d.onda === 'object' ? d.onda : null;
        const da = o ? ms(o.da) : (d && d.stato === 'in_onda' ? ms(d.statoAggiornato) : null);
        const nuova = {
            secondi: o ? Math.max(0, Number(o.secondi) || 0) : 0,
            da: Number.isFinite(da) && da > 0 ? da : null,
            inizio: Math.max(0, Number(d && d.inizioVideo) || 0)
        };
        const cambiata = !ondaEvento || ondaEvento.secondi !== nuova.secondi || ondaEvento.da !== nuova.da || ondaEvento.inizio !== nuova.inizio;
        ondaEvento = nuova;
        if (cambiata && youtubeAttivo() && typeof azoto.player.sincronizza === 'function') azoto.player.sincronizza();
        if (cambiata && siglaPossibile()) avviaSigla();
    }
    // i secondi passati in onda (le pause non contano), con l'ora del sito
    function secondiInOnda() {
        const o = ondaEvento;
        if (!o) return null;
        return o.secondi + (o.da ? Math.max(0, (Date.now() + scartoOrologio - o.da) / 1000) : 0);
    }
    /* Il punto della registrazione: dopo la sigla d'apertura (sigla.js), che
       dura durataSigla() secondi dall'inizio della diretta. */
    function posizioneRegistrazione() {
        const o = ondaEvento;
        if (!o) return null;
        return o.inizio + Math.max(0, secondiInOnda() - durataSigla());
    }

    /* ---------------------------------------------------------------
       LA SIGLA D'APERTURA (sigla.js)
       ---------------------------------------------------------------
       Con il video di YouTube, a «Vai in onda» nel riquadro del video
       partono le immagini Revilaw sul webinar e poi il conto alla rovescia;
       intanto il video di YouTube si carica sotto, fermo al punto di
       partenza (inSigla() -> opzione inAttesa del player). Finito il conto
       il video parte e la sigla resta finche' non si vede (al massimo
       SIGLA_ATTESA_VIDEO_MS). Chi entra dopo la sigla va diretto al video.
       Con il player di Castr (dal 27 novembre 2026) la stessa sigla, ma
       sotto non c'e' niente: la diretta di Castr va avanti da sola e si
       sentirebbe, quindi l'iframe si crea quando la sigla finisce
       (iframeVisibile) e la sigla resta finche' la sua pagina non arriva
       (castrPronto). La regia preme «Vai in onda» tanti secondi prima della
       partenza della diretta su Castr quanti ne dura la sigla (la Regia lo
       dice). */
    const SIGLA_ATTESA_VIDEO_MS = 8000;
    const sigla = { vista: null, timer: null, finitaDa: 0 };
    function eventoSigla() { return Object.assign({ id: stato.idEvento }, stato.evento || {}); }
    function durataSigla() {
        const S = window.NGBSigla;
        const ev = stato.evento;
        if (!S || typeof S.durata !== 'function' || !ev) return 0;
        const v = String(ev.videoId || '');
        if (!(ev.videoYouTube === true || eYouTubeUrl(v) || eCastrUrl(v))) return 0;
        try { return Math.max(0, Number(S.durata(eventoSigla())) || 0); } catch (e) { return 0; }
    }
    /* L'iframe del player incorporato (Castr): nascosto (tolto) sotto la
       sigla, visibile fuori dalla sigla. Con YouTube o senza player non fa
       niente; nascosto solo con Castr. */
    function iframeVisibile(si) {
        if (modoVideo !== 'azoto' || !azoto.player || azoto.youtube || typeof azoto.player.mostra !== 'function') return;
        if (!si && !azoto.castr) return;
        if (!si) azoto.castrPronto = false;
        azoto.player.mostra(si);
    }
    function inSigla() {
        const t = secondiInOnda();
        return t != null && t < durataSigla();
    }
    function siglaVisibile() { return !!(sigla.vista && sigla.vista.visibile()); }
    function avviaSigla() {
        if (sigla.timer) return;
        sigla.timer = setInterval(aggiornaSigla, 250);
        aggiornaSigla();
    }
    function fermaSigla() {
        clearInterval(sigla.timer);
        sigla.timer = null;
        sigla.finitaDa = 0;
        if (sigla.vista) sigla.vista.nascondi();
    }
    function aggiornaSigla() {
        const S = window.NGBSigla;
        const durata = durataSigla();
        const t = secondiInOnda();
        if (!S || !siglaPossibile() || vista !== 'diretta' || !durata || t == null) { fermaSigla(); iframeVisibile(true); return; }
        if (t < durata) {
            if (!sigla.vista) sigla.vista = S.crea($('area-video'));
            const primaVolta = !siglaVisibile();
            sigla.finitaDa = 0;
            sigla.vista.mostra(eventoSigla(), t);
            // Castr: sotto la sigla nessun iframe
            if (castrAttivo()) iframeVisibile(false);
            if (primaVolta) aggiornaComandi();
            return;
        }
        // la diretta e' oltre la sigla: chi arriva adesso va diretto al video
        if (!siglaVisibile()) { fermaSigla(); iframeVisibile(true); return; }
        if (!sigla.finitaDa) {
            sigla.finitaDa = Date.now();
            sigla.vista.fine();
            // il video esce dall'attesa e parte dal punto di partenza
            if (azoto.player && typeof azoto.player.sincronizza === 'function') azoto.player.sincronizza();
            // Castr: adesso l'iframe
            iframeVisibile(true);
        }
        const visto = azoto.youtube
            ? azoto.ytStato === 'video' || azoto.ytStato === 'avvia' || azoto.ytStato === 'bloccato' || azoto.ytStato === 'fine'
            : azoto.castrPronto;
        if (visto || Date.now() - sigla.finitaDa > SIGLA_ATTESA_VIDEO_MS) {
            fermaSigla();
            aggiornaComandi();
        }
    }
    /* L'ORA DEL SITO. onda.da e' scritto con l'orologio del servizio: un
       dispositivo con l'ora avanti o indietro di qualche minuto vedrebbe un
       altro punto della registrazione (e la fine prima, o dopo, degli
       altri). L'ora giusta la dice l'intestazione Date di una richiesta al
       sito (stessa origine, senza cache, al secondo; con Age se arriva da
       una copia): scartoOrologio = ora del sito - ora del dispositivo. Si
       legge con il video di YouTube, al piu' ogni 10 minuti; sotto i 2
       secondi di differenza non si tocca niente. Se non si riesce, resta
       l'ora del dispositivo. */
    let scartoOrologio = 0;
    let orologioLetto = 0;
    // config.js, accanto a questo file (si legge solo l'intestazione)
    const INDIRIZZO_ORA = new URL('config.js', (document.currentScript && document.currentScript.src) || location.href).pathname;
    async function leggiOraDelSito() {
        if (orologioLetto && Date.now() - orologioLetto < 10 * 60 * 1000) return;
        orologioLetto = Date.now();
        try {
            const t0 = Date.now();
            const r = await fetch(INDIRIZZO_ORA + '?ora=' + t0, { method: 'HEAD', cache: 'no-store', credentials: 'same-origin' });
            const t1 = Date.now();
            const data = Date.parse(r.headers.get('date') || '');
            if (!r.ok || !Number.isFinite(data) || t1 - t0 > 5000) return;
            const eta = Math.max(0, Number(r.headers.get('age')) || 0);
            const scarto = data + eta * 1000 + 500 - (t0 + t1) / 2;
            const nuovo = Math.abs(scarto) >= 2000 ? Math.round(scarto) : 0;
            if (nuovo === scartoOrologio) return;
            scartoOrologio = nuovo;
            if (youtubeAttivo() && typeof azoto.player.sincronizza === 'function') azoto.player.sincronizza();
        } catch (e) { /* resta l'ora del dispositivo */ }
    }

    function modoDi(d) {
        const t = d ? d.tipoPlayer : '';
        if (t === 'azoto' || t === 'flusso') return t;
        return d && eAzoto(String(d.videoId || '')) ? 'azoto' : 'flusso';
    }
    function impostaModoPagina(m) {
        const h = document.documentElement;
        h.classList.toggle('modo-azoto', m === 'azoto');
        h.classList.toggle('modo-flusso', m !== 'azoto');
        /* il video di YouTube con i nostri comandi (diretta.css: quali comandi e
           consigli si vedono). Fuori onda il link non c'e': lo dice
           videoYouTube dell'evento (un si' o un no, mai il link). */
        const ev = stato.evento || {};
        const ytEvento = ev.videoYouTube === true || eYouTubeUrl(String(ev.videoId || ''));
        const yt = m === 'azoto' && !azoto.semplice && (azoto.player ? azoto.youtube : ytEvento);
        h.classList.toggle('modo-youtube', yt);
        const aiuto = (yt ? AIUTO_TASTI.youtube : AIUTO_TASTI[m]) || AIUTO_TASTI.flusso;
        if ($('aiuto-scorciatoie').textContent !== aiuto) testo('aiuto-scorciatoie', aiuto);
    }

    // ogni aggiornamento dell'evento in onda: la modalita', poi il suo player
    function aggiornaVideo(d) {
        const m = modoDi(d);
        if (m !== modoVideo) {
            const cambio = !!modoVideo;
            if (modoVideo === 'azoto') distruggiAzoto();
            else if (modoVideo === 'flusso') distruggiFlusso();
            modoVideo = m;
            // sul telefono lo schermo intero con Azoto e' del suo player: il nostro si chiude (con YouTube resta il nostro)
            const conYouTube = eYouTubeUrl(String((d && d.videoId) || ''));
            if (TELEFONO && m === 'azoto' && !conYouTube && (intero.finto || elementoSchermoIntero())) esciSchermoIntero();
            if (cambio) {
                annuncia(m === 'azoto' && !conYouTube ? 'Il video è cambiato: audio e pausa ora si regolano con i comandi del player.'
                    : 'Il video è cambiato: l\'audio ora si regola con i pulsanti sotto il video.');
            }
        }
        if (m === 'azoto') aggiornaAzoto(d);
        else aggiornaSorgenti(d);
    }

    /* ---------- modalita' A: il player di Azoto ---------- */
    function aggiornaAzoto(d) {
        const url = String(d.videoId || '');
        const titolo = String(d.titolo || 'Diretta').trim();
        aggiornaOnda(d);
        // un video di YouTube vuole il suo player (e viceversa): quello dell'altro tipo si toglie
        const yt = eYouTubeUrl(url);
        if (azoto.player && url && yt !== azoto.youtube) {
            try { azoto.player.distruggi(); } catch (e) { /* gia' distrutto */ }
            Object.assign(azoto, { player: null, url: '', errore: '', semplice: false, ytStato: '' });
        }
        if (!url) {
            // in onda, ma la regia non ha ancora messo l'indirizzo: «Il video sta per arrivare», niente iframe
            if (azoto.player) { try { azoto.player.distruggi(); } catch (e) { /* gia' distrutto */ } }
            Object.assign(azoto, { player: null, url: '', errore: '' });
            mostraLento(false);
            aggiornaSchermo();
            return;
        }
        if (!azoto.player && !creaAzoto(yt)) { aggiornaSchermo(); return; }
        azoto.castr = !yt && eCastrUrl(url);
        impostaModoPagina('azoto');
        if (url === azoto.url) {
            // lo stesso indirizzo: niente ricarica (magari e' cambiato solo il titolo)
            if (titolo !== azoto.titolo) {
                azoto.titolo = titolo;
                if (typeof azoto.player.aggiornaTitolo === 'function') azoto.player.aggiornaTitolo(titolo);
            }
            aggiornaSchermo();
            return;
        }
        // un indirizzo nuovo (o il primo): l'iframe si ricrea da zero
        Object.assign(azoto, { url: url, titolo: titolo, errore: '', castrPronto: false });
        mostraLento(false);
        // Castr durante la sigla: l'indirizzo resta pronto, l'iframe arriva alla fine della sigla
        if (azoto.castr && inSigla()) iframeVisibile(false);
        else iframeVisibile(true);
        azoto.player.carica(url, { titolo: titolo });
        if (azoto.castr) avviaSigla();
        aggiornaSchermo();
    }
    function creaAzoto(conYouTube) {
        const P = conYouTube ? window.NGBPlayerYouTube : window.NGBPlayerAzoto;
        if (!P || typeof P.crea !== 'function') {
            azoto.errore = 'player';
            return null;
        }
        azoto.errore = '';
        azoto.youtube = !!conYouTube;
        azoto.semplice = false;
        azoto.ytStato = '';
        azoto.audio = { muto: true, volume: 100 };
        if (conYouTube) {
            leggiOraDelSito();
            azoto.player = P.crea($('video-player'), {
                posizione: posizioneRegistrazione,
                // la sigla d'apertura: il video si carica e resta fermo al punto di partenza
                inAttesa: inSigla,
                onPronto: () => { mostraLento(false); aggiornaSchermo(); },
                onStato: st => {
                    azoto.ytStato = st;
                    // YouTube non risponde ai messaggi: restano i suoi comandi, come con Azoto
                    if (st === 'semplice' && !azoto.semplice) { azoto.semplice = true; impostaModoPagina('azoto'); }
                    if (st === 'video') mostraLento(false);
                    aggiornaComandi();
                },
                onAudio: a => { azoto.audio = { muto: !!a.muto, volume: Number(a.volume) || 0 }; aggiornaComandi(); },
                onErrore: e => {
                    const c = String((e && e.codice) || '');
                    if (c === 'lento') { mostraLento(true); return; }
                    azoto.errore = c || 'link';
                    mostraLento(false);
                    aggiornaSchermo();
                }
            });
            avviaSigla();
            return azoto.player;
        }
        azoto.player = P.crea($('video-player'), {
            // la pagina di Azoto (o di Castr) e' arrivata: via l'avviso dei 15 secondi
            onPronto: () => {
                azoto.castrPronto = true;
                mostraLento(false);
                aggiornaSchermo();
            },
            onErrore: e => {
                const c = String((e && e.codice) || '');
                if (c === 'lento') { mostraLento(true); return; }
                // 'link': l'indirizzo non e' di Azoto (il player non ha creato l'iframe)
                azoto.errore = c || 'link';
                mostraLento(false);
                aggiornaSchermo();
            }
        });
        return azoto.player;
    }
    function distruggiAzoto() {
        fermaSigla();
        if (azoto.player) { try { azoto.player.distruggi(); } catch (e) { /* gia' distrutto */ } }
        Object.assign(azoto, { player: null, url: '', titolo: '', errore: '', youtube: false, castr: false, castrPronto: false, semplice: false, ytStato: '' });
        /* senza player la modalita' la dice l'evento (videoYouTube): nell'attesa,
           nella pausa e alla fine restano i comandi e i consigli di YouTube */
        if (stato.evento) impostaModoPagina(modoDi(stato.evento));
        else document.documentElement.classList.remove('modo-youtube');
        mostraLento(false);
    }
    /* «La diretta sta arrivando, attendi qualche secondo», SOTTO il
       riquadro. E' una regione "status": il testo entra un attimo DOPO
       che l'avviso e' comparso, cosi' i lettori di schermo lo leggono (un
       riquadro che compare gia' pieno molti non lo annunciano). */
    function mostraLento(si) {
        const el = $('avviso-lento');
        if (!el || el.hidden === !si) return;
        el.hidden = !si;
        testo('avviso-lento-testo', '');
        if (si) setTimeout(() => { if (!el.hidden) testo('avviso-lento-testo', TESTO_LENTO); }, 60);
    }
    // «Ricarica il video»: solo l'iframe, non la pagina
    function ricaricaVideoAzoto() {
        if (!azoto.player || !azoto.url) return;
        const conFuoco = $('avviso-lento').contains(document.activeElement);
        mostraLento(false);
        azoto.player.ricarica();
        annuncia('Ricarico il video.');
        // il pulsante sparisce sotto le dita: il fuoco va sul riquadro, non si perde
        if (conFuoco) { try { $('riquadro-video').focus({ preventScroll: true }); } catch (e) { /* niente */ } }
    }

    /* ---------------------------------------------------------------
       IL VIDEO E I NOSTRI COMANDI (modalita' B, il flusso diretto)
       ---------------------------------------------------------------
       In modalita' B il video arriva dal flusso diretto della web TV e
       lo riproduce player-webtv.js (window.NGBPlayer): il flusso HLS (o
       DASH) nel NOSTRO <video>, con i nostri comandi sotto. (La
       modalita' A, il player di Azoto, e' qui sopra: IL VIDEO: DUE
       MODALITA'.)

       I LINK. L'evento (l'unico ascolto su Firestore) porta, solo mentre
       si e' in onda: videoId (il link principale), videoRiserva (quello
       di riserva, facoltativo), sorgente (quale dei due vuole la regia
       per tutti) e videoFirmato (la web TV vuole link firmati a tempo).
       Un campo che manca vale: nessuna riserva, il principale, nessuna
       firma.

       RICOLLEGAMENTO. Se il player da' un errore (la web TV non risponde,
       il segnale e' fermo, la diretta non va avanti, il video non si
       presenta) o la diretta "finisce" mentre la regia la tiene in onda,
       al posto del video compare «Stiamo ricollegando la diretta…» e la
       pagina riprova DA SOLA, senza ricaricarsi, con attese crescenti e
       casuali (1-3 s, 2-6, 4-12, 8-24, poi sempre 15-45 s): mille persone
       non riprovano mai nello stesso secondo. Ogni tentativo riparte dal
       punto live. Il ricollegamento finisce quando il video riparte E la
       diretta va avanti (il bordo live cresce: finestra().avanza del
       player): una playlist "ferma" (l'encoder spento, la rete di
       distribuzione che serve ancora gli ultimi secondi) si fa rigiocare
       ma non e' una ripresa. Un guasto e' "nuovo" (il conto per la
       riserva riparte) solo dopo 60 s di video buono; le attese tornano
       brevi dopo 120 s.

       RISERVA. Un timer a parte: 20 secondi (piu' 0-4 a caso: mille
       persone non passano tutte nello stesso istante) dopo l'inizio del
       guasto, se c'e' l'altro link (la riserva, o il principale se si
       era sulla riserva) si passa all'altro, anche con un tentativo in
       corso (carica() interrompe il precedente). Il tempo in cui manca
       la rete di QUESTO dispositivo (navigator.onLine falso, o Firestore
       scollegato anche lui) non conta, e allora non si passa: l'altro
       link non aiuterebbe, e ci si resterebbe a rete tornata. La regia
       comanda: quando cambia la sua scelta, la riconferma, o cambia il
       link che si era lasciato per il guasto, il passaggio automatico si
       annulla e vale la sua. Cambiare l'ALTRO link (per esempio solo la
       riserva, mentre tutti guardano il principale) non ricarica niente.

       LINK FIRMATI. Con videoFirmato il link vero si chiede al servizio
       (azione 'link-video', con il token della persona e la sessione del
       dispositivo; nell'anteprima del gestore 'link-firmato' della
       gestione) dopo un'attesa casuale fra 0 e 2 secondi. Uno per link
       (principale e riserva), riusati finche' valgono: con tutti e due
       giu' i passaggi avanti e indietro non chiedono ogni volta un link
       nuovo (il servizio ne concede 60 l'ora a persona); se uno fallisce
       tre volte di fila se ne chiede uno nuovo. La scadenza si calcola
       sull'orologio del dispositivo (validoSecondi del servizio: un
       orologio avanti o indietro non cambia niente) e il link in uso si
       rinnova all'80% della validita': il player cambia solo la firma
       delle richieste che seguono (aggiornaFirma), senza ricaricare il
       video (restano pausa, posizione e qualita'). Un no del servizio per
       la persona (account disattivato, dispositivo sostituito, non piu'
       iscritta) da' il suo messaggio, come nel resto della pagina.
       --------------------------------------------------------------- */
    const video = {
        player: null,
        id: '',                   // il link dato al player (firmato, se serve)
        link: { principale: '', riserva: '' },   // i link dall'evento
        regia: '',                // la scelta della regia vista per ultima (eventi.sorgente)
        aggiornato: 0,            // eventi.videoAggiornato visto per ultimo
        auto: '',                 // il passaggio automatico all'altro link ('' = nessuno)
        firmato: false,           // eventi.videoFirmato
        sorgente: '',             // il link in uso: 'principale' | 'riserva'
        base: '',                 // il valore del link in uso (quello dell'evento)
        nonRiproducibili: {},     // i link che questo browser non sa riprodurre
        attesaLink: false,        // si aspetta il link firmato dal servizio
        giroCarica: 0,            // ogni avviaSorgente() invalida l'attesa del link firmato di quello prima
        stato: 'non-avviato',
        errore: null,
        pronto: false,            // il player ha detto onPronto dall'ultimo carica()
        muto: true,
        volume: 100,
        fermo: false,             // in onda ma il dispositivo non l'ha avviato (T3)
        pausaNostra: false,       // la pausa l'ha chiesta la persona con i nostri comandi
        audioTentato: 0,          // quando si e' provato ad attivare l'audio
        pausaDelBrowser: false,   // il browser ha fermato il video appena gli si e' chiesto l'audio
        tempo: null,              // l'ultima finestra dal player (onTempo)
        eraDiretta: '',           // il link (base) su cui si e' visto un flusso in diretta
        qualita: 'Automatica',    // l'etichetta scelta dalla persona
        qualitaApplicata: true,   // la scelta e' gia' passata al player dopo l'ultimo carica()
        firmaQualita: '',
        okDa: 0,                  // da quando il video va DAVVERO (la diretta va avanti): un guasto e' nuovo?
        timerFermo: null,
        timerSuggerimento: null
    };
    // timer: il prossimo tentativo; timerRiserva: il passaggio all'altro link
    const ricollega = { attivo: false, tentativi: 0, guastoDa: 0, timer: null, timerRiserva: null };
    const ATTESE_RICOLLEGAMENTO = [[1000, 3000], [2000, 6000], [4000, 12000], [8000, 24000], [15000, 45000]];
    const GUASTO_PRIMA_DELLA_RISERVA_MS = 20000;
    const SPARPAGLIO_RISERVA_MS = 4000;
    // quanto video buono (con la diretta che va avanti) fa di un guasto un guasto "nuovo"
    const RIPRESA_BUONA_MS = 60000;       // il conto per la riserva riparte
    const RIPRESA_PIENA_MS = 120000;      // le attese fra i tentativi tornano brevi
    /* I link firmati, uno per link: quello del principale e quello della
       riserva (base: il link dell'evento da cui viene; scade: sull'orologio
       di questo dispositivo; giro: cresce a ogni richiesta e a ogni cambio
       del link, e una risposta arrivata dopo non si tiene). fermoFino: il
       servizio ha chiesto di aspettare (troppe richieste: vale per tutti e
       due, e' la persona che ha finito le sue 60 l'ora). */
    function nuovaFirma() { return { base: '', url: '', scade: 0, preso: 0, fallimenti: 0, giro: 0, timer: null }; }
    const firme = { principale: nuovaFirma(), riserva: nuovaFirma() };
    const servizioLink = { fermoFino: 0 };
    // oltre questo ritardo dal punto live si e' "indietro": compare «Torna in diretta»
    const SOGLIA_RITARDO = 10;
    const PASSO_DVR = 5;
    const dvr = { trascinando: false };

    const SCHERMATE = {
        arrivo: {
            titolo: 'Il video sta per arrivare',
            testo: 'La diretta è cominciata: il video comparirà qui tra pochi istanti, senza bisogno di ricaricare la pagina.'
        },
        ricollegamento: {
            titolo: 'Stiamo ricollegando la diretta…',
            testo: 'Il segnale si è interrotto. Riproviamo da soli e riprendiamo dal momento attuale: resta su questa pagina, non serve ricaricarla.'
        },
        errore: {
            titolo: 'Video non disponibile',
            testo: 'Questo browser non riesce a riprodurre la diretta: prova con Chrome, Safari, Edge o Firefox aggiornati. Se il problema continua, scrivi all\'assistenza.'
        },
        avvia: {
            titolo: 'La diretta è pronta',
            testo: 'Il dispositivo non ha avviato il video da solo (succede, per esempio, con il risparmio energetico).'
        }
    };
    /* La schermata 'errore' per un link che non e' un flusso (il player
       dice 'link': un valore che il servizio non salverebbe, per esempio
       rimasto da prima): il browser non c'entra, e cambiare browser non
       servirebbe. Il prossimo link della regia arriva da solo. */
    const ERRORE_LINK = {
        titolo: 'Video non disponibile',
        testo: 'Il collegamento al video della diretta non è valido. Resta su questa pagina: appena la regia lo corregge, il video compare qui da solo, senza ricaricare.'
    };
    // il video di YouTube che YouTube non mostra (privato, tolto, non incorporabile): lo sistema la regia
    const ERRORE_VIDEO = {
        titolo: 'Video non disponibile',
        testo: 'Il video della diretta non si può vedere in questo momento. Resta su questa pagina: appena la regia lo sistema, compare qui da solo, senza ricaricare.'
    };

    function creaPlayer() {
        if (!window.NGBPlayer || typeof window.NGBPlayer.crea !== 'function') {
            video.errore = { codice: 'player' };
            return null;
        }
        video.stato = 'non-avviato';
        video.muto = true;
        video.player = window.NGBPlayer.crea($('video-player'), {
            /* Il conto dei 3 secondi di "fermo" parte da qui (e da onStato
               'non-avviato' dopo onPronto), MAI dalla richiesta del video:
               finche' il player nasce (libreria da scaricare, telefono
               lento) non e' fermo, sta arrivando, e "Avvia la diretta" non
               deve comparire. */
            onPronto: () => {
                video.pronto = true;
                video.fermo = false;
                // le qualita' del flusso si conoscono adesso
                preparaQualita(true);
                controllaFermo();
                aggiornaSchermo();
            },
            onStato: s => {
                video.stato = s;
                /* La web TV ha chiuso la diretta e il suo link ora da' la
                   registrazione (ripartirebbe dall'inizio dell'evento): finche'
                   la regia tiene in onda si resta su «Stiamo ricollegando» e si
                   riprova, fino a quando il flusso torna in diretta. */
                if (s === 'riproduzione' && ricollega.attivo && !video.attesaLink && video.eraDiretta && video.eraDiretta === video.base && !flussoInDiretta()) {
                    video.player.pausa();
                    guasto();
                    return;
                }
                if (s === 'riproduzione') controllaRipresa();
                if (s === 'riproduzione' || s === 'buffering') {
                    video.fermo = false;
                    video.pausaNostra = false;
                    if (s === 'riproduzione' && !video.muto) nascondiSuggerimento();
                }
                /* Safari (iPhone, iPad) ferma il video quando gli si chiede
                   l'audio senza un tocco DENTRO il video. Se la pausa arriva
                   subito dopo "Attiva l'audio" e non l'ha chiesta la persona,
                   il video resta visibile (niente nostra schermata di pausa):
                   deve poterlo toccare, come dice il suggerimento. */
                video.pausaDelBrowser = s === 'pausa' && !video.pausaNostra && Date.now() - video.audioTentato < 3000;
                if (video.pausaDelBrowser) mostraSuggerimento('Tocca il video per attivare l\'audio.');
                // la web TV ha chiuso il flusso della diretta mentre la regia la tiene in onda: si ricollega
                // (una registrazione arrivata alla fine invece resta li')
                if (s === 'fine' && !video.attesaLink && stato.evento && stato.evento.stato === 'in_onda' && video.eraDiretta === video.base) guasto();
                // il video aspetta un tocco: dopo onPronto, o subito se il browser ha rifiutato l'avvio (T3)
                if (s === 'non-avviato' && (video.pronto || avvioBloccato())) controllaFermo();
                aggiornaSchermo();
            },
            /* Mentre si aspetta il link firmato, il player ha ancora il flusso
               di prima (un tentativo fallito, o il link che si sta lasciando):
               i suoi errori non contano, sta per arrivare quello nuovo. */
            onErrore: err => { if (!video.attesaLink) erroreVideo(err || { codice: 'errore' }); },
            onVolume: v => {
                video.muto = !!v.muto;
                video.volume = Number(v.volume) || 0;
                aggiornaComandi();
            },
            onTempo: t => {
                video.tempo = t || null;
                if (t && t.diretta) video.eraDiretta = video.base;
                // la diretta si vede andare avanti adesso: e' ripresa (o, la prima volta, va bene da qui)
                if ((ricollega.attivo || !video.okDa) && video.stato === 'riproduzione') controllaRipresa();
                aggiornaDiretta();
            },
            onQualita: () => preparaQualita(false)
        });
        preparaQualita(true);
        return video.player;
    }

    function flussoInDiretta() {
        try { return !!(video.player && video.player.finestra().diretta); } catch (e) { return false; }
    }

    /* ---------- quale link, e da dove ---------- */
    function sorgenteInUso() {
        let s = video.auto || video.regia || 'principale';
        if (!video.link[s]) s = s === 'riserva' ? 'principale' : 'riserva';
        return video.link[s] ? s : 'principale';
    }
    function altroLink() {
        const a = video.sorgente === 'riserva' ? 'principale' : 'riserva';
        return video.link[a] && !video.nonRiproducibili[a] ? a : '';
    }

    /* Ogni aggiornamento dell'evento in onda passa di qui: il cambio di
       link della regia (o della scelta principale/riserva) arriva cosi' a
       chi e' gia' collegato, senza ricaricare la pagina.
       Si ricarica il video SOLO se cambia quello che si sta guardando: il
       link in uso, la scelta (principale/riserva) o i link firmati.
       Cambiare l'altro link (di solito la riserva) non tocca nessuno: con
       mille persone collegate, ricaricare tutti vorrebbe dire perdere la
       posizione nella finestra e la qualita', e con i link firmati mille
       richieste al servizio. Di un link cambiato si dimenticano solo le
       sue cose (link firmato, "non riproducibile"). */
    function aggiornaSorgenti(d) {
        const nuovi = { principale: String(d.videoId || ''), riserva: String(d.videoRiserva || '') };
        const firmato = d.videoFirmato === true;
        const regia = d.sorgente === 'riserva' ? 'riserva' : 'principale';
        const aggiornato = ms(d.videoAggiornato);
        const cambiati = ['principale', 'riserva'].filter(x => nuovi[x] !== video.link[x]);
        const firmaCambiata = firmato !== video.firmato;
        /* La regia "parla" quando cambia la sua scelta, o quando la
           riconferma: evento-sorgente rinnova videoAggiornato anche con la
           stessa scelta, ed e' il modo di riportare tutti sul link scelto.
           videoAggiornato cambia pero' anche con un link nuovo: quello non
           e' una riconferma (lo decide il link cambiato, qui sotto). */
        const regiaHaDetto = regia !== video.regia || (aggiornato !== video.aggiornato && !cambiati.length && !firmaCambiata);
        video.link = nuovi;
        video.firmato = firmato;
        video.regia = regia;
        video.aggiornato = aggiornato;
        if (firmaCambiata) {
            // i link firmati si accendono o si spengono: si riparte da capo con tutti e due
            dimenticaFirme();
            video.nonRiproducibili = {};
            video.auto = '';
        }
        cambiati.forEach(x => {
            dimenticaFirma(x);
            delete video.nonRiproducibili[x];
            // cambia il link che si era lasciato per un guasto: forse la regia l'ha sistemato, si torna alla sua scelta
            if (video.auto && video.auto !== x) video.auto = '';
        });
        // la regia comanda: il passaggio automatico all'altro link si annulla
        if (regiaHaDetto) video.auto = '';
        const s = sorgenteInUso();
        const base = video.link[s] || '';
        if (!firmaCambiata && s === video.sorgente && base === video.base && (video.player || !base)) {
            // il video che si guarda resta quello: niente ricarica. Una riserva arrivata adesso vale per il guasto in corso
            if (ricollega.guastoDa && ricollega.attivo) programmaRiserva();
            aggiornaSchermo();
            return;
        }
        // un link nuovo, o l'altro link: si riparte puliti
        azzeraRicollegamento();
        video.qualita = 'Automatica';
        avviaSorgente(s, false);
    }

    /* Carica nel player il link `s` ('principale' | 'riserva'). riprova:
       e' un tentativo del ricollegamento (il link firmato si riusa). */
    function avviaSorgente(s, riprova) {
        video.sorgente = s;
        video.base = video.link[s] || '';
        video.fermo = false;
        video.pronto = false;
        clearTimeout(video.timerFermo);
        if (!riprova) video.errore = null;
        const giro = ++video.giroCarica;
        video.attesaLink = false;
        if (!video.base) {
            // in onda, ma la regia non ha ancora messo il link: «Il video sta per arrivare»
            video.id = '';
            if (video.player) video.player.pausa();
            aggiornaSchermo();
            return;
        }
        if (!video.player) creaPlayer();
        if (!video.player) { aggiornaSchermo(); return; }
        if (!video.firmato) { caricaNelPlayer(video.base); return; }
        const base = video.base;
        video.attesaLink = true;
        aggiornaSchermo();
        linkFirmato(s, base, riprova).then(url => {
            if (giro !== video.giroCarica || vista !== 'diretta' || video.sorgente !== s || video.base !== base) return;
            video.attesaLink = false;
            if (url) caricaNelPlayer(url);
            else guasto();
        });
    }
    function caricaNelPlayer(url) {
        video.id = url;
        video.pronto = false;
        // la finestra del link di prima non vale piu': «IN DIRETTA» e la barra aspettano il player
        video.tempo = null;
        video.qualitaApplicata = video.qualita === 'Automatica';
        // un link firmato: il player aggiunge la firma anche alle richieste dei segmenti
        video.player.carica(url, { firmato: video.firmato });
        // e nemmeno le sue qualita': il selettore aspetta quelle del link nuovo (onPronto)
        preparaQualita(true);
        aggiornaSchermo();
    }

    /* ---------- errori e ricollegamento ---------- */
    function erroreVideo(err) {
        video.errore = err;
        const c = String(err.codice || '');
        /* Il browser non sa riprodurre questo link (o non e' un flusso):
           riprovarlo non serve. Si passa subito all'altro, se c'e';
           altrimenti resta il messaggio (e il prossimo link della regia
           arriva da solo). */
        if (c === 'browser' || c === 'link') {
            video.nonRiproducibili[video.sorgente] = true;
            const altro = altroLink();
            if (altro) {
                video.auto = altro;
                azzeraRicollegamento();
                avviaSorgente(altro, false);
                return;
            }
            azzeraRicollegamento();
            aggiornaSchermo();
            return;
        }
        guasto();
    }

    function guasto() {
        if (!video.player || !video.base || vista !== 'diretta') return;
        const adesso = Date.now();
        /* Il video andava bene (con la diretta che andava avanti) da un po':
           e' un guasto nuovo. Da 60 s il conto per la riserva riparte, da
           120 s anche le attese tornano brevi. Meno di cosi' e' lo stesso
           guasto che continua (una diretta che va e viene): il conto non
           riparte, e la riserva arriva lo stesso. Una playlist ferma che
           rigioca gli ultimi secondi non arriva mai a okDa (vedi
           controllaRipresa). */
        if (video.okDa) {
            if (adesso - video.okDa >= RIPRESA_BUONA_MS) ricollega.guastoDa = 0;
            if (adesso - video.okDa >= RIPRESA_PIENA_MS) ricollega.tentativi = 0;
            video.okDa = 0;
        }
        // senza rete su questo dispositivo il tempo non conta per la riserva
        if (!ricollega.guastoDa || reteDelDispositivoGiu()) ricollega.guastoDa = adesso;
        if (!ricollega.attivo) {
            ricollega.attivo = true;
            nascondiSuggerimento();
        }
        programmaRicollegamento(0);
        programmaRiserva();
        aggiornaSchermo();
    }
    // il prossimo tentativo sullo stesso link, con le attese crescenti e casuali
    function programmaRicollegamento(minimoMs) {
        if (ricollega.timer) return;
        const passo = ATTESE_RICOLLEGAMENTO[Math.min(ricollega.tentativi, ATTESE_RICOLLEGAMENTO.length - 1)];
        ricollega.tentativi++;
        const attesa = passo[0] + casuale(passo[1] - passo[0]);
        ricollega.timer = setTimeout(ritenta, Math.max(minimoMs || 0, attesa));
    }
    /* Il passaggio all'altro link: un timer a parte, fra 20 e 24 secondi
       dopo l'inizio del guasto (i 4 secondi a caso: mille persone non
       passano tutte nello stesso istante), qualunque cosa stia facendo il
       tentativo in corso (uno che non risponde finirebbe solo con 'lento',
       15 s dopo). Se l'inizio del guasto e' gia' lontano (una diretta che
       va e viene), fra 0 e 2 secondi. */
    function programmaRiserva() {
        if (ricollega.timerRiserva || !ricollega.guastoDa || !altroLink()) return;
        const tra = ricollega.guastoDa + GUASTO_PRIMA_DELLA_RISERVA_MS + casuale(SPARPAGLIO_RISERVA_MS) - Date.now();
        ricollega.timerRiserva = setTimeout(passaAllAltroLink, Math.max(casuale(2000), tra));
    }
    function passaAllAltroLink() {
        ricollega.timerRiserva = null;
        if (!video.player || !video.base || vista !== 'diretta' || !ricollega.attivo) return;
        const altro = altroLink();
        if (!altro) return;
        /* La rete che manca e' quella di questo dispositivo (wifi caduto,
           telefono senza campo): l'altro link non servirebbe, e ci si
           resterebbe anche a rete tornata. Il conto riparte da adesso. */
        if (reteDelDispositivoGiu()) {
            ricollega.guastoDa = Date.now();
            programmaRiserva();
            return;
        }
        // l'altro link e' il prossimo tentativo (carica() interrompe quello in corso)
        clearTimeout(ricollega.timer);
        ricollega.timer = null;
        video.auto = altro;
        // l'altro link ha i suoi 20 secondi: se va giu' anche lui, si torna indietro
        ricollega.guastoDa = Date.now();
        // dopo un guasto si torna alla qualita' automatica: e' quella che si adatta alla rete
        video.qualita = 'Automatica';
        annuncia(altro === 'riserva' ? 'Passiamo al collegamento di riserva.' : 'Torniamo al collegamento principale.');
        avviaSorgente(altro, true);
        programmaRiserva();
        aggiornaSchermo();
    }
    function ritenta() {
        ricollega.timer = null;
        if (!video.player || !video.base || vista !== 'diretta' || !ricollega.attivo) return;
        // un tentativo senza la rete del dispositivo non conta per la riserva
        if (reteDelDispositivoGiu()) ricollega.guastoDa = Date.now();
        // senza rete del tutto (lo dice il sistema) non si prova nemmeno: si aspetta 'online', o il giro dopo
        if (navigator.onLine === false) { programmaRicollegamento(0); return; }
        // dopo un guasto si torna alla qualita' automatica: e' quella che si adatta alla rete
        video.qualita = 'Automatica';
        avviaSorgente(video.sorgente, true);
    }
    /* La rete di QUESTO dispositivo e' giu'? Il sistema lo sa
       (navigator.onLine falso: wifi o dati spenti), oppure non risponde
       nemmeno Firestore (i server di Google, che non cadono con la web
       TV: se manca anche lui, e' la rete di chi guarda, per esempio un
       wifi collegato ma senza internet). */
    function reteDelDispositivoGiu() {
        return navigator.onLine === false || rete.daCache;
    }
    // la rete del dispositivo e' tornata: il tempo senza rete non conta, e si riprova subito (a caso entro 3 s)
    function reteTornata() {
        if (ricollega.guastoDa) ricollega.guastoDa = Date.now();
        if (!ricollega.attivo || vista !== 'diretta') return;
        /* il prossimo tentativo subito, con un'attesa casuale breve (mille
           persone tornano in rete insieme quando torna il wifi della sala) */
        clearTimeout(ricollega.timer);
        ricollega.timer = setTimeout(ritenta, casuale(3000));
        clearTimeout(ricollega.timerRiserva);
        ricollega.timerRiserva = null;
        programmaRiserva();
    }
    /* Il video va di nuovo: e' davvero ripreso? Solo se riproduce E la
       diretta va avanti (il bordo live cresce: finestra().avanza del
       player; una registrazione, o un player che non lo sa dire, vale
       come si'). Una playlist ferma rigioca gli ultimi secondi e poi si
       ferma: non e' una ripresa. Niente «La diretta è ripresa.» a ogni
       giro, la schermata del ricollegamento resta (il player, nascosto,
       non si sente) e il conto per la riserva continua. */
    function controllaRipresa() {
        if (!video.player || video.attesaLink || video.stato !== 'riproduzione' || !direttaVaAvanti()) return;
        video.errore = null;
        if (!video.okDa) video.okDa = Date.now();
        if (ricollega.attivo) {
            fineRicollegamento();
            annuncia('La diretta è ripresa.');
            aggiornaSchermo();
        }
    }
    function direttaVaAvanti() {
        try {
            const f = video.player.finestra();
            return !f || !f.diretta || f.avanza !== false;
        } catch (e) { return true; }
    }
    function fineRicollegamento() {
        ricollega.attivo = false;
        clearTimeout(ricollega.timer);
        ricollega.timer = null;
        clearTimeout(ricollega.timerRiserva);
        ricollega.timerRiserva = null;
    }
    function azzeraRicollegamento() {
        fineRicollegamento();
        ricollega.tentativi = 0;
        ricollega.guastoDa = 0;
        video.okDa = 0;
    }

    /* ---------- i link firmati ---------- */
    function aspettaMs(n) { return new Promise(r => setTimeout(r, n)); }
    // il link `s` e' cambiato (o i link firmati si accendono/spengono): il suo link firmato non vale piu'
    function dimenticaFirma(s) {
        const f = firme[s];
        if (!f) return;
        clearTimeout(f.timer);
        Object.assign(f, nuovaFirma(), { giro: f.giro + 1 });
    }
    function dimenticaFirme() { dimenticaFirma('principale'); dimenticaFirma('riserva'); }
    // il servizio: 'link-video' per chi partecipa, 'link-firmato' della gestione nell'anteprima del gestore
    async function chiediLink(s) {
        const u = fb.auth && fb.auth.currentUser;
        if (!u || !stato.idEvento) return { ok: false, codice: 'non-autenticato', statoHttp: 401 };
        const dati = { azione: stato.anteprima ? 'link-firmato' : 'link-video', idEvento: stato.idEvento, sorgente: s };
        // la sessione del dispositivo: con "un solo dispositivo" il servizio non da' il video a quello sostituito
        if (!stato.anteprima) dati.sessione = sessioneDispositivo();
        const funzione = stato.anteprima ? 'diretta-gestione' : 'diretta-accesso';
        let r = null;
        for (let tentativo = 0; tentativo < 2; tentativo++) {
            let token;
            try { token = await u.getIdToken(tentativo > 0); } catch (e) { return { ok: false, codice: 'rete', statoHttp: 0 }; }
            r = await chiamaServizio(dati, token, funzione);
            // un 401 si riprova una volta con un token nuovo (appena rinnovato dal servizio, o scaduto)
            if (r.statoHttp !== 401) break;
        }
        return r;
    }
    /* La firma puo' allungare il link oltre i 1000 caratteri di un link
       incollato: se ne accettano 4000 (il player ne legge il tipo dal solo
       percorso). */
    function linkValido(r) { return !!(r && r.ok && typeof r.url === 'string' && /^https:\/\//i.test(r.url) && r.url.length < 4000); }
    /* La scadenza di un link firmato sull'orologio di QUESTO dispositivo.
       Il servizio dice quanti secondi vale (validoSecondi); `scade` e'
       invece dell'orologio del server, e un computer con l'ora avanti di
       un'ora, con link da un'ora, lo vedrebbe gia' scaduto: rinnovo ogni
       30 s, il tetto del servizio finito in mezz'ora, poi minuti senza
       video. Senza validoSecondi (un servizio di prima) `scade` vale solo
       se con il nostro orologio ha senso (fra 5 minuti e 25 ore); se no la
       scadenza e' sconosciuta, e il link si usa finche' funziona. */
    function scadenzaDi(r) {
        const v = Number(r.validoSecondi);
        if (isFinite(v) && v > 0) return Date.now() + v * 1000;
        const s = Number(r.scade) || 0;
        const resto = s - Date.now();
        return resto > 5 * 60000 && resto < 25 * 3600000 ? s : 0;
    }
    /* Il servizio ha detto di no per la PERSONA (non per la rete): si dice
       come nel resto della pagina, invece di ricollegare all'infinito. */
    async function linkNegato(r) {
        if (!r || stato.anteprima) return false;
        const c = String(r.codice || '');
        if (c === 'disattivato') { await esciConMessaggio('disattivato'); return true; }
        if (c === 'altro-dispositivo') { await esciConMessaggio('altro-dispositivo'); return true; }
        if (c === 'non-iscritto' || c === 'non-partecipante') { await esciConMessaggio('accedi-di-nuovo'); return true; }
        return false;
    }
    function ricordaAttesa(r) {
        if (r && (r.codice === 'attendi' || r.statoHttp === 429)) {
            servizioLink.fermoFino = Date.now() + Math.min(3600, Math.max(30, Number(r.attesaSecondi) || 300)) * 1000;
        }
    }
    /* Il link firmato per `s`: quello che si ha, se vale ancora (per
       almeno un minuto) e non ha gia' fallito tre volte; altrimenti uno
       nuovo dal servizio. '' se non c'e' modo di averlo adesso. */
    async function linkFirmato(s, base, riprova) {
        const f = firme[s];
        const adesso = Date.now();
        const valido = !!f.url && f.base === base && (!f.scade || f.scade - adesso > 60000);
        if (valido && riprova) f.fallimenti++;
        if (valido && f.fallimenti < 3) {
            // si torna su un link lasciato prima: il suo rinnovo riparte
            if (!f.timer) programmaRinnovo(s);
            return f.url;
        }
        // il servizio ha chiesto di aspettare (troppe richieste): intanto si usa quello che c'e'
        if (adesso < servizioLink.fermoFino) return valido ? f.url : '';
        // una risposta arrivata dopo una richiesta piu' nuova (o dopo un cambio del link) non si tiene
        const giro = ++f.giro;
        // mai mille richieste nello stesso istante
        await aspettaMs(casuale(2000));
        const r = await chiediLink(s);
        if (linkValido(r)) {
            if (giro === f.giro) {
                clearTimeout(f.timer);
                Object.assign(f, { base: base, url: r.url, scade: scadenzaDi(r), preso: Date.now(), fallimenti: 0, timer: null });
                programmaRinnovo(s);
            }
            return r.url;
        }
        if (await linkNegato(r)) return '';
        ricordaAttesa(r);
        return valido && f.base === base && f.url ? f.url : '';
    }
    // il rinnovo all'80% della validita' (mai prima di 30 secondi)
    function programmaRinnovo(s) {
        const f = firme[s];
        clearTimeout(f.timer);
        f.timer = null;
        if (!f.scade || !f.url) return;
        const durata = Math.max(0, f.scade - f.preso);
        f.timer = setTimeout(() => rinnovaFirma(s), Math.max(30000, f.preso + durata * 0.8 - Date.now()));
    }
    /* Si rinnova solo il link in uso (l'altro, se servira', si rinnova
       quando lo si riprende: linkFirmato). Il video NON si ricarica: il
       player cambia la firma delle richieste che seguono (aggiornaFirma),
       e restano pausa, posizione nella finestra e qualita'. */
    async function rinnovaFirma(s) {
        const f = firme[s];
        f.timer = null;
        const base = f.base;
        if (!video.firmato || vista !== 'diretta' || !video.player || !f.url || s !== video.sorgente || base !== video.base) return;
        if (Date.now() < servizioLink.fermoFino) {
            if (f.scade - Date.now() > 60000) f.timer = setTimeout(() => rinnovaFirma(s), Math.max(30000, servizioLink.fermoFino - Date.now() + casuale(30000)));
            return;
        }
        const giro = ++f.giro;
        await aspettaMs(casuale(2000));
        const r = await chiediLink(s);
        if (giro !== f.giro || vista !== 'diretta' || f.base !== base) return;
        if (linkValido(r)) {
            Object.assign(f, { url: r.url, scade: scadenzaDi(r), preso: Date.now(), fallimenti: 0 });
            programmaRinnovo(s);
            if (s === video.sorgente && base === video.base && video.id && !video.attesaLink) {
                video.id = r.url;
                const p = video.player;
                // (un player senza aggiornaFirma: si ricarica, ma non in mezzo a un ricollegamento)
                if (p && typeof p.aggiornaFirma === 'function') p.aggiornaFirma(r.url);
                else if (p && !ricollega.attivo) caricaNelPlayer(r.url);
            }
            return;
        }
        if (await linkNegato(r)) return;
        ricordaAttesa(r);
        // non riuscito: si riprova tra un minuto circa, finche' il link vale
        if (f.scade - Date.now() > 60000) f.timer = setTimeout(() => rinnovaFirma(s), 45000 + casuale(30000));
    }

    /* Via tutti e due i player (fuori onda, cambio di persona, uscita):
       il nostro (B) e l'iframe di Azoto (A); e lo schermo intero. */
    function distruggiPlayer() {
        distruggiAzoto();
        distruggiFlusso();
        modoVideo = '';
        esciSchermoIntero();
    }
    // il player della modalita' B e tutto il suo stato (timer, ricollegamento, link firmati)
    function distruggiFlusso() {
        clearTimeout(video.timerFermo);
        clearTimeout(video.timerSuggerimento);
        azzeraRicollegamento();
        dimenticaFirme();
        // un link firmato ancora in arrivo non trova piu' niente da caricare
        video.giroCarica++;
        if (video.player) { try { video.player.distruggi(); } catch (e) { /* gia' distrutto */ } }
        Object.assign(video, {
            player: null, id: '', link: { principale: '', riserva: '' }, regia: '', aggiornato: 0, auto: '',
            firmato: false, sorgente: '', base: '', nonRiproducibili: {}, attesaLink: false,
            stato: 'non-avviato', errore: null, pronto: false, fermo: false, muto: true,
            pausaNostra: false, pausaDelBrowser: false, audioTentato: 0, tempo: null, eraDiretta: '',
            qualita: 'Automatica', qualitaApplicata: true, firmaQualita: ''
        });
        dvr.trascinando = false;
        nascondiSuggerimento();
        preparaQualita(true);
    }

    /* T3: in onda ma il player resta fermo (iPhone in risparmio energetico,
       autoplay bloccato): dopo 3 secondi, al posto del video, un grande
       "Avvia la diretta". Anche se i metadati non arrivano (su iPhone,
       senza play(), possono non arrivare mai): il player dice che il
       browser ha rifiutato l'avvio (avvioBloccato), e intanto non da'
       'lento' (niente ricollegamento per un video che aspetta un tocco). */
    function avvioBloccato() {
        const p = video.player;
        try { return !!(p && typeof p.avvioBloccato === 'function' && p.avvioBloccato()); } catch (e) { return false; }
    }
    function controllaFermo() {
        clearTimeout(video.timerFermo);
        video.timerFermo = setTimeout(() => {
            if (video.player && video.id && (video.pronto || avvioBloccato()) && video.player.stato() === 'non-avviato') {
                video.fermo = true;
                // il video c'e' e aspetta solo un tocco: niente piu' «Stiamo ricollegando»
                if (ricollega.attivo) fineRicollegamento();
                aggiornaSchermo();
            }
        }, 3000);
    }

    function schermataAttuale() {
        /* modalita' A: la nostra schermata solo senza iframe (nessun
           indirizzo ancora, o uno che non e' di Azoto); l'iframe, quando
           c'e', non ha mai niente davanti */
        if (modoVideo === 'azoto') {
            if (azoto.errore) return 'errore';
            return azoto.url ? 'video' : 'arrivo';
        }
        if (!video.base || (video.attesaLink && !video.id && !ricollega.attivo)) return 'arrivo';
        if (ricollega.attivo) return 'ricollegamento';
        if (video.errore && ['browser', 'link', 'player'].indexOf(String(video.errore.codice)) >= 0) return 'errore';
        if (video.stato === 'pausa' && !video.pausaDelBrowser) return 'pausa';
        if (video.fermo) return 'avvia';
        return 'video';
    }

    /* Una cosa sola alla volta nel riquadro: il video OPPURE una nostra
       schermata, mai una sopra l'altro. */
    function aggiornaSchermo() {
        const s = schermataAttuale();
        $('area-video').setAttribute('data-schermata', s);
        mostra('schermo-pausa', s === 'pausa');
        const sv = $('schermo-video');
        const codiceErrore = modoVideo === 'azoto' ? azoto.errore : String((video.errore && video.errore.codice) || '');
        const t = s === 'errore' && codiceErrore === 'link' ? ERRORE_LINK : (s === 'errore' && codiceErrore === 'video' ? ERRORE_VIDEO : SCHERMATE[s]);
        if (t) {
            if ($('schermo-video-titolo').textContent !== t.titolo) testo('schermo-video-titolo', t.titolo);
            if ($('schermo-video-testo').textContent !== t.testo) testo('schermo-video-testo', t.testo);
            sv.setAttribute('data-tipo', s);
            mostra('btn-avvia-diretta', s === 'avvia');
            sv.hidden = false;
        } else {
            sv.hidden = true;
        }
        if (video.player) video.player.mostra(s === 'video');
        aggiornaComandi();
    }

    function aggiornaComandi() {
        if (youtubeAttivo()) { aggiornaComandiYouTube(); return; }
        const inRiproduzione = video.stato === 'riproduzione' || video.stato === 'buffering';
        const conVideo = !!(video.player && video.id);
        const play = $('btn-play');
        play.setAttribute('data-stato', inRiproduzione ? 'riproduzione' : 'pausa');
        play.setAttribute('aria-label', inRiproduzione ? 'Metti in pausa' : 'Riproduci');
        // niente da riprodurre durante il ricollegamento o con il video non disponibile
        play.disabled = !conVideo || ricollega.attivo || schermataAttuale() === 'errore';
        const muto = $('btn-muto');
        muto.setAttribute('data-muto', video.muto ? '1' : '0');
        muto.setAttribute('aria-pressed', video.muto ? 'true' : 'false');
        muto.setAttribute('aria-label', video.muto ? 'Audio disattivato: premi per attivarlo' : 'Audio attivo: premi per disattivarlo');
        muto.disabled = !conVideo;
        const vol = $('volume');
        const valore = video.muto ? 0 : video.volume;
        if (document.activeElement !== vol) vol.value = String(valore);
        vol.setAttribute('aria-valuetext', video.muto ? 'Audio disattivato' : 'Volume ' + valore + ' per cento');
        vol.disabled = !conVideo;
        vol.hidden = IOS;
        /* In modalita' A (il player di Azoto) il nostro player non c'e' e
           questi comandi restano spenti: il CSS (html.modo-azoto) li toglie,
           e sotto il video restano «Schermo intero» e la nota. */
        mostra('btn-attiva-audio', conVideo && video.muto && !video.errore && !ricollega.attivo);
        aggiornaDiretta();
        aggiornaStriscia();
    }

    /* Con il video di YouTube (la registrazione che sembra una diretta): i
       pulsanti dell'audio e il volume parlano con player-youtube.js;
       «IN DIRETTA» quando il video si vede; niente play, «Torna in
       diretta», barra per tornare indietro o qualita' (diretta.css,
       html.modo-youtube). */
    function aggiornaComandiYouTube() {
        const a = azoto.audio;
        // durante la sigla d'apertura la diretta e' gia' cominciata: audio (da attivare prima del video) e «IN DIRETTA»
        const siVede = azoto.ytStato === 'video' || siglaVisibile();
        const muto = $('btn-muto');
        muto.setAttribute('data-muto', a.muto ? '1' : '0');
        muto.setAttribute('aria-pressed', a.muto ? 'true' : 'false');
        muto.setAttribute('aria-label', a.muto ? 'Audio disattivato: premi per attivarlo' : 'Audio attivo: premi per disattivarlo');
        muto.disabled = !siVede;
        const vol = $('volume');
        const valore = a.muto ? 0 : a.volume;
        if (document.activeElement !== vol) vol.value = String(valore);
        vol.setAttribute('aria-valuetext', a.muto ? 'Audio disattivato' : 'Volume ' + valore + ' per cento');
        vol.disabled = !siVede;
        vol.hidden = IOS;
        mostra('btn-attiva-audio', siVede && a.muto);
        mostra('indicatore-live', siVede);
        mostra('btn-live', false);
        mostra('barra-dvr', false);
        aggiornaStriscia();
    }

    /* ---------- in diretta, indietro, la barra per tornare indietro ----------
       «IN DIRETTA» (rosso) quando si e' al punto live; «Torna in diretta»
       solo quando si e' indietro (piu' di 10 secondi, o in pausa); la
       barra solo se la web TV tiene una finestra di almeno un minuto. */
    function aggiornaDiretta() {
        const t = video.tempo;
        const s = schermataAttuale();
        const conVideo = !!(video.player && video.id) && (s === 'video' || s === 'pausa');
        const inDiretta = !!(t && t.diretta) && conVideo;
        const indietro = inDiretta && (t.ritardo > SOGLIA_RITARDO || video.stato === 'pausa');
        mostra('indicatore-live', inDiretta && !indietro);
        const live = $('btn-live');
        if (live.hidden !== !indietro) {
            const aveva = document.activeElement === live;
            live.hidden = !indietro;
            // il pulsante sparisce sotto le dita (si e' tornati in diretta): il fuoco non si perde
            if (aveva && live.hidden) { try { $('btn-play').focus({ preventScroll: true }); } catch (e) { /* niente */ } }
        }
        const conDvr = inDiretta && t.dvr === true;
        const barra = $('barra-dvr');
        if (barra.hidden === conDvr) {
            if (!conDvr && barra.contains(document.activeElement)) { try { $('btn-play').focus({ preventScroll: true }); } catch (e) { /* niente */ } }
            barra.hidden = !conDvr;
        }
        if (!conDvr || dvr.trascinando) return;
        const r = $('dvr');
        const lunghezza = Math.max(PASSO_DVR, Math.floor((t.fine - t.inizio) / PASSO_DVR) * PASSO_DVR);
        const dietro = Math.min(lunghezza, Math.max(0, t.ritardo));
        if (r.min !== String(-lunghezza)) r.min = String(-lunghezza);
        const valore = String(-Math.round(dietro / PASSO_DVR) * PASSO_DVR);
        if (r.value !== valore) r.value = valore;
        etichettaDvr(dietro);
    }
    // "2:30", "1:02:05"
    function durataDvr(s) {
        s = Math.max(0, Math.round(s));
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        return h ? h + ':' + due(m) + ':' + due(s % 60) : m + ':' + due(s % 60);
    }
    // "2 minuti e 30 secondi", per i lettori di schermo
    function durataParlata(s) {
        s = Math.max(0, Math.round(s / PASSO_DVR) * PASSO_DVR);
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const x = s % 60;
        const pezzi = [];
        if (h) pezzi.push(h === 1 ? 'un\'ora' : h + ' ore');
        if (m) pezzi.push(m === 1 ? 'un minuto' : m + ' minuti');
        if (x || !pezzi.length) pezzi.push(x === 1 ? 'un secondo' : x + ' secondi');
        return pezzi.join(' e ');
    }
    function etichettaDvr(secondi) {
        const alLive = secondi <= SOGLIA_RITARDO;
        const scritta = alLive ? 'In diretta' : '−' + durataDvr(secondi);
        if ($('dvr-etichetta').textContent !== scritta) testo('dvr-etichetta', scritta);
        const parlata = alLive ? 'In diretta' : durataParlata(secondi) + ' indietro rispetto alla diretta';
        const r = $('dvr');
        if (r.getAttribute('aria-valuetext') !== parlata) r.setAttribute('aria-valuetext', parlata);
    }
    // la barra: v = secondi rispetto al punto live (0 o meno)
    function cercaNellaDiretta(v) {
        const p = video.player;
        if (!p || typeof p.finestra !== 'function') return;
        const f = p.finestra();
        if (!f.diretta) return;
        video.fermo = false;
        video.pausaNostra = false;
        if (-v <= SOGLIA_RITARDO) p.vaiAlLive();
        else {
            p.cerca(f.fine + v);
            // chi trascina la barra vuole vedere: se era in pausa, riparte
            if (video.stato === 'pausa') p.play();
        }
    }

    // la striscia sotto il video c'e' solo se ha qualcosa da dire
    function aggiornaStriscia() {
        mostra('striscia-audio', !$('btn-attiva-audio').hidden || !$('suggerimento-audio').hidden);
    }

    function mostraSuggerimento(t) {
        testo('suggerimento-audio', t);
        mostra('suggerimento-audio', true);
        aggiornaStriscia();
        clearTimeout(video.timerSuggerimento);
        video.timerSuggerimento = setTimeout(nascondiSuggerimento, 20000);
    }
    function nascondiSuggerimento() {
        clearTimeout(video.timerSuggerimento);
        mostra('suggerimento-audio', false);
        aggiornaStriscia();
    }

    /* Dopo aver chiesto l'audio: il browser l'ha concesso davvero? Se il
       player e' ancora muto (il browser ha ignorato la richiesta), la pagina
       torna "muta" anche nei comandi: "Attiva l'audio" ricompare e il
       pulsante del muto dice il vero. Se il video si e' fermato, un tocco sul
       video (che resta visibile, vedi pausaDelBrowser) lo fa ripartire. */
    function controllaAudio(testoFermo) {
        const p = video.player;
        if (!p) return;
        if (p.eMuto()) {
            p.muto();
            mostraSuggerimento('Tocca il video per attivare l\'audio.');
        } else if (['riproduzione', 'buffering'].indexOf(p.stato()) < 0) {
            mostraSuggerimento(testoFermo);
        } else {
            nascondiSuggerimento();
        }
    }

    /* T3: tutto nello STESSO gestore del clic (i browser concedono l'audio
       solo come risposta diretta a un gesto della persona). */
    function attivaAudio() {
        // YouTube: unMute e volume nello stesso gestore del clic (player-youtube.js controlla se il browser l'ha concesso)
        if (youtubeAttivo()) { azoto.player.attivaAudio(); return; }
        const p = video.player;
        if (!p) return;
        video.fermo = false;
        video.pausaNostra = false;
        video.audioTentato = Date.now();
        p.smuto();
        p.volume(100);
        p.play();
        aggiornaSchermo();
        clearTimeout(video.timerSuggerimento);
        video.timerSuggerimento = setTimeout(() => controllaAudio('Tocca il video per attivare l\'audio.'), 800);
    }

    function avviaDaFermo() {
        const p = video.player;
        if (!p) return;
        video.fermo = false;
        video.pausaNostra = false;
        video.audioTentato = Date.now();
        p.mostra(true);
        p.smuto();
        p.volume(100);
        p.play();
        aggiornaSchermo();
        clearTimeout(video.timerSuggerimento);
        video.timerSuggerimento = setTimeout(() => controllaAudio('Tocca il video per avviarlo.'), 1500);
    }

    function alternaPlay() {
        const p = video.player;
        if (!p || !video.id || ricollega.attivo) return;
        if (video.stato === 'riproduzione' || video.stato === 'buffering') { video.pausaNostra = true; p.pausa(); }
        else { video.fermo = false; video.pausaNostra = false; p.play(); }
    }
    // solo l'audio: un video in pausa resta in pausa (a far partire con l'audio c'e' «Attiva l'audio»)
    function alternaMuto() {
        if (youtubeAttivo()) {
            if (azoto.audio.muto) azoto.player.attivaAudio();
            else azoto.player.muto();
            return;
        }
        const p = video.player;
        if (!p) return;
        if (video.muto) {
            p.smuto();
            if (!video.volume) p.volume(50);
        } else {
            p.muto();
        }
    }
    function cambiaVolume(delta) {
        if (youtubeAttivo()) {
            if (IOS) return;
            const base = azoto.audio.muto ? 0 : azoto.audio.volume;
            const n = Math.max(0, Math.min(100, base + delta));
            if (n === 0) { azoto.player.muto(); return; }
            if (azoto.audio.muto) azoto.player.attivaAudio();
            azoto.player.volume(n);
            return;
        }
        const p = video.player;
        if (!p || IOS) return;
        const base = video.muto ? 0 : video.volume;
        const n = Math.max(0, Math.min(100, base + delta));
        if (n === 0) { p.muto(); return; }
        p.volume(n);
        if (video.muto) p.smuto();
    }
    function tornaInDiretta() {
        const p = video.player;
        if (!p) return;
        video.fermo = false;
        video.pausaNostra = false;
        p.vaiAlLive();
        annuncia('Di nuovo in diretta.');
    }

    /* La qualita': «Automatica» e le altezze del flusso (una voce per
       altezza, le da' il player). La scelta della persona si ricorda per
       etichetta ("720p") e vale anche dopo un rinnovo del link; dopo un
       guasto o un link nuovo si torna ad «Automatica». Senza scelta (una
       sola qualita', HLS letto da Safari, modalita' A) il selettore non
       c'e'. */
    function preparaQualita(forza) {
        const sel = $('sel-qualita');
        const p = video.player;
        let livelli = [];
        try { livelli = (p && typeof p.livelliQualita === 'function' ? p.livelliQualita() : []) || []; } catch (e) { livelli = []; }
        const f = JSON.stringify(livelli);
        if (!forza && f === video.firmaQualita) return;
        video.firmaQualita = f;
        sel.textContent = '';
        livelli.forEach(l => {
            const o = document.createElement('option');
            o.value = String(l.valore);
            o.textContent = String(l.etichetta);
            sel.appendChild(o);
        });
        const scelta = livelli.filter(l => String(l.etichetta) === video.qualita)[0];
        // senza elenco (il link nuovo non si e' ancora presentato) la scelta della persona resta
        if (!scelta && livelli.length) video.qualita = 'Automatica';
        sel.value = scelta ? String(scelta.valore) : '-1';
        if (scelta && !video.qualitaApplicata && String(scelta.valore) !== '-1') p.impostaQualita(scelta.valore);
        if (livelli.length) video.qualitaApplicata = true;
        sel.hidden = !livelli.length;
    }

    /* ---------- schermo intero: il NOSTRO riquadro ----------
       Va a schermo intero il riquadro (requestFullscreen, webkit dove
       serve), non il video: in modalita' B con i nostri comandi sotto, in
       modalita' A con l'iframe di Azoto (i suoi comandi) e il nostro
       pulsante per uscire. Dove il browser non manda a schermo intero un
       riquadro qualsiasi (iPhone: Safari lo fa solo con i <video>) c'e'
       lo pseudo schermo intero ("finto"): il riquadro fisso sopra tutta
       la pagina, dritto (niente rotazioni: un iframe ruotato bloccava il
       video e spostava i tocchi). Sul TELEFONO in modalita' A il nostro
       pulsante non c'e': lo schermo intero e' quello del player di Azoto.
       Esc esce. */
    let intero = { finto: false, scorrimento: 0 };
    function elementoSchermoIntero() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
    // il riquadro che va a schermo intero: quello della diretta o quello della differita (LA DIFFERITA)
    function riquadroAttivo() { return vista === 'differita' ? $('riquadro-differita') : $('riquadro-video'); }
    function aggiornaStatoIntero() {
        const el = elementoSchermoIntero();
        [['riquadro-video', 'btn-schermo-intero'], ['riquadro-differita', 'btn-differita-intero']].forEach(([idR, idB]) => {
            const r = $(idR), b = $(idB);
            if (!r || !b) return;
            const attivo = (intero.finto && r.classList.contains('schermo-intero-finto')) || el === r;
            r.setAttribute('data-intero', attivo ? '1' : '0');
            const etichetta = attivo ? 'Esci dallo schermo intero' : 'Schermo intero';
            b.setAttribute('aria-label', etichetta);
            b.setAttribute('title', etichetta);
            // la scritta del pulsante (si vede in modalita' A, dove e' il nostro unico comando)
            if (idB === 'btn-schermo-intero') testo('btn-schermo-intero-testo', etichetta);
        });
    }
    function entraFinto() {
        const r = riquadroAttivo();
        intero.finto = true;
        intero.scorrimento = window.scrollY || 0;
        document.documentElement.classList.add('schermo-intero-finto');
        r.classList.add('schermo-intero-finto');
        aggiornaStatoIntero();
        try { r.focus({ preventScroll: true }); } catch (e) { /* niente */ }
    }
    function esciFinto() {
        if (!intero.finto) return;
        intero.finto = false;
        document.documentElement.classList.remove('schermo-intero-finto');
        ['riquadro-video', 'riquadro-differita'].forEach(id => { const r = $(id); if (r) r.classList.remove('schermo-intero-finto'); });
        aggiornaStatoIntero();
        window.scrollTo(0, intero.scorrimento);
    }
    function esciSchermoIntero() {
        esciFinto();
        const el = elementoSchermoIntero();
        if (el) {
            const esciFn = document.exitFullscreen || document.webkitExitFullscreen;
            if (typeof esciFn === 'function') { try { const p = esciFn.call(document); if (p && p.catch) p.catch(() => {}); } catch (e) { /* gia' uscito */ } }
        }
    }
    function alternaSchermoIntero() {
        if (vista !== 'diretta' && vista !== 'differita') return;
        // sul telefono, con Azoto, lo schermo intero e' quello del suo player (vedi TELEFONO); con YouTube e' il nostro
        if (vista === 'diretta' && TELEFONO && modoVideo === 'azoto' && !youtubeAttivo() && !intero.finto && !elementoSchermoIntero()) return;
        const r = riquadroAttivo();
        if (intero.finto) { esciFinto(); return; }
        if (elementoSchermoIntero()) { esciSchermoIntero(); return; }
        const richiesta = r.requestFullscreen || r.webkitRequestFullscreen;
        const permesso = document.fullscreenEnabled === true || document.webkitFullscreenEnabled === true;
        if (typeof richiesta === 'function' && permesso) {
            try {
                const p = richiesta.call(r);
                if (p && typeof p.then === 'function') {
                    p.then(() => {
                        // il fuoco sul riquadro: le scorciatoie valgono anche a schermo intero
                        fuocoAlRiquadro();
                        // sui telefoni Android, in orizzontale (se il sistema lo consente)
                        try { if (screen.orientation && screen.orientation.lock && window.matchMedia('(pointer: coarse)').matches) screen.orientation.lock('landscape').catch(() => {}); } catch (e) { /* non consentito */ }
                    }, () => entraFinto());
                }
            } catch (e) { entraFinto(); }
            return;
        }
        // iPhone: Safari manda a schermo intero solo i <video>, non un riquadro
        entraFinto();
    }

    /* ---------- tastiera ----------
       Spazio (pausa), F (schermo intero), M (audio), frecce (volume) valgono
       SOLO con il fuoco sul riquadro del video (ci si arriva con Tab, e ci
       va da solo con un clic sul video) o a schermo intero: un tasto di
       una lettera sola non deve fare qualcosa mentre si fa altro nella
       pagina (WCAG 2.1.4), e fuori dal riquadro frecce e spazio scorrono
       la pagina, come sempre (fino al programma). Mai su un elemento che
       quei tasti li usa gia': campi, pulsanti (lo spazio li preme), link,
       elenchi, cursori (le frecce li muovono), anche dentro il riquadro. */
    const USANO_I_TASTI = 'input, textarea, select, button, a[href], summary, iframe, [contenteditable=""], [contenteditable="true"], [role="button"], [role="slider"]';
    function tasti(e) {
        if (!$('dialogo-conferma').hidden) return;
        if (e.key === 'Escape' && intero.finto) { e.preventDefault(); esciFinto(); return; }
        if ((vista !== 'diretta' && vista !== 'differita') || e.ctrlKey || e.metaKey || e.altKey) return;
        const t = e.target && e.target.nodeType === 1 ? e.target : null;
        const r = riquadroAttivo();
        const aSchermoIntero = intero.finto || elementoSchermoIntero() === r;
        const nelRiquadro = !!(t && r.contains(t));
        const fuocoSullaPagina = !t || t === document.body || t === document.documentElement;
        if (!nelRiquadro && !(aSchermoIntero && fuocoSullaPagina)) return;
        if (t && t.closest && t.closest(USANO_I_TASTI)) return;
        const k = e.key;
        if (vista === 'differita') { tastiDifferita(e, k); return; }
        /* modalita' A: play, audio e volume sono del player di Azoto (dentro
           il suo iframe, con i suoi tasti): qui resta solo F. Con il video
           di YouTube (i nostri comandi) anche M e le frecce, ma niente pausa:
           e' una diretta. */
        if (modoVideo === 'azoto' && !youtubeAttivo() && k !== 'f' && k !== 'F') return;
        if (youtubeAttivo() && (k === ' ' || k === 'Spacebar')) return;
        if (k === ' ' || k === 'Spacebar') {
            e.preventDefault();
            alternaPlay();
        } else if (k === 'f' || k === 'F') {
            e.preventDefault();
            alternaSchermoIntero();
        } else if (k === 'm' || k === 'M') {
            e.preventDefault();
            alternaMuto();
        } else if (k === 'ArrowUp' || k === 'ArrowRight' || k === 'Up' || k === 'Right') {
            if (IOS) return;    // su iPhone e iPad il volume e' dei tasti del dispositivo
            e.preventDefault();
            cambiaVolume(10);
        } else if (k === 'ArrowDown' || k === 'ArrowLeft' || k === 'Down' || k === 'Left') {
            if (IOS) return;
            e.preventDefault();
            cambiaVolume(-10);
        }
    }
    /* La differita: Spazio play e pausa, frecce a sinistra e a destra 10
       secondi indietro e avanti, su e giu' il volume, F schermo intero, M
       l'audio. */
    function tastiDifferita(e, k) {
        if (k === 'f' || k === 'F') { e.preventDefault(); alternaSchermoIntero(); return; }
        if (!differita.player || differita.errore || differita.semplice) return;
        if (k === ' ' || k === 'Spacebar') { e.preventDefault(); alternaDifferita(); }
        else if (k === 'm' || k === 'M') { e.preventDefault(); alternaMutoDifferita(); }
        else if (k === 'ArrowLeft' || k === 'Left') { e.preventDefault(); saltaDifferita(-DIFFERITA_SALTO_S); }
        else if (k === 'ArrowRight' || k === 'Right') { e.preventDefault(); saltaDifferita(DIFFERITA_SALTO_S); }
        else if (k === 'ArrowUp' || k === 'Up') { if (IOS) return; e.preventDefault(); volumeDifferita(10); }
        else if (k === 'ArrowDown' || k === 'Down') { if (IOS) return; e.preventDefault(); volumeDifferita(-10); }
    }
    // dopo un clic sul video (non sui pulsanti delle nostre schermate) il fuoco va sul riquadro: le scorciatoie valgono
    function fuocoAlRiquadro(e) {
        if (e && e.target && e.target.closest && e.target.closest(USANO_I_TASTI)) return;
        const r = riquadroAttivo();
        if (document.activeElement === r) return;
        try { r.focus({ preventScroll: true }); } catch (err) { /* niente */ }
    }

    function preparaComandi() {
        $('btn-play').addEventListener('click', alternaPlay);
        $('btn-riprendi').addEventListener('click', () => { if (video.player) { video.pausaNostra = false; video.player.play(); } });
        $('btn-muto').addEventListener('click', alternaMuto);
        $('btn-attiva-audio').addEventListener('click', attivaAudio);
        $('btn-avvia-diretta').addEventListener('click', avviaDaFermo);
        $('btn-live').addEventListener('click', tornaInDiretta);
        // la barra per tornare indietro: l'etichetta segue il dito, il salto avviene al rilascio (o a ogni tasto)
        $('dvr').addEventListener('input', e => { dvr.trascinando = true; etichettaDvr(-Number(e.target.value) || 0); });
        $('dvr').addEventListener('change', e => { dvr.trascinando = false; cercaNellaDiretta(Number(e.target.value) || 0); });
        ['pointerup', 'pointercancel', 'blur'].forEach(n => $('dvr').addEventListener(n, () => { setTimeout(() => { dvr.trascinando = false; }, 0); }));
        $('btn-schermo-intero').addEventListener('click', alternaSchermoIntero);
        $('sel-qualita').addEventListener('change', e => {
            if (!video.player) return;
            const o = e.target.options[e.target.selectedIndex];
            video.qualita = o ? o.textContent : 'Automatica';
            video.qualitaApplicata = true;
            video.player.impostaQualita(e.target.value);
        });
        $('volume').addEventListener('input', e => {
            if (youtubeAttivo()) {
                const v = Number(e.target.value) || 0;
                if (v === 0) { azoto.player.muto(); return; }
                if (azoto.audio.muto) azoto.player.attivaAudio();
                azoto.player.volume(v);
                return;
            }
            const p = video.player;
            if (!p) return;
            const n = Number(e.target.value) || 0;
            if (n === 0) { p.muto(); return; }
            p.volume(n);
            if (video.muto) p.smuto();
        });
        document.addEventListener('keydown', tasti);
        $('area-video').addEventListener('click', fuocoAlRiquadro);
        document.addEventListener('fullscreenchange', aggiornaStatoIntero);
        document.addEventListener('webkitfullscreenchange', aggiornaStatoIntero);
        /* Modalita' A: il fuoco che entra nell'iframe di Azoto (un clic sul
           suo player, o Tab) resta li'. I comandi del suo player, anche da
           tastiera, sono gli unici: riprendere il fuoco per le nostre
           scorciatoie li renderebbe irraggiungibili. */
        $('btn-ricarica-video').addEventListener('click', ricaricaVideoAzoto);
        if (IOS) document.documentElement.classList.add('ios');
        if (TELEFONO) {
            document.documentElement.classList.add('telefono');
            /* girando il telefono in orizzontale il video si allarga (diretta.css,
               "telefono in orizzontale"): lo si porta in vista, cosi' riempie
               lo schermo senza dover scorrere */
            try {
                const orizzontale = window.matchMedia('(orientation: landscape)');
                const inVista = () => {
                    if (!orizzontale.matches || vista !== 'diretta' || modoVideo !== 'azoto') return;
                    setTimeout(() => { try { $('riquadro-video').scrollIntoView({ block: 'start' }); } catch (e) { /* niente */ } }, 350);
                };
                if (orizzontale.addEventListener) orizzontale.addEventListener('change', inVista);
                else if (orizzontale.addListener) orizzontale.addListener(inVista);
            } catch (e) { /* niente */ }
        }
    }

    /* ---------------------------------------------------------------
       DOMANDE AL RELATORE
       ---------------------------------------------------------------
       Se la regia ha acceso «Domande al relatore» per l'evento
       (eventi.domande, scheda Evento della gestione), nelle viste
       attesa, diretta e pausa compare il riquadro #carta-domande: uno
       solo per la pagina, spostato nel posto (.posto-domande) della
       vista aperta, cosi' il testo che si sta scrivendo resta anche
       quando la regia mette in pausa o riprende. Dopo «Termina» sparisce.
       Le domande vanno al servizio (api/diretta-domande, azione
       'invia'): le leggono il relatore (/diretta/relatore/) e la regia,
       MAI gli altri partecipanti. Firestore qui non c'entra: niente
       regole nuove, niente ascolti in piu'.
       Sotto il modulo chi scrive vede le PROPRIE domande ('mie', lette
       una volta quando il riquadro compare) e, quando il relatore la
       segna, «Il relatore ha risposto». Per saperlo la pagina rilegge
       le sue domande ogni minuto circa, con partenze sparse a caso, SOLO
       finche' ne ha qualcuna senza risposta: mille pagine aperte che non
       hanno scritto niente non chiamano mai il servizio.
       Una domanda ogni 8 secondi (il servizio lo impone: 429 'attendi'),
       da 3 a 600 caratteri, al massimo 15 righe. Nell'anteprima del
       gestore il riquadro si vede, ma da li' le domande non partono.
       --------------------------------------------------------------- */
    const VISTE_DOMANDE = ['attesa', 'diretta', 'pausa'];
    const DOMANDA_MIN = 3;
    const DOMANDA_MAX = 600;
    const DOMANDA_RIGHE = 15;
    const PAUSA_DOMANDE_S = 8;
    const domande = {
        idEvento: '',            // l'evento delle domande nel riquadro
        attive: false,           // l'evento ha «Domande al relatore» acceso
        aperte: false,           // si possono mandare (non dopo «Termina»)
        mie: [],                 // le proprie domande: { id, testo, quando, risposta }
        relatore: false,         // chi e' collegato e' un relatore dell'evento (lo dice 'mie')
        lette: false,            // 'mie' gia' letto per questo evento
        inLettura: false,
        inInvio: false,
        attesaFino: 0,           // dopo un invio (o un 429) il pulsante aspetta fino a...
        timerAttesa: null,
        timerRilettura: null
    };

    // il testo come lo pulisce il servizio (lib/diretta-domande.js, pulisci)
    function pulisciDomanda(v) {
        return String(v == null ? '' : v).replace(/\r\n?/g, '\n')
            .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u2028\u2029]/g, ' ')
            .split('\n').map(r => r.replace(/[ \t\u00a0]+/g, ' ').trim()).join('\n')
            .replace(/\n{3,}/g, '\n\n').trim();
    }
    function esitoDomanda(t, tipo) { msg('esito-domanda', t, tipo); }

    function azzeraDomande() {
        clearTimeout(domande.timerRilettura);
        clearTimeout(domande.timerAttesa);
        domande.timerRilettura = null;
        domande.timerAttesa = null;
        domande.idEvento = '';
        domande.attive = false;
        domande.aperte = false;
        domande.mie = [];
        domande.lette = false;
        domande.relatore = false;
        domande.attesaFino = 0;
        const campo = $('testo-domanda');
        if (campo) campo.value = '';
        if ($('esito-domanda')) {
            esitoDomanda('');
            aggiornaContaDomanda();
            disegnaRuoloDomande();
            disegnaMie();
            aggiornaBottoneDomanda();
            posizionaDomande();
        }
    }
    // fine della sessione (uscita, cambio di persona): via anche il testo che si stava scrivendo
    function fermaDomande() { azzeraDomande(); }

    // da aggiornaEvento: ogni aggiornamento del documento dell'evento
    function aggiornaDomande(d) {
        if (domande.idEvento !== stato.idEvento) { azzeraDomande(); domande.idEvento = stato.idEvento; }
        const prima = domande.aperte;
        domande.attive = !!d && d.domande === true;
        domande.aperte = domande.attive && d.stato !== 'terminato';
        if (domande.attive && !domande.lette && !stato.anteprima) primaLetturaMie();
        if (stato.anteprima) esitoDomanda('Anteprima: da qui le domande non partono. I partecipanti le scrivono in questo riquadro.', 'info');
        else if (prima && !domande.aperte && domande.attive) esitoDomanda('La diretta è terminata: le domande sono chiuse.', 'info');
        aggiornaBottoneDomanda();
        posizionaDomande();
        programmaRilettura();
    }

    // il riquadro nel posto della vista aperta (da mostraVista e da aggiornaDomande)
    function posizionaDomande() {
        const carta = $('carta-domande');
        if (!carta) return;
        const posto = document.querySelector('#vista-' + vista + ' [data-posto-domande]');
        const visibile = !!posto && domande.attive && !!stato.idEvento && VISTE_DOMANDE.indexOf(vista) >= 0;
        document.querySelectorAll('[data-posto-domande]').forEach(p => { p.hidden = !(visibile && p === posto); });
        if (visibile && carta.parentNode !== posto) {
            // spostato, l'elemento con il fuoco lo perderebbe: lo si rimette
            const conFuoco = carta.contains(document.activeElement) ? document.activeElement : null;
            posto.appendChild(carta);
            if (conFuoco) { try { conFuoco.focus({ preventScroll: true }); } catch (e) { conFuoco.focus(); } }
        }
        carta.hidden = !visibile;
        if (!visibile) { clearTimeout(domande.timerRilettura); domande.timerRilettura = null; }
    }

    /* Il relatore non manda domande: al posto del modulo vede la strada per
       la pagina del relatore (stessa sessione: non rifa' l'accesso). */
    function disegnaRuoloDomande() {
        const rel = domande.relatore && !stato.anteprima;
        mostra('box-relatore', rel);
        mostra('modulo-domanda', !rel);
        if (rel) { mostra('blocco-mie', false); esitoDomanda(''); }
        testo('domande-titolo', rel ? 'Domande dei partecipanti' : 'Fai una domanda al relatore');
        testo('domande-nota', rel ? 'Le leggete solo tu, gli altri relatori e la regia: gli altri partecipanti non le vedono.'
            : 'La legge solo il relatore, insieme alla regia: gli altri partecipanti non la vedono.');
    }

    function aggiornaContaDomanda() {
        const campo = $('testo-domanda');
        const n = pulisciDomanda(campo ? campo.value : '').length;
        const el = $('conta-domanda');
        if (!el) return;
        el.textContent = n + '/' + DOMANDA_MAX;
        if (n > DOMANDA_MAX) el.setAttribute('data-troppo', ''); else el.removeAttribute('data-troppo');
    }
    function aggiornaBottoneDomanda() {
        const b = $('btn-invia-domanda');
        const campo = $('testo-domanda');
        if (!b || !campo) return;
        const resto = Math.ceil((domande.attesaFino - Date.now()) / 1000);
        const chiuso = !domande.aperte || stato.anteprima;
        campo.disabled = chiuso;
        b.disabled = chiuso || domande.inInvio || resto > 0;
        testo('btn-invia-domanda-testo', domande.inInvio ? 'Invio in corso…' : (resto > 0 ? 'Puoi inviarne un\'altra tra ' + resto + ' s' : 'Invia la domanda'));
    }
    // il pulsante aspetta qualche secondo (come il servizio), con il conto alla rovescia
    function attesaDomanda(secondi) {
        domande.attesaFino = Date.now() + Math.max(1, Math.min(120, Number(secondi) || PAUSA_DOMANDE_S)) * 1000;
        clearTimeout(domande.timerAttesa);
        const giro = () => {
            aggiornaBottoneDomanda();
            domande.timerAttesa = Date.now() < domande.attesaFino ? setTimeout(giro, 1000) : null;
        };
        giro();
    }

    function oraDi(ms) {
        if (!ms) return '';
        try { return new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }); }
        catch (e) { return ''; }
    }
    // le proprie domande, la piu' recente in cima; solo testo (textContent)
    function disegnaMie() {
        const el = $('elenco-mie');
        if (!el) return;
        el.textContent = '';
        const elenco = domande.mie.slice().sort((a, b) => (b.quando || 0) - (a.quando || 0));
        elenco.forEach(d => {
            const li = document.createElement('li');
            li.className = 'mia-domanda';
            li.setAttribute('data-risposta', d.risposta ? '1' : '0');
            const t = document.createElement('p');
            t.className = 'mia-testo';
            t.textContent = d.testo;
            const s = document.createElement('p');
            s.className = 'mia-stato';
            const ora = oraDi(d.quando);
            const inviata = document.createElement('span');
            inviata.textContent = ora ? 'Inviata alle ' + ora : 'Inviata';
            s.appendChild(inviata);
            if (d.risposta) {
                const r = document.createElement('span');
                r.className = 'mia-risposta';
                r.textContent = 'Il relatore ha risposto';
                s.appendChild(r);
            }
            li.appendChild(t);
            li.appendChild(s);
            el.appendChild(li);
        });
        mostra('blocco-mie', elenco.length > 0);
    }
    function domandaValida(d) {
        return !!d && typeof d.id === 'string' && typeof d.testo === 'string' && d.testo.length <= 2000;
    }

    // al servizio delle domande con il token; un 401 (token scaduto) si riprova una volta con un token nuovo
    async function chiamaDomande(dati) {
        const u = fb.auth && fb.auth.currentUser;
        if (!u) return { ok: false, codice: 'non-autenticato', statoHttp: 401 };
        let token;
        try { token = await u.getIdToken(); } catch (e) { return { ok: false, codice: 'rete', statoHttp: 0 }; }
        let r = await chiamaServizio(dati, token, 'diretta-domande');
        if (r.statoHttp === 401) {
            try { token = await u.getIdToken(true); } catch (e) { return r; }
            r = await chiamaServizio(dati, token, 'diretta-domande');
        }
        return r;
    }

    /* La prima lettura delle proprie domande parte dopo un ritardo a caso
       fino a 15 secondi: se la regia accende le domande in piena diretta,
       o se mille persone ricaricano la pagina insieme, il servizio non
       riceve mille chiamate nello stesso secondo. Chi manda una domanda
       prima la vede subito comunque (la risposta di 'invia'). */
    function primaLetturaMie() {
        if (domande.timerRilettura || domande.inLettura) return;
        domande.timerRilettura = setTimeout(() => { domande.timerRilettura = null; leggiMie(); }, casuale(Math.min(15000, tempiDomande().rilettura)));
    }
    // ogni quanto si rileggono le proprie domande: 45-75 s; piu' spesso solo in modalita' prove (config.js)
    function tempiDomande() {
        const p = (CFG && CFG.prove) || null;
        const r = p && p.rileggiDomandeMs != null && isFinite(p.rileggiDomandeMs) ? Math.max(1000, Number(p.rileggiDomandeMs)) : 45000;
        return { rilettura: r, aCaso: Math.round(r * 2 / 3) };
    }

    async function leggiMie() {
        if (domande.inLettura || stato.anteprima || !domande.idEvento) return;
        const gen = stato.generazione;
        const id = domande.idEvento;
        domande.inLettura = true;
        let r;
        try {
            r = await chiamaDomande({ azione: 'mie', idEvento: id, sessione: sessioneDispositivo() });
        } finally {
            domande.inLettura = false;
        }
        if (gen !== stato.generazione || id !== domande.idEvento) return;
        if (r && r.ok && Array.isArray(r.domande)) {
            domande.mie = r.domande.filter(domandaValida).slice(-200);
            domande.lette = true;
            domande.relatore = r.relatore === true;
            // un relatore segnato prima che il suo profilo lo dicesse: alla sua pagina adesso
            if (domande.relatore && !stato.anteprima && parametro('vista') !== 'diretta') { vaiAllaPaginaDelRelatore(id); return; }
            disegnaMie();
            disegnaRuoloDomande();
        } else if (r && r.codice === 'disattivato') {
            await esciConMessaggio('disattivato');
            return;
        }
        programmaRilettura();
    }

    /* Quando rileggere le proprie domande: solo con il riquadro a vista e
       qualche domanda ancora senza risposta (o la prima lettura non
       riuscita), fra 45 e 75 secondi. Un timer gia' in corso non si
       sposta: gli aggiornamenti dell'evento non lo rimandano all'infinito. */
    function programmaRilettura() {
        if (domande.timerRilettura) return;
        const aVista = domande.attive && VISTE_DOMANDE.indexOf(vista) >= 0 && !stato.anteprima;
        const senzaRisposta = domande.mie.some(d => !d.risposta);
        if (!aVista || (domande.lette && !senzaRisposta)) return;
        const t = tempiDomande();
        domande.timerRilettura = setTimeout(() => {
            domande.timerRilettura = null;
            if (document.hidden) { programmaRilettura(); return; }
            leggiMie();
        }, t.rilettura + casuale(t.aCaso));
    }

    async function inviaDomanda() {
        if (domande.inInvio || stato.anteprima || !domande.aperte || !domande.idEvento) return;
        const campo = $('testo-domanda');
        const t = pulisciDomanda(campo.value);
        if (t.length < DOMANDA_MIN) { esitoDomanda('Scrivi la tua domanda prima di inviarla.', 'errore'); campo.focus(); return; }
        if (t.length > DOMANDA_MAX) { esitoDomanda('La domanda è troppo lunga: al massimo ' + DOMANDA_MAX + ' caratteri.', 'errore'); campo.focus(); return; }
        if (t.split('\n').length > DOMANDA_RIGHE) { esitoDomanda('La domanda ha troppi a capo: scrivila in meno righe.', 'errore'); campo.focus(); return; }
        if (Date.now() < domande.attesaFino) return;
        const gen = stato.generazione;
        const id = domande.idEvento;
        domande.inInvio = true;
        esitoDomanda('');
        aggiornaBottoneDomanda();
        let r;
        try {
            r = await chiamaDomande({ azione: 'invia', idEvento: id, testo: t, sessione: sessioneDispositivo() });
        } finally {
            domande.inInvio = false;
        }
        if (gen !== stato.generazione || id !== domande.idEvento) return;
        if (r.ok && domandaValida(r.domanda)) {
            // il testo si toglie solo se nel frattempo non e' cambiato
            if (pulisciDomanda(campo.value) === t) campo.value = '';
            aggiornaContaDomanda();
            domande.mie.push(r.domanda);
            disegnaMie();
            esitoDomanda('Domanda inviata: la riceve il relatore.', 'ok');
            attesaDomanda(PAUSA_DOMANDE_S);
            programmaRilettura();
            return;
        }
        const c = r.codice;
        if (c === 'attendi') {
            attesaDomanda(r.attesaSecondi);
            esitoDomanda('Stai mandando domande troppo in fretta: aspetta qualche secondo e riprova.', 'info');
        } else if (c === 'domande-chiuse' || c === 'domande-spente') {
            domande.aperte = false;
            esitoDomanda(c === 'domande-chiuse' ? 'La diretta è terminata: le domande sono chiuse.' : 'Le domande al relatore non sono attive per questa diretta.', 'info');
        } else if (c === 'disattivato') {
            await esciConMessaggio('disattivato');
            return;
        } else if (c === 'testo' || c === 'altro-dispositivo' || c === 'non-iscritto') {
            esitoDomanda(String(r.msg || 'Non è stato possibile inviare la domanda.'), 'errore');
        } else if (c === 'non-autenticato') {
            esitoDomanda('La sessione è scaduta: ricarica la pagina e accedi di nuovo. Il testo della domanda è rimasto qui.', 'errore');
        } else {
            esitoDomanda('Non è stato possibile inviare la domanda: controlla la connessione e riprova. Il testo è rimasto qui.', 'errore');
        }
        aggiornaBottoneDomanda();
    }

    function preparaDomande() {
        const modulo = $('modulo-domanda');
        if (!modulo) return;
        modulo.addEventListener('submit', e => { e.preventDefault(); inviaDomanda(); });
        $('testo-domanda').addEventListener('input', () => {
            aggiornaContaDomanda();
            if ($('esito-domanda').getAttribute('data-tipo') === 'errore') esitoDomanda('');
        });
        // Ctrl+Invio (Cmd+Invio sul Mac) manda la domanda; Invio da solo va a capo
        $('testo-domanda').addEventListener('keydown', e => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); inviaDomanda(); }
        });
        // tornando sulla pagina: se il timer e' scaduto mentre era nascosta, si rilegge
        document.addEventListener('visibilitychange', () => { if (!document.hidden) programmaRilettura(); });
        aggiornaContaDomanda();
    }

    /* ---------------------------------------------------------------
       PRESENZA (il contatore dei collegati e i minuti per gli attestati)
       ---------------------------------------------------------------
       Un documento per persona e per evento, presenze/{idEvento}_{uid},
       scritto con le regole strette di firestore.rules. L'algoritmo
       (DECISIONI D5 e T4):
       - si scrive solo nelle viste attesa, diretta e pausa, da un'ora
         prima dell'inizio a mezz'ora dopo la fine (e comunque mentre si
         e' in onda, anche se la regia parte in anticipo);
       - il primo segnale parte dopo un ritardo casuale fra 0 e 60 s,
         fissato all'apertura; poi uno ogni 60 s, contati dalla FINE della
         scrittura precedente. Gli aggiornamenti dell'evento non
         ripristinano mai il timer: quando la regia manda in onda, le
         1000 pagine aperte NON scrivono tutte insieme;
       - mai meno di 55 s dopo l'ultimo segnale riuscito (anche di una
         pagina precedente: ricarica) e nemmeno dopo l'ultimo rifiutato,
         una sola scrittura alla volta, niente scritture senza rete, una
         sola scheda per dispositivo;
       - primo segnale della pagina = "nuovo collegamento" (se il
         documento non c'e', lo si crea); poi "continua", con +60 secondi
         solo se l'evento e' in onda. Se si e' rimasti muti per piu' di
         140 s, o se il segnale precedente e' stato rifiutato, di nuovo
         "nuovo collegamento";
       - se le regole rifiutano, si guarda il proprio profilo: account
         disattivato -> messaggio e uscita, subito. "Hai aperto la diretta
         da un altro dispositivo" (eventi a un solo dispositivo) invece
         SOLO dopo DUE rifiuti di fila, il secondo dei quali su un "nuovo
         collegamento" mandato almeno 55 secondi dopo il primo. Un rifiuto
         solo non prova niente: il dispositivo appena entrato (quello
         buono) si vede rifiutare il primo segnale se il vecchio ha
         scritto meno di 50 s prima (le regole lo impongono); un segnale
         rimasto in coda senza rete arriva oltre i 150 s del "continua";
         la regia che mette in pausa proprio in quel momento toglie il
         minuto in piu'. In tutti questi casi il segnale del giro dopo
         (un "nuovo collegamento", un minuto piu' tardi) passa. Il vecchio
         dispositivo invece, soppiantato davvero, si vede rifiutare anche
         quello: esce con il messaggio al secondo giro (un paio di minuti).
       --------------------------------------------------------------- */
    const presenza = {
        attiva: false,
        timer: null,
        inCorso: false,
        primoFatto: false,
        ultimoRiuscito: 0,
        ultimoRifiutato: 0,
        rifiuti: 0,              // segnali rifiutati di fila da questa scheda
        forzaNuovo: false,       // dopo un rifiuto, il segnale successivo e' un "nuovo collegamento"
        scheda: idCasuale(8),
        lucchetto: { nome: '', tenuto: false, chiesto: false, rilascia: null, giro: 0 }
    };
    // una scheda senza il lucchetto scrive solo se le altre tacciono da tanto cosi'
    const SILENZIO_ALTRE_SCHEDE_MS = 90000;

    function tempiPresenza() {
        const p = (CFG && CFG.prove) || null;   // solo in modalita' prove (config.js)
        return {
            ritardo: p && p.ritardoPresenzaMs != null && isFinite(p.ritardoPresenzaMs) ? Math.max(0, Number(p.ritardoPresenzaMs)) : 60000,
            intervallo: p && p.intervalloPresenzaMs != null && isFinite(p.intervalloPresenzaMs) ? Math.max(500, Number(p.intervalloPresenzaMs)) : 60000
        };
    }

    function avviaPresenza() {
        if (presenza.attiva || stato.anteprima || !stato.utente || !stato.idEvento) return;
        presenza.attiva = true;
        presenza.primoFatto = false;
        presenza.ultimoRiuscito = 0;
        presenza.ultimoRifiutato = 0;
        presenza.rifiuti = 0;
        presenza.forzaNuovo = false;
        prendiLucchetto(nomeLucchetto());
        presenza.timer = setTimeout(giroPresenza, casuale(tempiPresenza().ritardo));
    }
    function fermaPresenza() {
        presenza.attiva = false;
        clearTimeout(presenza.timer);
        presenza.timer = null;
        rilasciaLucchetto();
    }

    /* Una sola scheda per dispositivo scrive: di norma quella che tiene il
       lucchetto del browser (navigator.locks). Il lucchetto ha il nome
       dell'evento e della persona: due schede su due eventi diversi non si
       ostacolano. Si rilascia quando la pagina smette di segnalare (uscita,
       cambio di persona, fine dell'evento) e quando la pagina viene chiusa
       o messa da parte (pagehide). E siccome una scheda che lo tiene puo'
       restare sospesa (iPhone: le schede in secondo piano si congelano),
       le altre scrivono comunque se da 90 s nessuna scheda ha lasciato il
       suo segnale in localStorage (la regola dei 50 s evita i doppioni).
       Senza navigator.locks (Safari vecchi) vale solo il segnale. */
    function nomeLucchetto() {
        return 'ngb-presenza-' + stato.idEvento + '_' + (stato.utente ? stato.utente.uid : '');
    }
    function conLucchetti() {
        return !!(navigator.locks && typeof navigator.locks.request === 'function');
    }
    function prendiLucchetto(nome) {
        const l = presenza.lucchetto;
        if (!conLucchetti() || !nome) return;
        if (l.nome === nome && (l.tenuto || l.chiesto)) return;
        rilasciaLucchetto();
        const giro = ++l.giro;
        l.nome = nome;
        l.chiesto = true;
        try {
            navigator.locks.request(nome, { ifAvailable: true }, lucchetto => {
                // nel frattempo la pagina l'ha lasciato (uscita, altro evento): lo si restituisce subito
                if (l.giro !== giro) return undefined;
                l.chiesto = false;
                if (!lucchetto) return undefined;       // lo tiene un'altra scheda
                l.tenuto = true;
                // tenuto finche' qualcuno non chiama l.rilascia()
                return new Promise(risolvi => { l.rilascia = risolvi; });
            }).catch(() => { if (l.giro === giro) l.chiesto = false; });
        } catch (e) { l.chiesto = false; }
    }
    function rilasciaLucchetto() {
        const l = presenza.lucchetto;
        l.giro++;
        const r = l.rilascia;
        l.rilascia = null;
        l.tenuto = false;
        l.chiesto = false;
        l.nome = '';
        if (r) { try { r(); } catch (e) { /* gia' rilasciato */ } }
    }
    function leggiSegnale() {
        try {
            const s = JSON.parse(archivio.leggi(CHIAVE_SEGNALE) || 'null');
            return s && typeof s.quando === 'number' ? s : null;
        } catch (e) { return null; }
    }
    /* altraSchedaAttiva: un'altra scheda di questo dispositivo ha segnalato
       la stessa presenza da meno di 90 s. */
    function questaSchedaScrive(altraSchedaAttiva) {
        if (conLucchetti()) {
            prendiLucchetto(nomeLucchetto());
            if (presenza.lucchetto.tenuto) return true;
        }
        return !altraSchedaAttiva;
    }

    function nellaFinestra(ev) {
        if (!ev) return false;
        if (ev.stato === 'in_onda') return true;
        if (ev.stato === 'terminato') return false;
        const i = ms(ev.inizio);
        const f = ms(ev.fine);
        if (!i || !f) return false;
        const t = Date.now();
        return t >= i - 60 * 60000 && t <= f + 30 * 60000;
    }

    /* La sessione del dispositivo: quella che il servizio ha dato all'accesso.
       Prima localStorage (condiviso fra le schede e le ricariche), poi la
       memoria della pagina: con localStorage bloccato un identificativo
       nuovo a ogni segnale farebbe rifiutare tutti i "continua" (zero
       minuti) e, con "un solo dispositivo", ogni segnale. */
    function ricordaSessione(s) {
        stato.sessione = SESSIONE_VALIDA.test(String(s || '')) ? String(s) : idCasuale(12);
        archivio.scrivi(CHIAVE_SESSIONE, stato.sessione);
    }
    function sessioneDispositivo() {
        const s = archivio.leggi(CHIAVE_SESSIONE);
        if (s && SESSIONE_VALIDA.test(s)) return s;
        if (!stato.sessione) stato.sessione = idCasuale(12);
        archivio.scrivi(CHIAVE_SESSIONE, stato.sessione);
        return stato.sessione;
    }

    async function giroPresenza() {
        presenza.timer = null;
        if (!presenza.attiva) return;
        try { await segnalePresenza(); }
        catch (e) { /* rete o altro: si riprova al giro dopo */ }
        if (presenza.attiva && !presenza.timer) presenza.timer = setTimeout(giroPresenza, tempiPresenza().intervallo);
    }

    async function segnalePresenza() {
        const ev = stato.evento;
        const utente = fb.auth && fb.auth.currentUser;
        if (!presenza.attiva || presenza.inCorso || stato.anteprima || !utente || !fb.F || !ev || !stato.idEvento) return;
        if (['attesa', 'diretta', 'pausa'].indexOf(vista) < 0 || !nellaFinestra(ev)) return;
        if (navigator.onLine === false) return;

        const chiave = stato.idEvento + '_' + utente.uid;
        const adesso = Date.now();
        const s = leggiSegnale();
        const segnale = s && s.chiave === chiave ? s : null;
        const altraSchedaAttiva = !!(segnale && segnale.scheda !== presenza.scheda && adesso - segnale.quando < SILENZIO_ALTRE_SCHEDE_MS);
        // un'altra scheda di questo dispositivo scrive senza rifiuti: la
        // sessione del dispositivo e' buona, i rifiuti di prima non contano piu'
        if (altraSchedaAttiva) presenza.rifiuti = 0;
        // l'ultimo segnale riuscito, di questa scheda o di un'altra (anche di prima di una ricarica)
        const ultimoScritto = Math.max(presenza.ultimoRiuscito, segnale ? segnale.quando : 0);
        const ultimo = Math.max(ultimoScritto, presenza.ultimoRifiutato);
        if (ultimo && adesso - ultimo < 55000) return;
        if (!questaSchedaScrive(altraSchedaAttiva)) return;

        const F = fb.F;
        const rif = F.doc(fb.db, 'presenze', chiave);
        const sessione = sessioneDispositivo();
        const nuovo = presenza.forzaNuovo || !presenza.primoFatto || (presenza.ultimoRiuscito && adesso - presenza.ultimoRiuscito > 140000);
        const piuUnMinuto = ev.stato === 'in_onda' && adesso - ultimoScritto >= 58000;
        const gen = stato.generazione;
        presenza.inCorso = true;
        let esito;
        try {
            esito = nuovo
                ? await nuovoCollegamento(F, rif, utente.uid, stato.idEvento, sessione)
                : await continua(F, rif, sessione, piuUnMinuto);
        } finally {
            presenza.inCorso = false;
        }
        if (gen !== stato.generazione) return;
        if (esito === 'ok') {
            presenza.primoFatto = true;
            presenza.forzaNuovo = false;
            presenza.rifiuti = 0;
            presenza.ultimoRiuscito = Date.now();
            archivio.scrivi(CHIAVE_SEGNALE, JSON.stringify({ scheda: presenza.scheda, quando: presenza.ultimoRiuscito, chiave: chiave }));
        } else if (esito === 'negato') {
            presenza.rifiuti++;
            presenza.forzaNuovo = true;
            presenza.ultimoRifiutato = Date.now();
            await diagnosiPresenza(utente.uid, presenza.rifiuti >= 2, ultimoScritto, gen);
        }
    }

    function negato(e) {
        const c = codiceDi(e);
        return c === 'permission-denied' || c === 'not-found';
    }

    async function nuovoCollegamento(F, rif, uid, idEvento, sessione) {
        try {
            await F.updateDoc(rif, { ultimo: F.serverTimestamp(), collegamenti: F.increment(1), sessione: sessione });
            return 'ok';
        } catch (e) {
            if (!negato(e)) throw e;
        }
        try {
            await F.setDoc(rif, {
                uid: uid, idEvento: idEvento, primo: F.serverTimestamp(), ultimo: F.serverTimestamp(),
                secondi: 0, collegamenti: 1, sessione: sessione
            });
            return 'ok';
        } catch (e) {
            if (!negato(e)) throw e;
        }
        // come ultima prova un "continua" senza minuti
        return continua(F, rif, sessione, false);
    }

    async function continua(F, rif, sessione, piuUnMinuto) {
        const dati = { ultimo: F.serverTimestamp(), sessione: sessione };
        if (piuUnMinuto) dati.secondi = F.increment(60);
        try {
            await F.updateDoc(rif, dati);
            return 'ok';
        } catch (e) {
            if (!negato(e)) throw e;
        }
        if (!piuUnMinuto) return 'negato';
        /* Il minuto in piu' vale solo se l'evento e' in onda nel momento in
           cui la scrittura arriva (le regole lo rileggono): se la regia ha
           appena messo in pausa o terminato, il segnale senza minuto passa, e
           il rifiuto non va contato. */
        try {
            await F.updateDoc(rif, { ultimo: F.serverTimestamp(), sessione: sessione });
            return 'ok';
        } catch (e) {
            if (negato(e)) return 'negato';
            throw e;
        }
    }

    /* confermato: e' il secondo rifiuto di fila (vedi sopra). ultimoScritto:
       l'ultimo segnale riuscito conosciuto da questo dispositivo. */
    async function diagnosiPresenza(uid, confermato, ultimoScritto, gen) {
        // un segnale riuscito da meno di un minuto (ricarica, altra scheda):
        // il rifiuto e' per i tempi delle regole, non per la persona
        if (ultimoScritto && Date.now() - ultimoScritto < 60000) return;
        const F = fb.F;
        let p = null;
        try {
            const snap = await F.getDoc(F.doc(fb.db, 'partecipanti', uid));
            p = snap.exists() ? snap.data() : null;
        } catch (e) { return; }
        if (gen !== stato.generazione) return;
        // l'account disattivato si vede dal profilo, scritto dal server: basta un rifiuto
        if (!p || p.stato === 'disattivato') { await esciConMessaggio('disattivato'); return; }
        // e cosi' l'evento tolto (iscrizione annullata dal sito, tolta dal gestore): basta un rifiuto
        if (stato.idEvento && eventiDelProfilo(p).indexOf(stato.idEvento) < 0) { await esciConMessaggio('evento-tolto'); return; }
        if (confermato && stato.evento && stato.evento.unSoloDispositivo === true) await esciConMessaggio('altro-dispositivo');
    }

    /* ---------------------------------------------------------------
       CONNESSIONE
       ---------------------------------------------------------------
       Avviso "Connessione persa" solo dopo 5 secondi di assenza (niente
       lampeggi per un attimo di rete che manca). Firestore si ricollega
       da solo; il video, se era in errore, riparte appena torna la rete.

       Dove sta l'avviso: nelle viste senza video e' un riquadro fisso in
       basso; nella vista della diretta invece entra nel riquadro del
       video, in cima, SOPRA l'area del video (non davanti: il video si
       sposta un poco in giu' finche' la rete manca). Fisso in basso
       copriva il video (telefono in orizzontale) o i comandi (e
       intercettava i tocchi), e davanti al video non va mai niente. In
       cima al riquadro si vede sempre: sul telefono in verticale, in
       orizzontale (dove quello che sta sotto il video resta fuori dallo
       schermo) e a schermo intero. L'avviso non e' una "regione live"
       (compare gia' pieno: molti lettori di schermo non lo leggerebbero):
       lo si annuncia a parte, e cosi' il ritorno. */
    const rete = { daCache: false, erroreLettura: false, persaDa: 0, timer: null, avvisata: false };
    function segnaCache(daCache) {
        if (rete.daCache === daCache) return;
        rete.daCache = daCache;
        aggiornaConnessione();
        // Firestore di nuovo collegato: anche la rete del dispositivo e' tornata (vedi reteDelDispositivoGiu)
        if (!daCache) reteTornata();
    }
    function mostraAvvisoConnessione(si) {
        mostra('avviso-connessione', si);
        if (si && !rete.avvisata) annuncia('Connessione persa: nuovo tentativo in corso.');
        else if (!si && rete.avvisata) annuncia('Connessione ritrovata.');
        rete.avvisata = si;
    }
    function aggiornaConnessione() {
        const persa = navigator.onLine === false || rete.daCache || rete.erroreLettura;
        clearTimeout(rete.timer);
        rete.timer = null;
        if (!persa) {
            rete.persaDa = 0;
            mostraAvvisoConnessione(false);
            return;
        }
        if (!rete.persaDa) rete.persaDa = Date.now();
        const manca = 5000 - (Date.now() - rete.persaDa);
        if (manca <= 0) mostraAvvisoConnessione(true);
        else rete.timer = setTimeout(aggiornaConnessione, manca + 20);
    }
    function posizionaAvvisoConnessione() {
        const avviso = $('avviso-connessione');
        const riquadro = $('riquadro-video');
        if (!avviso || !riquadro) return;
        if (vista === 'diretta') {
            if (avviso.parentNode !== riquadro) riquadro.insertBefore(avviso, $('area-video'));
        } else if (avviso.parentNode === riquadro) {
            document.body.insertBefore(avviso, $('dialogo-conferma'));
        }
    }
    function preparaRete() {
        window.addEventListener('offline', aggiornaConnessione);
        window.addEventListener('online', () => {
            aggiornaConnessione();
            // la rete e' tornata: il video riprova subito, e il tempo senza rete non conta per la riserva
            reteTornata();
        });
        // la pagina si chiude o va in secondo piano per sempre: il lucchetto della presenza passa alle altre schede
        window.addEventListener('pagehide', rilasciaLucchetto);
    }

    /* I componenti di Firebase (da gstatic) non si sono scaricati. Quasi
       sempre e' la rete (debole o assente all'apertura): allora si dice
       quello, e si riprova da soli ricaricando la pagina (un import() fallito
       resta ricordato dal browser per tutta la vita della pagina: il nuovo
       tentativo sicuro e' la ricarica), appena torna la rete oppure dopo
       un'attesa che cresce a ogni fallimento (20 s, 40 s... fino a 5 minuti).
       "Il browser non e' aggiornato" resta per gli errori del codice
       (SyntaxError: un browser che non capisce l'SDK). */
    function erroreDiRete(e) {
        const nome = String((e && e.name) || '');
        if (nome === 'SyntaxError') return false;
        if (navigator.onLine === false) return true;
        return nome === 'TypeError' || /fetch|network|failed to load|importing a module|dynamically imported/i.test(String((e && e.message) || ''));
    }
    let ricaricaProgrammata = false;
    function sdkNonCaricato(e) {
        if (!erroreDiRete(e)) { mostraMessaggio('browser'); return; }
        mostraMessaggio('sdk-rete');
        if (ricaricaProgrammata) return;
        ricaricaProgrammata = true;
        let volte = 0;
        try { volte = Number(sessionStorage.getItem(CHIAVE_RIPROVA_SDK)) || 0; } catch (err) { volte = 0; }
        try { sessionStorage.setItem(CHIAVE_RIPROVA_SDK, String(volte + 1)); } catch (err) { /* niente */ }
        const attesa = Math.min(300000, 20000 * Math.pow(2, Math.min(volte, 4)));
        window.addEventListener('online', () => location.reload(), { once: true });
        const prova = () => {
            // senza rete una ricarica mostrerebbe la pagina d'errore del browser, che non riprova piu'
            if (navigator.onLine === false) { setTimeout(prova, 5000); return; }
            location.reload();
        };
        setTimeout(prova, attesa);
    }
    function sdkCaricato() {
        try { sessionStorage.removeItem(CHIAVE_RIPROVA_SDK); } catch (e) { /* niente */ }
    }

    /* ---------------------------------------------------------------
       CONFERME (accessibili: focus dentro, Esc, clic sullo sfondo)
       --------------------------------------------------------------- */
    function chiediConferma(o) {
        return new Promise(risolvi => {
            const d = $('dialogo-conferma');
            testo('dialogo-titolo', o.titolo);
            testo('dialogo-testo', o.testo);
            testo('btn-conferma-si', o.si);
            testo('btn-conferma-no', o.no);
            const prima = document.activeElement;
            d.hidden = false;
            const bottoni = [$('btn-conferma-no'), $('btn-conferma-si')];
            function chiudi(valore) {
                d.hidden = true;
                document.removeEventListener('keydown', tastiDialogo, true);
                d.removeEventListener('click', clic);
                if (prima && typeof prima.focus === 'function' && document.contains(prima)) { try { prima.focus({ preventScroll: true }); } catch (e) { /* niente */ } }
                risolvi(valore);
            }
            function tastiDialogo(e) {
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudi(false); return; }
                if (e.key === 'Tab') {
                    const i = bottoni.indexOf(document.activeElement);
                    e.preventDefault();
                    bottoni[(i + (e.shiftKey ? bottoni.length - 1 : 1)) % bottoni.length].focus();
                }
            }
            function clic(e) {
                if (e.target.closest('#btn-conferma-si')) chiudi(true);
                else if (e.target.closest('#btn-conferma-no') || e.target.closest('[data-chiudi-dialogo]')) chiudi(false);
            }
            document.addEventListener('keydown', tastiDialogo, true);
            d.addEventListener('click', clic);
            // il fuoco sul "no": un Invio di troppo non fa niente di irreversibile
            bottoni[0].focus();
        });
    }

    /* ---------------------------------------------------------------
       AVVIO DELLA PAGINA DELLA DIRETTA
       --------------------------------------------------------------- */
    async function avviaDiretta() {
        preparaAssistenza();
        preparaIscrizione();
        preparaModuli();
        preparaComandi();
        preparaDifferita();
        preparaRete();
        preparaDomande();
        $('btn-esci').addEventListener('click', async () => {
            if (stato.anteprima) { chiudiAnteprima(); return; }
            // un gestore entrato qui (vista 'gestore': la sessione di prima, nell'app dei partecipanti) esce solo da qui:
            // la gestione ha la sua sessione (app "gestione") e resta collegata
            const si = await chiediConferma(vista === 'gestore' ? {
                titolo: 'Vuoi uscire?',
                testo: 'Uscirai solo da questa pagina: la gestione, se è aperta, resta collegata.',
                si: 'Esci', no: 'Resta'
            } : {
                titolo: 'Vuoi uscire dalla diretta?',
                testo: 'Per rientrare ti serviranno di nuovo la tua email e la password.',
                si: 'Esci', no: 'Resta'
            });
            if (si) esci();
        });

        if (!configurata()) { mostraMessaggio('non-configurata'); return; }
        try {
            await preparaAuth();
        } catch (e) {
            sdkNonCaricato(e);
            return;
        }
        fb.A.onAuthStateChanged(fb.auth, u => { gestisciUtente(u); });
    }

    /* ---------------------------------------------------------------
       REIMPOSTAZIONE DELLA PASSWORD (/diretta/reimposta.html)
       ---------------------------------------------------------------
       Il collegamento arriva per email: reimposta.html?oobCode=...
       (&per=gestione per i gestori). Il collegamento non porta l'email della
       persona (niente indirizzi negli URL) e l'email tecnica dietro
       l'account, quella che conosce Firebase, non si vede mai (DECISIONI
       D1): il campo «Email» riprende l'ultima email usata su questo
       dispositivo e la persona la puo' scrivere o correggere. Dopo il
       salvataggio, con l'email si entra da soli nella diretta con la nuova
       password (R24); senza, o se l'email non e' quella giusta, si entra a
       mano. Il gestore vede la sua email (quella vera del suo account). */
    async function avviaReimposta() {
        preparaAssistenza();
        const par = new URLSearchParams(location.search);
        const oob = par.get('oobCode') || '';
        const perGestione = par.get('per') === 'gestione';
        // l'evento dell'account (il servizio lo mette nel collegamento): dopo la nuova password si entra li'
        const delCollegamento = perGestione ? '' : eventoDalLink(par.get('e') || '');
        const ev = ID_EVENTO_VALIDO.test(delCollegamento) ? delCollegamento : '';
        const destinazione = perGestione ? '/diretta/gestione/' : '/diretta/' + (ev ? '?e=' + encodeURIComponent(eventoNelLink(ev)) : '');
        const nuovoCollegamento = perGestione ? '/diretta/gestione/' : '/diretta/?dimenticata=1' + (ev ? '&e=' + encodeURIComponent(eventoNelLink(ev)) : '');

        function avviso(t, tipo) { msg('msg-reimposta', t, tipo); }
        function mostraScaduto() {
            mostra('form-reimposta', false);
            testo('reimposta-sottotitolo', 'Il collegamento è scaduto o è già stato usato.');
            avviso('Per sicurezza ogni collegamento vale un\'ora e si può usare una volta sola. Chiedine uno nuovo: arriva in pochi minuti.', 'info');
            const a = $('link-nuovo-collegamento');
            a.setAttribute('href', nuovoCollegamento);
            a.hidden = false;
        }

        $('link-reimposta-accesso').setAttribute('href', perGestione ? '/diretta/gestione/' : destinazione);
        $('btn-mostra-nuova').addEventListener('click', () => {
            const b = $('btn-mostra-nuova');
            const visibili = b.getAttribute('aria-pressed') !== 'true';
            ['campo-nuova', 'campo-ripeti'].forEach(id => { $(id).type = visibili ? 'text' : 'password'; });
            b.setAttribute('aria-pressed', String(visibili));
            b.setAttribute('aria-label', visibili ? 'Nascondi le password' : 'Mostra le password');
        });

        if (!configurata()) { testo('reimposta-sottotitolo', 'La pagina non è ancora configurata.'); return; }
        if (!oob) {
            testo('reimposta-sottotitolo', 'Il collegamento non è completo.');
            avviso('Apri il collegamento direttamente dall\'email, oppure chiedine uno nuovo.', 'info');
            $('link-nuovo-collegamento').setAttribute('href', nuovoCollegamento);
            mostra('link-nuovo-collegamento', true);
            return;
        }
        try {
            await preparaAuth();
        } catch (e) {
            // come nella pagina della diretta: quasi sempre e' la rete, non il browser
            testo('reimposta-sottotitolo', erroreDiRete(e)
                ? 'Non riusciamo a caricare la pagina: controlla la connessione a internet e ricarica la pagina.'
                : 'Il browser non è aggiornato: prova con Chrome, Safari, Edge o Firefox recenti.');
            return;
        }
        let email = '';
        try {
            email = await fb.A.verifyPasswordResetCode(fb.auth, oob);
        } catch (e) {
            const c = codiceDi(e);
            if (c === 'auth/network-request-failed') {
                testo('reimposta-sottotitolo', 'Non riusciamo a verificare il collegamento: controlla la connessione e ricarica la pagina.');
                return;
            }
            mostraScaduto();
            return;
        }

        // il gestore: la sua email vera, da leggere; il partecipante: la sua, da scrivere o correggere
        const campoEmail = $('email-reset');
        if (perGestione) {
            campoEmail.value = email;
            campoEmail.readOnly = true;
            mostra('aiuto-email-reset', false);
            campoEmail.removeAttribute('aria-describedby');
        } else {
            campoEmail.value = emailRicordata();
        }
        testo('reimposta-sottotitolo', perGestione ? 'La userai per entrare nella gestione della diretta.'
            : 'La userai per entrare nella diretta, insieme alla tua email.');
        mostra('form-reimposta', true);
        try { $('campo-nuova').focus({ preventScroll: true }); } catch (e) { /* niente */ }

        $('form-reimposta').addEventListener('submit', async ev => {
            ev.preventDefault();
            const p1 = $('campo-nuova').value;
            const p2 = $('campo-ripeti').value;
            if (p1.length < 8) { avviso('La password deve avere almeno 8 caratteri.', 'errore'); $('campo-nuova').focus(); return; }
            if (!/[A-Za-z]/.test(p1) || !/\d/.test(p1)) { avviso('La password deve contenere almeno una lettera e un numero.', 'errore'); $('campo-nuova').focus(); return; }
            if (p1 !== p2) { avviso('Le due password non coincidono: riscrivila uguale nel secondo campo.', 'errore'); $('campo-ripeti').focus(); return; }
            const b = $('btn-salva-password');
            b.disabled = true;
            testo(b.querySelector('.btn-testo'), 'Salvataggio…');
            avviso('');
            try {
                await fb.A.confirmPasswordReset(fb.auth, oob, p1);
            } catch (e) {
                b.disabled = false;
                testo(b.querySelector('.btn-testo'), 'Salva la password');
                const c = codiceDi(e);
                if (c === 'auth/expired-action-code' || c === 'auth/invalid-action-code') { mostraScaduto(); return; }
                if (c === 'auth/weak-password') { avviso('La password è troppo semplice: scegline una più lunga.', 'errore'); return; }
                if (c === 'auth/network-request-failed') { avviso('Connessione assente: controlla la rete e riprova.', 'errore'); return; }
                avviso('Non è stato possibile salvare la password. Riprova tra poco.', 'errore');
                return;
            }
            mostra('form-reimposta', false);
            testo('reimposta-sottotitolo', 'Password salvata.');
            const vai = $('link-dopo-reimposta');
            vai.setAttribute('href', destinazione);
            testo(vai, perGestione ? 'Vai alla gestione' : 'Vai alla diretta');

            const emailPersona = perGestione ? '' : emailPulita(campoEmail.value);
            if (perGestione || !emailPersona) {
                avviso(perGestione ? 'Ora puoi entrare nella gestione con la nuova password.' : 'Ora puoi entrare nella diretta con la tua email e la nuova password.', 'ok');
                mostra('link-dopo-reimposta', true);
                return;
            }
            // R24: si entra da soli, come se la persona avesse scritto email e password
            avviso('Password salvata. Ti stiamo portando nella diretta…', 'ok');
            const r = await chiamaServizio({ azione: 'entra', email: emailPersona, password: p1, idEvento: ev || undefined });
            if (r.ok && r.token) {
                try {
                    ricordaSessione(r.sessione);
                    archivio.scrivi(CHIAVE_EMAIL, emailPersona);
                    await fb.A.signInWithCustomToken(fb.auth, r.token);
                    // l'evento su cui il servizio ha deciso all'accesso: la diretta apre quello
                    const e = String(r.idEvento || '');
                    location.replace('/diretta/' + (ID_EVENTO_VALIDO.test(e) ? '?e=' + encodeURIComponent(eventoNelLink(e)) : ''));
                    return;
                } catch (e) { /* sotto: si entra a mano */ }
            }
            avviso('Password salvata. Ora puoi entrare nella diretta con la tua email e la nuova password.', 'ok');
            mostra('link-dopo-reimposta', true);
        });
    }

    /* ---------------------------------------------------------------
       VIA
       --------------------------------------------------------------- */
    function via() {
        if (PAGINA === 'reimposta') avviaReimposta();
        else avviaDiretta();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', via);
    else via();
})();
