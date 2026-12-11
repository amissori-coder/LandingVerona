/* ============================================================
   PROVE - la pagina della diretta (/diretta/) nel browser vero
   ------------------------------------------------------------
       node diretta/prove/pagina.prova.js

   Da sola avvia (e alla fine ferma) gli emulatori Firebase e il sito
   in locale, sulle porte di questa prova:
       emulatori  firestore 8480, auth 9480
       sito       http://127.0.0.1:8490/   (server-locale.js --api 3480)
   Se sono gia' accesi (per esempio lanciati a mano), li usa e non li
   tocca.

   Il servizio di accesso lo fa la prova stessa: le chiamate a
   http://127.0.0.1:3480/api/diretta-accesso vengono intercettate
   (context.route) e la risposta 'entra' porta un gettone VERO creato
   con firebase-admin sull'emulatore. Tutto il resto e' vero: le
   regole di Firestore, l'SDK di Firebase da gstatic, l'ascolto
   dell'evento, le scritture di presenza, la CSP della pagina, il
   player (player-webtv.js con hls.js).
   Il video arriva dalla WEB TV FINTA di flusso-prova.js
   (https://webtv.prova.test): una diretta HLS vera trasmessa da
   ffmpeg (VP9 + Opus, 360p e 180p, segmenti da 2 secondi, finestra
   di 40 s: niente barra per tornare indietro). Serve ffmpeg (quello
   di sistema, FFMPEG=/percorso, oppure pip install imageio-ffmpeg).
   Qui gli eventi non hanno «Tipo di player» (come quelli salvati prima
   delle due modalita'): con un link .m3u8 la pagina sceglie da sola il
   flusso diretto (modalita' B), con l'indirizzo del player di Azoto la
   modalita' A. I casi della web TV (riserva, flusso pubblico con la
   finestra per tornare indietro, DASH, link firmati) e quelli della
   modalita' A con il servizio vero (cambio d'indirizzo, A -> B -> A, i
   15 secondi, lo schermo intero, il 16:9) li prova webtv.prova.js, con
   il servizio vero come regia; il percorso completo in modalita' A,
   e2e.prova.js.

   Chromium, due dispositivi: computer 1366x900 e "iPhone" 390x844
   (isMobile, hasTouch, user agent di Safari su iPhone, e SENZA le API
   di schermo intero, come su iPhone: si prova lo pseudo schermo intero).

   COSA DIMOSTRA. Si entra con l'EMAIL: la pagina di accesso ha il campo
   «Email» (type=email, autocomplete=username, inputmode=email),
   «Password», «Entra» e «Password dimenticata?»; la frase «Non sei ancora
   iscritto? Iscriviti qui.» (sotto il pulsante, e sotto la risposta di
   «Password dimenticata?») compare solo con un modulo in config.iscrizione:
   oggi e' vuoto, il webinar del 10 dicembre 2026 e' su invito, e la frase
   resta nascosta (hidden, collegamenti senza href); con un evento pubblico
   tornerebbe, e queste prove andrebbero riadattate (lo dicono da sole);
   un testo che non e' un'email (il vecchio nome utente) non parte;
   «Email o password non corretti.»; accesso scrivendo
   "Mario.Rossi@Esempio.IT" (al servizio va mario.rossi@esempio.it, mai un
   nome utente); nella testata nome e cognome; vista di attesa con conto alla rovescia e programma; la
   regia (qui firebase-admin) manda in onda e la pagina passa da sola
   alla diretta: il video della web TV scorre nel NOSTRO <video>
   (playsinline, muto all'avvio, senza i comandi del browser, con
   controlsList="nodownload", senza picture-in-picture, senza menu del
   tasto destro), «IN DIRETTA» rosso, la scelta della qualita'
   (Automatica, 360p, 180p: cambia davvero le righe del video); il
   grande «Attiva l'audio»; play/pausa (in pausa il video e' nascosto e
   al suo posto c'e' la nostra schermata, con «Torna in diretta»);
   tasti spazio, F, M e frecce con il fuoco sul lettore (dopo un clic
   sul video); schermo intero (anche finto, su iPhone); «Torna in diretta» dopo la pausa riporta al punto live;
   cambio del link durante la diretta senza ricaricare (stesso <video>,
   nessun ascolto Firestore in piu'); un link non valido («Video non
   disponibile», chiaro, e la pagina non si rompe); connessione persa e
   ritrovata; la presenza scritta dopo il ritardo casuale; ricarica
   senza nuovo accesso; pausa dell'evento con l'avviso a tutti; fine;
   ritorno in onda dopo la fine; Esci con conferma (l'email resta
   scritta); password dimenticata con l'email (la risposta e' sempre la
   stessa, con Spam o Promozioni e «Non sei ancora iscritto? Iscriviti
   qui.»); reimpostazione della password (il collegamento non porta
   l'email: il campo riprende l'ultima usata sul dispositivo; con l'email
   si entra da soli, senza si entra a mano; anche con un collegamento
   scaduto). E nessuna violazione della CSP.

   LA MODALITA' A (il player di Azoto finto di flusso-prova.js, mai la
   rete vera di Azoto), con la regia che scrive qui il documento
   dell'evento: un evento di prima senza «Tipo di player» con
   l'indirizzo di Azoto passa da solo al player di Azoto (iframe);
   in onda senza indirizzo «Il video sta per arrivare» (niente iframe,
   nessuna richiesta ad Azoto); un indirizzo che non e' di Azoto (un
   altro sito, javascript:, un host che finge di essere Azoto) «Video
   non disponibile», niente iframe e nessuna richiesta a quel sito; il
   player che non risponde mai (/cloudtv/lento/): a 15 s l'avviso sotto
   il riquadro, «Ricarica il video» ricrea solo l'iframe; la CSP blocca
   un iframe di qualunque altro sito (frame-src solo YouTube, Castr, Mux
   e Azoto); il player di Castr: a «Vai in onda» la sigla, sotto nessun
   iframe, poi il player (finto: Playwright risponde al posto di Castr);
   la differita da Castr, da Mux (finto anche lui) e da YouTube.

   E I CASI DELLA REVISIONE (ognuno falliva prima delle correzioni):
   - un solo dispositivo, DUE contesti veri: A entra e segnala, B entra
     entro 50 s (il suo primo segnale e' rifiutato dalle regole): B
     resta dentro, A esce con "altro dispositivo" al secondo rifiuto;
   - il lucchetto della presenza: due schede su due eventi diversi
     scrivono entrambe; con la scheda che tiene il lucchetto congelata
     (come su iPhone in secondo piano) l'altra scrive dopo 90 s;
   - localStorage bloccato: la sessione resta quella dell'accesso e i
     minuti si contano;
   - player che nasce lento (hls.js che arriva dopo 6 s): niente
     "Avvia la diretta" prima del tempo e mai il video visibile sotto
     una nostra schermata; "Avvia la diretta" vero (autoplay bloccato
     dal browser) al posto del video;
   - audio rifiutato dal browser: "Attiva l'audio" ricompare e il muto
     dice il vero; pausa imposta dal browser (Safari): il video resta
     toccabile;
   - anteprima del gestore: "Chiudi l'anteprima" non scollega la
     gestione aperta nell'altra scheda;
   - iscrizione annullata dal sito con la pagina aperta (il servizio vero,
     ritiraDaModulo, sugli stessi emulatori): il token dice ancora
     l'evento, ma le regole (eventiTolti) rifiutano il segnale di
     presenza e la pagina dice «Non sei più iscritto a questa diretta»;
     rientrando, lo stesso messaggio;
   - 403 'nessun-evento' e 403 'altro-evento' all'accesso (le credenziali di
     un altro evento: il messaggio del servizio); collegati con l'account di
     un evento e il link di un ALTRO (&e=): si esce e si chiede di entrare
     con le credenziali di quella diretta (nessun altro evento al suo posto);
     &e= mandato al servizio; il link
     ?dimenticata=1 (un vecchio ?u=<nome utente> non si scrive nel campo
     dell'email, e da collegati si toglie dall'indirizzo); SDK di Firebase non scaricato (rete: nuovo
     tentativo; codice rotto: "browser non aggiornato");
   - "Connessione persa" mai davanti al video o ai comandi; avviso della
     regia a schermo intero; pulsanti di almeno 48 px e "Torna in
     diretta" con il suo nome anche sul telefono (dove si legge «Live»).
   Screenshot in risultati/screenshot-pagina/. Esce con 1 se qualcosa
   e' rosso.
   ============================================================ */
'use strict';
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const PORTE = { firestore: 8480, auth: 9480, api: 3480, statico: 8490 };
const PROGETTO = 'demo-ngb-eventi';
const EVENTO = 'napoli-2026';
const SITO = 'http://127.0.0.1:' + PORTE.statico;
const API = 'http://127.0.0.1:' + PORTE.api + '/api';
const DOMINIO_TECNICO = 'utenti.diretta.nextgenerationbusiness.it';
const FOTO = path.resolve(__dirname, 'risultati/screenshot-pagina');
fs.mkdirSync(FOTO, { recursive: true });

process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:' + PORTE.firestore;
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:' + PORTE.auth;
// il servizio VERO della diretta, solo per l'annullamento dal sito (lib/diretta-iscrizione.js, ritiraDaModulo), sugli stessi emulatori
process.env.DIRETTA_EMULATORE = '1';
process.env.DIRETTA_PROGETTO = PROGETTO;
const admin = require(path.resolve(__dirname, '../../email-service/node_modules/firebase-admin'));
const ISCRIZIONE = require(path.resolve(__dirname, '../../email-service/lib/diretta-iscrizione'));
const { contesto: contestoDiretta } = require(path.resolve(__dirname, '../../email-service/lib/diretta-firebase'));
const { chromium } = require('playwright');
const { preparaContesto } = require('./rete-prove');
const F = require('./flusso-prova');

// la web TV finta: il link principale e un secondo link (per il cambio durante la diretta)
const CARTELLA_WEBTV = path.resolve(__dirname, 'risultati/webtv-prova-pagina');
const LINK = F.WEBTV + '/live/master.m3u8';
const LINK_NUOVO = F.WEBTV + '/riserva/master.m3u8';

// i testi dell'accesso con l'email (contratto: si entra con l'email e la password ricevuta via email)
const RISPOSTA_DIMENTICATA = 'Se l\'indirizzo è iscritto alla diretta, tra poco ricevi un\'email con il collegamento '
    + 'per scegliere una nuova password. Controlla anche nella cartella Spam o Promozioni.';
/* La frase per chi non e' iscritto e il modulo a cui porta, `iscrizione` in
   diretta/config.js (letto qui dal file). OGGI E' VUOTO: il webinar del 10
   dicembre 2026 e' su invito e la pagina di accesso non deve dire dove ci si
   iscrive, quindi la frase resta nascosta (hidden) e i collegamenti sono
   senza href. Con un evento pubblico (per Napoli era
   '/napoli_ottobre_2026/#accreditamento') «Iscriviti qui» ricompare con
   quell'indirizzo, sotto il pulsante «Entra» e sotto la risposta di
   «Password dimenticata?»: le prove della frase andrebbero riadattate, e lo
   dicono da sole (controllano che il valore sia ancora vuoto). */
const FRASE_ISCRIZIONE = 'Non sei ancora iscritto? Iscriviti qui.';
// la sigla d'apertura (diretta/sigla.js, uno script del browser): la sua durata, come la calcola la pagina
const NGBSigla = (() => { const c = { window: {}, document: {} }; require('vm').runInNewContext(fs.readFileSync(path.resolve(__dirname, '../sigla.js'), 'utf8'), c); return c.window.NGBSigla; })();
const MODULO_ISCRIZIONE = (/\n\s*iscrizione: '([^']*)'/.exec(fs.readFileSync(path.resolve(__dirname, '../config.js'), 'utf8')) || [])[1];

const pausa = ms => new Promise(r => setTimeout(r, ms));

/* Il browser non esce MAI in rete da solo: quello che serve lo danno le
   regole di rete-prove.js e flusso-prova.js (context.route). Senza proxy
   e senza DNS (tranne 127.0.0.1) qualunque richiesta sfuggita alle regole
   fallisce invece di uscire: mai la rete vera di Azoto (il 25/09 il
   rimando 301 del player finto sfuggiva alle regole e andava verso
   l'Azoto vero; ora lo segue instradaAzoto, e questa e' la rete di
   sicurezza). */
// il Chromium di chi ha scritto le prove; se manca, quello installato (il
// collegamento /opt/pw-browsers/chromium); altrimenti quello di Playwright
const CHROMIUM = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome', '/opt/pw-browsers/chromium'].find(p => fs.existsSync(p));
const LANCIO = Object.assign(CHROMIUM ? { executablePath: CHROMIUM } : {}, {
    args: ['--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
});

/* ---------- esito delle prove ---------- */
let verdi = 0, rossi = 0;
const rossiElenco = [];
async function prova(descrizione, fn) {
    try {
        await fn();
        verdi++;
        console.log('  ok  ' + descrizione);
    } catch (e) {
        rossi++;
        rossiElenco.push(descrizione);
        console.log('ROSSO ' + descrizione + '\n       ' + String((e && e.message) || e).split('\n').slice(0, 3).join('\n       '));
    }
}
function vero(cond, messaggio) { if (!cond) throw new Error(messaggio || 'condizione falsa'); }
async function aspetta(fn, ms, cosa) {
    const t0 = Date.now();
    for (;;) {
        let v;
        try { v = await fn(); } catch (e) { v = null; }
        if (v) return v;
        if (Date.now() - t0 > ms) throw new Error('tempo scaduto (' + ms + ' ms): ' + cosa);
        await pausa(100);
    }
}

/* ---------- processi di appoggio (emulatori e sito) ---------- */
const figli = [];
function portaOccupata(porta) {
    return new Promise(risolvi => {
        const s = net.connect({ host: '127.0.0.1', port: porta });
        s.once('connect', () => { s.destroy(); risolvi(true); });
        s.once('error', () => risolvi(false));
    });
}
function avvia(nome, argomenti, rigaPronto, tempoMax, comando, cartella) {
    return new Promise((risolvi, rifiuta) => {
        const f = spawn(comando || process.execPath, argomenti, {
            cwd: cartella || __dirname, stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { FORCE_COLOR: '0' })
        });
        figli.push({ nome, f });
        let uscita = '';
        const timer = setTimeout(() => rifiuta(new Error(nome + ' non parte:\n' + uscita.slice(-2000))), tempoMax);
        const leggi = d => {
            uscita += d.toString();
            if (uscita.indexOf(rigaPronto) >= 0) { clearTimeout(timer); risolvi(f); }
        };
        f.stdout.on('data', leggi);
        f.stderr.on('data', leggi);
        f.on('exit', c => { clearTimeout(timer); rifiuta(new Error(nome + ' uscito (' + c + '):\n' + uscita.slice(-2000))); });
    });
}
async function portaLibera(da, escluse) {
    for (let p = da; p < da + 400; p++) {
        if (escluse.indexOf(p) < 0 && !(await portaOccupata(p))) return p;
    }
    throw new Error('nessuna porta libera dopo ' + da);
}
/* Gli emulatori, con le regole VERE della diretta. Prima con avvia-emulatori.js
   (il modo comune a tutte le prove); se una delle porte "di servizio" che quel
   file ricava da quella di Firestore (hub 4400+scarto, log 4500+scarto) e' gia'
   presa da un'altra prova che gira insieme (succede: il log di 8480 e l'hub di
   8580 sono entrambi 4900), si parte con le stesse regole e porte di servizio
   libere scelte qui. Le porte di Firestore e Auth restano quelle della prova. */
async function avviaEmulatori() {
    try {
        await avvia('emulatori', ['avvia-emulatori.js', '--firestore', String(PORTE.firestore), '--auth', String(PORTE.auth)], 'EMULATORI PRONTI', 120000);
        return;
    } catch (e) {
        if (!/port taken|could not start/i.test(String(e.message))) throw e;
        console.log('   (porte di servizio degli emulatori occupate da un\'altra prova: se ne scelgono di libere)');
    }
    const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'ngb-emulatori-pagina-'));
    fs.copyFileSync(path.resolve(__dirname, '../firebase/firestore.rules'), path.join(cartella, 'firestore.rules'));
    const hub = await portaLibera(4481, []);
    const log = await portaLibera(hub + 1, [hub]);
    const ws = await portaLibera(9551, [hub, log]);
    fs.writeFileSync(path.join(cartella, 'firebase.json'), JSON.stringify({
        firestore: { rules: 'firestore.rules' },
        emulators: {
            auth: { port: PORTE.auth, host: '127.0.0.1' },
            firestore: { port: PORTE.firestore, host: '127.0.0.1', websocketPort: ws },
            hub: { port: hub, host: '127.0.0.1' },
            logging: { port: log, host: '127.0.0.1' },
            ui: { enabled: false }
        }
    }));
    await avvia('emulatori (porte di riserva)', ['emulators:start', '--only', 'auth,firestore', '--project', PROGETTO],
        'All emulators ready', 120000, path.resolve(__dirname, 'node_modules/.bin/firebase'), cartella);
}
async function fermaFigli() {
    for (const { f } of figli.reverse()) {
        if (f.exitCode != null) continue;
        await new Promise(risolvi => {
            const t = setTimeout(() => { try { f.kill('SIGKILL'); } catch (e) { /* gia' fermo */ } risolvi(); }, 15000);
            f.once('exit', () => { clearTimeout(t); risolvi(); });
            try { f.kill('SIGINT'); } catch (e) { clearTimeout(t); risolvi(); }
        });
    }
}

/* ---------- il video nella pagina ---------- */
// il <video> e il riquadro: che cosa si vede adesso
const statoVideo = page => page.evaluate(() => {
    const v = document.querySelector('#video-player video');
    const a = document.getElementById('area-video');
    const sv = document.getElementById('schermo-video');
    return {
        presente: !!v,
        t: v ? v.currentTime : 0,
        fermo: v ? v.paused : true,
        muto: v ? v.muted : true,
        volume: v ? Math.round(v.volume * 100) : 0,
        h: v ? v.videoHeight : 0,
        visibile: v ? getComputedStyle(v).visibility === 'visible' : false,
        bordo: v && v.seekable.length ? v.seekable.end(v.seekable.length - 1) : 0,
        schermata: a ? a.getAttribute('data-schermata') : '',
        tipo: sv && !sv.hidden ? sv.getAttribute('data-tipo') : ''
    };
});
// il video scorre: visibile, in riproduzione, il tempo avanza e nessuna nostra schermata davanti
async function videoVa(page, ms, cosa) {
    return aspetta(async () => {
        const a = await statoVideo(page);
        if (!a.presente || a.fermo || !a.visibile || a.schermata !== 'video') return null;
        await pausa(1200);
        const b = await statoVideo(page);
        return !b.fermo && b.visibile && b.schermata === 'video' && b.t > a.t + 0.4 ? b : null;
    }, ms, cosa);
}
/* Gli ascolti su Firestore aperti e chiusi (addTarget/removeTarget nel
   canale Listen dell'SDK): durante la diretta la pagina ne tiene UNO,
   sull'evento. */
function contaAscolti(page) {
    const c = { aperti: 0, chiusi: 0 };
    page.on('request', q => {
        if (!/google\.firestore\.v1\.Firestore\/Listen\//.test(q.url())) return;
        let d = q.postData() || '';
        try { d = decodeURIComponent(d.replace(/\+/g, ' ')); } catch (e) { /* resta com'e' */ }
        c.aperti += (d.match(/"addTarget"/g) || []).length;
        c.chiusi += (d.match(/"removeTarget"/g) || []).length;
    });
    return c;
}

/* ---------- dati dell'evento ---------- */
const PROGRAMMA = [
    ['09.00', 'Registrazione e welcome coffee'], ['09.30', 'Apertura ufficiale dei lavori'], ['09.50', 'Keynote introduttivo'],
    ['10.00', 'Il futuro della Piccola Industria italiana'], ['10.30', 'Adeguati assetti e continuità aziendale'],
    ['11.10', 'Modello 231 e Tax Control Framework'], ['11.50', 'Sostenibilità e fattori ESG'], ['12.40', 'Finanza agevolata'],
    ['13.30', 'Lunch buffet e networking'], ['14.30', 'Rating di Legalità'], ['15.00', 'Banche'],
    ['15.50', 'Invitalia e MCC · Bagnoli e America\'s Cup 2027'], ['16.40', 'Sessione Questions and Answers'], ['17.10', 'Chiusura dei lavori']
].map(([ora, titolo]) => ({ ora, titolo }));
// Le date del finto evento stanno nel futuro: il conto alla rovescia della
// vista di attesa si confronta con l'orologio vero. Fino all'11 dicembre 2026
// erano quelle del webinar del 10 dicembre, e la prova e' scaduta con lui: ora
// il finto evento e' sempre fra 5 giorni, dalle 15.00 alle 17.00 ora di Roma
// (giusto anche con l'ora legale), cosi' non scade piu'. Titolo, sede e
// programma restano materiale di prova e non li controlla nessuno.
const ROMA = require(path.resolve(__dirname, '../../email-service/lib/diretta-comune'));
const GIORNO_EVENTO = ROMA.dataRoma(Date.now() + 5 * 86400000);
const INIZIO = ROMA.istanteRoma(GIORNO_EVENTO, '15:00');
const FINE = ROMA.istanteRoma(GIORNO_EVENTO, '17:00');
// "10 dicembre 2026": come la pagina scrive la data dell'evento
const DATA_LEGGIBILE = (([a, m, g]) => Number(g) + ' ' + ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto',
    'settembre', 'ottobre', 'novembre', 'dicembre'][Number(m) - 1] + ' ' + a)(GIORNO_EVENTO.split('-'));

function eventoIniziale(T) {
    return {
        titolo: 'Next Generation Business 2026 · Napoli',
        luogo: 'Napoli · Hotel Eurostars Excelsior',
        data: GIORNO_EVENTO, oraInizio: '15:00', oraFine: '17:00',
        inizio: T.fromMillis(INIZIO), fine: T.fromMillis(FINE),
        videoId: '', videoAggiornato: T.now(),
        stato: 'programmato', statoAggiornato: T.now(),
        programma: PROGRAMMA,
        paginaEvento: '/napoli_ottobre_2026/',
        unSoloDispositivo: false,
        promemoria: { giornoPrima: false, oraPrima: false },
        avviso: '',
        creato: T.now(), aggiornato: T.now()
    };
}

(async () => {
    let browser = null;
    let trasmissione = null;
    try {
        /* ---------- 1. la diretta della web TV finta, emulatori e sito ---------- */
        const inTrasmissione = F.avviaTrasmissione(CARTELLA_WEBTV);
        if (!(await portaOccupata(PORTE.firestore)) || !(await portaOccupata(PORTE.auth))) {
            console.log('avvio degli emulatori (firestore ' + PORTE.firestore + ', auth ' + PORTE.auth + ')...');
            await avviaEmulatori();
        }
        if (!(await portaOccupata(PORTE.statico))) {
            await avvia('sito', ['server-locale.js', '--api', String(PORTE.api), '--statico', String(PORTE.statico),
                '--firestore', String(PORTE.firestore), '--auth', String(PORTE.auth)], 'SERVER LOCALE PRONTO', 30000);
        }
        trasmissione = await inTrasmissione;

        /* ---------- 2. dati nell'emulatore ---------- */
        await fetch('http://127.0.0.1:' + PORTE.firestore + '/emulator/v1/projects/' + PROGETTO + '/databases/(default)/documents', { method: 'DELETE' });
        await fetch('http://127.0.0.1:' + PORTE.auth + '/emulator/v1/projects/' + PROGETTO + '/accounts', { method: 'DELETE' });
        const app = admin.initializeApp({ projectId: PROGETTO }, 'prova-pagina');
        const db = app.firestore();
        const auth = app.auth();
        const T = admin.firestore.Timestamp;
        const evento = db.doc('eventi/' + EVENTO);

        const uid = 'p' + crypto.randomBytes(10).toString('hex');
        const emailTecnica = uid + '@' + DOMINIO_TECNICO;
        // la password della prova non si stampa mai
        const passwordValide = new Set([crypto.randomBytes(9).toString('base64').replace(/[^A-Za-z0-9]/g, 'x') + '7a']);
        const passwordIniziale = Array.from(passwordValide)[0];
        await auth.createUser({ uid, email: emailTecnica, password: passwordIniziale, displayName: 'Mario Rossi' });
        await auth.setCustomUserClaims(uid, { eventi: [EVENTO] });
        await db.doc('partecipanti/' + uid).set({
            uid, nome: 'Mario', cognome: 'Rossi',
            email: 'mario.rossi@esempio.it', emailNorm: 'mario.rossi@esempio.it', azienda: 'Rossi Srl',
            idEvento: EVENTO, eventi: [EVENTO], stato: 'attivo', authCreato: true, ultimoAccesso: null,
            invii: { [EVENTO]: { stato: 'inviata', aggiornato: T.now(), tentativi: 1 } },
            creato: T.now(), aggiornato: T.now()
        });
        await db.doc('sessioni/' + uid).set({ stato: 'attivo', sessioneAttiva: null, aggiornato: T.now() });
        const uidGestore = 'gestore' + crypto.randomBytes(4).toString('hex');
        await auth.createUser({ uid: uidGestore, email: 'gestore@prova.it', emailVerified: true, password: passwordIniziale });
        await auth.setCustomUserClaims(uidGestore, { gestore: true });
        await db.doc('eventiRiservati/' + EVENTO).set({ videoUrl: '', videoId: '', aggiornato: T.now() });
        await evento.set(eventoIniziale(T));

        /* Eventi e persone dei casi della revisione: ognuno il suo, cosi' le prove
           lunghe (che girano in sottofondo) non toccano l'evento di Napoli. */
        const ORA = Date.now();
        const oggiRoma = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ORA));
        async function eventoProva(id, titolo, extra) {
            await db.doc('eventi/' + id).set(Object.assign({
                titolo, luogo: 'Napoli', data: oggiRoma, oraInizio: '00:00', oraFine: '23:59',
                inizio: T.fromMillis(ORA - 3600e3), fine: T.fromMillis(ORA + 6 * 3600e3),
                videoId: LINK, videoAggiornato: T.now(), stato: 'in_onda', statoAggiornato: T.now(),
                programma: [], paginaEvento: '/napoli_ottobre_2026/', unSoloDispositivo: false,
                promemoria: { giornoPrima: false, oraPrima: false }, avviso: '', creato: T.now(), aggiornato: T.now()
            }, extra || {}));
            await db.doc('eventiRiservati/' + id).set({ videoUrl: LINK, videoId: LINK, aggiornato: T.now() });
        }
        await eventoProva('ev-unico', 'Prova: un solo dispositivo', { unSoloDispositivo: true });
        await eventoProva('ev-schede', 'Prova: due schede');
        await eventoProva('ev-lontano', 'Prova: evento di domani', { stato: 'programmato', videoId: '', inizio: T.fromMillis(ORA + 26 * 3600e3), fine: T.fromMillis(ORA + 30 * 3600e3) });
        await eventoProva('ev-in-onda', 'Prova: evento in onda');
        await eventoProva('ev-archivio', 'Prova: senza localStorage', { unSoloDispositivo: true });
        await eventoProva('ev-video', 'Prova: il player');
        // un evento salvato prima delle due modalita': niente tipoPlayer, in onda con l'indirizzo del player di Azoto
        await eventoProva('ev-azoto', 'Prova: il player di Azoto', { videoId: F.PLAYER_AZOTO });
        // un evento con la sua pagina: l'annullamento dal sito lo trova da li'
        await eventoProva('ev-ritiro', 'Prova: iscrizione annullata dal sito', { paginaEvento: '/ritiro_prova/' });
        /* il video di YouTube, la registrazione che sembra una diretta: in onda da un minuto, dopo 10 minuti
           gia' andati in onda prima di una pausa, dal punto 0:30 della registrazione (il video e' finto) */
        const YT_PROVA = 'https://www.youtube-nocookie.com/embed/ngbProva002?autoplay=1&playsinline=1&rel=0';
        await eventoProva('ev-youtube', 'Prova: la registrazione di YouTube', {
            tipoPlayer: 'azoto', videoId: YT_PROVA, videoYouTube: true, inizioVideo: 30, onda: { secondi: 600, da: T.fromMillis(ORA - 60e3) }
        });

        /* il player di Castr: una diretta vera con i suoi comandi; un identificativo finto
           (quello vero non va mai nel codice). In onda: la prova fa ripartire onda */
        const CASTR_PROVA = 'https://player.castr.com/live_0a1b2c3d4e5f60718293a4b5c6d7e8f9?autoplay=on';
        await eventoProva('ev-castr', 'Prova: il player di Castr', { tipoPlayer: 'azoto', videoId: CASTR_PROVA, videoYouTube: false, onda: { secondi: 0, da: T.fromMillis(ORA) } });

        // una password sola per queste persone (mai stampata)
        const PASSWORD_PROVA = 'Prova' + crypto.randomBytes(5).toString('hex') + '7';
        const utentiProva = {};
        // chiave: il nome breve della prova; si entra con <chiave>@esempio.it
        async function nuovoPartecipante(chiave, nome, cognome, eventi) {
            const id = 'p' + crypto.randomBytes(10).toString('hex');
            await auth.createUser({ uid: id, email: id + '@' + DOMINIO_TECNICO, password: PASSWORD_PROVA, displayName: nome + ' ' + cognome });
            await auth.setCustomUserClaims(id, { eventi });
            await db.doc('partecipanti/' + id).set({
                uid: id, nome, cognome, email: chiave + '@esempio.it', emailNorm: chiave + '@esempio.it', azienda: 'Prova Srl',
                idEvento: eventi[0], eventi, stato: 'attivo', authCreato: true, ultimoAccesso: null, invii: {}, creato: T.now(), aggiornato: T.now()
            });
            await db.doc('sessioni/' + id).set({ stato: 'attivo', sessioneAttiva: null, aggiornato: T.now() });
            utentiProva[chiave] = { uid: id, nome, cognome, email: chiave + '@esempio.it', eventi, sessioni: [] };
        }
        await nuovoPartecipante('saracambio', 'Sara', 'Cambio', ['ev-unico']);
        await nuovoPartecipante('giuliaschede', 'Giulia', 'Schede', ['ev-schede']);
        await nuovoPartecipante('elenadue', 'Elena', 'Due', ['ev-lontano', 'ev-in-onda']);
        await nuovoPartecipante('luciasenza', 'Lucia', 'Senza', ['ev-archivio']);
        await nuovoPartecipante('paolovideo', 'Paolo', 'Video', ['ev-video']);
        await nuovoPartecipante('annaazoto', 'Anna', 'Azoto', ['ev-azoto']);
        await nuovoPartecipante('martaritiro', 'Marta', 'Ritiro', ['ev-ritiro']);
        await nuovoPartecipante('yuritube', 'Yuri', 'Tube', ['ev-youtube']);
        await nuovoPartecipante('carlacastr', 'Carla', 'Castr', ['ev-castr']);
        // il servizio vero trova l'account dall'email (indirizzi/{email}), come per chi si iscrive dal modulo
        await db.doc('indirizzi/martaritiro@esempio.it').set({ uid: utentiProva.martaritiro.uid, creato: T.now() });
        const personaProva = email => Object.values(utentiProva).find(u => u.email === email) || null;
        const presenzaDi = async (idEvento, id) => {
            const s = await db.doc('presenze/' + idEvento + '_' + id).get();
            return s.exists ? s.data() : null;
        };

        /* ---------- 3. il finto servizio di accesso ---------- */
        const chiamate = [];              // [{azione, email?, ...}] (mai le password); nomeUtente e identificativo non devono arrivare piu'
        const sessioniRilasciate = [];
        let errori = 0;
        async function servizio(route) {
            const req = route.request();
            const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'POST, OPTIONS' };
            if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
            const risposta = (stato, dati) => route.fulfill({ status: stato, headers: cors, contentType: 'application/json', body: JSON.stringify(dati) });
            let corpo = {};
            try { corpo = JSON.parse(req.postData() || '{}'); } catch (e) { corpo = {}; }
            chiamate.push({
                azione: corpo.azione, email: corpo.email, nomeUtente: corpo.nomeUtente, identificativo: corpo.identificativo, conToken: !!req.headers().authorization,
                idEvento: corpo.idEvento, conIdEvento: Object.prototype.hasOwnProperty.call(corpo, 'idEvento')
            });
            if (corpo.azione === 'entra') {
                // password giusta, ma nessun evento (per esempio dopo «Togli da questo evento»)
                if (corpo.email === 'senza.eventi@esempio.it') {
                    return risposta(403, { ok: false, codice: 'nessun-evento', msg: 'Non risulti iscritto a nessuna diretta. Scrivi all\'assistenza.' });
                }
                // le credenziali di un altro evento (un account per evento): come il servizio vero, 403 altro-evento
                if (corpo.email === 'altro.evento@esempio.it') {
                    return risposta(403, { ok: false, codice: 'altro-evento', msg: 'Queste credenziali sono per «Evento di Milano», non per questa diretta. Entra con l\'email e la password che hai ricevuto per questa diretta (se non le trovi, usa «Password dimenticata?»).' });
                }
                /* Le persone dei casi della revisione: come il servizio vero
                   (lib/diretta-accesso.js), l'evento e' quello chiesto dal link se e'
                   tra i suoi, e con "un solo dispositivo" la sessione nuova diventa
                   quella ammessa in sessioni/{uid}. */
                const u = personaProva(corpo.email);
                if (u && corpo.password === PASSWORD_PROVA) {
                    const id = u.eventi.indexOf(corpo.idEvento) >= 0 ? corpo.idEvento : u.eventi[0];
                    const ev = (await db.doc('eventi/' + id).get()).data() || {};
                    const sessione = crypto.randomBytes(12).toString('hex');
                    await db.doc('sessioni/' + u.uid).set({ stato: 'attivo', sessioneAttiva: ev.unSoloDispositivo === true ? sessione : null, aggiornato: T.now() }, { merge: true });
                    u.sessioni.push(sessione);
                    return risposta(200, { ok: true, token: await auth.createCustomToken(u.uid), sessione, idEvento: id, nome: u.nome, cognome: u.cognome, email: u.email });
                }
                /* Scorciatoia SOLO di questa prova per avere nella pagina una sessione da
                   gestore (i gestori veri entrano dalla gestione con email e password) */
                if (corpo.email === 'gestore@prova.it' && passwordValide.has(corpo.password)) {
                    return risposta(200, { ok: true, token: await auth.createCustomToken(uidGestore), sessione: 'g1', idEvento: EVENTO, nome: '', cognome: '', email: '' });
                }
                if (corpo.email === 'mario.rossi@esempio.it' && passwordValide.has(corpo.password)) {
                    errori = 0;
                    const sessione = crypto.randomBytes(12).toString('hex');
                    sessioniRilasciate.push(sessione);
                    const token = await auth.createCustomToken(uid);
                    return risposta(200, { ok: true, token, sessione, idEvento: EVENTO, nome: 'Mario', cognome: 'Rossi', email: 'mario.rossi@esempio.it' });
                }
                errori++;
                if (errori >= 5) return risposta(429, { ok: false, codice: 'attendi', attesaSecondi: 30, msg: 'Troppi tentativi.' });
                return risposta(401, { ok: false, codice: 'credenziali', msg: 'Email o password non corretti.', rimasti: Math.max(0, 5 - errori) });
            }
            // come il servizio vero: la stessa risposta, iscritto o no
            if (corpo.azione === 'password-dimenticata') return risposta(200, { ok: true, msg: RISPOSTA_DIMENTICATA });
            if (corpo.azione === 'aggiorna-permessi') return risposta(200, { ok: true, aggiornati: false });
            return risposta(400, { ok: false, codice: 'azione', msg: 'Azione sconosciuta' });
        }
        // solo le chiamate delle prove "a vista": quelle lunghe, in sottofondo, entrano con le loro persone
        const quante = azione => chiamate.filter(c => c.azione === azione && !personaProva(c.email)).length;

        /* ---------- 4. il browser ---------- */
        browser = await chromium.launch(LANCIO);

        /* extra (facoltativo): { prove: tempi della presenza, ritardoLibreriaMs:
           hls.js (diretta/hls.min.js) che arriva tardi, initScript: codice da
           eseguire in ogni pagina prima di tutto } */
        async function nuovoContesto(opzioni, senzaSchermoIntero, extra) {
            extra = extra || {};
            const context = await browser.newContext(Object.assign({ locale: 'it-IT', timezoneId: 'Europe/Rome' }, opzioni));
            await preparaContesto(context, {});
            // la web TV finta (registrata dopo preparaContesto: vince lei); controllo.richieste: i percorsi chiesti
            const webtv = await F.instradaWebTv(context, CARTELLA_WEBTV);
            // il player di Azoto finto (mai la rete vera di Azoto); azoto.richieste: i percorsi chiesti
            const azoto = await F.instradaAzoto(context);
            if (extra.ritardoLibreriaMs) {
                await context.route('**/diretta/hls.min.js', async route => {
                    await pausa(extra.ritardoLibreriaMs);
                    try { await route.continue(); } catch (e) { /* pagina gia' chiusa */ }
                });
            }
            await context.route(API + '/diretta-accesso', servizio);
            await context.addInitScript(porte => {
                window.NGB_DIRETTA_PROVE = porte;
                // le violazioni della Content-Security-Policy della pagina
                if (window.top === window) {
                    window.__violazioniCsp = [];
                    document.addEventListener('securitypolicyviolation', e => {
                        window.__violazioniCsp.push(e.violatedDirective + ' ' + e.blockedURI + ' ' + (e.sourceFile || ''));
                    });
                }
            }, Object.assign({ firestore: PORTE.firestore, auth: PORTE.auth, api: API, ritardoPresenzaMs: 400, intervalloPresenzaMs: 1500, vetrinaSecondi: 4 }, extra.prove || {}));
            if (extra.initScript) await context.addInitScript(extra.initScript);
            if (extra.conHlsJs) {
                /* Il Chromium delle prove legge l'HLS da solo (canPlayType «maybe») e
                   con la scritta di un iPhone il player lascia fare al browser
                   (player-webtv.js, hlsNativo), come con Safari; ma il suo lettore
                   non e' quello di Safari, e con la pausa e il ritorno a «Live» a
                   volte si pianta. Per i nostri comandi del video il telefono usa
                   hls.js, come con il Chromium di prima; il percorso di Safari
                   (il video va, qualita' automatica) ha la sua prova. */
                await context.addInitScript(() => {
                    const via = HTMLMediaElement.prototype.canPlayType;
                    HTMLMediaElement.prototype.canPlayType = function (tipo) { return /mpegurl/i.test(String(tipo)) ? '' : via.call(this, tipo); };
                });
            }
            if (senzaSchermoIntero) {
                // come su iPhone: Safari non manda a schermo intero un riquadro qualsiasi
                await context.addInitScript(() => {
                    const via = (o, k) => { try { Object.defineProperty(o, k, { value: undefined, configurable: true, writable: true }); } catch (e) { /* niente */ } };
                    via(Element.prototype, 'requestFullscreen');
                    via(Element.prototype, 'webkitRequestFullscreen');
                    try { Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false, configurable: true }); } catch (e) { /* niente */ }
                    try { Object.defineProperty(Document.prototype, 'webkitFullscreenEnabled', { get: () => false, configurable: true }); } catch (e) { /* niente */ }
                });
            }
            const page = await context.newPage();
            page.__erroriPagina = [];
            page.on('pageerror', e => page.__erroriPagina.push(String(e && e.message || e)));
            page.__ascolti = contaAscolti(page);
            // ogni richiesta verso azotosolutions.com, e i caricamenti della pagina (una ricarica li conta)
            page.__azoto = [];
            page.on('request', q => { if (/^https:\/\/([a-z0-9-]+\.)*azotosolutions\.com[:/]/.test(q.url())) page.__azoto.push(q.url()); });
            page.__caricamenti = 0;
            page.on('framenavigated', f => { if (f === page.mainFrame()) page.__caricamenti++; });
            return { context, page, webtv, azoto };
        }
        const vistaE = (page, v, ms) => page.waitForSelector('body[data-vista="' + v + '"]', { timeout: ms || 15000 });
        const visibile = (page, sel) => page.locator(sel).isVisible();
        const foto = (page, nome, intera) => page.screenshot({ path: path.join(FOTO, nome + '.png'), fullPage: !!intera });
        // il nostro <video>: 'assente', 'visible' o 'hidden' (nascosto sotto una nostra schermata)
        const visibilitaVideo = page => page.evaluate(() => {
            const v = document.querySelector('#video-player video');
            return v ? getComputedStyle(v).visibility : 'assente';
        });
        const vistaDi = page => page.getAttribute('body', 'data-vista');
        async function accedi(page, email, password, indirizzo) {
            await page.goto(indirizzo || SITO + '/diretta/?emulatori=1');
            await vistaE(page, 'accesso', 30000);
            await page.fill('#email', email);
            await page.fill('#campo-password', password);
            await page.click('#btn-entra');
        }
        // le prove lunghe girano in sottofondo; l'esito si raccoglie alla fine
        const inSottofondo = fn => fn().then(v => ({ ok: true, v }), e => ({ ok: false, e }));
        async function esitoDi(promessa) {
            const r = await promessa;
            if (!r.ok) throw r.e;
            return r.v;
        }
        const tempiVeloci = { ritardoPresenzaMs: 300, intervalloPresenzaMs: 2000 };

        /* =================== PROVE LUNGHE (in sottofondo) ===================
           Le regole impongono 50 s fra due segnali: queste prove durano minuti,
           e girano insieme a tutte le altre. */

        /* 1. Un solo dispositivo, due dispositivi VERI: A entra e segnala; B entra
              entro 50 s. Il primo segnale di B e' rifiutato (troppo vicino a quello
              di A): prima delle correzioni B, il dispositivo buono, veniva fatto
              uscire con "altro dispositivo". Ora B resta dentro e al giro dopo
              segnala; A, soppiantato davvero, esce con il messaggio al secondo
              rifiuto di fila. */
        async function scenarioCambioDispositivo() {
            const u = utentiProva.saracambio;
            const A = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: tempiVeloci });
            const B = await nuovoContesto({
                viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
                userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
            }, true, { prove: tempiVeloci });
            try {
                await accedi(A.page, 'saracambio@esempio.it', PASSWORD_PROVA);
                await vistaE(A.page, 'diretta', 30000);
                const sessA = u.sessioni[u.sessioni.length - 1];
                const primo = await aspetta(() => presenzaDi('ev-unico', u.uid), 20000, 'primo segnale di A');
                vero(primo.sessione === sessA && primo.collegamenti === 1, 'primo segnale di A: ' + JSON.stringify({ collegamenti: primo.collegamenti }));
                const tA = primo.ultimo.toMillis();

                await accedi(B.page, 'saracambio@esempio.it', PASSWORD_PROVA);
                await vistaE(B.page, 'diretta', 30000);
                const sessB = u.sessioni[u.sessioni.length - 1];
                vero((await db.doc('sessioni/' + u.uid).get()).data().sessioneAttiva === sessB, 'il servizio non ha ammesso B');
                // il primo segnale di B parte entro 300 ms: arriva meno di 50 s dopo quello di A
                await pausa(8000);
                vero(Date.now() - tA < 45000, 'prova troppo lenta: il segnale di B non e\' caduto nei 50 s');
                const dopoB = await presenzaDi('ev-unico', u.uid);
                vero(dopoB.sessione === sessA && dopoB.collegamenti === 1, 'il primo segnale di B doveva essere rifiutato: ' + JSON.stringify({ collegamenti: dopoB.collegamenti }));
                vero(await vistaDi(B.page) === 'diretta', 'B, il dispositivo ammesso, e\' stato fatto uscire dopo UN solo rifiuto (vista ' + await vistaDi(B.page) + ': «' + await B.page.textContent('#messaggio-titolo') + '»)');

                // A: il secondo rifiuto di fila (un "nuovo collegamento" un minuto dopo il primo) lo fa uscire
                await A.page.waitForSelector('body[data-vista="messaggio"]', { timeout: 180000 });
                const secondi = Math.round((Date.now() - tA) / 1000);
                vero(/altro dispositivo/.test(await A.page.textContent('#messaggio-titolo')), 'titolo su A: ' + await A.page.textContent('#messaggio-titolo'));
                vero(/Accedi di nuovo qui/.test(await A.page.textContent('#btn-messaggio-azione')), 'bottone su A');
                vero(await A.page.locator('#video-player video, #video-player iframe').count() === 0, 'il video resta acceso su A');
                vero(!(await A.page.locator('#btn-esci').isVisible()), 'A ancora collegato');
                await foto(A.page, 'altro-dispositivo-computer');

                // B e' ancora dentro, e il suo "nuovo collegamento" e' passato
                vero(await vistaDi(B.page) === 'diretta', 'B non e\' piu\' in diretta: ' + await vistaDi(B.page));
                const ora = await presenzaDi('ev-unico', u.uid);
                vero(ora.sessione === sessB && ora.collegamenti >= 2, 'il segnale di B non e\' mai passato: ' + JSON.stringify({ collegamenti: ora.collegamenti, diB: ora.sessione === sessB }));
                vero((await db.doc('sessioni/' + u.uid).get()).data().sessioneAttiva === sessB, 'sessione ammessa cambiata');
                vero(B.page.__erroriPagina.length === 0 && A.page.__erroriPagina.length === 0, 'errori: ' + A.page.__erroriPagina.concat(B.page.__erroriPagina).join(' | '));
                await A.page.click('#btn-messaggio-azione');
                await vistaE(A.page, 'accesso', 5000);
                return secondi;
            } finally {
                await A.context.close().catch(() => {});
                await B.context.close().catch(() => {});
            }
        }

        /* 2. Due schede sullo STESSO evento: la prima tiene il lucchetto e segnala;
              poi si ferma (come una scheda sospesa in secondo piano su iPhone:
              qui la ferma il debugger di Chromium, che blocca il suo codice ma
              le lascia il lucchetto). La seconda, che la persona sta guardando,
              prima non scriveva mai; ora scrive quando le altre tacciono da 90 s. */
        async function scenarioSchedaCongelata() {
            const u = utentiProva.giuliaschede;
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: tempiVeloci });
            try {
                const a = C.page;
                await accedi(a, 'giuliaschede@esempio.it', PASSWORD_PROVA);
                await vistaE(a, 'diretta', 30000);
                const primo = await aspetta(() => presenzaDi('ev-schede', u.uid), 20000, 'primo segnale della scheda A');
                const tA = primo.ultimo.toMillis();
                const b = await C.context.newPage();
                b.__erroriPagina = [];
                b.on('pageerror', e => b.__erroriPagina.push(String(e && e.message || e)));
                await b.goto(SITO + '/diretta/?emulatori=1');
                await vistaE(b, 'diretta', 30000);
                await b.bringToFront();
                const cdp = await C.context.newCDPSession(a);
                await cdp.send('Debugger.enable');
                await cdp.send('Debugger.pause');
                const dopo = await aspetta(async () => {
                    const d = await presenzaDi('ev-schede', u.uid);
                    return d && d.collegamenti >= 2 ? d : null;
                }, 150000, 'segnale della scheda B');
                const attesa = Math.round((dopo.ultimo.toMillis() - tA) / 1000);
                vero(attesa >= 85, 'la scheda B ha scritto mentre la A segnalava ancora (dopo ' + attesa + ' s)');
                vero(b.__erroriPagina.length === 0, 'errori: ' + b.__erroriPagina.join(' | '));
                return attesa;
            } finally {
                await C.context.close().catch(() => {});
            }
        }

        /* 3. localStorage bloccato (Safari "Blocca tutti i cookie", dati dei siti
              bloccati): la sessione del dispositivo resta quella dell'accesso (in
              memoria), anche con "un solo dispositivo", e i minuti si contano.
              Prima: una sessione nuova a ogni segnale, rifiutata dalle regole. */
        async function scenarioSenzaLocalStorage() {
            const u = utentiProva.luciasenza;
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, {
                // un minuto vero fra i segnali: il +60 vale solo dopo almeno 58 s
                prove: { ritardoPresenzaMs: 300, intervalloPresenzaMs: 60000 },
                initScript: () => {
                    try {
                        Object.defineProperty(window, 'localStorage', {
                            configurable: true,
                            get() { throw new DOMException('I dati dei siti sono bloccati', 'SecurityError'); }
                        });
                    } catch (e) { /* niente */ }
                }
            });
            try {
                await accedi(C.page, 'luciasenza@esempio.it', PASSWORD_PROVA);
                await vistaE(C.page, 'diretta', 30000);
                vero(await C.page.evaluate(() => { try { window.localStorage.getItem('x'); return false; } catch (e) { return true; } }), 'localStorage non bloccato');
                const sess = u.sessioni[u.sessioni.length - 1];
                const primo = await aspetta(() => presenzaDi('ev-archivio', u.uid), 20000, 'primo segnale');
                vero(primo.sessione === sess, 'il primo segnale non usa la sessione data all\'accesso');
                const d = await aspetta(async () => {
                    const x = await presenzaDi('ev-archivio', u.uid);
                    return x && x.secondi >= 60 ? x : null;
                }, 110000, 'un minuto contato');
                vero(d.sessione === sess && d.collegamenti === 1, JSON.stringify({ collegamenti: d.collegamenti, stessa: d.sessione === sess }));
                vero(await vistaDi(C.page) === 'diretta', 'vista: ' + await vistaDi(C.page));
                vero(C.page.__erroriPagina.length === 0, 'errori: ' + C.page.__erroriPagina.join(' | '));
                return d.secondi;
            } finally {
                await C.context.close().catch(() => {});
            }
        }

        /* 4. Iscrizione annullata dal sito con la pagina aperta. Marta guarda la
              diretta; dal collegamento della conferma annulla l'iscrizione, e il
              servizio (la funzione VERA, ritiraDaModulo) le toglie l'evento. Il
              token della pagina dice ancora l'evento (vale fino a un'ora), ma le
              regole leggono sessioni/{uid}.eventiTolti: il segnale di presenza
              viene rifiutato, la pagina guarda il suo profilo e dice «Non sei piu'
              iscritto a questa diretta», non «Accedi di nuovo» o un errore
              tecnico. Rientrando, lo stesso messaggio. */
        async function scenarioIscrizioneAnnullata() {
            const u = utentiProva.martaritiro;
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: tempiVeloci });
            try {
                await accedi(C.page, u.email, PASSWORD_PROVA);
                await vistaE(C.page, 'diretta', 30000);
                await aspetta(() => presenzaDi('ev-ritiro', u.uid), 20000, 'primo segnale');
                const t0 = Date.now();
                const r = await ISCRIZIONE.ritiraDaModulo(contestoDiretta(), { email: u.email, nome: u.nome, cognome: u.cognome, pagina: '/ritiro_prova/' });
                vero(r.esito === 'ritirato' && r.idEvento === 'ev-ritiro', 'annullamento: ' + JSON.stringify(r));
                const tolti = ((await db.doc('sessioni/' + u.uid).get()).data() || {}).eventiTolti || [];
                vero(tolti.indexOf('ev-ritiro') >= 0, 'eventiTolti: ' + JSON.stringify(tolti));
                await vistaE(C.page, 'messaggio', 180000);
                const secondi = Math.round((Date.now() - t0) / 1000);
                const titolo = (await C.page.textContent('#messaggio-titolo')).trim();
                const testoMsg = (await C.page.textContent('#messaggio-testo')).trim();
                vero(titolo === 'Non sei più iscritto a questa diretta', 'titolo: ' + titolo);
                vero(/iscrizione a questo evento è stata annullata/.test(testoMsg) && /iscriviti di nuovo dal sito o scrivi all'assistenza/.test(testoMsg), 'testo: ' + testoMsg);
                vero((await C.page.textContent('#btn-messaggio-azione')).trim() === 'Torna all\'accesso', 'pulsante del messaggio');
                await foto(C.page, 'iscrizione-annullata-computer');
                // rientra: il profilo non ha piu' eventi, ma l'annullamento dal sito: lo stesso messaggio
                await C.page.click('#btn-messaggio-azione');
                await vistaE(C.page, 'accesso', 10000);
                await C.page.fill('#email', u.email);
                await C.page.fill('#campo-password', PASSWORD_PROVA);
                await C.page.click('#btn-entra');
                await vistaE(C.page, 'messaggio', 30000);
                vero((await C.page.textContent('#messaggio-titolo')).trim() === 'Non sei più iscritto a questa diretta', 'rientrando: ' + await C.page.textContent('#messaggio-titolo'));
                const v = await C.page.evaluate(() => window.__violazioniCsp || []);
                vero(v.length === 0, 'violazioni CSP: ' + v.join(' | '));
                vero(C.page.__erroriPagina.length === 0, 'errori: ' + C.page.__erroriPagina.join(' | '));
                return secondi;
            } finally {
                await C.context.close().catch(() => {});
            }
        }

        const lunghe = {
            cambio: inSottofondo(scenarioCambioDispositivo),
            congelata: inSottofondo(scenarioSchedaCongelata),
            senzaArchivio: inSottofondo(scenarioSenzaLocalStorage),
            annullata: inSottofondo(scenarioIscrizioneAnnullata)
        };

        /* =================== COMPUTER =================== */
        console.log('\nComputer 1366x900');
        const pc = await nuovoContesto({ viewport: { width: 1366, height: 900 } });
        const p = pc.page;
        await p.goto(SITO + '/diretta/?emulatori=1');

        await prova('senza accesso la pagina mostra la vista di accesso', async () => {
            await vistaE(p, 'accesso', 30000);
            vero(await visibile(p, '#form-accesso'), 'modulo di accesso non visibile');
            vero(!(await visibile(p, '#btn-esci')), 'Esci visibile senza accesso');
            await p.evaluate(() => document.fonts && document.fonts.ready);
            await foto(p, 'accesso-computer');
        });

        await prova('la pagina ha la CSP e il viewport per iPhone (viewport-fit=cover)', async () => {
            const csp = await p.getAttribute('meta[http-equiv="Content-Security-Policy"]', 'content');
            vero(/script-src 'self' https:\/\/www\.gstatic\.com;/.test(csp) && /object-src 'none'/.test(csp), 'CSP mancante o diversa');
            // negli iframe SOLO i player da incorporare (YouTube, dal webinar del 10 dicembre, Castr, Mux per la differita, e Azoto); e nessuno script loro
            vero(/(^|;)\s*frame-src https:\/\/www\.youtube-nocookie\.com https:\/\/player\.castr\.com https:\/\/player\.mux\.com https:\/\/cdn\.azotosolutions\.com;/.test(csp) && !/script-src[^;]*(youtube|azoto|castr|mux)/.test(csp),
                'frame-src: ' + (/frame-src[^;]*/.exec(csp) || [''])[0]);
            const vp = await p.getAttribute('meta[name="viewport"]', 'content');
            vero(/viewport-fit=cover/.test(vp), 'viewport senza viewport-fit=cover');
            const inLinea = await p.evaluate(() => Array.from(document.scripts).filter(s => !s.src && s.type !== 'application/ld+json').length);
            vero(inLinea === 0, 'script in linea nella pagina: ' + inLinea);
        });

        await prova('accesso con l\'email: campo «Email» (type=email, autocomplete=username, inputmode=email), «Password», «Entra», «Password dimenticata?»; nessun «Non sei ancora iscritto? Iscriviti qui.» (iscrizione vuoto in config.js: il webinar e\' su invito)', async () => {
            const c = await p.evaluate(() => {
                const e = document.getElementById('email');
                const etichetta = document.querySelector('label[for="email"]');
                const frase = document.getElementById('frase-iscrizione');
                return {
                    tipo: e.type, auto: e.getAttribute('autocomplete'), tastiera: e.getAttribute('inputmode'), etichetta: etichetta && etichetta.textContent.trim(),
                    pw: document.getElementById('campo-password').type, entra: document.getElementById('btn-entra').textContent.trim(),
                    vecchio: !!document.querySelector('#campo-nome-utente, #aiuto-nome-utente, #campo-identificativo'),
                    testi: document.getElementById('vista-accesso').innerText,
                    // la frase dell'iscrizione: nel file, ma con hidden e senza indirizzo
                    frase: { nelFile: !!frase, hidden: !!frase && frase.hidden, href: document.getElementById('link-iscrizione').getAttribute('href') }
                };
            });
            vero(c.tipo === 'email' && c.auto === 'username' && c.tastiera === 'email' && c.etichetta === 'Email', 'campo email: ' + JSON.stringify(c).slice(0, 200));
            vero(c.pw === 'password' && c.entra === 'Entra', 'password o «Entra»');
            vero(!c.vecchio && !/nome utente/i.test(c.testi), 'resta il nome utente nella pagina di accesso');
            vero(/Controlla nella cartella Spam o Promozioni e segna il mittente come sicuro/.test(c.testi), 'manca la frase dello spam');
            vero(await visibile(p, '#link-dimenticata') && (await p.textContent('#link-dimenticata')).trim() === 'Password dimenticata?', '«Password dimenticata?»');
            // con un evento pubblico qui si controllerebbero la frase, «Iscriviti qui» con l'href del modulo e il posto sotto «Entra»
            vero(MODULO_ISCRIZIONE === '', 'config.js ha di nuovo un modulo di iscrizione (' + MODULO_ISCRIZIONE + '): con un evento pubblico «Iscriviti qui» ricompare, e questa prova va riadattata');
            vero(c.frase.nelFile && c.frase.hidden && !(await visibile(p, '#frase-iscrizione')), 'la frase dell\'iscrizione si vede, o non ha hidden: ' + JSON.stringify(c.frase));
            vero(c.frase.href === null, 'il collegamento «Iscriviti qui» ha un href: ' + c.frase.href);
            vero(!c.testi.includes(FRASE_ISCRIZIONE) && !/Iscriviti qui/.test(c.testi), 'la pagina di accesso dice ancora dove ci si iscrive');
        });

        await prova('un testo che non è un indirizzo email (il vecchio nome utente): avviso, nessuna chiamata', async () => {
            const prima = quante('entra');
            await p.fill('#email', 'mariorossi');
            await p.fill('#campo-password', 'qualcosa');
            await p.click('#btn-entra');
            await p.waitForFunction(() => /indirizzo email completo/.test(document.getElementById('msg-accesso').textContent));
            vero(quante('entra') === prima, 'la chiamata e\' partita');
            await p.fill('#email', '');
            await p.click('#btn-entra');
            await p.waitForFunction(() => document.getElementById('msg-accesso').textContent === 'Scrivi la tua email.');
            vero(quante('entra') === prima, 'la chiamata e\' partita con l\'email vuota');
        });

        await prova('password sbagliata due volte: «Email o password non corretti.», sotto «Password dimenticata?» (la frase dell\'iscrizione resta nascosta: iscrizione vuoto)', async () => {
            await p.fill('#email', 'mario.rossi@esempio.it');
            await p.fill('#campo-password', 'sbagliata1');
            await p.click('#btn-entra');
            await p.waitForFunction(() => /non corretti/.test(document.getElementById('msg-accesso').textContent));
            const m = await p.textContent('#msg-accesso');
            vero(/^Email o password non corretti\./.test(m), 'messaggio: ' + m);
            vero(await visibile(p, '#link-dimenticata') && !(await visibile(p, '#frase-iscrizione')), '«Password dimenticata?» non visibile con l\'errore, o la frase dell\'iscrizione comparsa');
            const bMsg = await p.locator('#msg-accesso').boundingBox();
            const bLink = await p.locator('#link-dimenticata').boundingBox();
            vero(bLink.y > bMsg.y, 'ordine: errore, «Password dimenticata?»');
            await foto(p, 'accesso-errore-computer');
            await p.fill('#campo-password', 'sbagliata2');
            await p.click('#btn-entra');
            await p.waitForFunction(() => /Usa l'indirizzo email con cui ti sei iscritto/.test(document.getElementById('msg-accesso').textContent));
            vero(!/nome utente/i.test(await p.textContent('#msg-accesso')), 'il consiglio parla ancora del nome utente');
        });

        await prova('accesso scrivendo "Mario.Rossi@Esempio.IT": al servizio va l\'email in minuscolo (mai un nome utente), vista di attesa', async () => {
            await p.fill('#email', 'Mario.Rossi@Esempio.IT');
            await p.fill('#campo-password', passwordIniziale);
            await p.click('#btn-entra');
            await vistaE(p, 'attesa', 20000);
            const ultima = chiamate.filter(c => c.azione === 'entra' && !personaProva(c.email)).pop();
            vero(ultima.email === 'mario.rossi@esempio.it', 'email inviata: ' + ultima.email);
            vero(ultima.nomeUtente === undefined && ultima.identificativo === undefined, 'la pagina manda ancora il nome utente');
            vero(await p.evaluate(() => localStorage.getItem('ngbDirettaEmail')) === 'mario.rossi@esempio.it', 'email non ricordata per il prossimo accesso');
            vero((await p.textContent('#nome-persona')).trim() === 'Mario Rossi', 'nome della persona: ' + await p.textContent('#nome-persona'));
            vero(/Napoli/.test(await p.textContent('#titolo-evento')), 'titolo evento: ' + await p.textContent('#titolo-evento'));
            vero(await visibile(p, '#btn-esci'), 'Esci non visibile');
            const sess = await p.evaluate(() => localStorage.getItem('ngbDirettaSessione'));
            vero(sess === sessioniRilasciate[sessioniRilasciate.length - 1], 'sessione non salvata');
        });

        await prova('attesa: conto alla rovescia che scorre, programma, data in ora italiana', async () => {
            const leggi = () => p.evaluate(() => ['conto-giorni', 'conto-ore', 'conto-minuti', 'conto-secondi'].map(id => document.getElementById(id).textContent));
            const a = await leggi();
            vero(a.every(x => /^\d{2}$/.test(x)), 'conto: ' + a.join(':'));
            const giorni = Math.floor((INIZIO - Date.now()) / 86400000);
            vero(Number(a[0]) === giorni, 'giorni ' + a[0] + ' invece di ' + giorni);
            await pausa(1300);
            const b = await leggi();
            vero(a.join() !== b.join(), 'il conto non scorre');
            vero((await p.locator('#programma li').count()) === PROGRAMMA.length, 'voci del programma');
            vero(new RegExp(DATA_LEGGIBILE + '.*15\\.00.*17\\.00.*ora italiana').test(await p.textContent('#attesa-quando')), 'data (' + DATA_LEGGIBILE + '): ' + await p.textContent('#attesa-quando'));
            vero(/inizia tra/.test(await p.textContent('#attesa-titolo')), 'titolo di attesa');
            vero(!(await visibile(p, '#stato-evento')) || /programma/i.test(await p.textContent('#stato-evento')), 'bollino in attesa');
            await foto(p, 'attesa-computer', true);
        });

        // il quadrante del sito nell'attesa (vetrina.js): nelle prove 4 secondi a voce (vetrinaSecondi)
        const vetrina = () => p.evaluate(() => {
            const radice = document.querySelector('#schermo-attesa .vetrina');
            const voci = [...document.querySelectorAll('#schermo-attesa .vetrina-voce')];
            const attuale = sel => [...document.querySelectorAll(sel)].filter(e => !e.classList.contains('vetrina-esce')).pop();
            const titolo = attuale('#schermo-attesa .vetrina-titolo-dentro');
            const disco = attuale('#schermo-attesa .vetrina-disco-dentro');
            const v = document.querySelector('#schermo-attesa .vetrina-video');
            return {
                voci: voci.length, ora: voci.findIndex(b => b.getAttribute('data-vicino') === '0'),
                tipo: radice ? radice.getAttribute('data-voce') : '',
                titolo: titolo ? titolo.textContent.replace(/\s+/g, ' ') : '', disco: disco ? disco.textContent.replace(/\s+/g, ' ') : '',
                link: titolo && titolo.querySelector('a') ? { href: titolo.querySelector('a').getAttribute('href'), target: titolo.querySelector('a').target, rel: titolo.querySelector('a').rel } : null,
                vicine: voci.filter(b => b.tabIndex === 0 && b.getAttribute('aria-hidden') !== 'true').map(b => b.getAttribute('aria-label')),
                numero: (document.querySelector('#schermo-attesa .vetrina-numero') || {}).textContent || '',
                annuncio: (document.querySelector('#schermo-attesa .vetrina [aria-live]') || {}).textContent || '',
                ferma: radice ? radice.classList.contains('vetrina-ferma') : null,
                conVideo: radice ? radice.classList.contains('vetrina-con-video') : null,
                video: v ? { pausa: v.paused, tempo: v.currentTime, muto: v.muted, src: v.getAttribute('src') || '' } : null
            };
        });
        // l'HLS lo legge il browser (come Safari su iPhone)? Allora il player non usa hls.js e la qualita' e' automatica (player-webtv.js, hlsNativo)
        const hlsDalBrowser = pg => pg.evaluate(() => {
            const v = document.createElement('video');
            let puo = false;
            try { puo = !!v.canPlayType('application/vnd.apple.mpegurl'); } catch (e) { puo = false; }
            return puo && (/iPhone|iPad|iPod/.test(navigator.userAgent) || !(window.MediaSource || window.ManagedMediaSource));
        });
        // le voci vicine sull'anello: quella prima (sopra) e quella dopo (sotto); premute (senza muovere il mouse) vanno in primo piano
        // (un clic come quello del mouse, detail 1: da tastiera, detail 0, il fuoco andrebbe al titolo e il quadrante aspetterebbe)
        const premiVicina = (pg, lato) => pg.evaluate(l => document.querySelector('#schermo-attesa .vetrina-voce[data-vicino="1"][data-lato="' + l + '"]')
            .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 })), lato);
        const vaiA = async (pg, tipo) => {
            for (let k = 0; k < 12; k++) {
                if (await pg.evaluate(() => document.querySelector('#schermo-attesa .vetrina').getAttribute('data-voce')) === tipo) return true;
                await premiVicina(pg, 'prima');
            }
            return false;
        };
        await prova('attesa: nella fascia del titolo il quadrante del sito (niente riquadro): il disco dal bordo, le voci che girano, il titolo e il segno della voce; niente domande né immagini', async () => {
            const a = await p.evaluate(() => {
                const fascia = document.querySelector('#vista-attesa .fascia-scura');
                const f = fascia.getBoundingClientRect();
                const carta = document.querySelector('#vista-attesa .griglia-carte > .carta:not([hidden])').getBoundingClientRect();
                const testi = document.querySelector('#vista-attesa .attesa-testi').getBoundingClientRect();
                const disco = document.querySelector('#schermo-attesa .vetrina-disco').getBoundingClientRect();
                const punto = document.querySelector('#schermo-attesa .vetrina-voce[data-vicino="0"] .vetrina-voce-punto').getBoundingClientRect();
                const titolo = document.querySelector('#schermo-attesa .vetrina-titolo').getBoundingClientRect();
                return {
                    spazio: Math.round(carta.top - f.bottom), quadrante: fascia.classList.contains('con-quadrante'),
                    bordo: Math.round(f.right - disco.right), mezzo: Math.round(disco.height / disco.width * 10) / 10, alto: Math.round(f.height),
                    testiPrima: testi.right < punto.left, titoloDentro: titolo.left > punto.right && titolo.right < disco.left && titolo.top > f.top && titolo.bottom < f.bottom,
                    vecchi: document.querySelectorAll('#carta-gioco, .gioco-domanda, .giostra, .sigla-immagine, .vetrina-schermo, .sigla').length
                };
            });
            vero(a.spazio >= 24, 'la prima carta e\' staccata dalla fascia del titolo (prima vi stava attaccata): ' + a.spazio + ' px');
            vero(a.quadrante && a.bordo === 0 && a.mezzo === 2 && a.alto >= 540, 'il mezzo disco sorge dal bordo destro della fascia (alta almeno 540 px): ' + JSON.stringify(a));
            vero(a.testiPrima && a.titoloDentro, 'i testi a sinistra del quadrante; il titolo della voce fra il suo punto e il disco: ' + JSON.stringify(a));
            vero(a.vecchi === 0, 'niente riquadro, niente sigla, niente domande («Mettiti alla prova») e niente immagini della sigla: ' + a.vecchi);
            // il quadrante gira gia' dall'inizio dell'attesa: si torna indietro fino a Milano, la prima voce
            vero(await vaiA(p, 'milano'), 'tornando indietro sull\'anello si arriva a Milano');
            const v1 = await vetrina();
            vero(v1.voci === 11 && v1.tipo === 'milano' && /Milano: merito creditizio, crescita e competitività delle imprese/.test(v1.titolo) && /26\s*Febbraio 2027/.test(v1.disco),
                'in primo piano il prossimo evento: Milano, 26 febbraio 2027 (11 voci sull\'anello): ' + JSON.stringify(v1).slice(0, 400));
            vero(v1.link && v1.link.href === '/milano_febbraio_2027/' && v1.link.target === '_blank' && /noopener/.test(v1.link.rel), 'il link alla pagina di Milano, in un\'altra scheda: ' + JSON.stringify(v1.link));
            vero(v1.vicine.length === 2 && v1.vicine.every(x => /^Mostra: /.test(x)), 'con il tasto Tab si raggiungono le due voci vicine (le altre no): ' + JSON.stringify(v1.vicine));
            // le pagine del sito delle voci esistono (#video e' la sezione del video nella home)
            const pagine = await p.evaluate(() => NGBVetrina.voci({ data: '2026-12-10' }).filter(x => x.link).map(x => x.link[1]));
            const mancanti = pagine.filter(h => !fs.existsSync(path.join(__dirname, '../..', h.replace(/#.*$/, ''), 'index.html')));
            vero(pagine.length >= 9 && mancanti.length === 0, 'le pagine del sito dei link del quadrante esistono: mancano ' + mancanti.join(', '));
            // la voce dopo (il video della home), premuta: il video dietro tutta la fascia, senza audio, che scorre
            await premiVicina(p, 'dopo');
            const v2 = await vetrina();
            vero(v2.tipo === 'video' && v2.conVideo && v2.video && v2.video.muto && /\/assets\/video-home\.mp4$/.test(v2.video.src) && v2.link && v2.link.href === '/#video',
                'il video della home dietro la fascia, senza audio, e il link al video nella home: ' + JSON.stringify(v2).slice(0, 400));
            await aspetta(async () => { const v = await vetrina(); return v.video && v.video.tempo > 0.2; }, 8000, 'il video della home che scorre');
            // l'anello attorno al punto in primo piano: si riempie in 4 secondi (nelle prove)
            vero(await p.evaluate(() => { const c = document.querySelector('#schermo-attesa .vetrina-progresso circle'); return c.classList.contains('vetrina-progresso-va') && c.style.animationDuration === '4000ms'; }), 'l\'anello che si riempie fino al passo dopo');
            // il giro e' sempre automatico: anche con il mouse sul disco, passati i secondi della voce, la voce dopo (le interviste)
            await p.hover('#schermo-attesa .vetrina-disco');
            vero((await vetrina()).ferma === false, 'con il mouse sul disco il quadrante non si ferma');
            await aspetta(async () => (await vetrina()).tipo === 'interviste', 9000, 'con il mouse sul disco il giro continua: la voce dopo (le interviste)');
            const v3 = await vetrina();
            vero(/20\s*interviste/.test(v3.disco) && v3.link && v3.link.href === '/interviste_verona_2026/' && !v3.conVideo, 'le 20 interviste, il link; il video non c\'e\' piu\': ' + JSON.stringify(v3).slice(0, 300));
            await aspetta(async () => { const v = await vetrina(); return !v.video || v.video.pausa; }, 3000, 'il video in pausa fuori dalla sua voce');
            // niente «Ferma»: si scorre a mano fra tutte le voci. La freccia avanti: l'approfondimento, «4 / 11», annunciato
            vero(await p.locator('#schermo-attesa .vetrina-pausa').count() === 0, 'niente pulsante «Ferma»');
            vero(await p.getAttribute('#schermo-attesa .vetrina-freccia-prima', 'aria-label') === 'Contenuto precedente' && await p.getAttribute('#schermo-attesa .vetrina-freccia-dopo', 'aria-label') === 'Contenuto successivo',
                'le frecce per scorrere, con il loro nome');
            await p.click('#schermo-attesa .vetrina-freccia-dopo');
            const v5 = await vetrina();
            vero(v5.tipo === 'articolo' && v5.numero === '4 / 11' && /^4 di 11: Cassazione 7134$/.test(v5.annuncio), 'la freccia avanti: la voce dopo, il suo numero, annunciata: ' + JSON.stringify({ tipo: v5.tipo, numero: v5.numero, annuncio: v5.annuncio }));
            // dopo un passo a mano la voce scelta resta il tempo di una voce, poi il giro automatico continua da li'
            await p.hover('#vista-attesa .attesa-testi h2');
            await pausa(2000);
            vero((await vetrina()).numero === '4 / 11', 'dopo un passo a mano la voce scelta resta (il tempo di una voce)');
            await aspetta(async () => (await vetrina()).numero === '5 / 11', 5000, 'poi il giro automatico continua dalla voce scelta');
            // la freccia indietro e i tasti freccia (con il fuoco nel quadrante)
            await p.click('#schermo-attesa .vetrina-freccia-prima');
            vero((await vetrina()).numero === '4 / 11', 'la freccia indietro: ' + (await vetrina()).numero);
            await p.focus('#schermo-attesa .vetrina-freccia-dopo');
            await p.keyboard.press('ArrowRight');
            await p.keyboard.press('ArrowRight');
            vero((await vetrina()).numero === '6 / 11', 'i tasti freccia: due passi avanti: ' + (await vetrina()).numero);
            await p.keyboard.press('ArrowLeft');
            vero((await vetrina()).numero === '5 / 11' && (await vetrina()).tipo === 'sedi', 'il tasto freccia a sinistra: un passo indietro (le 63 sedi)');
            // il quadrante si trascina: con il mouse in su di due passi, poi lasciato si ferma sulla voce
            // (si parte sull'anello, sotto il titolo della voce: fra l'anello e il disco)
            const centro = await p.evaluate(() => { const r = document.querySelector('#schermo-attesa .vetrina-anello-voci').getBoundingClientRect(); const R = r.width / 2; return { x: r.left + R * 0.1, y: r.top + R * 1.3, r: R }; });
            await p.mouse.move(centro.x, centro.y);
            await p.mouse.down();
            for (let k = 1; k <= 8; k++) await p.mouse.move(centro.x, centro.y - k * (centro.r * 0.84 / 8));
            const durante = await p.evaluate(() => ({ gradi: document.querySelector('#schermo-attesa .vetrina-quadrante').style.getPropertyValue('--trascina'), ferma: document.querySelector('#schermo-attesa .vetrina').classList.contains('vetrina-ferma') }));
            await p.mouse.up();
            const v6 = await vetrina();
            vero(parseFloat(durante.gradi) > 30 && durante.ferma && v6.numero === '7 / 11' && v6.ferma === false,
                'trascinato in su di circa due passi: le voci seguono il mouse (' + durante.gradi + ', giro fermo solo mentre si trascina) e si fermano due voci dopo: ' + v6.numero);
            // lo scorrimento di lato del touchpad: un passo
            await p.mouse.move(centro.x, centro.y);
            vero(await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y).closest('.vetrina-palco'), [centro.x, centro.y]), 'il punto di partenza e\' sul quadrante');
            await p.mouse.wheel(60, 0);
            await aspetta(async () => (await vetrina()).numero === '8 / 11', 2000, 'lo scorrimento di lato: un passo avanti');
            // tutte le voci, una dopo l'altra, con la freccia avanti: dopo l'ultima di nuovo la prima
            for (let k = 0; k < 3; k++) await p.click('#schermo-attesa .vetrina-freccia-dopo');
            vero((await vetrina()).numero === '11 / 11', 'fino all\'ultima voce: ' + (await vetrina()).numero);
            await p.click('#schermo-attesa .vetrina-freccia-dopo');
            vero((await vetrina()).numero === '1 / 11' && (await vetrina()).tipo === 'milano', 'dopo l\'ultima, di nuovo la prima (Milano)');
            // fino all'approfondimento della Cassazione, con il link alla sua pagina
            for (let k = 0; k < 3; k++) await p.click('#schermo-attesa .vetrina-freccia-dopo');
            const v4 = await vetrina();
            vero(v4.numero === '4 / 11' && /Credito all'impresa già decotta: il finanziamento è nullo/.test(v4.titolo) && v4.link && v4.link.href === '/cassazione_7134_2026/', 'l\'approfondimento, con il link alla sua pagina: ' + v4.titolo);
            // il fuoco sul link di una voce che esce non si perde: passa al titolo
            await p.focus('#schermo-attesa .vetrina-titolo-dentro:not(.vetrina-esce) a');
            await aspetta(async () => (await vetrina()).numero === '5 / 11', 6000, 'il giro continua anche con il fuoco sul link');
            const fuoco = await p.evaluate(() => { const a = document.activeElement; return a ? (a.className || a.tagName) : ''; });
            vero(/vetrina-titolo/.test(fuoco), 'il fuoco, che era sul link della voce uscita, e\' sul titolo: ' + fuoco);
            // le voci lontane non si leggono e non si raggiungono con il tasto Tab
            const lontane = await p.evaluate(() => [...document.querySelectorAll('#schermo-attesa .vetrina-voce')].filter(b => !['1'].includes(b.getAttribute('data-vicino'))).every(b => b.tabIndex === -1 && b.getAttribute('aria-hidden') === 'true'));
            vero(lontane, 'le voci lontane (e quella in primo piano, che ha il titolo) aria-hidden e fuori dal tasto Tab');
            // il conto alla rovescia: la cifra che cambia scende al suo posto
            vero(await p.evaluate(() => document.getElementById('conto-secondi').classList.contains('scatta')), 'le cifre del conto alla rovescia che scendono al loro posto');
            // per chi chiede meno movimento niente video che parte da solo; Milano solo per gli eventi che vengono prima
            await p.emulateMedia({ reducedMotion: 'reduce' });
            const senzaVideo = await p.evaluate(() => NGBVetrina.voci({ data: '2026-12-10' }).map(x => x.tipo));
            await p.emulateMedia({ reducedMotion: 'no-preference' });
            vero(senzaVideo.length === 10 && !senzaVideo.includes('video'), 'con «meno movimento» le voci senza il video: ' + senzaVideo.join());
            vero(!(await p.evaluate(() => NGBVetrina.voci({ data: '2027-03-01' }).map(x => x.tipo))).includes('milano'), 'Milano solo per gli eventi che vengono prima');
            await foto(p, 'attesa-quadrante');
        });

        let vetrinaInDiretta = null;
        await prova('la regia manda in onda: la pagina passa da sola alla diretta e il video della web TV scorre', async () => {
            await evento.update({ stato: 'in_onda', videoId: LINK, statoAggiornato: T.now() });
            await vistaE(p, 'diretta', 15000);
            vetrinaInDiretta = Object.assign({ da: Date.now() }, await vetrina());
            await videoVa(p, 30000, 'la diretta della web TV');
            vero((await p.textContent('#stato-evento')).trim() === 'IN DIRETTA', 'bollino: ' + await p.textContent('#stato-evento'));
            vero(await p.getAttribute('#stato-evento', 'data-stato') === 'in_onda', 'bollino non rosso');
            vero(pc.webtv.richieste.some(r => /^\/live\/stream_\d+\.m3u8$/.test(r)) && pc.webtv.richieste.some(r => /^\/live\/.*\.m4s$/.test(r)), 'playlist e segmenti della web TV non chiesti');
        });

        await prova('il player della web TV: il nostro <video> muto, senza comandi del browser, senza «scarica» né menu del tasto destro; «IN DIRETTA» e la qualità', async () => {
            const a = await p.evaluate(() => {
                const v = document.querySelector('#video-player video');
                return {
                    quanti: document.querySelectorAll('#video-player video, #video-player iframe').length,
                    playsinline: v.playsInline === true && v.hasAttribute('playsinline'), muto: v.muted, controlli: v.controls,
                    lista: v.getAttribute('controlslist') || '', nodownload: !!(v.controlsList && v.controlsList.contains('nodownload')),
                    pip: v.disablePictureInPicture === true, remoto: v.disableRemotePlayback === true
                };
            });
            vero(a.quanti === 1, 'elementi del video: ' + a.quanti);
            vero(a.playsinline && a.muto && !a.controlli, 'playsinline/muto/comandi del browser: ' + JSON.stringify(a));
            vero(/\bnodownload\b/.test(a.lista) && a.nodownload, 'controlsList: «' + a.lista + '»');
            vero(a.pip && a.remoto, 'picture-in-picture o trasmissione ad altri schermi possibili');
            // un vero clic destro sul video: il menu non si apre (l'evento arriva annullato)
            await p.evaluate(() => { window.__menu = null; window.addEventListener('contextmenu', e => { window.__menu = e.defaultPrevented; }, { once: true }); });
            const box = await p.locator('#video-player video').boundingBox();
            await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
            await pausa(200);
            vero(await p.evaluate(() => window.__menu) === true, 'il menu del tasto destro non e\' annullato');
            vero(await visibile(p, '#btn-attiva-audio'), '"Attiva l\'audio" non visibile');
            // "Attiva l'audio" NON sta sopra il video
            const v = await p.locator('#area-video').boundingBox();
            const b = await p.locator('#btn-attiva-audio').boundingBox();
            vero(b.y >= v.y + v.height - 1, 'il pulsante dell\'audio si sovrappone al video');
            await aspetta(() => visibile(p, '#indicatore-live'), 10000, '«IN DIRETTA» accanto ai comandi');
            vero(!(await visibile(p, '#btn-live')), '«Torna in diretta» al punto live');
            vero(!(await visibile(p, '#barra-dvr')), 'la barra per tornare indietro senza la finestra della web TV');
            await aspetta(() => visibile(p, '#sel-qualita'), 10000, 'la scelta della qualità');
            const voci = await p.locator('#sel-qualita option').allInnerTexts();
            vero(voci.join(',') === 'Automatica,360p,180p', 'qualità: ' + voci.join(', '));
            await foto(p, 'diretta-computer');
        });

        await prova('"Attiva l\'audio": il video suona (volume pieno) e continua, nello stesso clic', async () => {
            await p.click('#btn-attiva-audio');
            await p.waitForSelector('#btn-attiva-audio', { state: 'hidden' });
            const s = await statoVideo(p);
            vero(!s.muto && s.volume === 100 && !s.fermo, 'dopo il clic: ' + JSON.stringify({ muto: s.muto, volume: s.volume, fermo: s.fermo }));
            vero(await p.getAttribute('#btn-muto', 'data-muto') === '0', 'il bottone del muto non si aggiorna');
            await pausa(900);
            vero(!(await visibile(p, '#suggerimento-audio')), 'suggerimento audio mostrato a torto');
        });

        await prova('la qualità: scelta 180p il video passa a 180 righe, poi di nuovo «Automatica»', async () => {
            await p.selectOption('#sel-qualita', { label: '180p' });
            await aspetta(async () => { const s = await statoVideo(p); return s.h === 180 && !s.fermo; }, 20000, 'il video a 180 righe');
            await p.selectOption('#sel-qualita', { label: 'Automatica' });
            vero(await p.inputValue('#sel-qualita') === '-1', 'selettore: ' + await p.inputValue('#sel-qualita'));
            vero(!(await statoVideo(p)).fermo, 'il video si e\' fermato');
        });

        await prova('pausa: il video si nasconde, al suo posto la nostra schermata, e compare «Torna in diretta»', async () => {
            await p.click('#btn-play');
            await p.waitForSelector('#schermo-pausa', { state: 'visible' });
            vero((await statoVideo(p)).fermo, 'il video non si e\' fermato');
            vero(await visibilitaVideo(p) === 'hidden', 'il video resta visibile sotto la schermata');
            const a = await p.locator('#area-video').boundingBox();
            const s = await p.locator('#schermo-pausa').boundingBox();
            vero(Math.abs(a.x - s.x) < 1 && Math.abs(a.width - s.width) < 1 && Math.abs(a.height - s.height) < 1, 'la schermata non occupa il posto del video');
            await aspetta(() => visibile(p, '#btn-live'), 5000, '«Torna in diretta» in pausa');
            vero(!(await visibile(p, '#indicatore-live')), '«IN DIRETTA» in pausa');
            await foto(p, 'pausa-computer');
            await p.click('#btn-riprendi');
            await p.waitForSelector('#schermo-pausa', { state: 'hidden' });
            await videoVa(p, 10000, 'il video dopo «Riprendi»');
        });

        await prova('tastiera, con il fuoco sul lettore (dopo un clic sul video): spazio pausa/play, M muto, frecce volume', async () => {
            // un clic sul video porta il fuoco sul riquadro del lettore: da li' valgono le scorciatoie
            await p.click('#area-video');
            vero(await p.evaluate(() => document.activeElement === document.getElementById('riquadro-video')), 'dopo il clic sul video il fuoco non e\' sul lettore');
            await p.keyboard.press('Space');
            await p.waitForSelector('#schermo-pausa', { state: 'visible' });
            vero((await statoVideo(p)).fermo, 'spazio: il video non si ferma');
            await p.keyboard.press('Space');
            await p.waitForSelector('#schermo-pausa', { state: 'hidden' });
            await aspetta(async () => !(await statoVideo(p)).fermo, 5000, 'spazio: il video riparte');
            await p.keyboard.press('m');
            await aspetta(async () => (await statoVideo(p)).muto, 3000, 'M: il video diventa muto');
            vero(await p.getAttribute('#btn-muto', 'data-muto') === '1', 'M: il bottone del muto non segue');
            await p.keyboard.press('m');
            await aspetta(async () => !(await statoVideo(p)).muto, 3000, 'M: il video torna a suonare');
            await p.keyboard.press('ArrowDown');
            await p.keyboard.press('ArrowDown');
            vero((await statoVideo(p)).volume === 80, 'frecce giù: volume ' + (await statoVideo(p)).volume);
            await p.keyboard.press('ArrowUp');
            vero((await statoVideo(p)).volume === 90, 'freccia su: volume ' + (await statoVideo(p)).volume);
            vero(await p.inputValue('#volume') === '90', 'cursore del volume: ' + await p.inputValue('#volume'));
        });

        await prova('schermo intero sul nostro riquadro (tasto F e pulsante)', async () => {
            await p.focus('#riquadro-video');
            await p.keyboard.press('f');
            await p.waitForSelector('#riquadro-video[data-intero="1"]');
            const dim = await p.locator('#riquadro-video').boundingBox();
            vero(dim.width >= 1300 && dim.height >= 850, 'riquadro non a schermo intero: ' + JSON.stringify(dim));
            vero(await visibile(p, '#barra-comandi'), 'i nostri comandi non ci sono a schermo intero');
            vero(await visibile(p, '#indicatore-live') && await visibile(p, '#sel-qualita'), '«IN DIRETTA» o la qualità spariscono a schermo intero');
            await p.keyboard.press('f');
            await p.waitForSelector('#riquadro-video[data-intero="0"]');
            await p.click('#btn-schermo-intero');
            await p.waitForSelector('#riquadro-video[data-intero="1"]');
            await p.click('#btn-schermo-intero');
            await p.waitForSelector('#riquadro-video[data-intero="0"]');
        });

        await prova('avviso a tutti durante la diretta: in cima, annunciato, e a schermo intero nella striscia SOTTO il video', async () => {
            await evento.update({ avviso: 'Problema tecnico: torniamo tra 5 minuti.' });
            await p.waitForSelector('#avviso-evento', { state: 'visible', timeout: 10000 });
            await p.waitForFunction(() => /Avviso: Problema tecnico/.test(document.getElementById('annuncio').textContent), null, { timeout: 5000 });
            vero(!(await visibile(p, '#avviso-intero')), 'la copia nel riquadro si vede anche fuori dallo schermo intero');
            await p.focus('#riquadro-video');
            await p.keyboard.press('f');
            await p.waitForSelector('#riquadro-video[data-intero="1"]');
            await p.waitForSelector('#avviso-intero', { state: 'visible', timeout: 5000 });
            vero(/Problema tecnico/.test(await p.textContent('#avviso-intero')), 'testo: ' + await p.textContent('#avviso-intero'));
            const v = await p.locator('#area-video').boundingBox();
            const a = await p.locator('#avviso-intero').boundingBox();
            vero(a.y >= v.y + v.height - 1, 'l\'avviso sta sopra il video');
            vero(a.y + a.height <= 900 + 1, 'l\'avviso esce dallo schermo');
            await foto(p, 'avviso-schermo-intero-computer');
            await p.keyboard.press('f');
            await p.waitForSelector('#riquadro-video[data-intero="0"]');
            await evento.update({ avviso: '' });
            await p.waitForSelector('#avviso-evento', { state: 'hidden', timeout: 10000 });
        });

        await prova('"Torna in diretta" (e si chiama cosi\' anche per i lettori di schermo): dopo la pausa riporta al punto live, con «IN DIRETTA»', async () => {
            await p.click('#btn-play');
            await p.waitForSelector('#schermo-pausa', { state: 'visible' });
            await aspetta(() => visibile(p, '#btn-live'), 5000, '«Torna in diretta»');
            vero(await p.getByRole('button', { name: 'Torna in diretta' }).count() === 1, 'pulsante senza nome');
            await pausa(6000);
            const prima = await statoVideo(p);
            await p.click('#btn-live');
            await p.waitForSelector('#schermo-pausa', { state: 'hidden', timeout: 5000 });
            const dopo = await videoVa(p, 15000, 'il video al punto live');
            vero(dopo.bordo - dopo.t < 10 && dopo.bordo - dopo.t < prima.bordo - prima.t - 2,
                'non e\' tornato al punto live: ' + (prima.bordo - prima.t).toFixed(1) + ' s -> ' + (dopo.bordo - dopo.t).toFixed(1) + ' s dal bordo');
            await aspetta(() => visibile(p, '#indicatore-live'), 10000, '«IN DIRETTA» di nuovo');
            vero(!(await visibile(p, '#btn-live')), '«Torna in diretta» resta al punto live');
            await p.waitForFunction(() => /Di nuovo in diretta/.test(document.getElementById('annuncio').textContent), null, { timeout: 3000 });
        });

        await prova('fuori dall\'attesa la vetrina e\' ferma (anche il video della home)', async () => {
            vero(vetrinaInDiretta && vetrinaInDiretta.tipo, 'la scena all\'inizio della diretta: ' + JSON.stringify(vetrinaInDiretta));
            const resto = vetrinaInDiretta.da + 10000 - Date.now();
            if (resto > 0) await pausa(resto);
            const v = await vetrina();
            vero(await vistaDi(p) !== 'attesa' && v.tipo === vetrinaInDiretta.tipo && v.ora === vetrinaInDiretta.ora && v.ferma === true && (!v.video || v.video.pausa),
                'dopo 10 secondi fuori dall\'attesa la stessa voce, ferma, e il video in pausa: ' + JSON.stringify(v).slice(0, 300));
        });

        await prova('la presenza viene scritta dopo il ritardo casuale (regole vere)', async () => {
            const snap = await aspetta(async () => {
                const s = await db.doc('presenze/' + EVENTO + '_' + uid).get();
                return s.exists ? s : null;
            }, 15000, 'documento di presenza');
            const d = snap.data();
            vero(d.uid === uid && d.idEvento === EVENTO, 'uid/evento');
            vero(d.collegamenti === 1 && d.secondi === 0, 'collegamenti ' + d.collegamenti + ', secondi ' + d.secondi);
            vero(d.sessione === sessioniRilasciate[sessioniRilasciate.length - 1], 'sessione diversa da quella dell\'accesso');
            vero(d.primo && d.ultimo && typeof d.primo.toMillis === 'function', 'orari del server');
            await pausa(4000);
            const d2 = (await db.doc('presenze/' + EVENTO + '_' + uid).get()).data();
            vero(d2.ultimo.toMillis() === d.ultimo.toMillis(), 'un secondo segnale prima di 55 s');
        });

        await prova('la regia cambia il link: il video riparte dal nuovo senza ricaricare la pagina, con lo stesso <video> e la stessa lettura in ascolto', async () => {
            await p.evaluate(() => { window.__segnoPagina = 'ancora-qui'; document.querySelector('#video-player video').dataset.segno = 'lo-stesso'; });
            const ascolti = Object.assign({}, p.__ascolti);
            vero(ascolti.aperti >= 1, 'la prova non vede l\'ascolto su Firestore: ' + JSON.stringify(ascolti));
            const da = pc.webtv.richieste.length;
            await evento.update({ videoId: LINK_NUOVO, videoAggiornato: T.now() });
            await aspetta(() => pc.webtv.richieste.slice(da).some(r => /^\/riserva\/.*\.m4s$/.test(r)), 15000, 'i segmenti del link nuovo');
            await videoVa(p, 15000, 'il video del link nuovo');
            const n = pc.webtv.richieste.length;
            await pausa(3000);
            vero(!pc.webtv.richieste.slice(n).some(r => /^\/live\//.test(r)), 'il player legge ancora il link di prima');
            vero(await p.evaluate(() => window.__segnoPagina) === 'ancora-qui', 'la pagina si e\' ricaricata');
            vero(await p.evaluate(() => { const v = document.querySelectorAll('#video-player video'); return v.length === 1 && v[0].dataset.segno === 'lo-stesso'; }), 'e\' stato creato un <video> nuovo');
            vero(p.__ascolti.aperti === ascolti.aperti && p.__ascolti.chiusi === ascolti.chiusi, 'ascolti su Firestore aperti o chiusi: ' + JSON.stringify({ prima: ascolti, dopo: p.__ascolti }));
            vero(!(await statoVideo(p)).muto, 'l\'audio attivato si e\' perso con il cambio di link');
        });

        await prova('un link non valido: «Video non disponibile» al posto del video, chiaro, la pagina non si rompe; poi un link buono torna da solo', async () => {
            // un file (non una diretta), poi un id di 11 caratteri rimasto dal player di prima: valori che il servizio non salva piu'
            await evento.update({ videoId: F.WEBTV + '/video/prova.mp4', videoAggiornato: T.now() });
            await aspetta(async () => (await statoVideo(p)).tipo === 'errore', 10000, '«Video non disponibile»');
            vero(/Video non disponibile/.test(await p.textContent('#schermo-video-titolo')), 'titolo: ' + await p.textContent('#schermo-video-titolo'));
            vero(/non è valido/.test(await p.textContent('#schermo-video-testo')), 'testo: ' + await p.textContent('#schermo-video-testo'));
            vero(await visibilitaVideo(p) !== 'visible', 'il video in errore resta visibile');
            // il video di prima (con l'audio attivo) non continua di nascosto
            vero((await statoVideo(p)).fermo, 'il video di prima continua a suonare sotto «Video non disponibile»');
            vero(!(await visibile(p, '#btn-attiva-audio')) && await p.isDisabled('#btn-play'), '«Attiva l\'audio» o il play con il video non disponibile');
            await foto(p, 'errore-video-computer');
            await evento.update({ videoId: 'aaaaaaaaaaa', videoAggiornato: T.now() });
            await pausa(1500);
            vero((await statoVideo(p)).tipo === 'errore' && await vistaDi(p) === 'diretta', 'con un id del player di prima: ' + JSON.stringify(await statoVideo(p)));
            await evento.update({ videoId: LINK, videoAggiornato: T.now() });
            await p.waitForSelector('#schermo-video', { state: 'hidden', timeout: 10000 });
            await videoVa(p, 20000, 'il video buono');
            vero(p.__erroriPagina.length === 0, 'errori: ' + p.__erroriPagina.join(' | '));
        });

        await prova('connessione persa: avviso dopo qualche secondo, poi sparisce al ritorno', async () => {
            await pc.context.setOffline(true);
            const t0 = Date.now();
            await p.waitForSelector('#avviso-connessione', { state: 'visible', timeout: 15000 });
            vero(Date.now() - t0 >= 4000, 'avviso mostrato subito (lampeggi)');
            vero(/Connessione persa/.test(await p.textContent('#avviso-connessione')), 'testo dell\'avviso');
            await foto(p, 'connessione-persa-computer');
            await pc.context.setOffline(false);
            await p.waitForSelector('#avviso-connessione', { state: 'hidden', timeout: 30000 });
        });

        await prova('ricarica della pagina: nessun nuovo accesso, di nuovo in diretta', async () => {
            const prima = quante('entra');
            const da = pc.webtv.richieste.length;
            await p.reload();
            await vistaE(p, 'diretta', 30000);
            await videoVa(p, 30000, 'il video dopo la ricarica');
            vero(quante('entra') === prima, 'la pagina ha rifatto l\'accesso');
            vero(pc.webtv.richieste.slice(da).some(r => /^\/live\/.*\.m4s$/.test(r)), 'video dopo la ricarica: non il link attuale');
        });

        await prova('pausa dell\'evento con avviso a tutti: vista pausa con l\'orario di ripresa', async () => {
            await evento.update({ stato: 'pausa', videoId: '', ripresa: '14:30', avviso: 'Problema tecnico: torniamo tra 5 minuti.' });
            await vistaE(p, 'pausa', 10000);
            vero(/si riprende alle 14\.30/.test(await p.textContent('#pausa-titolo')), 'titolo: ' + await p.textContent('#pausa-titolo'));
            vero(await visibile(p, '#avviso-evento'), 'avviso a tutti non visibile');
            vero(/Problema tecnico/.test(await p.textContent('#avviso-evento')), 'testo dell\'avviso');
            vero(await p.locator('#video-player video, #video-player iframe').count() === 0, 'il player resta vivo in pausa');
            await foto(p, 'pausa-evento-computer');
            await evento.update({ stato: 'in_onda', videoId: LINK, avviso: '' });
            await vistaE(p, 'diretta', 10000);
            await videoVa(p, 30000, 'il video dopo la pausa dell\'evento');
            vero(!(await visibile(p, '#avviso-evento')), 'avviso non tolto');
        });

        await prova('stato terminato: vista di fine, poi di nuovo in onda riparte da sola', async () => {
            await evento.update({ stato: 'terminato', videoId: '', statoAggiornato: T.now() });
            await vistaE(p, 'fine', 10000);
            vero(await p.getAttribute('#fine-link-evento', 'href') === '/napoli_ottobre_2026/', 'link alla pagina dell\'evento');
            vero(await p.locator('#video-player video, #video-player iframe').count() === 0, 'il player resta vivo a fine diretta');
            await foto(p, 'fine-computer');
            const da = pc.webtv.richieste.length;
            await evento.update({ stato: 'in_onda', videoId: LINK_NUOVO, statoAggiornato: T.now() });
            await vistaE(p, 'diretta', 10000);
            await aspetta(() => pc.webtv.richieste.slice(da).some(r => /^\/riserva\/.*\.m4s$/.test(r)), 15000, 'il video del nuovo link');
            await videoVa(p, 20000, 'il video di nuovo in onda');
        });

        await prova('Esci chiede conferma e torna alla vista di accesso', async () => {
            await p.click('#btn-esci');
            await p.waitForSelector('#dialogo-conferma', { state: 'visible' });
            await p.click('#btn-conferma-no');
            await p.waitForSelector('#dialogo-conferma', { state: 'hidden' });
            vero(await p.getAttribute('body', 'data-vista') === 'diretta', 'uscito senza conferma');
            await p.click('#btn-esci');
            await p.click('#btn-conferma-si');
            await vistaE(p, 'accesso', 10000);
            vero(await p.evaluate(() => localStorage.getItem('ngbDirettaSessione')) === null, 'sessione non tolta');
            vero(await p.inputValue('#email') === 'mario.rossi@esempio.it', 'email non riproposta: ' + await p.inputValue('#email'));
            vero(await p.locator('#video-player video, #video-player iframe').count() === 0, 'il player resta vivo dopo l\'uscita');
            vero(!(await visibile(p, '#btn-esci')), 'Esci ancora visibile');
        });

        await prova('password dimenticata con l\'email: stessa risposta sempre (Spam o Promozioni), senza «Non sei ancora iscritto? Iscriviti qui.» (iscrizione vuoto), niente pagina nuova', async () => {
            await p.click('#link-dimenticata');
            await vistaE(p, 'dimenticata', 5000);
            const c0 = await p.evaluate(() => {
                const e = document.getElementById('email-dimenticata');
                return { tipo: e.type, auto: e.getAttribute('autocomplete'), tastiera: e.getAttribute('inputmode'), valore: e.value, testi: document.getElementById('vista-dimenticata').innerText };
            });
            vero(c0.tipo === 'email' && c0.auto === 'username' && c0.tastiera === 'email', 'campo email: ' + JSON.stringify(c0).slice(0, 160));
            vero(c0.valore === 'mario.rossi@esempio.it', 'il campo non riprende l\'email dell\'accesso: ' + c0.valore);
            vero(!/nome utente/i.test(c0.testi), 'resta il nome utente in «Password dimenticata»');
            vero(!(await visibile(p, '#frase-iscrizione-dimenticata')), 'la frase compare prima della risposta');
            const quanteDim = () => chiamate.filter(x => x.azione === 'password-dimenticata').length;
            // un testo che non e' un'email: nessuna chiamata
            const prima = quanteDim();
            await p.fill('#email-dimenticata', 'mariorossi');
            await p.click('#btn-invia-reset');
            await p.waitForFunction(() => /indirizzo email completo/.test(document.getElementById('msg-dimenticata').textContent));
            vero(quanteDim() === prima && !(await visibile(p, '#frase-iscrizione-dimenticata')), 'partita una chiamata senza email');
            // l'email iscritta, scritta con le maiuscole
            await p.fill('#email-dimenticata', 'Mario.Rossi@Esempio.IT');
            await p.click('#btn-invia-reset');
            await p.waitForFunction(t => document.getElementById('msg-dimenticata').textContent === t, RISPOSTA_DIMENTICATA, { timeout: 10000 });
            const c = chiamate.filter(x => x.azione === 'password-dimenticata').pop();
            vero(c && c.email === 'mario.rossi@esempio.it' && c.identificativo === undefined, 'inviato: ' + JSON.stringify(c));
            // con un evento pubblico la frase comparirebbe qui, sotto la risposta, con «Iscriviti qui» verso il modulo: oggi iscrizione e' vuoto
            vero(!(await visibile(p, '#frase-iscrizione-dimenticata')) && await p.getAttribute('#frase-iscrizione-dimenticata', 'hidden') !== null,
                'la frase dell\'iscrizione compare con la risposta (iscrizione vuoto in config.js)');
            vero(await p.getAttribute('#link-iscrizione-dimenticata', 'href') === null, 'il collegamento ha un href: ' + await p.getAttribute('#link-iscrizione-dimenticata', 'href'));
            vero(!/Iscriviti qui/.test(await p.innerText('#vista-dimenticata')), 'la vista dice ancora dove ci si iscrive');
            await foto(p, 'dimenticata-computer');
            // chi non e' iscritto: la stessa, identica risposta
            await p.fill('#email-dimenticata', 'nessuno.iscritto@esempio.it');
            await p.click('#btn-invia-reset');
            await aspetta(() => chiamate.filter(x => x.azione === 'password-dimenticata').pop().email === 'nessuno.iscritto@esempio.it', 10000, 'la seconda richiesta');
            await p.waitForFunction(t => document.getElementById('msg-dimenticata').textContent === t, RISPOSTA_DIMENTICATA, { timeout: 10000 });
            vero(!(await visibile(p, '#frase-iscrizione-dimenticata')), 'la frase dell\'iscrizione compare per chi non e\' iscritto');
            await p.click('#link-torna-accesso');
            await vistaE(p, 'accesso', 5000);
            await p.goto(SITO + '/diretta/?dimenticata=1');
            await vistaE(p, 'dimenticata', 20000);
        });

        await prova('il link «password dimenticata» delle email (?dimenticata=1): il campo riprende l\'ultima email usata qui; un vecchio ?u=<nome utente> non si scrive', async () => {
            await p.goto(SITO + '/diretta/?dimenticata=1');
            await vistaE(p, 'dimenticata', 20000);
            vero(await p.inputValue('#email-dimenticata') === 'mario.rossi@esempio.it', 'campo: «' + await p.inputValue('#email-dimenticata') + '»');
            await p.goto(SITO + '/diretta/?u=mariorossi&dimenticata=1');
            await vistaE(p, 'dimenticata', 20000);
            vero(await p.inputValue('#email-dimenticata') === 'mario.rossi@esempio.it', 'campo: «' + await p.inputValue('#email-dimenticata') + '»');
        });

        await prova('reimpostazione: collegamento scaduto -> "Richiedi un nuovo collegamento"', async () => {
            await p.goto(SITO + '/diretta/reimposta.html?oobCode=codice-inventato');
            await p.waitForSelector('#link-nuovo-collegamento', { state: 'visible', timeout: 20000 });
            vero(await p.getAttribute('#link-nuovo-collegamento', 'href') === '/diretta/?dimenticata=1', 'link del nuovo collegamento');
            vero(/scaduto o è già stato usato/.test(await p.textContent('#reimposta-sottotitolo')), 'testo: ' + await p.textContent('#reimposta-sottotitolo'));
        });

        await prova('reimpostazione con il campo «Email» vuoto: la password si salva, poi si entra a mano (nessun accesso automatico)', async () => {
            const link = await auth.generatePasswordResetLink(emailTecnica);
            const oob = new URL(link).searchParams.get('oobCode');
            // un vecchio collegamento con &u=<nome utente>: non conta
            await p.goto(SITO + '/diretta/reimposta.html?oobCode=' + encodeURIComponent(oob) + '&u=mariorossi');
            await p.waitForSelector('#form-reimposta', { state: 'visible', timeout: 20000 });
            const c = await p.evaluate(() => {
                const e = document.getElementById('email-reset');
                return { valore: e.value, tipo: e.type, auto: e.getAttribute('autocomplete'), solaLettura: e.readOnly, etichetta: document.querySelector('label[for="email-reset"]').textContent.trim() };
            });
            vero(c.valore === 'mario.rossi@esempio.it', 'il campo non riprende l\'ultima email usata qui: ' + c.valore);
            vero(c.tipo === 'email' && c.auto === 'username' && !c.solaLettura && c.etichetta === 'Email', 'campo dell\'email: ' + JSON.stringify(c));
            const testi = await p.innerText('main');
            vero(!/nome utente/i.test(testi) && /insieme alla tua email\./.test(testi), 'testi: ' + testi.slice(0, 200));
            vero(!testi.includes(DOMINIO_TECNICO) && !(await p.content()).includes(DOMINIO_TECNICO), 'si vede l\'email tecnica');
            await p.fill('#email-reset', '');
            const nuova = 'Mano' + crypto.randomBytes(4).toString('hex') + '8';
            passwordValide.add(nuova);
            const entratePrima = chiamate.filter(x => x.azione === 'entra').length;
            await p.fill('#campo-nuova', nuova);
            await p.fill('#campo-ripeti', nuova);
            await p.click('#btn-salva-password');
            await p.waitForSelector('#link-dopo-reimposta', { state: 'visible', timeout: 20000 });
            vero(/con la tua email e la nuova password/.test(await p.textContent('#msg-reimposta')), 'messaggio: ' + await p.textContent('#msg-reimposta'));
            vero(await p.getAttribute('#link-dopo-reimposta', 'href') === '/diretta/', 'link: ' + await p.getAttribute('#link-dopo-reimposta', 'href'));
            vero(chiamate.filter(x => x.azione === 'entra').length === entratePrima, 'accesso automatico senza email');
        });

        await prova('reimpostazione: nuova password salvata, accesso automatico con l\'email del campo e poi la diretta', async () => {
            const link = await auth.generatePasswordResetLink(emailTecnica);
            const oob = new URL(link).searchParams.get('oobCode');
            await p.goto(SITO + '/diretta/reimposta.html?oobCode=' + encodeURIComponent(oob));
            await p.waitForSelector('#form-reimposta', { state: 'visible', timeout: 20000 });
            vero(await p.inputValue('#email-reset') === 'mario.rossi@esempio.it', 'email proposta: ' + await p.inputValue('#email-reset'));
            await p.fill('#email-reset', ' Mario.Rossi@Esempio.IT ');
            await p.fill('#campo-nuova', 'corta1');
            await p.fill('#campo-ripeti', 'corta1');
            await p.click('#btn-salva-password');
            await p.waitForFunction(() => /almeno 8 caratteri/.test(document.getElementById('msg-reimposta').textContent));
            await foto(p, 'reimposta-computer');
            const nuova = 'Nuova' + crypto.randomBytes(4).toString('hex') + '9';
            passwordValide.add(nuova);
            await p.fill('#campo-nuova', nuova);
            await p.fill('#campo-ripeti', nuova);
            await p.click('#btn-salva-password');
            await p.waitForURL(u => /\/diretta\/$/.test(new URL(u).pathname) && !/reimposta/.test(u), { timeout: 20000 });
            await vistaE(p, 'diretta', 30000);
            const c = chiamate.filter(x => x.azione === 'entra').pop();
            vero(c.email === 'mario.rossi@esempio.it' && c.nomeUtente === undefined, 'accesso automatico: ' + JSON.stringify(c));
            // la password vale davvero (emulatore di Auth)
            const r = await fetch('http://127.0.0.1:' + PORTE.auth + '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=finta', {
                method: 'POST', headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ email: emailTecnica, password: nuova, returnSecureToken: true })
            });
            vero(r.ok, 'la nuova password non funziona');
        });

        await prova('nessuna violazione della Content-Security-Policy e nessun errore nella pagina', async () => {
            const v = await p.evaluate(() => window.__violazioniCsp || []);
            vero(v.length === 0, 'violazioni: ' + v.join(' | '));
            vero(p.__erroriPagina.length === 0, 'errori: ' + p.__erroriPagina.join(' | '));
        });
        await pc.context.close();

        /* =================== CASI PARTICOLARI =================== */
        console.log('\nCasi particolari (gestore, accesso, account disattivato)');
        const cp = await nuovoContesto({ viewport: { width: 1366, height: 900 } });
        const q = cp.page;
        const entraCome = async (email, password) => {
            await vistaE(q, 'accesso', 30000);
            await q.fill('#email', email);
            await q.fill('#campo-password', password);
            await q.click('#btn-entra');
        };
        const esciDa = async pagina => {
            await pagina.click('#btn-esci');
            await pagina.click('#btn-conferma-si');
            await vistaE(pagina, 'accesso', 10000);
        };
        await q.goto(SITO + '/diretta/?emulatori=1');

        // la gestione in un'altra scheda dello stesso browser, con il gestore dentro (la sua sessione: app "gestione")
        const entraNellaGestione = async g => {
            await g.goto(SITO + '/diretta/gestione/?emulatori=1');
            // gia' dentro (la sessione della gestione resta nel browser) oppure il modulo di accesso
            await g.waitForFunction(() => document.body.getAttribute('data-vista') === 'app'
                || (!!document.getElementById('gestore-email') && document.getElementById('gestore-email').offsetParent !== null), null, { timeout: 30000 });
            if (await vistaDi(g) === 'app') return;
            await g.fill('#gestore-email', 'gestore@prova.it');
            await g.fill('#gestore-password', passwordIniziale);
            await g.click('#btn-gestore-entra');
            await g.waitForSelector('body[data-vista="app"]', { timeout: 30000 });
        };

        await prova('gestore: vista con il collegamento alla gestione; l\'anteprima con la sessione della gestione, senza presenze; «Esci» da qui non scollega la gestione', async () => {
            // un gestore nella sessione dei partecipanti (come prima, quando la sessione era una sola): la vista del gestore
            await entraCome('gestore@prova.it', passwordIniziale);
            await vistaE(q, 'gestore', 20000);
            vero((await q.textContent('#nome-persona')).trim() === 'gestore@prova.it', 'nome nella testata');
            // l'anteprima usa la sessione della gestione: senza, il messaggio (non l'accesso dei partecipanti)
            await q.goto(SITO + '/diretta/?anteprima=' + EVENTO);
            await vistaE(q, 'messaggio', 20000);
            vero(/Anteprima non disponibile/.test(await q.textContent('#messaggio-titolo')) && /entra nella gestione/.test(await q.textContent('#messaggio-testo')),
                'anteprima senza la sessione della gestione: «' + (await q.textContent('#messaggio-titolo')) + '»');
            const g = await cp.context.newPage();
            await entraNellaGestione(g);
            await q.goto(SITO + '/diretta/?anteprima=' + EVENTO);
            await vistaE(q, 'diretta', 20000);
            await videoVa(q, 30000, 'il video nell\'anteprima');
            vero(await visibile(q, '#avviso-anteprima'), 'avviso di anteprima non visibile');
            vero(/Nessuna presenza registrata/.test(await q.textContent('#avviso-anteprima')), 'testo dell\'anteprima');
            await foto(q, 'anteprima-gestore-computer');
            // in anteprima il pulsante chiude l'anteprima, non scollega (vedi la prova con la gestione vera)
            vero((await q.textContent('#btn-esci')).trim() === 'Chiudi l\'anteprima', 'pulsante in anteprima: «' + (await q.textContent('#btn-esci')).trim() + '»');
            await pausa(3000);
            vero(!(await db.doc('presenze/' + EVENTO + '_' + uidGestore).get()).exists, 'l\'anteprima ha scritto una presenza');
            // dalla vista del gestore «Esci» esce solo da qui: la gestione ha la sua sessione e resta collegata
            await q.goto(SITO + '/diretta/');
            await vistaE(q, 'gestore', 20000);
            vero((await q.textContent('#btn-esci')).trim() === 'Esci', 'pulsante nella vista del gestore');
            await q.click('#btn-esci');
            await q.waitForSelector('#dialogo-conferma', { state: 'visible' });
            vero(/solo da questa pagina: la gestione, se è aperta, resta collegata/.test(await q.textContent('#dialogo-testo')), 'conferma: ' + await q.textContent('#dialogo-testo'));
            await q.click('#btn-conferma-si');
            await vistaE(q, 'accesso', 10000);
            await pausa(2000);
            vero(await vistaDi(g) === 'app' && !(await g.locator('#form-gestore').isVisible()), 'la gestione e\' stata scollegata: vista ' + await vistaDi(g));
            await g.close();
        });

        await prova('la gestione aperta in un\'altra scheda e un partecipante che entra nella diretta: nessuno dei due viene buttato fuori («La sessione è scaduta»)', async () => {
            const g = await cp.context.newPage();
            await entraNellaGestione(g);
            await q.goto(SITO + '/diretta/?e=' + EVENTO);
            await entraCome('mario.rossi@esempio.it', passwordIniziale);
            await q.waitForSelector('body[data-vista="diretta"], body[data-vista="attesa"]', { timeout: 20000 });
            // prima la gestione vedeva un utente che non era un gestore e chiudeva la sessione, che era anche quella della diretta
            await pausa(5000);
            const v = await vistaDi(q);
            vero(v === 'diretta' || v === 'attesa', 'il partecipante e\' stato buttato fuori: vista ' + v + ' «' + (await q.textContent('#msg-accesso')).trim() + '»');
            vero(await vistaDi(g) === 'app' && !(await g.locator('#form-gestore').isVisible()), 'la gestione e\' stata scollegata: vista ' + await vistaDi(g));
            // ricaricando la gestione: ancora il gestore, non il partecipante
            await g.reload();
            await g.waitForSelector('body[data-vista="app"]', { timeout: 30000 });
            await pausa(1500);
            const v2 = await vistaDi(q);
            vero(v2 === 'diretta' || v2 === 'attesa', 'dopo aver ricaricato la gestione il partecipante e\' fuori: vista ' + v2);
            // e il partecipante che esce non scollega la gestione
            await esciDa(q);
            await pausa(1500);
            vero(await vistaDi(g) === 'app' && !(await g.locator('#form-gestore').isVisible()), 'uscendo dalla diretta si e\' scollegata la gestione');
            await g.close();
        });

        await prova('accesso di chi non è iscritto a nessun evento (403 nessun-evento): il messaggio giusto, non «errore del servizio»', async () => {
            await entraCome('senza.eventi@esempio.it', 'una-password-qualsiasi');
            await q.waitForFunction(() => /Non risulti iscritto a nessuna diretta/.test(document.getElementById('msg-accesso').textContent), null, { timeout: 10000 });
            vero(!/Errore del servizio/.test(await q.textContent('#msg-accesso')), 'messaggio generico');
            vero(await vistaDi(q) === 'accesso', 'vista: ' + await vistaDi(q));
        });

        await prova('il link dell\'email con &e=: l\'evento va anche al servizio; un valore non valido no', async () => {
            await q.goto(SITO + '/diretta/?e=' + EVENTO);
            await entraCome('mario.rossi@esempio.it', passwordIniziale);
            await q.waitForSelector('body[data-vista="diretta"], body[data-vista="attesa"]', { timeout: 20000 });
            const c = chiamate.filter(x => x.azione === 'entra' && x.email === 'mario.rossi@esempio.it').pop();
            vero(c.idEvento === EVENTO, 'idEvento mandato: ' + c.idEvento);
            await esciDa(q);
            await q.goto(SITO + '/diretta/?e=' + encodeURIComponent('../Napoli 2026'));
            await entraCome('mario.rossi@esempio.it', passwordIniziale);
            await q.waitForSelector('body[data-vista="diretta"], body[data-vista="attesa"]', { timeout: 20000 });
            const c2 = chiamate.filter(x => x.azione === 'entra' && x.email === 'mario.rossi@esempio.it').pop();
            vero(!c2.conIdEvento, 'mandato un idEvento non valido: ' + c2.idEvento);
            await esciDa(q);
        });

        await prova('le credenziali di un altro evento (403 altro-evento): il messaggio del servizio, nessun accesso', async () => {
            await q.goto(SITO + '/diretta/?e=' + EVENTO);
            await entraCome('altro.evento@esempio.it', 'una-password-qualsiasi');
            await q.waitForFunction(() => /Queste credenziali sono per «Evento di Milano», non per questa diretta/.test(document.getElementById('msg-accesso').textContent), null, { timeout: 10000 });
            vero(!/Errore del servizio/.test(await q.textContent('#msg-accesso')) && await vistaDi(q) === 'accesso', 'messaggio: ' + await q.textContent('#msg-accesso'));
        });

        await prova('collegato con l\'account di un evento, il link di un ALTRO evento (&e=): nessun altro evento al suo posto, si esce e si chiede di entrare con le credenziali di quella diretta', async () => {
            await q.goto(SITO + '/diretta/?e=' + EVENTO);
            await entraCome('mario.rossi@esempio.it', passwordIniziale);
            const dentro = 'body[data-vista="diretta"], body[data-vista="attesa"], body[data-vista="pausa"], body[data-vista="fine"]';
            await q.waitForSelector(dentro, { timeout: 20000 });
            await q.goto(SITO + '/diretta/?e=webinar-altro-2026');
            await vistaE(q, 'accesso', 20000);
            vero(/eri entrato con le credenziali di un altro evento\. Per questa diretta entra con l'email e la password che hai ricevuto per questo evento/.test(await q.textContent('#msg-accesso')),
                'il messaggio sopra l\'accesso: «' + await q.textContent('#msg-accesso') + '»');
            await q.reload();
            await vistaE(q, 'accesso', 20000);
            vero(await vistaDi(q) === 'accesso', 'ricaricando resta l\'accesso: la sessione dell\'altro evento e\' chiusa');
            vero(q.__erroriPagina.length === 0, 'errori: ' + q.__erroriPagina.join(' | '));
        });

        await prova('il link di un evento con il nome della piattaforma nell\'identificativo (ev-youtube) ha un codice neutro (?e=c.…): l\'evento giusto, e nell\'indirizzo mai «youtube»', async () => {
            const codice = 'c.' + Buffer.from('ev-youtube').toString('base64url');
            vero(!/you-?tu/i.test(codice), 'il codice: ' + codice);
            await q.goto(SITO + '/diretta/?e=' + codice);
            await entraCome('yuritube@esempio.it', PASSWORD_PROVA);
            const dentro = 'body[data-vista="diretta"], body[data-vista="attesa"], body[data-vista="pausa"], body[data-vista="fine"]';
            await q.waitForSelector(dentro, { timeout: 20000 });
            const c = chiamate.filter(x => x.azione === 'entra' && x.email === 'yuritube@esempio.it').pop();
            vero(c && c.idEvento === 'ev-youtube', 'al servizio l\'evento giusto: ' + (c && c.idEvento));
            vero(!/you-?tu/i.test(q.url()) && new URL(q.url()).searchParams.get('e') === codice, 'l\'indirizzo resta con il codice: ' + q.url());
            // ricaricando, gia' dentro: il codice vale per l'evento dell'account (nessun «altro evento»)
            await q.reload();
            await q.waitForSelector(dentro, { timeout: 20000 });
            vero(!/altro evento/.test(await q.textContent('#msg-accesso')), 'ricaricando resta nella diretta: ' + await q.textContent('#msg-accesso'));
            await esciDa(q);
            // un codice rovinato non vale niente: nessun evento al servizio
            await q.goto(SITO + '/diretta/?e=c.%21%21');
            await entraCome('mario.rossi@esempio.it', passwordIniziale);
            await q.waitForSelector(dentro, { timeout: 20000 });
            const c2 = chiamate.filter(x => x.azione === 'entra' && x.email === 'mario.rossi@esempio.it').pop();
            vero(!c2.conIdEvento, 'un codice rovinato manda un idEvento: ' + c2.idEvento);
            await esciDa(q);
        });

        await prova('un vecchio collegamento con ?u=<nome utente>, da collegati: nessuna domanda, il parametro si toglie dall\'indirizzo', async () => {
            await q.goto(SITO + '/diretta/');
            await entraCome('mario.rossi@esempio.it', passwordIniziale);
            const dentro = 'body[data-vista="diretta"], body[data-vista="attesa"], body[data-vista="pausa"], body[data-vista="fine"]';
            await q.waitForSelector(dentro, { timeout: 20000 });
            await q.goto(SITO + '/diretta/?u=annaazoto');
            await q.waitForSelector(dentro, { timeout: 20000 });
            vero(!(await visibile(q, '#dialogo-conferma')), 'compare ancora la domanda «Sei collegato come...»');
            await aspetta(() => !/\bu=/.test(new URL(q.url()).search), 5000, 'il parametro u tolto dall\'indirizzo');
            await esciDa(q);
        });

        await prova('account disattivato: messaggio chiaro, niente diretta', async () => {
            await db.doc('partecipanti/' + uid).update({ stato: 'disattivato' });
            await db.doc('sessioni/' + uid).update({ stato: 'disattivato' });
            await entraCome('mario.rossi@esempio.it', passwordIniziale);
            await vistaE(q, 'messaggio', 20000);
            vero(/disattivato/.test(await q.textContent('#messaggio-titolo')), 'titolo: ' + await q.textContent('#messaggio-titolo'));
            vero(/Serve aiuto\? Scrivi a/.test(await q.textContent('#vista-messaggio')), 'manca l\'assistenza');
            await db.doc('partecipanti/' + uid).update({ stato: 'attivo' });
            await db.doc('sessioni/' + uid).update({ stato: 'attivo' });
            const v = await q.evaluate(() => window.__violazioniCsp || []);
            vero(v.length === 0, 'violazioni CSP: ' + v.join(' | '));
            vero(q.__erroriPagina.length === 0, 'errori: ' + q.__erroriPagina.join(' | '));
        });
        await cp.context.close();

        /* =================== ANTEPRIMA DALLA GESTIONE VERA =================== */
        console.log('\nAnteprima del gestore con la gestione aperta');
        await prova('«Vedi come un partecipante» e poi «Chiudi l\'anteprima»: la gestione aperta nell\'altra scheda resta collegata', async () => {
            const G = await nuovoContesto({ viewport: { width: 1366, height: 900 } }, false, { prove: { ritardoPresenzaMs: 999999 } });
            try {
                const g = G.page;
                await g.goto(SITO + '/diretta/gestione/?emulatori=1');
                await g.waitForSelector('#gestore-email', { state: 'visible', timeout: 30000 });
                await g.fill('#gestore-email', 'gestore@prova.it');
                await g.fill('#gestore-password', passwordIniziale);
                await g.click('#btn-gestore-entra');
                await g.waitForSelector('body[data-vista="app"]', { timeout: 30000 });
                // la gestione ha caricato gli eventi e ne ha scelto uno
                await g.waitForFunction(() => { const s = document.getElementById('sel-evento'); return s && s.value; }, null, { timeout: 30000 });
                await g.click('[role="tab"][data-scheda="regia"]');
                await g.waitForSelector('#btn-anteprima', { state: 'visible', timeout: 10000 });
                const [ant] = await Promise.all([G.context.waitForEvent('page', { timeout: 15000 }), g.click('#btn-anteprima')]);
                ant.__erroriPagina = [];
                ant.on('pageerror', e => ant.__erroriPagina.push(String(e && e.message || e)));
                await ant.waitForSelector('#avviso-anteprima:not([hidden])', { timeout: 30000 });
                vero((await ant.textContent('#btn-esci')).trim() === 'Chiudi l\'anteprima', 'pulsante: «' + (await ant.textContent('#btn-esci')).trim() + '»');
                const chiusa = ant.waitForEvent('close', { timeout: 10000 }).then(() => 'chiusa', () => '');
                const tornata = ant.waitForURL(/\/diretta\/gestione\//, { timeout: 10000 }).then(() => 'gestione', () => '');
                /* il clic stesso chiude la scheda (window.close): a volte si chiude
                   prima che Playwright abbia finito il clic, che allora lo da' come
                   errore. Se la scheda e' chiusa il clic ha fatto il suo lavoro. */
                await ant.click('#btn-esci').catch(e => { if (!ant.isClosed()) throw e; });
                const come = await Promise.race([chiusa, tornata]);
                vero(come, 'l\'anteprima non si e\' chiusa e non e\' tornata alla gestione');
                // prima delle correzioni qui la gestione tornava al modulo di accesso
                await pausa(4000);
                vero(await vistaDi(g) === 'app', 'la gestione e\' stata scollegata: vista ' + await vistaDi(g));
                vero(!(await g.locator('#form-gestore').isVisible()), 'modulo di accesso della gestione visibile');
                await g.reload();
                await g.waitForSelector('body[data-vista="app"]', { timeout: 30000 });
                vero(ant.__erroriPagina.length === 0, 'errori: ' + ant.__erroriPagina.join(' | '));
            } finally {
                await G.context.close().catch(() => {});
            }
        });

        /* =================== LUCCHETTO DELLA PRESENZA =================== */
        console.log('\nPresenza con due schede');
        await prova('due schede su due eventi diversi: il lucchetto e\' per evento, la scheda in onda segnala (e i lucchetti si rilasciano all\'uscita)', async () => {
            const u = utentiProva.elenadue;
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: tempiVeloci });
            try {
                const a = C.page;
                await accedi(a, 'elenadue@esempio.it', PASSWORD_PROVA, SITO + '/diretta/?emulatori=1&e=ev-lontano');
                await vistaE(a, 'attesa', 30000);
                vero(chiamate.filter(x => x.azione === 'entra' && x.email === 'elenadue@esempio.it').pop().idEvento === 'ev-lontano', 'evento del link non mandato al servizio');
                await pausa(1500);
                const b = await C.context.newPage();
                await b.goto(SITO + '/diretta/?emulatori=1&e=ev-in-onda');
                await vistaE(b, 'diretta', 30000);
                const d = await aspetta(() => presenzaDi('ev-in-onda', u.uid), 15000, 'segnale della scheda in onda');
                vero(d.collegamenti === 1, 'collegamenti ' + d.collegamenti);
                vero(!(await presenzaDi('ev-lontano', u.uid)), 'segnale sull\'evento di domani (fuori dalla finestra)');
                const tenuti = await b.evaluate(async () => (await navigator.locks.query()).held.map(l => l.name).filter(n => /^ngb-presenza/.test(n)).sort());
                vero(tenuti.length === 2 && tenuti[0] === 'ngb-presenza-ev-in-onda_' + u.uid && tenuti[1] === 'ngb-presenza-ev-lontano_' + u.uid, 'lucchetti: ' + tenuti.join(', '));
                await b.click('#btn-esci');
                await b.click('#btn-conferma-si');
                await vistaE(b, 'accesso', 10000);
                await vistaE(a, 'accesso', 10000);
                const dopo = await aspetta(async () => {
                    const l = await b.evaluate(async () => (await navigator.locks.query()).held.map(x => x.name).filter(n => /^ngb-presenza/.test(n)));
                    return l.length === 0 ? 'liberi' : '';
                }, 5000, 'lucchetti rilasciati').catch(e => e.message);
                vero(dopo === 'liberi', 'lucchetti ancora tenuti dopo l\'uscita: ' + dopo);
            } finally {
                await C.context.close().catch(() => {});
            }
        });

        /* =================== IL PLAYER NEI CASI DIFFICILI =================== */
        console.log('\nIl player nei casi difficili');
        // registra ogni 50 ms che cosa mostra il riquadro del video
        const registraSchermo = () => {
            if (window.top !== window) return;
            window.__registroSchermo = [];
            const t0 = Date.now();
            setInterval(() => {
                const area = document.getElementById('area-video');
                if (!area || document.body.getAttribute('data-vista') !== 'diretta') return;
                const v = document.querySelector('#video-player video');
                const sv = document.getElementById('schermo-video');
                const sp = document.getElementById('schermo-pausa');
                window.__registroSchermo.push({
                    t: Date.now() - t0,
                    schermata: area.getAttribute('data-schermata'),
                    video: v ? getComputedStyle(v).visibility : 'assente',
                    pronto: !!(v && v.readyState >= 1),
                    nostra: !sv.hidden || !sp.hidden,
                    avvia: !sv.hidden && !document.getElementById('btn-avvia-diretta').hidden
                });
            }, 50);
        };
        /* Il browser che blocca l'autoplay (come un iPhone in risparmio
           energetico): play() viene rifiutato finche' la persona non tocca la
           pagina dopo l'arrivo del video (qui: il tocco su «Avvia la
           diretta»; il clic su «Entra» di prima non vale), e l'attributo
           autoplay non vale. */
        const autoplayBloccato = () => {
            const play = HTMLMediaElement.prototype.play;
            let toccato = false;
            document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#btn-avvia-diretta')) toccato = true; }, true);
            HTMLMediaElement.prototype.play = function () {
                if (toccato) return play.call(this);
                return Promise.reject(new DOMException('autoplay bloccato (prova)', 'NotAllowedError'));
            };
            Object.defineProperty(HTMLMediaElement.prototype, 'autoplay', { configurable: true, get() { return false; }, set() { /* ignorato */ } });
        };
        // il browser rifiuta l'audio: togliere il muto non ha effetto
        const audioRifiutato = () => {
            const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted');
            Object.defineProperty(HTMLMediaElement.prototype, 'muted', { configurable: true, get: d.get, set(v) { if (v) d.set.call(this, true); } });
        };
        // come Safari: quando gli si toglie il muto senza un tocco DENTRO il video, lo ferma
        const pausaDiSafari = () => {
            const d = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'muted');
            Object.defineProperty(HTMLMediaElement.prototype, 'muted', {
                configurable: true, get: d.get,
                set(v) { d.set.call(this, v); if (!v) { const el = this; setTimeout(() => el.pause(), 100); } }
            });
        };

        await prova('player che nasce lento (hls.js arriva dopo 6 s): niente «Avvia la diretta», mai il video SOTTO una nostra schermata', async () => {
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { ritardoLibreriaMs: 6000, prove: { ritardoPresenzaMs: 999999 }, initScript: registraSchermo });
            try {
                await accedi(C.page, 'paolovideo@esempio.it', PASSWORD_PROVA);
                await vistaE(C.page, 'diretta', 30000);
                await videoVa(C.page, 40000, 'il video dopo la libreria lenta');
                await pausa(3500);    // oltre i 3 s del "fermo"
                const reg = await C.page.evaluate(() => window.__registroSchermo);
                const attesa = reg.filter(x => x.video !== 'assente' && !x.pronto);
                vero(attesa.length && attesa[attesa.length - 1].t - attesa[0].t >= 4000, 'la prova non ha visto il player lento (' + (attesa.length ? attesa[attesa.length - 1].t - attesa[0].t : 0) + ' ms senza video)');
                const avvia = reg.filter(x => x.avvia);
                vero(!avvia.length, '«Avvia la diretta» mentre il player nasceva, a ' + (avvia[0] && avvia[0].t) + ' ms');
                const sotto = reg.filter(x => x.nostra && x.video === 'visible');
                vero(!sotto.length, 'video visibile sotto la schermata «' + (sotto[0] && sotto[0].schermata) + '» a ' + (sotto[0] && sotto[0].t) + ' ms');
                vero(reg[reg.length - 1].schermata === 'video', 'alla fine: ' + reg[reg.length - 1].schermata);
                vero(C.page.__erroriPagina.length === 0, 'errori: ' + C.page.__erroriPagina.join(' | '));
            } finally {
                await C.context.close().catch(() => {});
            }
        });

        await prova('in onda ma il dispositivo non avvia il video (autoplay bloccato): «Avvia la diretta» AL POSTO del video dopo 3 s, e poi il video', async () => {
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: { ritardoPresenzaMs: 999999 }, initScript: autoplayBloccato });
            try {
                const pg = C.page;
                await accedi(pg, 'paolovideo@esempio.it', PASSWORD_PROVA);
                await vistaE(pg, 'diretta', 30000);
                await pg.waitForSelector('#video-player video', { state: 'attached', timeout: 15000 });
                const t0 = Date.now();
                await pg.waitForSelector('#btn-avvia-diretta', { state: 'visible', timeout: 20000 });
                vero(Date.now() - t0 >= 2000, '«Avvia la diretta» troppo presto');
                vero((await statoVideo(pg)).fermo, 'il video e\' partito da solo: la prova non ha bloccato l\'autoplay');
                vero(await visibilitaVideo(pg) === 'hidden', 'il video resta visibile sotto «Avvia la diretta»');
                vero(/La diretta è pronta/.test(await pg.textContent('#schermo-video-titolo')), 'titolo: ' + await pg.textContent('#schermo-video-titolo'));
                await foto(pg, 'avvia-la-diretta-computer');
                await pg.click('#btn-avvia-diretta');
                await pg.waitForFunction(() => document.getElementById('area-video').getAttribute('data-schermata') === 'video', null, { timeout: 5000 });
                const s = await videoVa(pg, 15000, 'il video dopo «Avvia la diretta»');
                vero(!s.muto, 'dopo «Avvia la diretta» il video resta muto');
            } finally {
                await C.context.close().catch(() => {});
            }
        });

        await prova('il browser rifiuta l\'audio: «Attiva l\'audio» ricompare e il pulsante del muto dice il vero', async () => {
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: { ritardoPresenzaMs: 999999 }, initScript: audioRifiutato });
            try {
                const pg = C.page;
                await accedi(pg, 'paolovideo@esempio.it', PASSWORD_PROVA);
                await vistaE(pg, 'diretta', 30000);
                await videoVa(pg, 30000, 'la diretta');
                await pg.waitForSelector('#btn-attiva-audio', { state: 'visible', timeout: 15000 });
                await pg.click('#btn-attiva-audio');
                await pausa(1300);
                vero((await statoVideo(pg)).muto, 'la prova non ha rifiutato l\'audio');
                vero(await visibile(pg, '#btn-attiva-audio'), '«Attiva l\'audio» sparito con il video ancora muto');
                vero(await pg.getAttribute('#btn-muto', 'data-muto') === '1', 'il pulsante del muto dice «audio attivo»');
                vero(/Audio disattivato/.test(await pg.getAttribute('#btn-muto', 'aria-label')), 'etichetta: ' + await pg.getAttribute('#btn-muto', 'aria-label'));
                vero(await visibile(pg, '#suggerimento-audio') && /Tocca il video/.test(await pg.textContent('#suggerimento-audio')), 'suggerimento mancante');
                await foto(pg, 'audio-rifiutato-computer');
            } finally {
                await C.context.close().catch(() => {});
            }
        });

        await prova('il browser ferma il video quando si chiede l\'audio (come Safari): il video resta visibile e toccabile, niente nostra schermata di pausa', async () => {
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: { ritardoPresenzaMs: 999999 }, initScript: pausaDiSafari });
            try {
                const pg = C.page;
                await accedi(pg, 'paolovideo@esempio.it', PASSWORD_PROVA);
                await vistaE(pg, 'diretta', 30000);
                await videoVa(pg, 30000, 'la diretta');
                await pg.waitForSelector('#btn-attiva-audio', { state: 'visible', timeout: 15000 });
                await pg.click('#btn-attiva-audio');
                await pausa(1300);
                vero((await statoVideo(pg)).fermo, 'la prova non ha fermato il video');
                vero(!(await visibile(pg, '#schermo-pausa')), 'la nostra schermata di pausa copre il video da toccare');
                vero(await visibilitaVideo(pg) === 'visible', 'video nascosto');
                vero(await visibile(pg, '#suggerimento-audio') && /Tocca il video/.test(await pg.textContent('#suggerimento-audio')), 'suggerimento mancante');
                // la persona tocca il video: riparte, con l'audio
                await pg.evaluate(() => document.querySelector('#video-player video').play());
                await pg.waitForSelector('#suggerimento-audio', { state: 'hidden', timeout: 5000 });
                vero(!(await statoVideo(pg)).muto, 'dopo il tocco il video e\' muto');
                // una pausa chiesta con i nostri comandi mostra invece la nostra schermata
                await pg.click('#btn-play');
                await pg.waitForSelector('#schermo-pausa', { state: 'visible', timeout: 5000 });
                vero(await visibilitaVideo(pg) === 'hidden', 'in pausa il video resta visibile');
            } finally {
                await C.context.close().catch(() => {});
            }
        });

        /* =================== MODALITA' A, CON LA REGIA QUI =================== */
        console.log('\nModalità A (il player di Azoto finto), con la regia che scrive qui il documento dell\'evento');
        const evAzoto = db.doc('eventi/ev-azoto');
        // l'iframe del player di Azoto e che cosa mostra il riquadro
        const statoA = pg => pg.evaluate(() => {
            const f = document.querySelectorAll('#video-player iframe');
            return {
                iframe: f.length, src: f[0] ? f[0].getAttribute('src') : '', video: document.querySelectorAll('#video-player video').length,
                azoto: document.documentElement.classList.contains('modo-azoto'),
                schermata: document.getElementById('area-video').getAttribute('data-schermata'),
                titolo: document.getElementById('schermo-video').hidden ? '' : document.getElementById('schermo-video-titolo').textContent,
                testo: document.getElementById('schermo-video').hidden ? '' : document.getElementById('schermo-video-testo').textContent
            };
        });
        // il canale scritto dal player finto dentro l'iframe ('' se la pagina non e' arrivata)
        const canaleA = async pg => {
            const h = await pg.$('#video-player iframe');
            const fr = h && await h.contentFrame();
            if (!fr) return '';
            try { return String(await fr.textContent('#canale-azoto', { timeout: 500 }) || '').trim(); } catch (e) { return ''; }
        };
        const A = await nuovoContesto({ viewport: { width: 1366, height: 900 } }, false, { prove: { ritardoPresenzaMs: 999999 } });
        const pa = A.page;
        const dialoghi = [];
        pa.on('dialog', d => { dialoghi.push(d.message()); d.dismiss().catch(() => {}); });

        await prova('un evento di prima, senza «Tipo di player», con l\'indirizzo di Azoto: la pagina sceglie da sola il player di Azoto (iframe, niente nostri comandi)', async () => {
            vero((await evAzoto.get()).data().tipoPlayer === undefined, 'la prova doveva usare un evento senza tipoPlayer');
            await accedi(pa, 'annaazoto@esempio.it', PASSWORD_PROVA);
            await vistaE(pa, 'diretta', 30000);
            await aspetta(async () => (await canaleA(pa)) === 'livetv91', 15000, 'il player di Azoto nell\'iframe');
            const s = await statoA(pa);
            vero(s.iframe === 1 && s.src === F.PLAYER_AZOTO && s.video === 0 && s.azoto && s.schermata === 'video', 'modalità A: ' + JSON.stringify(s));
            vero(!(await visibile(pa, '#btn-play')) && !(await visibile(pa, '#btn-attiva-audio')) && await visibile(pa, '#nota-azoto') && await visibile(pa, '#btn-schermo-intero'), 'comandi della modalità A');
            vero(pa.__azoto.every(u => /^https:\/\/cdn\.azotosolutions\.com\/cloudtv\/livetv91\/player\/?$/.test(u)), 'richieste ad Azoto: ' + pa.__azoto.join(', '));
        });

        await prova('modalità A in onda ma senza indirizzo: «Il video sta per arrivare» al posto del player, niente iframe e nessuna richiesta ad Azoto', async () => {
            await evAzoto.update({ tipoPlayer: 'azoto', videoId: '', videoAggiornato: T.now() });
            await aspetta(async () => (await statoA(pa)).schermata === 'arrivo', 10000, '«Il video sta per arrivare»');
            const s = await statoA(pa);
            vero(s.iframe === 0 && s.video === 0 && s.azoto && s.titolo === 'Il video sta per arrivare', 'senza indirizzo: ' + JSON.stringify(s));
            const n = pa.__azoto.length;
            await pausa(1500);
            vero(pa.__azoto.length === n, 'richieste ad Azoto senza indirizzo');
            await foto(pa, 'azoto-in-arrivo-computer');
        });

        await prova('un indirizzo che non è di Azoto (un altro sito, javascript:, un host che finge di essere Azoto): «Video non disponibile», niente iframe, nessuna richiesta a quel sito', async () => {
            for (const v of [F.WEBTV + '/player/napoli', 'javascript:alert(1)', 'https://cdn.azotosolutions.com.esempio.it/cloudtv/livetv91/player', 'http://cdn.azotosolutions.com/cloudtv/livetv91/player']) {
                // prima un indirizzo buono, cosi' ogni volta la pagina passa davvero dall'iframe alla schermata
                await evAzoto.update({ videoId: F.PLAYER_AZOTO, videoAggiornato: T.now() });
                await aspetta(async () => (await statoA(pa)).iframe === 1, 10000, 'l\'iframe prima di ' + v);
                await evAzoto.update({ videoId: v, videoAggiornato: T.now() });
                await aspetta(async () => (await statoA(pa)).schermata === 'errore', 10000, '«Video non disponibile» per ' + v);
                const s = await statoA(pa);
                vero(s.iframe === 0 && s.video === 0 && s.titolo === 'Video non disponibile' && /non è valido/.test(s.testo), v + ': ' + JSON.stringify(s));
            }
            await pausa(1000);
            vero(!A.webtv.richieste.some(r => /^\/player\//.test(r)), 'la pagina di un altro sito e\' stata chiesta: ' + A.webtv.richieste.join(', '));
            vero(pa.__azoto.every(u => /^https:\/\/cdn\.azotosolutions\.com\/cloudtv\/livetv91\/player\/?$/.test(u)), 'richieste verso indirizzi non consentiti: ' + pa.__azoto.join(', '));
            vero(!dialoghi.length, 'javascript: e\' stato eseguito: ' + dialoghi.join(' | '));
            await foto(pa, 'azoto-non-consentito-computer');
        });

        await prova('il player di Azoto che non risponde mai (/cloudtv/lento/): a 15 s l\'avviso sotto il riquadro; «Ricarica il video» ricrea solo l\'iframe; con un indirizzo buono l\'avviso sparisce', async () => {
            await pa.evaluate(() => {
                const t = window.__tempiLento = { iframe: 0, avviso: 0 };
                const vp = document.getElementById('video-player');
                new MutationObserver(() => { const f = vp.querySelector('iframe'); if (f && !t.iframe && /\/lento\//.test(f.getAttribute('src'))) t.iframe = performance.now(); }).observe(vp, { childList: true });
                const av = document.getElementById('avviso-lento');
                new MutationObserver(() => { if (!av.hidden && !t.avviso) t.avviso = performance.now(); }).observe(av, { attributes: true, attributeFilter: ['hidden'] });
            });
            await evAzoto.update({ videoId: F.AZOTO + '/cloudtv/lento/player', videoAggiornato: T.now() });
            await pa.waitForFunction(() => window.__tempiLento.avviso > 0, null, { timeout: 30000 });
            const t = await pa.evaluate(() => window.__tempiLento);
            const dopo = (t.avviso - t.iframe) / 1000;
            console.log('       (l\'avviso ' + dopo.toFixed(2) + ' s dopo l\'iframe)');
            vero(t.iframe > 0 && dopo >= 14.9 && dopo <= 17, 'avviso dopo ' + dopo.toFixed(2) + ' s (deve essere 15)');
            await pa.waitForFunction(() => document.getElementById('avviso-lento-testo').textContent === 'La diretta sta arrivando, attendi qualche secondo', null, { timeout: 2000 });
            const v = await pa.locator('#area-video').boundingBox();
            const a = await pa.locator('#avviso-lento').boundingBox();
            vero(a.y >= v.y + v.height - 0.5, 'l\'avviso non sta sotto il video');
            vero((await statoA(pa)).iframe === 1, 'l\'iframe che aspetta non c\'e\' piu\'');
            // «Ricarica il video»: solo l'iframe
            await pa.evaluate(() => { window.__segnoPagina = 'prima-della-ricarica'; document.querySelector('#video-player iframe').dataset.segno = 'vecchio'; });
            const caricamenti = pa.__caricamenti;
            const n0 = A.azoto.richieste.filter(r => r === '/cloudtv/lento/player').length;
            await pa.click('#btn-ricarica-video');
            await aspetta(() => pa.evaluate(() => { const f = document.querySelectorAll('#video-player iframe'); return f.length === 1 && !f[0].dataset.segno; }), 5000, 'l\'iframe nuovo');
            await aspetta(() => A.azoto.richieste.filter(r => r === '/cloudtv/lento/player').length > n0, 5000, 'il player chiesto di nuovo');
            vero(!(await visibile(pa, '#avviso-lento')), 'l\'avviso resta dopo «Ricarica il video»');
            vero(await pa.evaluate(() => window.__segnoPagina) === 'prima-della-ricarica' && pa.__caricamenti === caricamenti, 'la pagina si e\' ricaricata');
            await evAzoto.update({ videoId: F.PLAYER_AZOTO, videoAggiornato: T.now() });
            await aspetta(async () => (await canaleA(pa)) === 'livetv91', 15000, 'il player buono');
            vero(!(await visibile(pa, '#avviso-lento')), 'l\'avviso resta con il player buono');
        });

        await prova('modalità A: nessuna violazione della CSP e nessun errore; e la CSP blocca un iframe di un altro sito (frame-src solo YouTube, Castr, Mux e Azoto)', async () => {
            vero((await pa.evaluate(() => window.__violazioniCsp)).length === 0, 'violazioni: ' + (await pa.evaluate(() => window.__violazioniCsp)).join(' | '));
            vero(pa.__erroriPagina.length === 0, 'errori: ' + pa.__erroriPagina.join(' | '));
            // un iframe verso un'altra pagina, messo qui dalla prova: il browser lo rifiuta senza nemmeno chiederla
            await pa.evaluate(u => { const f = document.createElement('iframe'); f.src = u; document.body.appendChild(f); }, F.WEBTV + '/player/napoli');
            await aspetta(() => pa.evaluate(() => window.__violazioniCsp.some(v => /^frame-src https:\/\/webtv\.prova\.test(\/|\s|$)/.test(v))), 5000, 'la violazione frame-src');
            vero(!A.webtv.richieste.some(r => /^\/player\//.test(r)), 'la pagina dell\'altro sito e\' stata scaricata');
        });
        await A.context.close();

        /* =================== IL VIDEO DI YOUTUBE: LA REGISTRAZIONE CHE SEMBRA UNA DIRETTA ===================
           Il player vero (player-youtube.js) con il finto YouTube di flusso-prova.js al posto di
           youtube-nocookie; la regia (qui: la prova) scrive il documento dell'evento come il servizio
           (onda, inizioVideo; vedi email-service/lib/diretta-dati.js, ondaDopo). */
        console.log('\nIl video di YouTube: la registrazione che sembra una diretta');
        const evYt = db.doc('eventi/ev-youtube');
        // il punto atteso adesso: inizioVideo + onda.secondi + (adesso - onda.da)
        // il punto atteso adesso: inizioVideo + (tempo in onda - la sigla d'apertura)
        const secondiYt = d => d.onda.secondi + (d.onda.da ? (Date.now() - d.onda.da.toMillis()) / 1000 : 0);
        const durataSiglaYt = d => NGBSigla.durata(Object.assign({ id: 'ev-youtube' }, d));
        const puntoAtteso = async () => {
            const d = (await evYt.get()).data();
            return (d.inizioVideo || 0) + Math.max(0, secondiYt(d) - durataSiglaYt(d));
        };
        const frameYt = pg => pg.frames().find(f => /^https:\/\/www\.youtube-nocookie\.com\/embed\//.test(f.url()));
        const comandiYt = async pg => { const f = frameYt(pg); if (!f) return []; try { return await f.evaluate(() => window.__comandi.slice()); } catch (e) { return []; } };
        const ultimoSalto = async pg => (await comandiYt(pg)).filter(c => c[0] === 'seekTo').map(c => c[1]).pop();
        const statoYt = pg => pg.evaluate(() => {
            const f = document.querySelector('#video-player .yt-palco iframe');
            const vede = id => { const e = document.getElementById(id); return !!e && !!(e.offsetWidth || e.offsetHeight); };
            return {
                youtube: document.documentElement.classList.contains('modo-youtube'), azoto: document.documentElement.classList.contains('modo-azoto'),
                src: f ? f.getAttribute('src') : '', pe: f ? getComputedStyle(f).pointerEvents : '', scudo: !!document.querySelector('.yt-scudo:not([hidden])'),
                sipario: !!document.querySelector('.yt-sipario:not([hidden])'), audio: vede('btn-attiva-audio'), muto: vede('btn-muto'), live: vede('indicatore-live'),
                intero: vede('btn-schermo-intero'), nota: vede('nota-azoto'), play: vede('btn-play')
            };
        });
        const Y = await nuovoContesto({ viewport: { width: 1366, height: 900 } }, false, { prove: { ritardoPresenzaMs: 999999 } });
        const yt = await F.instradaYouTube(Y.context);
        const py = Y.page;

        await prova('la registrazione di YouTube si vede come una diretta: il nostro player, al punto giusto, senza niente di YouTube e con i nostri comandi', async () => {
            await accedi(py, 'yuritube@esempio.it', PASSWORD_PROVA);
            await vistaE(py, 'diretta', 30000);
            await aspetta(async () => (await statoYt(py)).src, 15000, 'l\'iframe di YouTube');
            const s = await statoYt(py);
            const u = new URL(s.src);
            const atteso = await puntoAtteso();
            vero(s.youtube && s.azoto && u.origin === 'https://www.youtube-nocookie.com' && u.pathname === '/embed/ngbProva002' && u.searchParams.get('controls') === '0'
                && u.searchParams.get('enablejsapi') === '1' && u.searchParams.get('disablekb') === '1' && Math.abs(Number(u.searchParams.get('start')) - atteso) < 5,
                'iframe: ' + s.src + ' (atteso il punto ' + atteso.toFixed(1) + ')');
            vero(s.pe === 'none' && s.scudo, 'il video non si tocca (scudo e pointer-events)');
            await aspetta(async () => (await ultimoSalto(py)) !== undefined, 10000, 'il salto al punto giusto');
            const salto = await ultimoSalto(py);
            const atteso2 = await puntoAtteso();
            vero(Math.abs(salto - atteso2) < 4, 'seekTo ' + salto.toFixed(1) + ' (atteso ' + atteso2.toFixed(1) + ': 0:30 + 10 minuti + 1 minuto - la sigla d\'apertura, piu\' il tempo della prova)');
            await aspetta(async () => !(await statoYt(py)).sipario, 10000, 'il sipario che si toglie');
            const s2 = await statoYt(py);
            vero(s2.audio && s2.muto && s2.live && s2.intero && !s2.nota && !s2.play, 'i nostri comandi: «Attiva l\'audio», audio, «In diretta», «Schermo intero»; niente pausa e niente nota di Azoto ' + JSON.stringify(s2));
            const fuori = await py.evaluate(() => document.documentElement.outerHTML.replace(/<iframe[^>]*>/g, '') + document.body.innerText);
            vero(!/ngbProva002|youtube\.com\/(watch|live)|youtu\.be/.test(fuori), 'fuori dall\'iframe la pagina non contiene il video né un link a YouTube');
            await py.click('#btn-attiva-audio');
            await aspetta(async () => (await comandiYt(py)).some(c => c[0] === 'unMute'), 5000, 'unMute');
            await aspetta(async () => !(await statoYt(py)).audio, 5000, '«Attiva l\'audio» che sparisce');
            vero((await comandiYt(py)).some(c => c[0] === 'setVolume' && c[1] === 100), '«Attiva l\'audio»: unMute e volume 100 al player, e il pulsante sparisce');
            await foto(py, 'youtube-diretta-computer');
        });

        await prova('«Pausa» della regia: il video sparisce e la registrazione si ferma; «Riprendi»: riparte da dove si era fermata, non da dove sarebbe arrivata', async () => {
            const d = (await evYt.get()).data();
            const fermo = Math.round((d.onda.secondi + (Date.now() - d.onda.da.toMillis()) / 1000) * 10) / 10;
            await evYt.update({ stato: 'pausa', statoAggiornato: T.now(), onda: { secondi: fermo, da: null }, videoId: '' });
            await vistaE(py, 'pausa', 10000);
            vero(!(await py.$('#video-player .yt-palco iframe')), 'in pausa l\'iframe di YouTube non c\'e\' piu\'');
            await pausa(4000);
            await evYt.update({ stato: 'in_onda', statoAggiornato: T.now(), onda: { secondi: fermo, da: T.now() }, videoId: YT_PROVA });
            await vistaE(py, 'diretta', 10000);
            await aspetta(async () => (await ultimoSalto(py)) !== undefined, 15000, 'il salto dopo la ripresa');
            const salto = await ultimoSalto(py);
            const atteso = 30 + fermo - durataSiglaYt(d);
            vero(salto >= atteso - 0.5 && salto < atteso + 4, 'dopo 4 secondi di pausa riparte da ' + salto.toFixed(1) + ' (fermo a ' + atteso.toFixed(1) + '): i secondi di pausa non contano');
        });

        await prova('la regia cambia «Parti dal punto» in onda: chi guarda salta al nuovo punto, senza ricaricare niente', async () => {
            const iframePrima = await py.$('#video-player .yt-palco iframe');
            await evYt.update({ inizioVideo: 330 });
            await aspetta(async () => { const s = await ultimoSalto(py); return s !== undefined && Math.abs(s - await puntoAtteso()) < 4; }, 10000, 'il salto al nuovo punto');
            const iframeDopo = await py.$('#video-player .yt-palco iframe');
            vero(await iframePrima.evaluate((a, b) => a === b, iframeDopo), 'lo stesso iframe: solo un seekTo (' + (await ultimoSalto(py)).toFixed(1) + ')');
        });

        await prova('di nuovo in attesa, con l\'ora d\'inizio passata: i consigli di YouTube (non quelli di Azoto), il conto alla rovescia a zero e «La diretta sta per iniziare», carte in una colonna centrata', async () => {
            await evYt.update({ stato: 'programmato', statoAggiornato: T.now(), videoId: '', onda: { secondi: 0, da: null } });
            await vistaE(py, 'attesa', 10000);
            await pausa(600);
            const a = await py.evaluate(() => {
                const vede = e => !!e && !!(e.offsetWidth || e.offsetHeight);
                const consigli = Array.from(document.querySelectorAll('#vista-attesa .consigli li'));
                const carta = document.querySelector('#vista-attesa .carta-consigli').getBoundingClientRect();
                // le carte: centrate nella pagina (sotto la fascia, dove ora i testi stanno a sinistra del quadrante)
                const eroe = document.querySelector('#vista-attesa .fascia-scura').getBoundingClientRect();
                const li = document.querySelector('#vista-attesa .consigli li[data-solo="youtube"]');
                return {
                    youtube: document.documentElement.classList.contains('modo-youtube'),
                    visibili: consigli.filter(vede).map(x => x.getAttribute('data-solo') || '-'),
                    conto: vede(document.getElementById('conto-alla-rovescia')), titolo: document.getElementById('attesa-titolo').textContent,
                    cifre: ['conto-giorni', 'conto-ore', 'conto-minuti', 'conto-secondi'].map(id => document.getElementById(id).textContent).join(':'),
                    imminente: document.getElementById('conto-alla-rovescia').classList.contains('imminente'),
                    centro: Math.round((carta.left + carta.right) / 2 - (eroe.left + eroe.right) / 2), larga: Math.round(carta.width),
                    allineamento: li ? getComputedStyle(li).textAlign : ''
                };
            });
            vero(a.youtube && a.visibili.join() === 'youtube,-,-', 'consigli dell\'attesa: ' + JSON.stringify(a.visibili));
            vero(a.conto && a.cifre === '00:00:00:00' && a.imminente && a.titolo === 'La diretta sta per iniziare', 'ora d\'inizio passata: il conto resta, a zero: ' + JSON.stringify({ conto: a.conto, cifre: a.cifre, titolo: a.titolo }));
            vero(Math.abs(a.centro) <= 1 && a.larga >= 600 && a.larga <= 900 && a.allineamento === 'left',
                'la carta dei consigli e\' centrata nella pagina, larga come la colonna, testo a sinistra: ' + JSON.stringify(a));
            await foto(py, 'youtube-attesa-computer');
            // di nuovo in onda per le prove che seguono
            await evYt.update({ stato: 'in_onda', statoAggiornato: T.now(), videoId: YT_PROVA, onda: { secondi: 600, da: T.fromMillis(Date.now() - 60e3) } });
            await vistaE(py, 'diretta', 10000);
        });

        await prova('la sigla d\'apertura: a «Vai in onda» le immagini Revilaw e il conto alla rovescia, il video fermo all\'inizio sotto; poi il video dal punto di partenza', async () => {
            // la diretta appena andata in onda: la prima immagine
            await evYt.update({ inizioVideo: 30, onda: { secondi: 0, da: T.now() }, statoAggiornato: T.now() });
            await aspetta(() => py.evaluate(() => { const s = document.querySelector('.sigla'); return !!s && !s.hidden && /Revilaw presenta/i.test(s.innerText); }), 8000, 'la prima immagine della sigla');
            const durata = durataSiglaYt((await evYt.get()).data());
            const s1 = await py.evaluate(() => ({ testo: document.querySelector('.sigla').innerText, audio: !!document.getElementById('btn-attiva-audio').offsetWidth, live: !!document.getElementById('indicatore-live').offsetWidth }));
            vero(/Next Generation Business/.test(s1.testo) && s1.audio && s1.live, 'la sigla nel riquadro del video, con «Attiva l\'audio» e «IN DIRETTA» sotto (durata ' + durata + ' s) ' + JSON.stringify(s1));
            await aspetta(async () => (await comandiYt(py)).some(c => c[0] === 'pauseVideo'), 10000, 'il video fermo sotto la sigla');
            const fermo = await frameYt(py).evaluate(() => window.__stato());
            vero(fermo === 2, 'sotto la sigla il video di YouTube si e\' caricato ed e\' fermo (stato ' + fermo + ')');
            // il titolo, poi il conto alla rovescia (chi entra durante la sigla la vede dal punto giusto)
            await evYt.update({ onda: { secondi: durata - 6, da: T.now() } });
            await aspetta(() => py.evaluate(() => /La diretta inizia tra/.test(document.querySelector('.sigla').innerText)), 5000, 'il conto alla rovescia');
            const cifra = Number(await py.evaluate(() => document.querySelector('.sigla-conto-numero').textContent));
            vero(cifra >= 1 && cifra <= 6, 'a 6 secondi dalla fine: «La diretta inizia tra ' + cifra + '»');
            await foto(py, 'youtube-sigla-conto');
            const n = (await comandiYt(py)).length;
            await aspetta(() => py.evaluate(() => document.querySelector('.sigla').hidden), 20000, 'la sigla che finisce');
            const dopo = (await comandiYt(py)).slice(n);
            const salto = dopo.filter(c => c[0] === 'seekTo').map(c => c[1]).pop();
            vero(dopo.some(c => c[0] === 'playVideo') && salto !== undefined && salto >= 29 && salto <= 36 && (await statoYt(py)).src && !(await statoYt(py)).sipario,
                'finito il conto il video parte dal punto di partenza (0:30, salto a ' + (salto === undefined ? '-' : salto.toFixed(1)) + ') e la sigla sparisce');
        });

        await prova('nessuna violazione della CSP e nessun errore con il video di YouTube; solo youtube-nocookie nell\'iframe', async () => {
            vero((await py.evaluate(() => window.__violazioniCsp)).length === 0, 'violazioni: ' + (await py.evaluate(() => window.__violazioniCsp)).join(' | '));
            vero(py.__erroriPagina.length === 0, 'errori: ' + py.__erroriPagina.join(' | '));
            vero(yt.richieste.length > 0 && yt.richieste.every(r => /^https:\/\/www\.youtube-nocookie\.com\/embed\/ngbProva002\?/.test(r)), 'richieste a YouTube: ' + yt.richieste.join(', '));
        });

        /* =================== LA DIFFERITA ===================
           A diretta terminata la regia mostra la registrazione: eventi.differita e
           differitaId, come li scrive il servizio (email-service/lib/diretta-dati.js,
           campiDifferita). La vista 'differita': il player di YouTube in modalita'
           differita (qui il finto YouTube) con i nostri comandi; ognuno per conto suo. */
        console.log('\nLa differita');
        const DIF_PROVA = 'https://www.youtube-nocookie.com/embed/ngbDiffer01?autoplay=1&playsinline=1&rel=0';
        const statoDif = pg => pg.evaluate(() => {
            const f = document.querySelector('#differita-player .yt-palco iframe');
            const sp = document.querySelector('#differita-player .yt-sipario');
            const play = document.getElementById('btn-differita-play');
            const r = document.getElementById('differita-posizione');
            return {
                vista: document.body.getAttribute('data-vista'), src: f ? f.getAttribute('src') : '',
                sipario: sp && !sp.hidden ? sp.innerText : '', scena: sp && !sp.hidden ? sp.getAttribute('data-scena') : '',
                play: play.getAttribute('aria-label'), playStato: play.getAttribute('data-stato'), playSpento: play.disabled,
                tempo: document.getElementById('differita-tempo').textContent, durata: document.getElementById('differita-durata').textContent,
                barra: { valore: Number(r.value), max: Number(r.max), spenta: r.disabled, voce: r.getAttribute('aria-valuetext') },
                badge: document.getElementById('stato-evento-testo').textContent, iframeDiretta: !!document.querySelector('#video-player iframe')
            };
        });
        const comandiDif = async pg => {
            const f = pg.frames().find(x => /\/embed\/ngbDiffer01/.test(x.url()));
            if (!f) return [];
            try { return await f.evaluate(() => window.__comandi.slice()); } catch (e) { return []; }
        };
        const puntiSalvati = pg => pg.evaluate(() => Object.keys(localStorage).filter(k => /^ngbDirettaDifferita:/.test(k)).map(k => [k, localStorage.getItem(k)]));

        await prova('la differita: a diretta terminata la regia la mostra e la pagina passa da sola al video, fermo, con «Guarda la differita»', async () => {
            await evYt.update({ stato: 'terminato', statoAggiornato: T.now(), videoId: '', onda: { secondi: 900, da: null }, differita: true, differitaId: DIF_PROVA });
            await vistaE(py, 'differita', 15000);
            await aspetta(async () => /La differita è pronta/.test((await statoDif(py)).sipario) && (await statoDif(py)).durata !== '--:--', 15000, 'la differita pronta');
            const s = await statoDif(py);
            const u = new URL(s.src);
            vero(u.origin === 'https://www.youtube-nocookie.com' && u.pathname === '/embed/ngbDiffer01' && u.searchParams.get('controls') === '0'
                && u.searchParams.get('enablejsapi') === '1' && !u.searchParams.get('start'), 'il player di YouTube senza i suoi comandi, dall\'inizio: ' + s.src);
            vero(!s.iframeDiretta && s.badge === 'Differita' && s.play === 'Guarda la differita' && !s.playSpento && s.durata === '1:00:00' && s.barra.max === 3600 && !s.barra.spenta,
                'niente player della diretta; nella testata «Differita»; il play dice «Guarda la differita»; la barra del tempo conosce la durata ' + JSON.stringify(s));
            const fuori = await py.evaluate(() => document.documentElement.outerHTML.replace(/<iframe[^>]*>/g, '') + document.body.innerText);
            vero(!/ngbDiffer01|youtube\.com\/(watch|live)|youtu\.be/.test(fuori), 'fuori dall\'iframe la pagina non contiene il video né un link a YouTube');
            await foto(py, 'differita-pronta-computer');
        });

        await prova('«Guarda la differita» parte con l\'audio; la barra salta; Spazio la ferma («In pausa»); la freccia a destra va avanti di 10 secondi; il punto si ricorda (solo i secondi)', async () => {
            await py.click('#btn-differita-play');
            // il sipario si toglie quando il video va (nella scena 'ripresa' ha solo la rotella, senza testo)
            await aspetta(async () => { const s = await statoDif(py); return s.playStato === 'riproduzione' && !s.scena; }, 8000, 'la differita che va');
            const c = await comandiDif(py);
            vero(c.some(x => x[0] === 'unMute') && c.some(x => x[0] === 'setVolume' && x[1] === 100) && c.some(x => x[0] === 'playVideo'), 'unMute, volume 100 e playVideo al player ' + JSON.stringify(c.slice(-6)));
            await pausa(2200);
            const s1 = await statoDif(py);
            // la barra va a passi di 5 secondi (come quella della diretta): il valore e la voce per i lettori di schermo arrotondano
            vero(s1.play === 'Metti in pausa' && /^0:0[2-9]$/.test(s1.tempo) && /^\d+ secondi su un'ora$/.test(s1.barra.voce),
                'il play diventa «Metti in pausa», il tempo va avanti: ' + s1.tempo + ' (' + s1.barra.voce + ')');
            await foto(py, 'differita-computer');
            await py.evaluate(() => { const r = document.getElementById('differita-posizione'); r.value = '125'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
            await aspetta(async () => (await comandiDif(py)).some(x => x[0] === 'seekTo' && x[1] === 125), 3000, 'il salto con la barra');
            vero(true, 'la barra del tempo a 2:05: seekTo 125');
            await py.focus('#riquadro-differita');
            await py.keyboard.press('Space');
            await aspetta(async () => (await statoDif(py)).scena === 'pausa', 4000, 'la pausa con lo spazio');
            const s2 = await statoDif(py);
            vero(/In pausa/.test(s2.sipario) && s2.play === 'Riprendi' && s2.playStato === 'pausa', 'Spazio sul lettore: «In pausa», e il play dice «Riprendi» ' + JSON.stringify(s2));
            await foto(py, 'differita-pausa-computer');
            const n = (await comandiDif(py)).length;
            await py.keyboard.press('ArrowRight');
            await aspetta(async () => (await comandiDif(py)).slice(n).some(x => x[0] === 'seekTo'), 3000, 'avanti di 10 secondi');
            const avanti = (await comandiDif(py)).slice(n).filter(x => x[0] === 'seekTo').pop()[1];
            vero(avanti >= 135 && avanti <= 140 && (await statoDif(py)).scena === 'pausa', 'freccia a destra: avanti di 10 secondi (seekTo ' + avanti.toFixed(1) + '), e resta in pausa');
            await aspetta(async () => { const v = await puntiSalvati(py); return v.length === 1 && JSON.parse(v[0][1]).s >= 135; }, 8000, 'il punto ricordato');
            const salvato = await puntiSalvati(py);
            vero(/^ngbDirettaDifferita:ev-youtube:/.test(salvato[0][0]) && !/ngbDiffer01|youtube/.test(salvato[0][1]) && Object.keys(JSON.parse(salvato[0][1])).join() === 'u,s',
                'sul dispositivo il punto, per evento e persona: solo i secondi e un\'impronta del video, mai il link ' + JSON.stringify(salvato));
        });

        await prova('ricaricando la pagina la differita riparte da dove si era fermata; lo schermo intero è quello della differita', async () => {
            await py.reload();
            await vistaE(py, 'differita', 30000);
            await aspetta(async () => /Riparte da 2:1\d/.test((await statoDif(py)).sipario), 15000, 'la ripresa');
            const s = await statoDif(py);
            const start = Number(new URL(s.src).searchParams.get('start'));
            vero(start >= 135 && start <= 140 && /Guarda dall'inizio/.test(s.sipario), 'dopo la ricarica l\'iframe parte da ' + start + ', e il sipario dice da dove riparte (con «Guarda dall\'inizio»): ' + JSON.stringify(s.sipario));
            await py.click('#btn-differita-intero');
            await py.waitForSelector('#riquadro-differita[data-intero="1"]');
            const intero = await py.evaluate(() => ({ el: document.fullscreenElement && document.fullscreenElement.id, etichetta: document.getElementById('btn-differita-intero').getAttribute('aria-label') }));
            vero(intero.el === 'riquadro-differita' && intero.etichetta === 'Esci dallo schermo intero', 'a schermo intero va il riquadro della differita ' + JSON.stringify(intero));
            await foto(py, 'differita-schermo-intero');
            await py.keyboard.press('f');
            await py.waitForSelector('#riquadro-differita[data-intero="0"]');
            vero(true, 'F: esce dallo schermo intero');
        });

        await prova('la regia toglie la differita: torna la fine, senza video; nessuna violazione della CSP e nessun errore', async () => {
            await evYt.update({ differita: false, differitaId: '' });
            await vistaE(py, 'fine', 10000);
            const f = await py.evaluate(() => ({ iframe: !!document.querySelector('#differita-player iframe'), badge: document.getElementById('stato-evento-testo').textContent }));
            vero(!f.iframe && f.badge === 'Terminata', 'nessun iframe, e nella testata «Terminata» ' + JSON.stringify(f));
            vero((await py.evaluate(() => window.__violazioniCsp)).length === 0, 'violazioni: ' + (await py.evaluate(() => window.__violazioniCsp)).join(' | '));
            vero(py.__erroriPagina.length === 0, 'errori: ' + py.__erroriPagina.join(' | '));
            // di nuovo in onda per le prove che seguono
            await evYt.update({ stato: 'in_onda', statoAggiornato: T.now(), videoId: YT_PROVA, onda: { secondi: 600, da: T.fromMillis(Date.now() - 60e3) } });
        });
        await Y.context.close();

        await prova('un dispositivo con l\'orologio avanti di 10 minuti vede lo stesso punto degli altri (l\'ora la dice il sito, intestazione Date)', async () => {
            const Z = await nuovoContesto({ viewport: { width: 1366, height: 900 } }, false, {
                prove: { ritardoPresenzaMs: 999999 },
                initScript: () => { const vero = Date.now.bind(Date); Date.now = () => vero() + 600000; }
            });
            await F.instradaYouTube(Z.context);
            const pz = Z.page;
            try {
                await accedi(pz, 'yuritube@esempio.it', PASSWORD_PROVA);
                await vistaE(pz, 'diretta', 30000);
                vero(await pz.evaluate(() => Date.now() - new Date().getTime()) > 590000, 'l\'orologio del dispositivo e\' davvero avanti di 10 minuti');
                await aspetta(async () => { const s = await ultimoSalto(pz); return s !== undefined && Math.abs(s - await puntoAtteso()) < 5; }, 15000, 'il punto giusto con l\'orologio sbagliato')
                    .catch(() => null);
                const salto = await ultimoSalto(pz);
                const atteso = await puntoAtteso();
                vero(salto !== undefined && Math.abs(salto - atteso) < 5, 'seekTo ' + (salto === undefined ? '-' : salto.toFixed(1)) + ', atteso ' + atteso.toFixed(1) + ' (senza la correzione sarebbe ' + (atteso + 600).toFixed(1) + ')');
                vero(pz.__erroriPagina.length === 0, 'errori: ' + pz.__erroriPagina.join(' | '));
            } finally { await Z.context.close(); }
        });

        /* =================== IL PLAYER DI CASTR ===================
           Una diretta vera, con i comandi di Castr: a «Vai in onda» la sigla e
           sotto NESSUN iframe (la diretta di Castr va avanti e si sentirebbe);
           finita la sigla l'iframe di player.castr.com, che qui e' finto
           (Playwright risponde al posto di Castr). */
        console.log('\nIl player di Castr');
        const evCastr = db.doc('eventi/ev-castr');
        const K = await nuovoContesto({ viewport: { width: 1366, height: 900 } }, false, { prove: { ritardoPresenzaMs: 999999 } });
        const richiesteCastr = [];
        await K.context.route(/^https:\/\/player\.castr\.com\//, route => {
            richiesteCastr.push(route.request().url());
            return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><html><body style="margin:0;background:#123;color:#fff;font:20px sans-serif">Castr finto</body></html>' });
        });
        // il player di Mux (solo la differita), finto come quello di Castr
        const richiesteMux = [];
        await K.context.route(/^https:\/\/player\.mux\.com\//, route => {
            richiesteMux.push(route.request().url());
            return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><html><body style="margin:0;background:#231;color:#fff;font:20px sans-serif">Mux finto</body></html>' });
        });
        const pk = K.page;
        try {
            await prova('Castr: a «Vai in onda» la sigla, e sotto nessun iframe (la diretta di Castr si sentirebbe); finita la sigla il player di Castr, con autoplay', async () => {
                await evCastr.update({ onda: { secondi: 0, da: T.now() }, statoAggiornato: T.now() });
                await accedi(pk, 'carlacastr@esempio.it', PASSWORD_PROVA);
                await vistaE(pk, 'diretta', 30000);
                await aspetta(() => pk.evaluate(() => { const x = document.querySelector('.sigla'); return !!x && !x.hidden && /Revilaw presenta/i.test(x.innerText); }), 8000, 'la sigla con Castr');
                const sotto = await pk.evaluate(() => ({
                    iframe: document.querySelectorAll('#video-player iframe').length,
                    azoto: document.documentElement.classList.contains('modo-azoto'), yt: document.documentElement.classList.contains('modo-youtube')
                }));
                vero(sotto.iframe === 0 && richiesteCastr.length === 0 && sotto.azoto && !sotto.yt, 'sotto la sigla nessun iframe e nessuna richiesta a Castr: ' + JSON.stringify(sotto));
                await foto(pk, 'castr-sigla');
                // verso la fine della sigla
                const durata = NGBSigla.durata(Object.assign({ id: 'ev-castr' }, (await evCastr.get()).data()));
                await evCastr.update({ onda: { secondi: durata - 3, da: T.now() } });
                await aspetta(() => pk.evaluate(() => document.querySelectorAll('#video-player iframe').length === 1), 10000, 'l\'iframe di Castr alla fine della sigla');
                await aspetta(() => pk.evaluate(() => { const x = document.querySelector('.sigla'); return !x || x.hidden; }), 10000, 'la sigla che se ne va');
                const f = await pk.evaluate(() => { const i = document.querySelector('#video-player iframe'); return { src: i.getAttribute('src'), allow: i.getAttribute('allow'), titolo: i.getAttribute('title') }; });
                vero(f.src === CASTR_PROVA && /autoplay/.test(f.allow) && /^Diretta: /.test(f.titolo) && richiesteCastr.length === 1 && richiesteCastr[0] === CASTR_PROVA,
                    'finita la sigla l\'iframe del player di Castr, con autoplay (durata ' + durata + ' s) ' + JSON.stringify(f) + ' ' + richiesteCastr.join(', '));
                await foto(pk, 'castr-dopo-la-sigla');
            });
            await prova('Castr: chi entra a sigla finita vede subito il player; nessuna violazione della CSP, nessun errore', async () => {
                await pk.reload();
                await vistaE(pk, 'diretta', 30000);
                await aspetta(() => pk.evaluate(() => document.querySelectorAll('#video-player iframe').length === 1), 10000, 'l\'iframe di Castr subito');
                vero(await pk.evaluate(() => { const x = document.querySelector('.sigla'); return !x || x.hidden; }), 'nessuna sigla per chi entra dopo');
                const v = await pk.evaluate(() => window.__violazioniCsp || []);
                vero(v.length === 0, 'violazioni CSP: ' + v.join(' | '));
                vero(pk.__erroriPagina.length === 0, 'errori: ' + pk.__erroriPagina.join(' | '));
            });

            /* La differita da Castr: il video salvato su Castr («Live to VOD», «Video
               Hosting»), nel player di Castr con i suoi comandi. Il valore e' quello del
               servizio (sorgente-video.js, perDifferita): il player senza autoplay.
               Un identificativo finto: quello vero non va mai nel codice. */
            const VOD_PROVA = 'https://player.castr.com/vod/ngbDifferCastr1';
            const statoDifCastr = () => pk.evaluate(() => {
                const f = document.querySelector('#differita-player iframe');
                // visibile davvero: anche un contenitore nascosto (la barra del tempo) lo toglie
                const vis = el => !!el && el.getClientRects().length > 0;
                return {
                    vista: document.body.getAttribute('data-vista'), iframe: document.querySelectorAll('#differita-player iframe').length,
                    src: f ? f.getAttribute('src') : '', allow: f ? f.getAttribute('allow') : '', fs: !!f && f.hasAttribute('allowfullscreen'), titolo: f ? f.getAttribute('title') : '',
                    semplice: document.getElementById('riquadro-differita').getAttribute('data-semplice'),
                    piattaforma: document.getElementById('vista-differita').getAttribute('data-piattaforma'),
                    play: vis(document.getElementById('btn-differita-play')), barra: vis(document.getElementById('differita-posizione')),
                    intero: vis(document.getElementById('btn-differita-intero')),
                    testo: document.querySelector('#vista-differita .griglia-carte').innerText,
                    aiuto: document.getElementById('aiuto-differita').textContent,
                    badge: document.getElementById('stato-evento-testo').textContent,
                    yt: !!document.querySelector('#differita-player .yt-palco'), iframeDiretta: !!document.querySelector('#video-player iframe')
                };
            });
            await prova('Castr, la differita: a diretta terminata il player del video salvato su Castr, senza autoplay e con i comandi di Castr; i testi parlano dei comandi del video', async () => {
                richiesteCastr.length = 0;
                await evCastr.update({ stato: 'terminato', statoAggiornato: T.now(), videoId: '', differita: true, differitaId: VOD_PROVA });
                await vistaE(pk, 'differita', 15000);
                await aspetta(async () => (await statoDifCastr()).iframe === 1, 10000, 'l\'iframe di Castr nella differita');
                const s = await statoDifCastr();
                vero(s.src === VOD_PROVA && /fullscreen/.test(s.allow) && s.fs && s.titolo === 'Differita: ' + (await evCastr.get()).data().titolo
                    && richiesteCastr.length === 1 && richiesteCastr[0] === VOD_PROVA,
                    'l\'iframe del video di Castr, senza autoplay; il titolo accessibile «Differita: …» ' + JSON.stringify(s) + ' ' + richiesteCastr.join(', '));
                vero(s.semplice === '1' && s.piattaforma === 'castr' && !s.play && !s.barra && s.intero && !s.yt && !s.iframeDiretta && s.badge === 'Differita',
                    'i comandi sono quelli di Castr: niente nostri (resta «Schermo intero»), niente YouTube, niente player della diretta; nella testata «Differita» '
                    + JSON.stringify({ semplice: s.semplice, piattaforma: s.piattaforma, play: s.play, barra: s.barra, intero: s.intero, yt: s.yt, iframeDiretta: s.iframeDiretta, badge: s.badge }));
                vero(/premi play nel video/.test(s.testo) && /audio nei comandi del video/.test(s.testo) && !/riparte da dove/.test(s.testo) && /comandi del player del video/.test(s.aiuto),
                    'i testi parlano dei comandi del video, senza la ripresa dal punto: ' + JSON.stringify(s.testo.slice(0, 260)));
                await foto(pk, 'castr-differita');
            });

            /* La differita da Mux: il player del video caricato su Mux, con i suoi
               comandi, come quello di Castr (lo stesso player-azoto.js, con l'opzione
               differita). Un identificativo finto: quello vero non va mai nel codice. */
            const MUX_PROVA = 'https://player.mux.com/ngbDifferMux01';
            await prova('Mux, la differita: da Castr a Mux un solo iframe, quello del player di Mux, con i suoi comandi (data-piattaforma «mux», gli stessi testi); nessuna richiesta a Castr', async () => {
                richiesteCastr.length = 0;
                richiesteMux.length = 0;
                await evCastr.update({ differitaId: MUX_PROVA });
                await aspetta(async () => (await statoDifCastr()).src === MUX_PROVA, 10000, 'l\'iframe di Mux nella differita');
                const s = await statoDifCastr();
                vero(s.iframe === 1 && /fullscreen/.test(s.allow) && s.fs && s.titolo === 'Differita: ' + (await evCastr.get()).data().titolo
                    && richiesteMux.length === 1 && richiesteMux[0] === MUX_PROVA && richiesteCastr.length === 0,
                    'l\'iframe del video di Mux, senza parametri; il titolo accessibile «Differita: …» ' + JSON.stringify(s) + ' ' + richiesteMux.join(', '));
                vero(s.semplice === '1' && s.piattaforma === 'mux' && !s.play && !s.barra && s.intero && !s.yt && !s.iframeDiretta && s.badge === 'Differita',
                    'i comandi sono quelli di Mux: niente nostri (resta «Schermo intero»), niente YouTube, niente player della diretta '
                    + JSON.stringify({ semplice: s.semplice, piattaforma: s.piattaforma, play: s.play, barra: s.barra, intero: s.intero, yt: s.yt, iframeDiretta: s.iframeDiretta, badge: s.badge }));
                // il titolo dell'evento di prova nomina Castr: si guarda il resto
                const titoloEv = (await evCastr.get()).data().titolo;
                const senzaTitolo = s.testo.split(titoloEv).join('');
                vero(/premi play nel video/.test(s.testo) && /audio nei comandi del video/.test(s.testo) && !/riparte da dove/.test(s.testo) && /comandi del player del video/.test(s.aiuto)
                    && !/Mux|Castr/.test(senzaTitolo + ' ' + s.aiuto),
                    'i testi parlano dei comandi del video (senza il nome della piattaforma): ' + JSON.stringify(senzaTitolo.slice(0, 260)));
                await foto(pk, 'mux-differita');
            });
            await prova('il player incorporato accetta Mux solo con l\'opzione differita: per la diretta, niente iframe ed errore «link»', async () => {
                const r = await pk.evaluate(mux => {
                    const b1 = document.createElement('div');
                    const b2 = document.createElement('div');
                    document.body.append(b1, b2);
                    let errore = '';
                    const a = window.NGBPlayerAzoto.crea(b1, { onErrore: e => { errore = e.codice; } });
                    a.carica(mux, { titolo: 'prova' });
                    const d = window.NGBPlayerAzoto.crea(b2, { differita: true });
                    d.carica(mux, { titolo: 'prova' });
                    const f = b2.querySelector('iframe');
                    const out = { diretta: b1.querySelectorAll('iframe').length, errore: errore, statoDiretta: a.stato(), differita: b2.querySelectorAll('iframe').length, src: f ? f.getAttribute('src') : '' };
                    a.distruggi(); d.distruggi(); b1.remove(); b2.remove();
                    return out;
                }, MUX_PROVA);
                vero(r.diretta === 0 && r.errore === 'link' && r.statoDiretta === 'link' && r.differita === 1 && r.src === MUX_PROVA, JSON.stringify(r));
            });
            await prova('Mux, la differita: «Schermo intero» e\' quello della differita; da Mux a YouTube il player cambia (i nostri comandi tornano); tolta, torna la fine; nessuna violazione della CSP, nessun errore', async () => {
                await pk.click('#btn-differita-intero');
                await pk.waitForSelector('#riquadro-differita[data-intero="1"]');
                const intero = await pk.evaluate(() => document.fullscreenElement && document.fullscreenElement.id);
                vero(intero === 'riquadro-differita', 'a schermo intero va il riquadro della differita, con il player di Mux dentro: ' + intero);
                await pk.keyboard.press('f');
                await pk.waitForSelector('#riquadro-differita[data-intero="0"]');
                await F.instradaYouTube(K.context);
                await evCastr.update({ differitaId: 'https://www.youtube-nocookie.com/embed/ngbDiffer01?autoplay=1&playsinline=1&rel=0' });
                await aspetta(async () => { const s = await statoDifCastr(); return s.yt && /\/embed\/ngbDiffer01/.test(s.src); }, 15000, 'il player di YouTube al posto di Mux');
                const y = await statoDifCastr();
                vero(y.iframe === 1 && y.semplice === '0' && y.piattaforma === 'youtube' && y.play && /riparte da dove/.test(y.testo) && !/premi play nel video/.test(y.testo) && /^Scorciatoie da tastiera/.test(y.aiuto),
                    'da Mux a YouTube: un solo iframe (quello di Mux tolto), i nostri comandi e i loro testi ' + JSON.stringify(y));
                await evCastr.update({ differita: false, differitaId: '' });
                await vistaE(pk, 'fine', 10000);
                vero((await statoDifCastr()).iframe === 0, 'tolta la differita: nessun iframe');
                const v = await pk.evaluate(() => window.__violazioniCsp || []);
                vero(v.length === 0, 'violazioni CSP: ' + v.join(' | '));
                vero(pk.__erroriPagina.length === 0, 'errori: ' + pk.__erroriPagina.join(' | '));
            });
        } finally { await K.context.close(); }

        /* =================== CARICAMENTO DELL'SDK =================== */
        console.log('\nSDK di Firebase non scaricato');
        await prova('SDK non scaricato per la rete: «Non riusciamo a caricare la diretta» (non «browser non aggiornato») e nuovo tentativo da solo al ritorno della rete', async () => {
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: { ritardoPresenzaMs: 999999 } });
            const blocca = route => route.abort('internetdisconnected');
            try {
                const pg = C.page;
                await C.context.route('**/firebasejs/*/firebase-auth.js', blocca);
                await pg.goto(SITO + '/diretta/?emulatori=1');
                await vistaE(pg, 'messaggio', 30000);
                vero(/Non riusciamo a caricare la diretta/.test(await pg.textContent('#messaggio-titolo')), 'titolo: ' + await pg.textContent('#messaggio-titolo'));
                vero(await visibile(pg, '#btn-messaggio-azione'), 'nessun pulsante per riprovare');
                await foto(pg, 'sdk-rete-computer');
                await C.context.unroute('**/firebasejs/*/firebase-auth.js', blocca);
                // la rete va e torna: la pagina si ricarica da sola
                await C.context.setOffline(true);
                await pausa(500);
                await C.context.setOffline(false);
                await vistaE(pg, 'accesso', 30000);
            } finally {
                await C.context.close().catch(() => {});
            }
        });

        await prova('SDK scaricato ma che il browser non capisce (SyntaxError): «Il browser non è aggiornato»', async () => {
            const C = await nuovoContesto({ viewport: { width: 1280, height: 800 } }, false, { prove: { ritardoPresenzaMs: 999999 } });
            try {
                const pg = C.page;
                await C.context.route('**/firebasejs/*/firebase-auth.js', route => route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: 'export const x = ;' }));
                await pg.goto(SITO + '/diretta/?emulatori=1');
                await vistaE(pg, 'messaggio', 30000);
                vero(/Il browser non è aggiornato/.test(await pg.textContent('#messaggio-titolo')), 'titolo: ' + await pg.textContent('#messaggio-titolo'));
            } finally {
                await C.context.close().catch(() => {});
            }
        });

        /* =================== TELEFONO (iPhone) =================== */
        console.log('\nTelefono 390x844 (iPhone, senza API di schermo intero)');
        await evento.set(eventoIniziale(T));
        const tel = await nuovoContesto({
            viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
            userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
        }, true, { conHlsJs: true });
        const t = tel.page;
        await t.goto(SITO + '/diretta/?emulatori=1');

        await prova('telefono: accesso con l\'email, senza la frase dell\'iscrizione (iscrizione vuoto), «Password dimenticata?» con Spam o Promozioni', async () => {
            await vistaE(t, 'accesso', 30000);
            vero(await t.inputValue('#email') === '', 'campo dell\'email già scritto su un telefono nuovo: ' + await t.inputValue('#email'));
            await t.fill('#email', 'mario.rossi@esempio.it');
            // con un evento pubblico qui si controllerebbe anche che «Iscriviti qui» sia alto almeno 44 px
            vero(!(await visibile(t, '#frase-iscrizione')), 'frase dell\'iscrizione visibile (iscrizione vuoto in config.js)');
            const larghezza = await t.evaluate(() => document.documentElement.scrollWidth);
            vero(larghezza <= 390, 'la pagina scorre in orizzontale: ' + larghezza);
            const corpo = await t.evaluate(() => parseFloat(getComputedStyle(document.body).fontSize));
            vero(corpo >= 18, 'testo base ' + corpo + ' px');
            const h = (await t.locator('#btn-entra').boundingBox()).height;
            vero(h >= 48, 'pulsante Entra alto ' + h);
            const hd = (await t.locator('#link-dimenticata').boundingBox()).height;
            vero(hd >= 48, '«Password dimenticata?» alto ' + hd);
            await t.evaluate(() => document.fonts && document.fonts.ready);
            await foto(t, 'accesso-telefono', true);
            // «Password dimenticata?» sul telefono: la risposta con Spam o Promozioni e la frase
            await t.tap('#link-dimenticata');
            await vistaE(t, 'dimenticata', 5000);
            vero(await t.inputValue('#email-dimenticata') === 'mario.rossi@esempio.it', 'email non ripresa');
            await t.tap('#btn-invia-reset');
            await t.waitForFunction(x => document.getElementById('msg-dimenticata').textContent === x, RISPOSTA_DIMENTICATA, { timeout: 10000 });
            vero(!(await visibile(t, '#frase-iscrizione-dimenticata')), 'frase dell\'iscrizione visibile');
            vero(await t.evaluate(() => document.documentElement.scrollWidth) <= 390, 'la pagina scorre in orizzontale');
            await foto(t, 'dimenticata-telefono', true);
            await t.tap('#link-torna-accesso');
            await vistaE(t, 'accesso', 5000);
            await t.fill('#campo-password', passwordIniziale);
            await t.tap('#btn-entra');
            await vistaE(t, 'attesa', 20000);
            await pausa(500);
            const m = await t.evaluate(() => {
                const fascia = document.querySelector('#vista-attesa .fascia-scura').getBoundingClientRect();
                const carta = document.querySelector('#vista-attesa .griglia-carte > .carta:not([hidden])').getBoundingClientRect();
                const testi = document.querySelector('#vista-attesa .attesa-testi').getBoundingClientRect();
                const f = document.querySelector('#vista-attesa .fascia-scura').getBoundingClientRect();
                const disco = document.querySelector('#schermo-attesa .vetrina-disco').getBoundingClientRect();
                const palco = document.querySelector('#schermo-attesa .vetrina-palco').getBoundingClientRect();
                const titolo = document.querySelector('#schermo-attesa .vetrina-titolo').getBoundingClientRect();
                const comandi = document.querySelector('#schermo-attesa .vetrina-comandi').getBoundingClientRect();
                // il punto di una voce vicina: si preme anche intorno (40 px); il quadrante e' sotto, si porta nello schermo
                document.querySelector('#schermo-attesa .vetrina-palco').scrollIntoView({ block: 'center' });
                const vicina = document.querySelector('#schermo-attesa .vetrina-voce[data-vicino="1"] .vetrina-voce-punto').getBoundingClientRect();
                const x = vicina.left + vicina.width / 2 + 14, y = vicina.top + vicina.height / 2;
                const preso = document.elementFromPoint(x, y);
                return {
                    spazio: Math.round(carta.top - fascia.bottom), sotto: titolo.top >= testi.bottom && palco.top >= titolo.bottom, bordo: Math.round(f.bottom - disco.bottom),
                    mezzo: Math.round(disco.width / disco.height * 10) / 10, comandi: Math.round(comandi.height), toccoVicina: !!(preso && preso.closest('.vetrina-voce')),
                    orizzontale: document.documentElement.scrollWidth, alta: Math.round(f.height)
                };
            });
            vero(m.spazio >= 20 && m.sotto && m.bordo === 0 && m.mezzo === 2 && m.comandi >= 44 && m.toccoVicina && m.orizzontale <= 390,
                'attesa sul telefono: carte staccate; sotto i testi il titolo della voce e il quadrante, con il mezzo disco che sorge dal bordo in basso; pulsanti grandi, niente scorrimento orizzontale ' + JSON.stringify(m));
            // da una voce all'altra l'altezza della fascia non cambia (la pagina sotto non salta)
            const altezze = [m.alta];
            for (let k = 0; k < 3; k++) {
                await premiVicina(t, 'dopo');
                await pausa(1300);
                altezze.push(await t.evaluate(() => Math.round(document.querySelector('#vista-attesa .fascia-scura').getBoundingClientRect().height)));
            }
            vero(altezze.every(h => h === altezze[0]), 'l\'altezza della fascia resta la stessa da una voce all\'altra: ' + altezze.join(', '));
            // con il dito di lato sul quadrante: le voci seguono il dito e si passa alla voce dopo
            const prima = await t.evaluate(() => document.querySelector('#schermo-attesa .vetrina-numero').textContent);
            const dito = await t.evaluate(() => {
                const palco = document.querySelector('#schermo-attesa .vetrina-palco');
                palco.scrollIntoView({ block: 'center' });
                const r = palco.getBoundingClientRect();
                const x0 = r.left + r.width / 2, y0 = r.top + r.height * 0.3;
                const evento = (tipo, x) => palco.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y0 }));
                evento('pointerdown', x0);
                for (let k = 1; k <= 6; k++) evento('pointermove', x0 + k * 22);
                evento('pointerup', x0 + 132);
                return document.querySelector('#schermo-attesa .vetrina-numero').textContent;
            });
            const n0 = Number(prima.split('/')[0]), n1 = Number(dito.split('/')[0]);
            vero(n1 !== n0, 'con il dito di lato il quadrante gira: da ' + prima + ' a ' + dito);
            await foto(t, 'attesa-telefono', true);
        });

        await prova('telefono: in onda, il video scorre, niente cursore del volume su iPhone, "Attiva l\'audio" grande', async () => {
            await evento.update({ stato: 'in_onda', videoId: LINK });
            await vistaE(t, 'diretta', 15000);
            await videoVa(t, 30000, 'la diretta sul telefono');
            vero(await t.evaluate(() => document.querySelector('#video-player video').playsInline === true), 'il video non resta nella pagina (playsinline)');
            await aspetta(() => visibile(t, '#indicatore-live'), 10000, '«IN DIRETTA»');
            // la qualita': su iPhone l'HLS lo legge il browser (come Safari) e la qualita' la sceglie lui, senza menu;
            // se il browser delle prove non lo sa leggere, c'e' hls.js e il menu delle qualita'
            if (await hlsDalBrowser(t)) {
                await pausa(1500);
                vero(!(await visibile(t, '#sel-qualita')), 'su iPhone (HLS letto dal browser) la qualità è automatica: niente menu delle qualità');
            } else {
                await aspetta(() => visibile(t, '#sel-qualita'), 10000, 'la qualità');
            }
            vero(!(await visibile(t, '#volume')), 'cursore del volume visibile su iPhone');
            vero(await visibile(t, '#btn-muto'), 'manca il bottone del muto');
            const b = await t.locator('#btn-attiva-audio').boundingBox();
            vero(b.height >= 48 && b.width >= 300, 'pulsante audio piccolo: ' + JSON.stringify(b));
            const larghezza = await t.evaluate(() => document.documentElement.scrollWidth);
            vero(larghezza <= 390, 'la pagina scorre in orizzontale: ' + larghezza);
            await foto(t, 'diretta-telefono');
            await t.tap('#btn-attiva-audio');
            await t.waitForSelector('#btn-attiva-audio', { state: 'hidden' });
        });

        await prova('telefono: pseudo schermo intero senza requestFullscreen (iPhone)', async () => {
            vero(await t.evaluate(() => typeof Element.prototype.requestFullscreen) === 'undefined', 'API non tolte');
            await t.tap('#btn-schermo-intero');
            await t.waitForSelector('#riquadro-video[data-intero="1"]');
            vero(await t.evaluate(() => document.documentElement.classList.contains('schermo-intero-finto')), 'classe mancante su html');
            const r = await t.locator('#riquadro-video').boundingBox();
            vero(r.x === 0 && r.y === 0 && Math.round(r.width) === 390 && Math.round(r.height) === 844, 'riquadro ' + JSON.stringify(r));
            vero(await visibile(t, '#barra-comandi'), 'comandi non visibili');
            await foto(t, 'diretta-schermo-intero-telefono');
            await t.tap('#btn-schermo-intero');
            await t.waitForSelector('#riquadro-video[data-intero="0"]');
            vero(!(await t.evaluate(() => document.documentElement.classList.contains('schermo-intero-finto'))), 'classe rimasta');
        });

        await prova('telefono: pulsanti di almeno 48 px, tutto dentro la barra, «Torna in diretta» ha il suo nome anche se si vede «Live»', async () => {
            // al punto live: «IN DIRETTA», la qualita' e lo schermo intero stanno nella barra
            const nellaBarra = (await hlsDalBrowser(t)) ? ['indicatore-live', 'btn-schermo-intero'] : ['indicatore-live', 'sel-qualita', 'btn-schermo-intero'];
            const barra = await t.evaluate(ids => {
                const r = document.getElementById('barra-comandi').getBoundingClientRect();
                return ids.map(id => {
                    const b = document.getElementById(id).getBoundingClientRect();
                    return { id, dentro: b.width > 0 && b.left >= r.left - 0.5 && b.right <= r.right + 0.5 };
                });
            }, nellaBarra);
            vero(barra.every(x => x.dentro), 'fuori dalla barra: ' + barra.filter(x => !x.dentro).map(x => x.id).join(', '));
            // «Torna in diretta» c'e' quando si e' indietro: qui, in pausa
            await t.tap('#btn-play');
            await t.waitForSelector('#schermo-pausa', { state: 'visible' });
            await aspetta(() => visibile(t, '#btn-live'), 5000, '«Torna in diretta» in pausa');
            const live = t.getByRole('button', { name: 'Torna in diretta' });
            vero(await live.count() === 1 && await live.isVisible(), 'pulsante «Torna in diretta» senza nome');
            vero((await t.textContent('#btn-live')).indexOf('Live') >= 0 && await t.locator('#btn-live .testo-corto').isVisible(), 'a vista non dice «Live»');
            for (const id of ['btn-live', 'btn-esci', 'btn-play', 'btn-muto', 'btn-schermo-intero', 'btn-attiva-audio', 'btn-riprendi']) {
                const el = t.locator('#' + id);
                if (!(await el.isVisible())) continue;
                const b = await el.boundingBox();
                vero(b.height >= 48 && b.width >= 44, '#' + id + ' misura ' + Math.round(b.width) + 'x' + Math.round(b.height));
            }
            const larghezza = await t.evaluate(() => document.documentElement.scrollWidth);
            vero(larghezza <= 390, 'la pagina scorre in orizzontale: ' + larghezza);
            await foto(t, 'torna-in-diretta-telefono');
            await t.tap('#btn-live');
            await t.waitForSelector('#schermo-pausa', { state: 'hidden', timeout: 5000 });
            await videoVa(t, 15000, 'il video dopo «Live»');
            await aspetta(() => visibile(t, '#indicatore-live'), 10000, '«IN DIRETTA» dopo «Live»');
        });

        await prova('telefono: l\'avviso della regia si vede anche nello pseudo schermo intero, sotto il video', async () => {
            await evento.update({ avviso: 'Riprendiamo alle 14.30.' });
            await t.waitForSelector('#avviso-evento', { state: 'visible', timeout: 10000 });
            await t.tap('#btn-schermo-intero');
            await t.waitForSelector('#riquadro-video[data-intero="1"]');
            await t.waitForSelector('#avviso-intero', { state: 'visible', timeout: 5000 });
            const v = await t.locator('#area-video').boundingBox();
            const a = await t.locator('#avviso-intero').boundingBox();
            vero(a.y >= v.y + v.height - 1 && a.y + a.height <= 844 + 1, 'avviso fuori posto: ' + JSON.stringify({ a, v }));
            await foto(t, 'avviso-schermo-intero-telefono');
            await t.tap('#btn-schermo-intero');
            await t.waitForSelector('#riquadro-video[data-intero="0"]');
            await evento.update({ avviso: '' });
            await t.waitForSelector('#avviso-evento', { state: 'hidden', timeout: 10000 });
        });

        await prova('telefono: «Connessione persa» in cima al riquadro del video, visibile e mai davanti al video o ai comandi (verticale, orizzontale, schermo intero)', async () => {
            const misura = () => t.evaluate(() => {
                const r = id => { const b = document.getElementById(id).getBoundingClientRect(); return { alto: b.top, basso: b.bottom }; };
                return {
                    avviso: r('avviso-connessione'), video: r('area-video'), comandi: r('barra-comandi'),
                    dentro: document.getElementById('riquadro-video').contains(document.getElementById('avviso-connessione')),
                    altezza: window.innerHeight
                };
            });
            const controlla = async come => {
                const m = await misura();
                vero(m.dentro, come + ': l\'avviso non e\' nel riquadro del video');
                // sopra il video, non davanti; e quindi nemmeno sui comandi, che stanno sotto il video
                vero(m.avviso.basso <= m.video.alto + 0.5, come + ': l\'avviso copre il video ' + JSON.stringify(m));
                vero(m.video.basso <= m.comandi.alto + 0.5, come + ': il video copre i comandi ' + JSON.stringify(m));
                vero(m.avviso.alto >= -0.5 && m.avviso.basso <= m.altezza + 0.5, come + ': l\'avviso e\' fuori dallo schermo ' + JSON.stringify(m));
                return m;
            };
            await tel.context.setOffline(true);
            await t.waitForSelector('#avviso-connessione', { state: 'visible', timeout: 15000 });
            await controlla('verticale');
            await t.tap('#btn-schermo-intero');
            await t.waitForSelector('#riquadro-video[data-intero="1"]');
            const m = await controlla('schermo intero');
            vero(m.comandi.basso <= m.altezza + 0.5, 'a schermo intero i comandi escono dallo schermo');
            await foto(t, 'connessione-persa-schermo-intero-telefono');
            await t.tap('#btn-schermo-intero');
            await t.waitForSelector('#riquadro-video[data-intero="0"]');
            await t.setViewportSize({ width: 844, height: 390 });
            await pausa(300);
            await controlla('orizzontale');
            await foto(t, 'connessione-persa-orizzontale-telefono');
            await t.setViewportSize({ width: 390, height: 844 });
            await tel.context.setOffline(false);
            await t.waitForSelector('#avviso-connessione', { state: 'hidden', timeout: 30000 });
        });

        await prova('telefono: pausa con la nostra schermata', async () => {
            await t.tap('#btn-play');
            await t.waitForSelector('#schermo-pausa', { state: 'visible' });
            vero(await visibilitaVideo(t) === 'hidden', 'video visibile in pausa');
            await foto(t, 'pausa-telefono');
            await t.tap('#btn-riprendi');
            await t.waitForSelector('#schermo-pausa', { state: 'hidden' });
        });

        await prova('telefono: fine della diretta', async () => {
            await evento.update({ stato: 'terminato', videoId: '' });
            await vistaE(t, 'fine', 10000);
            await foto(t, 'fine-telefono', true);
            const v = await t.evaluate(() => window.__violazioniCsp || []);
            vero(v.length === 0, 'violazioni CSP: ' + v.join(' | '));
            vero(t.__erroriPagina.length === 0, 'errori: ' + t.__erroriPagina.join(' | '));
        });
        await tel.context.close();

        /* =================== TABLET (solo foto) =================== */
        await prova('tablet 820x1180: diretta', async () => {
            await evento.update({ stato: 'in_onda', videoId: LINK });
            const tab = await nuovoContesto({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
            await tab.page.goto(SITO + '/diretta/?emulatori=1');
            await vistaE(tab.page, 'accesso', 30000);
            await tab.page.fill('#email', 'mario.rossi@esempio.it');
            await tab.page.fill('#campo-password', passwordIniziale);
            await tab.page.tap('#btn-entra');
            await vistaE(tab.page, 'diretta', 20000);
            await videoVa(tab.page, 30000, 'la diretta sul tablet');
            const larghezza = await tab.page.evaluate(() => document.documentElement.scrollWidth);
            vero(larghezza <= 820, 'la pagina scorre in orizzontale: ' + larghezza);
            await foto(tab.page, 'diretta-tablet', true);
            await tab.context.close();
        });

        /* =================== IPHONE CON L'HLS DEL BROWSER (come Safari) =================== */
        await prova('iPhone con l\'HLS letto dal browser (come Safari): il video va, la qualità è automatica (niente menu)', async () => {
            const nat = await nuovoContesto({
                viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
                userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
            }, true);
            try {
                const n = nat.page;
                await n.goto(SITO + '/diretta/?emulatori=1');
                await vistaE(n, 'accesso', 30000);
                await n.fill('#email', 'mario.rossi@esempio.it');
                await n.fill('#campo-password', passwordIniziale);
                await n.tap('#btn-entra');
                await vistaE(n, 'diretta', 20000);
                await videoVa(n, 30000, 'la diretta con l\'HLS del browser');
                if (await hlsDalBrowser(n)) {
                    await pausa(1500);
                    vero(!(await visibile(n, '#sel-qualita')), 'con l\'HLS letto dal browser la qualità è automatica: niente menu delle qualità');
                    vero(await n.evaluate(() => { const v = document.querySelector('#video-player video'); return !!v && !!v.src && !/^blob:/.test(v.src); }),
                        'il video non e\' quello del browser (src diretto, non hls.js)');
                } else console.log('       (il browser delle prove non legge l\'HLS da solo: niente da provare qui)');
            } finally {
                await nat.context.close();
            }
        });

        /* =================== L'ESITO DELLE PROVE LUNGHE =================== */
        console.log('\nProve lunghe (partite all\'inizio, in sottofondo)');
        await prova('un solo dispositivo, due dispositivi veri: B entra entro 50 s da A e resta dentro; A esce con «altro dispositivo» al secondo rifiuto', async () => {
            const s = await esitoDi(lunghe.cambio);
            console.log('       (A e\' uscito ' + s + ' s dopo il suo ultimo segnale riuscito)');
        });
        await prova('due schede sullo stesso evento, quella col lucchetto congelata: l\'altra segnala dopo 90 s di silenzio', async () => {
            const s = await esitoDi(lunghe.congelata);
            console.log('       (la seconda scheda ha segnalato ' + s + ' s dopo l\'ultimo segnale della prima)');
        });
        await prova('localStorage bloccato: la sessione resta quella dell\'accesso («un solo dispositivo») e il minuto si conta', async () => {
            await esitoDi(lunghe.senzaArchivio);
        });
        await prova('iscrizione annullata dal sito con la pagina aperta: le regole chiudono l\'evento anche al token di prima, la pagina dice «Non sei più iscritto a questa diretta» (non un errore tecnico), e rientrando lo stesso', async () => {
            const s = await esitoDi(lunghe.annullata);
            console.log('       (la pagina lo ha detto ' + s + ' s dopo l\'annullamento: al primo segnale di presenza rifiutato che si puo\' diagnosticare)');
        });

        await app.delete();
    } catch (e) {
        rossi++;
        console.log('ROSSO (interruzione) ' + String((e && e.stack) || e));
    } finally {
        if (browser) await browser.close().catch(() => {});
        if (trasmissione) trasmissione.ferma();
        await fermaFigli();
    }
    console.log('\n' + verdi + ' verdi, ' + rossi + ' rossi' + (rossiElenco.length ? ':\n - ' + rossiElenco.join('\n - ') : ''));
    console.log('Screenshot in ' + path.relative(process.cwd(), FOTO));
    process.exit(rossi ? 1 : 0);
})();
