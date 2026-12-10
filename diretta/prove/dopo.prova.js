/* ============================================================
   PROVE - l'EMAIL DOPO L'EVENTO: il sondaggio di gradimento e la
   richiesta di un incontro B2B in videocall (lib/diretta-dopo.js, il
   giro del cron in lib/diretta-invio.js, api/diretta-sondaggio.js e le
   azioni 'dopo-evento*' di api/diretta-gestione.js)
   ------------------------------------------------------------
       node diretta/prove/dopo.prova.js [--firestore 8470] [--auth 9470]

   Se sulle due porte non risponde gia' un emulatore, la prova ne
   avvia uno suo (con le regole vere) e lo ferma alla fine. Niente
   SMTP: la posta finta scrive ogni email in risultati/dopo-posta.jsonl.
   L'orologio del servizio (ctx.adesso) si sposta: un webinar del 10
   dicembre 2026, dalle 15 alle 17.

   COSA DIMOSTRA.
   A. La configurazione: indirizzi validi (minuscoli, senza doppioni, al
      massimo 8), minuti da 0 a 1440, accesa solo con un indirizzo; si
      salva in dopoEvento/{evento} e MAI nel documento dell'evento.
   B. Il cron: niente durante l'evento, parte 15 minuti dopo la fine
      anche a evento terminato, UNA volta per persona, solo a chi ha le
      credenziali «inviata», l'account attivo ed e' nell'evento; «Grazie
      per aver partecipato» a chi era collegato, «Grazie per esserti
      iscritto» agli altri; due pulsanti con il collegamento personale
      (mai scritto per esteso nell'HTML), mai la password.
   C. La pagina: la firma decide di chi e' la risposta (cambiata, su un
      altro evento, con un altro uid: 403); chi e' stato tolto non
      risponde; i controlli dei campi; il sondaggio si salva e si
      riscrive; la richiesta di B2B parte in UNA email a tutti gli
      indirizzi della gestione, «Rispondi» a chi l'ha scritta, il testo
      escapato; al massimo 3; con la posta che rifiuta la richiesta resta
      e il cron rifa' la notifica una volta sola; dopo 60 giorni e' chiuso.
   D. Le azioni della gestione (401, 403, 200 con medie ed elenco) e la
      prova: solo al gestore, con i pulsanti che funzionano e le risposte
      di prova a parte.
   E. La porta pubblica api/diretta-sondaggio.js.
   F. Spenta non parte; accesa dopo la fine parte; troppo tardi no.
   G. I log: niente indirizzi, niente testi dei partecipanti.
   Stampa "N verdi, M rossi" (anche in risultati/dopo.json).
   ============================================================ */
'use strict';
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const { spawn } = require('child_process');

function argomento(nome, predefinito) {
    const i = process.argv.indexOf('--' + nome);
    return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : predefinito;
}
const PORTA_FS = Number(argomento('firestore', 8470));
const PORTA_AUTH = Number(argomento('auth', 9470));
const PROGETTO = 'demo-ngb-eventi';
const SERVIZIO = path.resolve(__dirname, '../../email-service');
const RISULTATI = path.resolve(__dirname, 'risultati');
const POSTA = path.join(RISULTATI, 'dopo-posta.jsonl');
const GESTORE = { email: 'gestore@prova.it', password: 'Gestore-della-prova-1' };
const EV = 'webinar-2026';
const EV_ALTRO = 'roma-2026';

/* ---------- l'ambiente, PRIMA di caricare il servizio ---------- */
Object.assign(process.env, {
    DIRETTA_EMULATORE: '1',
    DIRETTA_PROGETTO: PROGETTO,
    FIRESTORE_EMULATOR_HOST: '127.0.0.1:' + PORTA_FS,
    FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:' + PORTA_AUTH,
    DIRETTA_POSTA_FINTA: POSTA,
    DIRETTA_ADMIN_EMAILS: GESTORE.email,
    DIRETTA_MAX_GIORNO: '0',
    DIRETTA_MAX_LOTTO: '40',
    DIRETTA_CONCORRENZA: '4',
    DIRETTA_PAUSA_MS: '0',
    CRON_SECRET: 'segreto-della-prova-dopo'
});
['APP_BASE_URL', 'BREVO_API_KEY', 'DIRETTA_POSTA_RIFIUTA', 'DIRETTA_POSTA_ERRORE_MESSAGGIO', 'DIRETTA_POSTA_INCERTA',
    'DIRETTA_POSTA_ERRORE_ACCOUNT', 'DIRETTA_POSTA_RITARDO_MS', 'DIRETTA_PROMEMORIA_PERCENTO',
    'DIRETTA_FIREBASE_SERVICE_ACCOUNT', 'ALLOWED_ORIGIN'].forEach(k => { delete process.env[k]; });

/* ---------- i log: tutto quello che il servizio scrive, per controllarlo alla fine ---------- */
const righeLog = [];
const logVero = console.log, erroreVero = console.error;
function dalServizio(args) { return args.map(a => (a && a.stack) ? a.stack : String(a)).join(' '); }
console.error = (...a) => { righeLog.push(dalServizio(a)); };
console.log = (...a) => {
    const t = dalServizio(a);
    if (/^\[diretta/.test(t)) righeLog.push(t);
    else logVero.apply(console, a);
};

const { contesto } = require(path.join(SERVIZIO, 'lib/diretta-firebase'));
const S = require(path.join(SERVIZIO, 'lib/diretta-dopo'));
const I = require(path.join(SERVIZIO, 'lib/diretta-invio'));
const C = require(path.join(SERVIZIO, 'lib/diretta-comune'));
const M = require(path.join(SERVIZIO, 'lib/diretta-mail'));
const gestione = require(path.join(SERVIZIO, 'api/diretta-gestione.js'));
const sondaggio = require(path.join(SERVIZIO, 'api/diretta-sondaggio.js'));

let rossi = 0, verdi = 0;
const numeri = {};
function vero(cond, descrizione, dettaglio) {
    if (cond) { verdi++; logVero('  ok  ' + descrizione); }
    else { rossi++; logVero('ROSSO ' + descrizione + (dettaglio ? '\n       ' + String(dettaglio).slice(0, 1500) : '')); }
}
function titolo(t) { logVero('\n== ' + t); }
const pausa = ms => new Promise(r => setTimeout(r, ms));

// l'orologio del servizio
let spostamento = 0;
const ctx = contesto();
ctx.adesso = () => Date.now() + spostamento;
function portaOra(ms) { spostamento = ms - Date.now(); }
const roma = (data, ora) => C.istanteRoma(data, ora);

/* ---------- gli emulatori (come in ascolti.prova.js) ---------- */
function portaAperta(porta) {
    return new Promise(r => {
        const s = net.connect(porta, '127.0.0.1');
        s.on('connect', () => { s.destroy(); r(true); });
        s.on('error', () => r(false));
    });
}
async function assicuraEmulatori() {
    if (await portaAperta(PORTA_FS) && await portaAperta(PORTA_AUTH)) return null;
    const cartella = fs.mkdtempSync(path.join(os.tmpdir(), 'ngb-dopo-'));
    fs.copyFileSync(path.resolve(__dirname, '../firebase/firestore.rules'), path.join(cartella, 'firestore.rules'));
    fs.writeFileSync(path.join(cartella, 'firebase.json'), JSON.stringify({
        firestore: { rules: 'firestore.rules' },
        emulators: {
            auth: { port: PORTA_AUTH, host: '127.0.0.1' },
            firestore: { port: PORTA_FS, host: '127.0.0.1', websocketPort: PORTA_FS + 5 },
            hub: { port: PORTA_FS + 3, host: '127.0.0.1' },
            logging: { port: PORTA_FS + 4, host: '127.0.0.1' },
            ui: { enabled: false }
        }
    }));
    const locale = path.resolve(__dirname, 'node_modules/.bin/firebase');
    const figlio = spawn(fs.existsSync(locale) ? locale : 'firebase', ['emulators:start', '--only', 'auth,firestore', '--project', PROGETTO], {
        cwd: cartella, stdio: ['ignore', 'pipe', 'pipe'], env: Object.assign({}, process.env, { FORCE_COLOR: '0' })
    });
    await new Promise((ok, ko) => {
        const limite = setTimeout(() => ko(new Error('emulatori non pronti in 120 s')), 120000);
        const leggi = d => { if (/All emulators ready/.test(String(d))) { clearTimeout(limite); ok(); } };
        figlio.stdout.on('data', leggi);
        figlio.stderr.on('data', d => { if (/Error:/.test(String(d))) process.stderr.write(d); });
        figlio.on('exit', c => { clearTimeout(limite); ko(new Error('emulatori usciti (' + c + ')')); });
    });
    logVero('(emulatori avviati dalla prova: firestore ' + PORTA_FS + ', auth ' + PORTA_AUTH + ')');
    return figlio;
}
function fermaEmulatori(figlio) {
    if (!figlio) return Promise.resolve();
    return new Promise(r => {
        const forza = setTimeout(() => { try { figlio.kill('SIGKILL'); } catch (_) { /* gia' fermo */ } r(); }, 20000);
        figlio.on('exit', () => { clearTimeout(forza); r(); });
        figlio.kill('SIGINT');
    });
}
async function svuota() {
    const r = await Promise.all([
        fetch('http://127.0.0.1:' + PORTA_FS + '/emulator/v1/projects/' + PROGETTO + '/databases/(default)/documents', { method: 'DELETE' }),
        fetch('http://127.0.0.1:' + PORTA_AUTH + '/emulator/v1/projects/' + PROGETTO + '/accounts', { method: 'DELETE' })
    ]);
    if (r.some(x => !x.ok)) throw new Error('svuotamento degli emulatori non riuscito');
}

/* ---------- la gestione, come la chiama Vercel ---------- */
function rispostaFinta() {
    const res = { codice: 0, corpo: null, intestazioni: {} };
    res.setHeader = (k, v) => { res.intestazioni[String(k).toLowerCase()] = v; };
    res.status = c => { res.codice = c; return res; };
    res.json = d => { res.corpo = d; return res; };
    res.end = () => res;
    return res;
}
async function chiamaGestione(token, corpo) {
    const res = rispostaFinta();
    await gestione({ method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, token ? { authorization: 'Bearer ' + token } : {}), body: corpo }, res);
    return res;
}
async function accedi(email, password) {
    const r = await fetch('http://127.0.0.1:' + PORTA_AUTH + '/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=finta', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, returnSecureToken: true })
    }).then(x => x.json());
    return r.idToken;
}

/* ---------- la posta finta ---------- */
function leggiPosta() {
    if (!fs.existsSync(POSTA)) return [];
    return fs.readFileSync(POSTA, 'utf8').split('\n').filter(Boolean).map(r => JSON.parse(r));
}
function uidDi(m) { return String((m.intestazioni || {})['X-Mailin-custom'] || '').split('|')[2] || ''; }

/* ---------- eventi e persone ---------- */
async function creaEvento(id, titoloEvento, data, promemoria, inizioMs, fineMs) {
    const inizio = inizioMs != null ? inizioMs : roma(data, '09:00');
    const fine = fineMs != null ? fineMs : roma(data, '17:30');
    const ora = ctx.Timestamp.fromMillis(ctx.adesso());
    await ctx.db.collection('eventi').doc(id).set({
        titolo: titoloEvento, luogo: 'Napoli · Hotel Eurostars Excelsior', data: C.dataRoma(inizio), oraInizio: C.oraRoma(inizio), oraFine: C.oraRoma(fine),
        inizio: ctx.Timestamp.fromMillis(inizio), fine: ctx.Timestamp.fromMillis(fine),
        videoId: '', videoAggiornato: ora, stato: 'programmato', statoAggiornato: ora, programma: [],
        paginaEvento: '/napoli_ottobre_2026/', unSoloDispositivo: false, promemoria: promemoria, creato: ora, aggiornato: ora
    });
}
let contaPersone = 0;
async function persona(idEvento, nome, statoInvio, opz) {
    const o = opz || {};
    const uid = 'p' + (++contaPersone) + nome.toLowerCase() + 'x0000';
    const email = nome.toLowerCase() + '.' + idEvento.split('-')[0] + '@dopo.prova';
    const ora = ctx.Timestamp.fromMillis(ctx.adesso());
    const voce = { stato: statoInvio, aggiornato: ora };
    if (statoInvio === 'inviata') voce.inviata = ctx.Timestamp.fromMillis(o.inviata || roma('2026-09-27', '12:00'));
    await ctx.db.collection('partecipanti').doc(uid).set({
        uid: uid, nome: nome, cognome: 'Prova', email: email, emailNorm: email, azienda: 'Azienda', idEvento: idEvento,
        eventi: o.tolto ? [] : [idEvento], stato: o.disattivato ? 'disattivato' : 'attivo', authCreato: true,
        ultimoAccesso: o.entrato ? ctx.Timestamp.fromMillis(roma('2026-09-27', '18:00')) : null,
        invii: { [idEvento]: voce }, promemoria: {}, creato: ora, aggiornato: ora
    });
    await ctx.db.collection('indirizzi').doc(email).set({ uid: uid, creato: ora });
    return { uid, email, nome };
}
// i dati di chi risponde (obbligatori a ogni invio): quelli dell'iscrizione, con telefono e ruolo
function datiDi(x, altro) {
    return Object.assign({ nome: x.nome, cognome: 'Prova', email: x.email, telefono: '+39 333 1234567', azienda: 'Azienda', ruolo: 'Titolare' }, altro || {});
}
async function errore(promessa) {
    try { await promessa; return null; } catch (e) { return e; }
}
async function presenza(idEvento, uid, secondi, ultimoMs) {
    await ctx.db.collection('presenze').doc(idEvento + '_' + uid).set({
        uid: uid, idEvento: idEvento, primo: ctx.Timestamp.fromMillis(ultimoMs - 60000), ultimo: ctx.Timestamp.fromMillis(ultimoMs),
        secondi: secondi, collegamenti: 1, sessione: 's1'
    });
}
const RICHIESTA = { 'x-forwarded-for': '203.0.113.7' };
const req = { headers: RICHIESTA };
// e e t dal collegamento scritto nel testo semplice dell'email
function collegamento(testo, etichetta) {
    const m = new RegExp(etichetta + ': (https://\\S+)').exec(testo || '');
    if (!m) return null;
    const u = new URL(m[1]);
    return { url: m[1], e: u.searchParams.get('e'), t: u.searchParams.get('t'), b2b: u.searchParams.get('b2b'), hash: u.hash };
}
async function chiamaSondaggio(metodo, corpo) {
    const res = rispostaFinta();
    // un IP tutto suo: la porta pubblica usa l'orologio vero (contesto() di diretta-firebase), che
    // qui e' indietro rispetto a quello spostato dalla prova, e i limiti anti-abuso guardano l'orologio
    await sondaggio({ method: metodo, headers: { 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.44' }, body: corpo }, res);
    return res;
}
const DEST = ['uno@studio.prova', 'due@studio.prova', 'tre@studio.prova'];

async function prova() {
    fs.mkdirSync(RISULTATI, { recursive: true });
    try { fs.unlinkSync(POSTA); } catch (_) { /* non c'era */ }
    const INIZIO = roma('2026-12-10', '15:00');
    const FINE = roma('2026-12-10', '17:00');
    portaOra(roma('2026-12-10', '10:00'));
    await creaEvento(EV, 'Webinar NGB di dicembre', null, { giornoPrima: false, oraPrima: false }, INIZIO, FINE);
    await creaEvento(EV_ALTRO, 'NGB Roma 2026', null, { giornoPrima: false, oraPrima: false }, roma('2026-12-20', '09:00'), roma('2026-12-20', '13:00'));
    const p = {};
    p.Anna = await persona(EV, 'Anna', 'inviata');
    p.Bruno = await persona(EV, 'Bruno', 'inviata');
    p.Carla = await persona(EV, 'Carla', 'inviata');
    p.Dario = await persona(EV, 'Dario', 'inviata', { disattivato: true });
    p.Elena = await persona(EV, 'Elena', 'da confermare');
    p.Fabio = await persona(EV, 'Fabio', 'respinta');
    p.Gino = await persona(EV, 'Gino', 'inviata', { tolto: true });
    p.Rita = await persona(EV_ALTRO, 'Rita', 'inviata');
    // Anna ha seguito la diretta; Bruno ha solo provato l'accesso il giorno prima
    await presenza(EV, p.Anna.uid, 5400, roma('2026-12-10', '16:55'));
    await presenza(EV, p.Bruno.uid, 0, roma('2026-12-09', '11:00'));
    const G = GESTORE.email;

    /* ============================================================
       A. LA CONFIGURAZIONE
       ============================================================ */
    titolo('A. La configurazione nella gestione');
    const salva = b => S.salva(ctx, Object.assign({ idEvento: EV, attivo: true, minuti: 15, destinatari: DEST.join('\n') }, b), G);
    let e = await errore(salva({ attivo: 'si' }));
    vero(e && e.stato === 400 && e.codice === 'attivo', 'attivo non booleano: 400 attivo', e && e.message);
    e = await errore(salva({ differita: 'si' }));
    vero(e && e.stato === 400 && e.codice === 'differita', 'differita non booleana: 400 differita', e && e.message);
    e = await errore(salva({ minuti: 2000 }));
    vero(e && e.codice === 'minuti', 'minuti 2000: 400 minuti');
    e = await errore(salva({ minuti: 7.5 }));
    vero(e && e.codice === 'minuti', 'minuti 7,5: 400 minuti');
    e = await errore(salva({ destinatari: 'uno@studio.prova, non-una-email' }));
    vero(e && e.codice === 'destinatari' && /non-una-email/.test(e.message), 'un indirizzo sbagliato: 400, e lo dice', e && e.message);
    e = await errore(salva({ destinatari: Array.from({ length: 9 }, (_, i) => 'p' + i + '@studio.prova').join(',') }));
    vero(e && e.codice === 'destinatari', 'nove indirizzi: 400 (al massimo 8)');
    e = await errore(salva({ destinatari: '  ' }));
    vero(e && e.codice === 'destinatari', 'accesa senza indirizzi: 400');
    e = await errore(salva({ idEvento: 'inesistente-2026' }));
    vero(e && e.stato === 404, 'evento inesistente: 404');
    vero((await ctx.db.collection('dopoEvento').get()).empty, 'nessuna di queste ha scritto qualcosa');
    let s = await salva({ destinatari: ' Uno@Studio.prova, due@studio.prova\ntre@studio.prova ; uno@studio.prova ', attivo: false });
    vero(s.config.attivo === false && s.config.minuti === 15 && JSON.stringify(s.config.destinatari) === JSON.stringify(DEST) && s.invio.stato === 'spento',
        'spenta, con tre indirizzi (minuscoli, senza doppioni)', JSON.stringify(s.config));
    s = await salva({});
    vero(s.config.attivo === true && s.invio.stato === 'programmata' && s.invio.da === FINE + 15 * 60000 && s.invio.persone === 3,
        'accesa: parte alle 17.15 (fine + 15 minuti) a 3 persone (credenziali «inviata», account attivo, nell\'evento)', JSON.stringify(s.invio));
    const cfgDoc = (await ctx.db.collection('dopoEvento').doc(EV).get()).data();
    vero(cfgDoc.aggiornatoDa === G && cfgDoc.destinatari.length === 3, 'salvata in dopoEvento/{evento}, con chi l\'ha salvata');
    vero(cfgDoc.differita === true && s.config.differita === true && S.configDi({ attivo: true }).differita === true && S.configDi({ differita: false }).differita === false,
        'la differita si annuncia se non la togli (anche da una pagina di gestione di prima, che non la manda)', JSON.stringify(cfgDoc));
    const evDoc = (await ctx.db.collection('eventi').doc(EV).get()).data();
    vero(JSON.stringify(evDoc).indexOf('studio.prova') < 0, 'gli indirizzi NON finiscono nel documento dell\'evento (lo leggono i partecipanti)');

    /* ============================================================
       B. IL CRON
       ============================================================ */
    titolo('B. L\'invio dal lavoro programmato');
    portaOra(roma('2026-12-10', '16:30'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(leggiPosta().filter(m => m.tipo === 'promemoria-dopo').length === 0, 'durante l\'evento non parte niente');
    // il gestore preme «Termina» alle 17.02
    portaOra(roma('2026-12-10', '17:02'));
    await ctx.db.collection('eventi').doc(EV).update({ stato: 'terminato' });
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(leggiPosta().filter(m => m.tipo === 'promemoria-dopo').length === 0, 'alle 17.02, evento terminato: non ancora (parte alle 17.15)');
    portaOra(roma('2026-12-10', '17:16'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    let dopo = leggiPosta().filter(m => m.tipo === 'promemoria-dopo');
    const a = dopo.map(m => m.a).sort();
    vero(JSON.stringify(a) === JSON.stringify([p.Anna.email, p.Bruno.email, p.Carla.email].sort()),
        'alle 17.16 (evento terminato) parte a Anna, Bruno e Carla; non a chi e\' disattivato, da confermare, respinto o tolto', JSON.stringify(a));
    const mA = dopo.find(m => m.a === p.Anna.email);
    const mB = dopo.find(m => m.a === p.Bruno.email);
    vero(mA && mA.oggetto === 'Grazie per aver partecipato - Webinar NGB di dicembre' && /Gentile Anna Prova, grazie per aver seguito/.test(mA.testo),
        'Anna era collegata: «Grazie per aver partecipato»', mA && mA.oggetto);
    vero(mB && mB.oggetto === 'Grazie per esserti iscritto - Webinar NGB di dicembre' && /Intanto puoi dirci che cosa ti interessa/.test(mB.testo),
        'Bruno aveva solo provato l\'accesso il giorno prima: «Grazie per esserti iscritto»', mB && mB.oggetto);
    const tA = (mA && mA.testo) || '', tB = (mB && mB.testo) || '', hA = (mA && mA.html) || '', hB = (mB && mB.html) || '';
    vero(/LA DIFFERITA\n\nSe non hai potuto seguire la diretta, nei prossimi giorni metteremo a disposizione la differita\./.test(tB)
        && tB.indexOf('LA DIFFERITA') < tB.indexOf('Rispondi al sondaggio') && hB.indexOf('Se non hai potuto seguire la diretta') > 0
        && hB.indexOf('Se non hai potuto seguire la diretta') < hB.indexOf('Rispondi al sondaggio'),
        'la differita a chi non era collegato: per prima, prima del sondaggio (testo e HTML)', tB);
    vero(/LA DIFFERITA\n\nPer chi non ha potuto seguire la diretta, nei prossimi giorni metteremo a disposizione la differita\./.test(tA)
        && tA.indexOf('LA DIFFERITA') > tA.indexOf('Chiedi un incontro B2B') && hA.indexOf('Per chi non ha potuto seguire la diretta') > hA.indexOf('Chiedi un incontro B2B'),
        'la differita a chi c\'era: in fondo, dopo il B2B (testo e HTML)', tA);
    const lA = collegamento(mA.testo, 'Rispondi al sondaggio');
    const lA2 = collegamento(mA.testo, 'Chiedi un incontro B2B');
    vero(lA && lA.url.indexOf('https://nextgenerationbusiness.it/diretta/sondaggio/?e=' + EV + '&t=' + p.Anna.uid + '.') === 0 && /^[A-Za-z0-9_-]{32}$/.test(lA.t.split('.')[1]),
        'il collegamento del sondaggio e\' personale: evento, uid e firma (niente email)', lA && lA.url);
    vero(lA2 && lA2.t === lA.t && lA2.b2b === '1' && lA2.hash === '#b2b', 'il secondo pulsante apre la richiesta di B2B (&b2b=1#b2b)', lA2 && lA2.url);
    const quanteHtml = mA.html.split('/diretta/sondaggio/').length - 1;
    const inHref = mA.html.split('href="https://nextgenerationbusiness.it/diretta/sondaggio/').length - 1;
    vero(quanteHtml === 2 && inHref === 2 && /Rispondi al sondaggio<\/a>/.test(mA.html) && /Chiedi un incontro B2B<\/a>/.test(mA.html),
        'nell\'HTML il collegamento c\'e\' solo nei due pulsanti, mai scritto per esteso', quanteHtml + ' ' + inHref);
    vero(dopo.every(m => !/password/i.test(m.testo) && m.html.indexOf(p.Anna.email) < 0 || m.a === p.Anna.email), 'mai la password; l\'email di una persona non finisce in quella di un\'altra');
    vero(dopo.every(m => (m.intestazioni || {})['reply-to'] === C.assistenza().email), 'le risposte all\'email vanno all\'assistenza');
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(leggiPosta().filter(m => m.tipo === 'promemoria-dopo').length === 3, 'il giro dopo non rispedisce');
    const codaDoc = (await ctx.db.collection('code').doc(EV).get()).data();
    vero(codaDoc.promemoria && codaDoc.promemoria.dopo && codaDoc.promemoria.dopo.finito === true && codaDoc.promemoria.dopo.inviate === 3,
        'code/{evento}.promemoria.dopo: finito, 3 inviate', JSON.stringify(codaDoc.promemoria));
    s = await S.situazione(ctx, EV);
    vero(s.invio.stato === 'partito' && s.invio.inviate === 3, 'la gestione la vede partita (3 email)', JSON.stringify(s.invio));
    vero(leggiPosta().filter(m => m.a === p.Rita.email).length === 0, 'l\'altro evento (non acceso) non riceve niente');

    /* ============================================================
       C. LA PAGINA DEL SONDAGGIO
       ============================================================ */
    titolo('C. Il sondaggio e la richiesta di B2B (lib/diretta-dopo.js)');
    let r = await S.leggi(ctx, req, { e: lA.e, t: lA.t });
    vero(r.evento.titolo === 'Webinar NGB di dicembre' && r.nome === 'Anna' && r.risposta === null && r.richieste.length === 0 && r.maxRichieste === 3 && r.prova === false,
        'leggi: l\'evento, il nome, nessuna risposta ancora', JSON.stringify(r));
    vero(r.contatti && r.contatti.nome === 'Anna' && r.contatti.cognome === 'Prova' && r.contatti.email === p.Anna.email && r.contatti.azienda === 'Azienda'
        && r.contatti.telefono === '' && r.contatti.ruolo === '' && Object.keys(r.contatti).sort().join() === 'azienda,cognome,email,nome,ruolo,telefono',
        'leggi propone i dati dell\'iscrizione della persona stessa; telefono e ruolo restano da scrivere', JSON.stringify(r.contatti));
    vero(JSON.stringify(r).split('@').length === 2, 'leggi non restituisce altri indirizzi email (solo il suo)');
    const sbagliato = lA.t.slice(0, -1) + (lA.t.slice(-1) === 'A' ? 'B' : 'A');
    e = await errore(S.leggi(ctx, req, { e: lA.e, t: sbagliato }));
    vero(e && e.stato === 403 && e.codice === 'collegamento', 'firma cambiata: 403', e && e.message);
    e = await errore(S.leggi(ctx, req, { e: EV_ALTRO, t: lA.t }));
    vero(e && e.stato === 403 && e.codice === 'collegamento', 'la firma di Anna su un altro evento: 403');
    e = await errore(S.leggi(ctx, req, { e: lA.e, t: p.Bruno.uid + '.' + lA.t.split('.')[1] }));
    vero(e && e.stato === 403, 'la firma di Anna con l\'uid di Bruno: 403');
    e = await errore(S.leggi(ctx, req, { e: lA.e, t: 'rovinato' }));
    vero(e && e.stato === 400 && e.codice === 'collegamento', 'collegamento rovinato: 400');
    const chiave = await S.segreto(ctx);
    const lGino = new URL(S.linkSondaggio(chiave, EV, p.Gino.uid, false));
    e = await errore(S.leggi(ctx, req, { e: EV, t: lGino.searchParams.get('t') }));
    vero(e && e.stato === 403 && e.codice === 'non-iscritto', 'chi e\' stato tolto dall\'evento: 403 non-iscritto', e && e.message);

    e = await errore(S.invia(ctx, req, { e: lA.e, t: lA.t }));
    vero(e && e.stato === 400 && e.codice === 'vuoto', 'niente risposte: 400 vuoto');
    e = await errore(S.invia(ctx, req, { e: lA.e, t: lA.t, voti: { complessivo: 6 } }));
    vero(e && e.codice === 'voti', 'voto 6: 400 voti');
    e = await errore(S.invia(ctx, req, { e: lA.e, t: lA.t, commento: 'x'.repeat(2001) }));
    vero(e && e.codice === 'commento', 'commento di 2001 caratteri: 400');
    e = await errore(S.invia(ctx, req, { e: lA.e, t: lA.t, voti: { complessivo: 5 } }));
    vero(e && e.stato === 400 && e.codice === 'contatti' && /ricarica la pagina/.test(e.message), 'senza i dati (la pagina di prima): 400 contatti, «ricarica la pagina»', e && e.message);
    ['nome', 'cognome', 'email', 'telefono', 'azienda', 'ruolo'].forEach(k => {
        let x = null;
        try { S.leggiContatti(datiDi(p.Anna, { [k]: '   ' })); } catch (err) { x = err; }
        vero(x && x.stato === 400 && x.codice === k && /^Scrivi /.test(x.message), 'obbligatorio: ' + k + ' (vuoto o solo spazi: 400 ' + k + ')', x && x.message);
    });
    const contattoErr = altro => { try { S.leggiContatti(datiDi(p.Anna, altro)); return null; } catch (err) { return err; } };
    e = contattoErr({ email: 'anna@' });
    vero(e && e.codice === 'email' && /non sembra valida/.test(e.message), 'email non valida: 400 email', e && e.message);
    e = contattoErr({ telefono: 'chiamami' });
    vero(e && e.codice === 'telefono', 'telefono con lettere: 400 telefono');
    e = contattoErr({ telefono: '+39 (12) 3' });
    vero(e && e.codice === 'telefono', 'telefono con meno di 6 cifre: 400 telefono');
    e = contattoErr({ ruolo: 'r'.repeat(101) });
    vero(e && e.codice === 'ruolo' && /al massimo 100/.test(e.message), 'ruolo di 101 caratteri: 400 ruolo', e && e.message);
    const pulito = S.leggiContatti(datiDi(p.Anna, { nome: '  Anna \n\t Maria ', email: ' Anna.Prova@Esempio.IT ', telefono: '+39 (02) 123-4567' }));
    vero(pulito.nome === 'Anna Maria' && pulito.email === 'anna.prova@esempio.it' && pulito.telefono === '+39 (02) 123-4567',
        'i dati su una riga, l\'email in minuscolo', JSON.stringify(pulito));
    const postaPrima = leggiPosta().length;
    r = await S.invia(ctx, req, { e: lA.e, t: lA.t, voti: { complessivo: 5, utilita: 4, relatori: 5, collegamento: 3 }, commento: 'Molto utile.\nGrazie!', temi: 'Il passaggio generazionale',
        contatti: datiDi(p.Anna) });
    vero(r.b2b === false && r.risposta && r.risposta.voti.complessivo === 5 && r.risposta.commento === 'Molto utile.\nGrazie!', 'il sondaggio di Anna: salvato', JSON.stringify(r));
    vero(leggiPosta().length === postaPrima, 'il solo sondaggio non manda email');
    let doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Anna.uid).get()).data();
    vero(doc && doc.email === p.Anna.email && doc.nome === 'Anna' && doc.cognome === 'Prova' && doc.telefono === '+39 333 1234567' && doc.azienda === 'Azienda'
        && doc.ruolo === 'Titolare' && doc.emailIscrizione === p.Anna.email && doc.partecipato === true && doc.voti.collegamento === 3 && doc.invii === 1,
        'in sondaggi/{evento}_{uid}: i dati scritti (nome, cognome, email, telefono, azienda, ruolo), l\'email dell\'iscrizione, collegata, i voti', JSON.stringify(doc));
    r = await S.leggi(ctx, req, { e: lA.e, t: lA.t });
    vero(r.risposta && r.risposta.voti.utilita === 4 && r.risposta.temi === 'Il passaggio generazionale', 'leggi di nuovo: le risposte date');
    vero(r.contatti.telefono === '+39 333 1234567' && r.contatti.ruolo === 'Titolare', 'leggi di nuovo: il modulo propone i dati scritti l\'ultima volta', JSON.stringify(r.contatti));
    r = await S.invia(ctx, req, { e: lA.e, t: lA.t, voti: { complessivo: 4, utilita: 4, relatori: 5, collegamento: 3 }, commento: 'Molto utile.', contatti: datiDi(p.Anna) });
    doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Anna.uid).get()).data();
    vero(doc.voti.complessivo === 4 && doc.commento === 'Molto utile.' && doc.temi === '' && doc.invii === 2, 'si possono cambiare le risposte: vale l\'ultima');

    e = await errore(S.invia(ctx, req, { e: lA.e, t: lA.t, b2b: { vuole: true, richiesta: 'corta' } }));
    vero(e && e.codice === 'richiesta', 'richiesta di B2B troppo corta: 400 richiesta');
    e = await errore(S.invia(ctx, req, { e: lA.e, t: lA.t, b2b: { vuole: true, richiesta: 'Vorrei parlare del bilancio' }, contatti: datiDi(p.Anna, { telefono: 'chiamami' }) }));
    vero(e && e.codice === 'telefono', 'telefono non valido nei dati: 400 telefono');
    const TESTO_B2B = 'Vorrei approfondire <script>alert(1)</script> i controlli & la governance.\nSeconda riga della richiesta.';
    r = await S.invia(ctx, req, { e: lA.e, t: lA.t, voti: { complessivo: 4, utilita: 4, relatori: 5, collegamento: 3 }, commento: 'Molto utile.',
        b2b: { vuole: true, argomento: 'altri', richiesta: TESTO_B2B, disponibilita: 'martedì pomeriggio' },
        contatti: datiDi(p.Anna, { email: 'Anna.Lavoro@Esempio.it', telefono: '+39 333 7654321', ruolo: 'Direttrice amministrativa' }) });
    vero(r.b2b === true && r.richieste.length === 1 && r.richieste[0].argomento === 'altri', 'la richiesta di B2B di Anna: salvata', JSON.stringify(r.richieste));
    let b2b = leggiPosta().filter(m => m.tipo === 'richiesta-b2b');
    const mb = b2b[0];
    vero(b2b.length === 1 && mb.a === DEST.join(', '), 'UNA email, a tutti e tre gli indirizzi della gestione insieme', b2b.map(x => x.a).join(' | '));
    vero(mb && mb.intestazioni['reply-to'] === 'anna.lavoro@esempio.it', '«Rispondi» va all\'email scritta nel modulo', mb && mb.intestazioni['reply-to']);
    vero(mb && mb.oggetto === 'Richiesta di B2B in videocall: Anna Prova - Webinar NGB di dicembre', 'l\'oggetto: chi e quale evento', mb && mb.oggetto);
    vero(mb && mb.html.indexOf('&lt;script&gt;') >= 0 && mb.html.indexOf('<script>') < 0 && mb.html.indexOf('controlli &amp; la governance') >= 0,
        'il testo della richiesta entra nell\'HTML come testo (< e & escapati)');
    vero(mb && /Telefono: \+39 333 7654321/.test(mb.testo) && /martedì pomeriggio/.test(mb.testo) && /Altri temi/.test(mb.testo) && /Seconda riga della richiesta/.test(mb.testo)
        && /Azienda: Azienda/.test(mb.testo) && /Ruolo: Direttrice amministrativa/.test(mb.testo) && /Email: anna\.lavoro@esempio\.it/.test(mb.testo)
        && mb.testo.indexOf('Email dell\'iscrizione: ' + p.Anna.email) >= 0 && /Collegato: sì/.test(mb.testo) && /Nel complesso 4\/5/.test(mb.testo),
        'nell\'email: i dati scritti (telefono, azienda, ruolo, email), l\'email dell\'iscrizione, quando, argomento, la richiesta riga per riga, collegato, i voti', mb && mb.testo);
    vero(mb && mb.html.indexOf('Direttrice amministrativa') > 0 && mb.html.indexOf('Email iscrizione') > 0 && mb.html.indexOf('+39 333 7654321') > 0,
        'nell\'HTML: ruolo, telefono e l\'email dell\'iscrizione');
    doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Anna.uid).get()).data();
    vero(doc.richieste.length === 1 && doc.richieste[0].notifica === 'inviata' && doc.daNotificare === false && doc.richieste[0].telefono === '+39 333 7654321'
        && doc.email === 'anna.lavoro@esempio.it' && doc.emailIscrizione === p.Anna.email && doc.ruolo === 'Direttrice amministrativa',
        'la richiesta e\' segnata «inviata», con il telefono dei dati; il documento tiene l\'email scritta e quella dell\'iscrizione', JSON.stringify(doc));
    const datiAnna = datiDi(p.Anna, { email: 'anna.lavoro@esempio.it', telefono: '+39 333 7654321', ruolo: 'Direttrice amministrativa' });
    for (let i = 0; i < 2; i++) await S.invia(ctx, req, { e: lA.e, t: lA.t, b2b: { vuole: true, richiesta: 'Un\'altra richiesta numero ' + (i + 2) }, contatti: datiAnna });
    doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Anna.uid).get()).data();
    vero(doc.voti.complessivo === 4 && doc.commento === 'Molto utile.' && doc.richieste.length === 3, 'una richiesta di B2B senza sondaggio non cancella le risposte date prima');
    e = await errore(S.invia(ctx, req, { e: lA.e, t: lA.t, b2b: { vuole: true, richiesta: 'La quarta richiesta di fila' }, contatti: datiAnna }));
    vero(e && e.stato === 429 && e.codice === 'troppe', 'la quarta richiesta di B2B: 429 troppe (al massimo 3)', e && e.message);
    const tre = leggiPosta().filter(m => m.tipo === 'richiesta-b2b');
    vero(tre.length === 3, 'tre richieste, tre email');
    vero(/Nel complesso 4\/5/.test(tre[2].testo) && /Molto utile\./.test(tre[2].testo) && /numero 3/.test(tre[2].testo),
        'l\'email di una richiesta senza sondaggio porta i voti e il commento dati prima', tre[2] && tre[2].testo);

    // Bruno chiede un B2B mentre Brevo rifiuta il login: la richiesta resta, la notifica la rifa' il cron
    const lB = collegamento(mB.testo, 'Chiedi un incontro B2B');
    process.env.DIRETTA_POSTA_ERRORE_ACCOUNT = '1';
    r = await S.invia(ctx, req, { e: lB.e, t: lB.t, b2b: { vuole: true, argomento: 'webinar', richiesta: 'Vorrei un incontro sui temi del webinar.' }, contatti: datiDi(p.Bruno, { ruolo: 'Socio' }) });
    delete process.env.DIRETTA_POSTA_ERRORE_ACCOUNT;
    doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Bruno.uid).get()).data();
    vero(r.b2b === true && doc.richieste[0].notifica === 'da-rifare' && doc.richieste[0].tentativi === 1 && doc.daNotificare === true && doc.partecipato === false,
        'con il server di posta che rifiuta: la richiesta di Bruno e\' salvata, la notifica «da rifare»', JSON.stringify(doc.richieste));
    portaOra(roma('2026-12-10', '17:40'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Bruno.uid).get()).data();
    b2b = leggiPosta().filter(m => m.tipo === 'richiesta-b2b');
    vero(doc.richieste[0].notifica === 'inviata' && doc.daNotificare === false && b2b.length === 4 && b2b[3].intestazioni['reply-to'] === p.Bruno.email
        && /Collegato: no/.test(b2b[3].testo) && /Ruolo: Socio/.test(b2b[3].testo) && /Telefono: \+39 333 1234567/.test(b2b[3].testo) && !/Email dell'iscrizione/.test(b2b[3].testo),
        'il cron dopo la rifa\': inviata, «Rispondi» a Bruno, con i suoi dati (ruolo, telefono)', JSON.stringify(doc.richieste));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(leggiPosta().filter(m => m.tipo === 'richiesta-b2b').length === 4, 'e non la rifa\' una seconda volta');

    // il tetto del giorno pieno: la richiesta resta, e non conta come tentativo (si riprova quando c'e' posto)
    const lC = collegamento(dopo.find(m => m.a === p.Carla.email).testo, 'Chiedi un incontro B2B');
    process.env.DIRETTA_MAX_GIORNO = '1';
    await ctx.db.collection('contatori').doc('giorno-' + C.dataRoma(ctx.adesso()).replace(/-/g, '')).set({ inviate: 1 }, { merge: true });
    r = await S.invia(ctx, req, { e: lC.e, t: lC.t, b2b: { vuole: true, argomento: 'altri', richiesta: 'Vorrei parlare di altri temi.' }, contatti: datiDi(p.Carla) });
    await I.giroCron(ctx, { budgetMs: 60000 });
    doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Carla.uid).get()).data();
    vero(r.b2b === true && doc.richieste[0].notifica === 'da-rifare' && doc.richieste[0].tentativi === 0 && doc.daNotificare === true,
        'tetto del giorno pieno: la richiesta di Carla resta «da rifare» e non conta tentativi, anche dopo un giro del cron', JSON.stringify(doc.richieste));
    process.env.DIRETTA_MAX_GIORNO = '0';
    await I.giroCron(ctx, { budgetMs: 60000 });
    doc = (await ctx.db.collection('sondaggi').doc(EV + '_' + p.Carla.uid).get()).data();
    vero(doc.richieste[0].notifica === 'inviata' && doc.daNotificare === false && leggiPosta().filter(m => m.tipo === 'richiesta-b2b').length === 5,
        '...e parte appena c\'e\' posto', JSON.stringify(doc.richieste));

    portaOra(FINE + 61 * 24 * 3600e3);
    // da un altro IP: i limiti anti-abuso contano sull'orologio, e qui l'orologio poi torna indietro
    e = await errore(S.leggi(ctx, { headers: { 'x-forwarded-for': '198.51.100.9' } }, { e: lA.e, t: lA.t }));
    vero(e && e.stato === 410 && e.codice === 'chiuso', 'dopo 60 giorni il sondaggio e\' chiuso: 410', e && e.message);
    portaOra(roma('2026-12-10', '18:00'));

    /* ============================================================
       D. LA GESTIONE E LA PROVA
       ============================================================ */
    titolo('D. Le azioni di api/diretta-gestione.js e la prova');
    const utente = await ctx.auth.createUser({ email: GESTORE.email, password: GESTORE.password, emailVerified: true });
    await ctx.auth.setCustomUserClaims(utente.uid, { gestore: true });
    const tokG = await accedi(GESTORE.email, GESTORE.password);
    await ctx.auth.createUser({ email: 'curioso@prova.it', password: 'Curioso-della-prova-1', emailVerified: true });
    const tokP = await accedi('curioso@prova.it', 'Curioso-della-prova-1');
    r = await chiamaGestione(null, { azione: 'dopo-evento', idEvento: EV });
    vero(r.codice === 401, 'senza accesso: 401', r.codice);
    r = await chiamaGestione(tokP, { azione: 'dopo-evento', idEvento: EV });
    vero(r.codice === 403, 'un account che non e\' gestore: 403 (non vede risposte e indirizzi)', r.codice);
    r = await chiamaGestione(tokG, { azione: 'dopo-evento', idEvento: EV });
    const ris = r.corpo && r.corpo.risposte;
    vero(r.codice === 200 && ris && ris.totale === 3 && ris.richieste === 5 && ris.conVoti === 1 && ris.medie.complessivo === 4 && ris.medie.complessivoQuanti === 1
        && ris.medie.collegamento === 3 && r.intestazioni['cache-control'] === 'no-store',
        'il gestore: 3 risposte (una sola con i voti), 5 richieste di B2B, le medie dei voti', JSON.stringify(ris && Object.assign({}, ris, { elenco: ris.elenco.length })));
    const rigaAnna = ris && ris.elenco.find(x => x.emailIscrizione === p.Anna.email);
    vero(rigaAnna && rigaAnna.richieste.length === 3 && rigaAnna.richieste[0].testo === TESTO_B2B.replace(/\s{2,}/g, ' ') && rigaAnna.partecipato === true,
        'nell\'elenco: le richieste di Anna, con il testo', JSON.stringify(rigaAnna && rigaAnna.richieste[0]));
    vero(rigaAnna && rigaAnna.email === 'anna.lavoro@esempio.it' && rigaAnna.telefono === '+39 333 7654321' && rigaAnna.ruolo === 'Direttrice amministrativa' && rigaAnna.azienda === 'Azienda',
        'nell\'elenco: i dati scritti nel modulo (email, telefono, ruolo, azienda)', JSON.stringify(rigaAnna && Object.assign({}, rigaAnna, { richieste: rigaAnna.richieste.length })));
    r = await chiamaGestione(tokG, { azione: 'dopo-evento-salva', idEvento: EV, attivo: true, minuti: 15, destinatari: 'non-valida' });
    vero(r.codice === 400 && r.corpo.codice === 'destinatari', 'salvare con un indirizzo sbagliato: 400', JSON.stringify(r.corpo));
    r = await chiamaGestione(tokP, { azione: 'dopo-evento-salva', idEvento: EV, attivo: true, minuti: 15, destinatari: 'curioso@prova.it' });
    vero(r.codice === 403 && (await ctx.db.collection('dopoEvento').doc(EV).get()).data().destinatari.indexOf('curioso@prova.it') < 0,
        'un non gestore non cambia gli indirizzi: 403');
    const primaProva = leggiPosta().length;
    r = await chiamaGestione(tokG, { azione: 'dopo-evento-prova', idEvento: EV });
    let mp = leggiPosta().slice(primaProva);
    vero(r.codice === 200 && mp.length === 1 && mp[0].a === GESTORE.email && mp[0].tipo === 'prova-dopo' && /^\[PROVA\] Grazie per aver partecipato - /.test(mp[0].oggetto)
        && /^EMAIL DI PROVA/.test(mp[0].testo) && /Gentile Mario Rossi/.test(mp[0].testo) && /Per chi non ha potuto seguire la diretta/.test(mp[0].testo),
        'la prova: solo al gestore, [PROVA], con Mario Rossi e la differita', JSON.stringify(mp.map(m => [m.a, m.oggetto, m.tipo])));
    const lP = collegamento(mp[0] && mp[0].testo, 'Chiedi un incontro B2B');
    vero(lP && /^prova~[0-9a-f]{20}\./.test(lP.t), 'il collegamento di prova ha un soggetto di prova', lP && lP.t);
    r = await S.leggi(ctx, req, { e: lP.e, t: lP.t });
    vero(r.prova === true && r.nome === 'Mario' && r.risposta === null && r.contatti.nome === 'Mario' && r.contatti.cognome === 'Rossi' && r.contatti.email === GESTORE.email,
        'la pagina di prova si apre (prova, Mario Rossi, l\'email del gestore)', JSON.stringify(r.contatti));
    const sondaggiPrima = (await ctx.db.collection('sondaggi').get()).size;
    r = await S.invia(ctx, req, { e: lP.e, t: lP.t, voti: { complessivo: 5 }, b2b: { vuole: true, argomento: 'entrambi', richiesta: 'Richiesta di prova del gestore.' },
        contatti: { nome: 'Mario', cognome: 'Rossi', email: 'qualcun.altro@esempio.it', telefono: '02 1234567', azienda: 'Prova Srl', ruolo: 'Amministratore' } });
    mp = leggiPosta().slice(primaProva + 1);
    vero(r.prova === true && r.b2b === true && mp.length === 1 && mp[0].a === GESTORE.email && mp[0].tipo === 'prova-b2b' && /^\[PROVA\] Richiesta di B2B/.test(mp[0].oggetto),
        'la richiesta di B2B di prova arriva SOLO al gestore, con [PROVA], anche con un\'altra email scritta nel modulo', JSON.stringify(mp.map(m => [m.a, m.oggetto])));
    vero(mp[0] && /Ruolo: Amministratore/.test(mp[0].testo) && /Azienda: Prova Srl/.test(mp[0].testo) && /Telefono: 02 1234567/.test(mp[0].testo),
        'nella richiesta di prova: i dati scritti nel modulo', mp[0] && mp[0].testo);
    vero((await ctx.db.collection('sondaggi').get()).size === sondaggiPrima, 'le risposte di prova non finiscono fra quelle vere');
    r = await S.leggi(ctx, req, { e: lP.e, t: lP.t });
    vero(r.risposta && r.risposta.voti.complessivo === 5 && r.richieste.length === 1 && r.contatti.ruolo === 'Amministratore' && r.contatti.email === 'qualcun.altro@esempio.it',
        'la prova ricorda le sue risposte e i dati scritti');
    const primaSenza = leggiPosta().length;
    r = await chiamaGestione(tokG, { azione: 'dopo-evento-prova', idEvento: EV, differita: false });
    mp = leggiPosta().slice(primaSenza);
    vero(r.codice === 200 && mp.length === 1 && !/differita/i.test(mp[0].testo) && !/differita/i.test(mp[0].html),
        'la prova con «Annuncia la differita» tolta nel modulo (non ancora salvato): niente differita', mp[0] && mp[0].testo);

    /* ============================================================
       E. LA PORTA PUBBLICA (api/diretta-sondaggio.js)
       ============================================================ */
    titolo('E. api/diretta-sondaggio.js');
    r = await chiamaSondaggio('GET', {});
    vero(r.codice === 405, 'GET: 405');
    r = await chiamaSondaggio('POST', { azione: 'cancella', e: lA.e, t: lA.t });
    vero(r.codice === 400 && r.corpo.codice === 'azione', 'azione sconosciuta: 400');
    r = await chiamaSondaggio('POST', { azione: 'leggi', e: lA.e, t: lA.t });
    vero(r.codice === 200 && r.corpo.ok === true && r.corpo.nome === 'Anna' && r.intestazioni['cache-control'] === 'no-store', 'leggi: 200, no-store', r.codice + ' ' + JSON.stringify(r.corpo).slice(0, 200));
    r = await chiamaSondaggio('POST', { azione: 'leggi', e: lA.e, t: sbagliato });
    vero(r.codice === 403 && r.corpo.ok === false && /collegamento non è valido/.test(r.corpo.msg), 'firma sbagliata: 403 con una frase per le persone', JSON.stringify(r.corpo));

    /* ============================================================
       F. SPENTA
       ============================================================ */
    titolo('F. Spenta, non parte');
    await creaEvento('webinar-due', 'Secondo webinar', null, { giornoPrima: false, oraPrima: false }, roma('2026-12-11', '15:00'), roma('2026-12-11', '17:00'));
    const zeta = await persona('webinar-due', 'Zeta', 'inviata');
    await S.salva(ctx, { idEvento: 'webinar-due', attivo: false, minuti: 0, destinatari: '' }, G);
    portaOra(roma('2026-12-11', '17:05'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(leggiPosta().filter(m => m.a === zeta.email).length === 0, 'spenta: non parte');
    await S.salva(ctx, { idEvento: 'webinar-due', attivo: true, minuti: 0, differita: false, destinatari: 'uno@studio.prova' }, G);
    await I.giroCron(ctx, { budgetMs: 60000 });
    const perZeta = leggiPosta().filter(m => m.a === zeta.email && m.tipo === 'promemoria-dopo');
    vero(perZeta.length === 1, 'accesa dopo la fine (0 minuti): parte al giro dopo');
    vero(perZeta[0] && !/differita/i.test(perZeta[0].testo) && !/differita/i.test(perZeta[0].html) && /Se non sei riuscito a collegarti/.test(perZeta[0].testo),
        'con «Annuncia la differita» tolta: l\'email non la nomina', perZeta[0] && perZeta[0].testo);
    portaOra(roma('2026-12-14', '09:00'));
    await creaEvento('webinar-tre', 'Terzo webinar', null, { giornoPrima: false, oraPrima: false }, roma('2026-12-11', '09:00'), roma('2026-12-11', '10:00'));
    const ugo = await persona('webinar-tre', 'Ugo', 'inviata');
    await S.salva(ctx, { idEvento: 'webinar-tre', attivo: true, minuti: 15, destinatari: 'uno@studio.prova' }, G);
    await I.giroCron(ctx, { budgetMs: 60000 });
    s = await S.situazione(ctx, 'webinar-tre');
    vero(leggiPosta().filter(m => m.a === ugo.email).length === 0 && s.invio.stato === 'non-partira', 'accesa troppo tardi (piu\' di due giorni dopo): non parte, e la gestione lo dice', JSON.stringify(s.invio));

    /* ============================================================
       F bis. LA FINE VERA: «TERMINA» DELLA REGIA
       ============================================================ */
    titolo('F bis. La fine vera: «Termina» della regia');
    const statoEvento = (id, nuovo, quando) => ctx.db.collection('eventi').doc(id).update({ stato: nuovo, statoAggiornato: ctx.Timestamp.fromMillis(quando) });
    const chiQui = { 'webinar-sfora': 'Sara', 'webinar-prima': 'Piero', 'webinar-mattina': 'Mara', 'webinar-dimenticato': 'Dino' };
    const gente = {};
    portaOra(roma('2026-12-15', '09:00'));
    for (const id of Object.keys(chiQui)) {
        await creaEvento(id, 'Webinar ' + chiQui[id], null, { giornoPrima: false, oraPrima: false }, roma('2026-12-15', '15:00'), roma('2026-12-15', '17:00'));
        gente[id] = await persona(id, chiQui[id], 'inviata');
        await S.salva(ctx, { idEvento: id, attivo: true, minuti: 15, destinatari: 'uno@studio.prova' }, G);
    }
    const ricevuta = id => leggiPosta().filter(m => m.a === gente[id].email && m.tipo === 'promemoria-dopo').length;
    // la mattina una prova della regia: in onda e «Termina» prima dell'inizio, e poi niente diretta
    await statoEvento('webinar-mattina', 'terminato', roma('2026-12-15', '10:00'));
    for (const id of ['webinar-sfora', 'webinar-prima', 'webinar-dimenticato']) await statoEvento(id, 'in_onda', roma('2026-12-15', '15:00'));
    await statoEvento('webinar-prima', 'terminato', roma('2026-12-15', '16:40'));
    portaOra(roma('2026-12-15', '16:56'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(ricevuta('webinar-prima') === 1 && ricevuta('webinar-mattina') === 0 && ricevuta('webinar-sfora') === 0,
        'finisce prima («Termina» alle 16:40): parte alle 16:55, prima dell\'orario; gli altri no');
    portaOra(roma('2026-12-15', '17:16'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(ricevuta('webinar-mattina') === 1, 'un «Termina» di prima dell\'inizio (la prova della mattina) non conta: parte 15 minuti dopo l\'orario di fine');
    s = await S.situazione(ctx, 'webinar-sfora');
    vero(ricevuta('webinar-sfora') === 0 && s.invio.stato === 'programmata' && s.invio.attesa === true && s.invio.da === roma('2026-12-15', '19:15'),
        'la diretta sfora (alle 17:16 ancora in onda): non parte, e la gestione dice che aspetta «Termina» (al piu\' tardi alle 19:15)', JSON.stringify(s.invio));
    await statoEvento('webinar-sfora', 'pausa', roma('2026-12-15', '17:18'));
    portaOra(roma('2026-12-15', '17:25'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(ricevuta('webinar-sfora') === 0, 'in pausa: aspetta ancora');
    await statoEvento('webinar-sfora', 'terminato', roma('2026-12-15', '17:28'));
    portaOra(roma('2026-12-15', '17:40'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    s = await S.situazione(ctx, 'webinar-sfora');
    vero(ricevuta('webinar-sfora') === 0 && s.invio.attesa === false && s.invio.da === roma('2026-12-15', '17:43'), '«Termina» alle 17:28: alle 17:40 non ancora, parte alle 17:43', JSON.stringify(s.invio));
    portaOra(roma('2026-12-15', '17:44'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(ricevuta('webinar-sfora') === 1, '...e alle 17:44 e\' partita');
    portaOra(roma('2026-12-15', '19:10'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(ricevuta('webinar-dimenticato') === 0, 'la regia non preme «Termina»: alle 19:10 ancora no');
    portaOra(roma('2026-12-15', '19:16'));
    await I.giroCron(ctx, { budgetMs: 60000 });
    vero(ricevuta('webinar-dimenticato') === 1, '...alle 19:15 parte comunque (al massimo due ore di attesa)');
    vero(Object.keys(chiQui).every(id => ricevuta(id) === 1), 'una email sola per persona in tutto', JSON.stringify(Object.keys(chiQui).map(ricevuta)));

    /* ============================================================
       G. I LOG
       ============================================================ */
    titolo('G. I log');
    const logDopo = righeLog.filter(x => /diretta-dopo/.test(x));
    vero(logDopo.length >= 5, 'il servizio registra salvataggi, giri e risposte (' + logDopo.length + ' righe)');
    const conDati = righeLog.filter(x => /@|governance|Seconda riga|Molto utile|passaggio generazionale/.test(x) && /diretta-dopo/.test(x));
    vero(conDati.length === 0, 'nei log niente indirizzi e niente testi dei partecipanti', conDati.slice(0, 3).join('\n'));
    numeri.email = leggiPosta().length;
}

(async () => {
    let emulatori = null;
    const t = Date.now();
    try {
        emulatori = await assicuraEmulatori();
        await svuota();
        await prova();
    } catch (e) {
        rossi++;
        erroreVero('\nROSSO la prova si e\' interrotta: ' + (e && e.stack || e));
    } finally {
        console.log = logVero;
        console.error = erroreVero;
        numeri.secondiTotali = (Date.now() - t) / 1000;
        numeri.verdi = verdi;
        numeri.rossi = rossi;
        try {
            fs.mkdirSync(RISULTATI, { recursive: true });
            fs.writeFileSync(path.join(RISULTATI, 'dopo.json'), JSON.stringify(Object.assign({ quando: new Date().toISOString() }, numeri), null, 2));
        } catch (_) { /* i numeri sono anche qui sotto */ }
        logVero('\n' + verdi + ' verdi, ' + rossi + ' rossi');
        await fermaEmulatori(emulatori);
        process.exit(rossi ? 1 : 0);
    }
})();
