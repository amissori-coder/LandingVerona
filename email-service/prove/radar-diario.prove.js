/* ============================================================
   PROVE - Radar Bandi, il diario dei messaggi
   (lib/radar-diario.js, api/radar-diario.js, api/radar-bandi.js)
   ------------------------------------------------------------
       node prove/radar-diario.prove.js

   Niente da installare: Firestore, la posta e l'accesso sono finti e
   stanno qui dentro (gli stessi di prove/radar-bandi.prove.js). Esce
   con 1 se qualcosa e' rosso.

   COSA DIMOSTRANO. Chi segue una richiesta del Radar Bandi puo'
   aprire un diario di messaggi con chi l'ha mandata:
     - il primo messaggio apre il diario, resta in archivio con il
       nome di chi l'ha scritto e al cliente parte una mail che lo
       avvisa, con il collegamento personale e SENZA il testo;
     - il collegamento apre la pagina senza nome utente e password:
       conta solo la firma. Una firma sbagliata, quella di un'altra
       richiesta, un collegamento rigenerato, una richiesta cancellata
       ricevono tutti la stessa risposta;
     - la risposta del cliente si scrive nel diario e parte l'avviso a
       chi ha scritto in quel diario e la richiesta la vede ancora,
       ciascuno con una mail sua; se non resta nessuno, a chi smista;
     - gli avvisi non si ripetono a raffica: finche' l'altro non ha
       letto, nei dieci minuti ne parte uno solo;
     - il diario segue le regole della richiesta: da smistare o
       riservata lo vede solo chi smista; condivisa, chi ha accesso
       alla sezione, collaboratori esterni compresi;
     - con la posta giu' il messaggio e' salvo, resta segnato che
       l'avviso manca, lo si rimanda a mano e lo ritenta il lavoro
       programmato del mattino;
     - lo stesso messaggio spedito due volte si scrive una volta;
     - i tetti: lunghezza, messaggi, risposte al giorno, richieste del
       collegamento;
     - cancellando la richiesta si cancella il diario;
     - la pagina pubblica non e' indicizzata, non manda in giro il
       collegamento e non nomina chi collabora al servizio.
   ============================================================ */
'use strict';
const Module = require('module');
const path = require('path');
const fs = require('fs');

// ---------- orologio ----------
let orologio = Date.parse('2026-12-09T10:00:00+01:00');
const DateVera = Date;
global.Date = class extends DateVera {
    constructor(...a) { if (a.length) super(...a); else super(orologio); }
    static now() { return orologio; }
};
function avanza(ms) { orologio += ms; }

// ---------- Firestore finto ----------
const dati = new Map();
const clona = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const eMappa = v => v && typeof v === 'object' && !Array.isArray(v);
function fondi(vecchio, patch) {
    const out = eMappa(vecchio) ? Object.assign({}, vecchio) : {};
    for (const k of Object.keys(patch)) {
        const v = patch[k];
        out[k] = (eMappa(v) && eMappa(out[k])) ? fondi(out[k], v) : clona(v);
    }
    return out;
}
function istantanea(chiave) {
    const [coll, id] = chiave.split('/');
    return { exists: dati.has(chiave), id: id, data: () => clona(dati.get(chiave)), ref: doc(coll, id) };
}
function doc(coll, id) {
    const chiave = coll + '/' + id;
    return {
        id: id,
        get: async () => istantanea(chiave),
        set: async (patch, opz) => { dati.set(chiave, (opz && opz.merge) ? fondi(dati.get(chiave), patch) : clona(patch)); },
        update: async (patch) => {
            if (!dati.has(chiave)) throw new Error('update su scheda inesistente: ' + chiave);
            dati.set(chiave, Object.assign({}, dati.get(chiave), clona(patch)));
        },
        delete: async () => { dati.delete(chiave); }
    };
}
function interroga(coll, filtri, ordine, max, verso) {
    return {
        where: (c, op, v) => interroga(coll, filtri.concat([[c, op, v]]), ordine, max, verso),
        orderBy: (campo, dir) => interroga(coll, filtri, campo, max, dir),
        limit: (n) => interroga(coll, filtri, ordine, n, verso),
        select: () => interroga(coll, filtri, ordine, max, verso),
        async get() {
            let chiavi = [...dati.keys()].filter(k => k.startsWith(coll + '/'))
                .filter(k => filtri.every(([c, op, v]) => op === '==' && (dati.get(k) || {})[c] === v)).sort();
            if (ordine) {
                const val = k => (dati.get(k) || {})[ordine];
                chiavi.sort((a, b) => (val(a) < val(b) ? -1 : (val(a) > val(b) ? 1 : 0)) * (verso === 'desc' ? -1 : 1));
            }
            if (max) chiavi = chiavi.slice(0, max);
            const docs = chiavi.map(istantanea);
            return { docs: docs, empty: !docs.length, size: docs.length, forEach: f => docs.forEach(f) };
        }
    };
}
const db = {
    collection: coll => Object.assign(interroga(coll, [], null, 0), { doc: id => doc(coll, id) }),
    async runTransaction(fn) {
        const fare = [];
        const esito = await fn({ get: async r => r.get(), set: (r, p, o) => fare.push(() => r.set(p, o)), update: (r, p) => fare.push(() => r.update(p)) });
        for (const f of fare) await f();
        return esito;
    }
};
/* Gli accessi (email e password), finti: email -> { uid, password, validoDa }.
   Un gettone e' "token-<email>"; con "#<n>" in coda dice anche in che istante
   e' stato emesso, per provare la revoca: revocare le sessioni porta avanti
   `validoDa`, e un gettone emesso prima non passa il controllo della revoca. */
const accessi = new Map();
let istante = 100, uidFinti = 0;
const erroreAuth = codice => Object.assign(new Error(codice), { code: codice });
const accessoDi = uid => { for (const a of accessi.values()) if (a.uid === uid) return a; throw erroreAuth('auth/user-not-found'); };
const admin = {
    initializeApp() { }, credential: { cert: () => ({}) }, apps: [], firestore: () => db,
    auth: () => ({
        verifyIdToken: async (t, controllaRevoca) => {
            const m = /^token-([^#]+)(?:#(\d+))?$/.exec(String(t));
            if (!m) throw new Error('token non valido');
            const a = accessi.get(m[1]);
            if (controllaRevoca && a && m[2] && Number(m[2]) < a.validoDa) throw erroreAuth('auth/id-token-revoked');
            return { email: m[1] };
        },
        getUserByEmail: async e => { const a = accessi.get(e); if (!a) throw erroreAuth('auth/user-not-found'); return { uid: a.uid, email: e }; },
        createUser: async p => {
            if (accessi.has(p.email)) throw erroreAuth('auth/email-already-exists');
            const a = { uid: 'uid-' + (++uidFinti), password: p.password, validoDa: 0, daChi: 'servizio' };
            accessi.set(p.email, a); return { uid: a.uid, email: p.email };
        },
        updateUser: async (uid, p) => { Object.assign(accessoDi(uid), p, { daChi: 'servizio' }); return { uid: uid }; },
        revokeRefreshTokens: async uid => { accessoDi(uid).validoDa = ++istante; },
        generatePasswordResetLink: async e => 'https://progetto.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=codice-' + encodeURIComponent(e)
    })
};
admin.firestore.FieldPath = { documentId: () => '__name__' };
admin.firestore.FieldValue = { serverTimestamp: () => orologio, increment: n => n, arrayUnion: (...a) => a, delete: () => null };

// ---------- posta e Cloudflare finti ----------
let spedite = [];
let mailGuasta = 0;
let gettoniVisti = [];
// il file dei bandi "pubblicato sul sito": null = il sito non risponde
let sitoBandi = null;
let lettureDelSito = 0;
global.fetch = async (url, opz) => {
    if (/\/bandi\/dati\.js/.test(String(url))) {
        lettureDelSito++;
        if (sitoBandi === null) return { ok: false, status: 503, text: async () => '' };
        return { ok: true, status: 200, text: async () => sitoBandi };
    }
    if (/turnstile\/v0\/siteverify/.test(String(url))) {
        const q = new URLSearchParams(opz.body);
        const g = q.get('response');
        gettoniVisti.push(g);
        const buono = q.get('secret') === 'segreto-turnstile' && (g === 'gettone-radar' || g === 'gettone-richiesta');
        // Cloudflare rimanda l'azione del widget che ha preparato il gettone
        return { ok: true, status: 200, json: async () => ({ success: buono, action: g === 'gettone-richiesta' ? 'richiesta-bando' : 'bandi-radar', 'error-codes': buono ? [] : ['invalid-input-response'] }) };
    }
    throw new Error('rete non prevista: ' + url);
};
const veroRequire = Module.prototype.require;
Module.prototype.require = function (nome) {
    if (nome === 'firebase-admin') return admin;
    if (nome === 'nodemailer') return { createTransport: () => ({ sendMail: async m => {
        if (mailGuasta > 0) { mailGuasta--; throw new Error('server di posta non raggiungibile'); }
        spedite.push(m); return {};
    }, close() { } }) };
    if (nome === 'imapflow') return { ImapFlow: function () { } };
    if (nome === 'google-auth-library') return { JWT: function () { }, GoogleAuth: function () { } };
    return veroRequire.apply(this, arguments);
};
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ client_email: 'servizio@esempio.iam.gserviceaccount.com', private_key: 'chiave-finta' });
process.env.SMTP_HOST = 'smtp.esempio.it';
process.env.SMTP_USER = 'utente';
process.env.SMTP_PASS = 'parola';
process.env.SMTP_FROM_EMAIL = 'noreply@esempio.it';
delete process.env.BREVO_API_KEY;
delete process.env.BANDI_DESTINATARI;
delete process.env.TURNSTILE_SECRET;

const RADICE = path.join(__dirname, '..');
const servizio = require(path.join(RADICE, 'api/iscrizione-nuova.js'));
const area = require(path.join(RADICE, 'api/radar-bandi.js'));
const R = require(path.join(RADICE, 'lib/radar-bandi.js'));
const ESTERNI = require(path.join(RADICE, 'lib/radar-esterni.js'));
const RISCONTRI = require(path.join(RADICE, 'lib/radar-riscontri.js'));
const DATI_BANDI = require(path.join(RADICE, 'lib/dati-bandi.js'));
const lavoroProgrammato = require(path.join(RADICE, 'api/radar-riscontri.js'));
const pagina = require(path.join(RADICE, 'api/radar-diario.js'));
const DIARIO = require(path.join(RADICE, 'lib/radar-diario.js'));
const N = require(path.join(RADICE, 'lib/newsletter.js'));
process.env.APP_BASE_URL = 'https://nextgenerationbusiness.it';
// chi smista le richieste: l'unico a cui arrivano le nuove, e che le vede finche' non decide.
// Sul servizio vero e' il titolare dello studio; qui l'amministratore della prova.
const SMISTA = 'staff@revilaw.it';
process.env.RADAR_SMISTA = SMISTA;

let ok = 0, ko = 0;
function esigi(cond, cosa, extra) {
    if (cond) { ok++; console.log('  verde  ' + cosa); }
    else { ko++; console.log('  ROSSO  ' + cosa + (extra ? '   ' + extra : '')); }
}
let ipProgressivo = 0;
async function invoca(funzione, corpo, ip, metodo) {
    let stato = 0, risposta = null;
    const res = { setHeader() { }, status(s) { stato = s; return res; }, json(c) { risposta = c; return res; }, end() { return res; } };
    const errVero = console.error, avvVero = console.warn, logVero = console.log;
    console.error = () => { }; console.warn = () => { }; console.log = () => { };
    try {
        await funzione({ method: metodo || 'POST', headers: { 'x-forwarded-for': ip || ('10.8.' + (ipProgressivo++ % 250) + '.' + (1 + Math.floor(ipProgressivo / 250))) }, body: JSON.stringify(corpo) }, res);
    } finally { console.error = errVero; console.warn = avvVero; console.log = logVero; }
    return { stato: stato, corpo: risposta || {} };
}
const chiama = (corpo, ip) => invoca(servizio, corpo, ip);
const dallArea = (chi, corpo) => invoca(area, Object.assign({ idToken: chi ? 'token-' + chi : '' }, corpo));
const dalSito = (corpo, ip) => invoca(pagina, corpo, ip);
function richiesta(campi) {
    return Object.assign({
        azione: 'bandi-radar',
        ambiti: ['macchinari', 'energia'], importo: '200-500', tempi: '3-6', regione: 'veneto', dimensione: 'piccola',
        ricavi: '2000-10000', polizza: 'si',
        settore: 'Meccanica di precisione', note: 'Vogliamo una nuova linea di tornitura.',
        nome: 'Lucia', cognome: 'Bianchi', azienda: 'Officine Bianchi Srl', ruolo: 'Amministratore',
        email: 'lucia@officine.it', telefono: '333 1234567', contatto: 'email',
        newsletter: false, privacy: true, captcha: '', sito: '', ms: 20000
    }, campi || {});
}
const conta = coll => [...dati.keys()].filter(k => k.startsWith(coll + '/')).length;
const richieste = () => [...dati.keys()].filter(k => k.startsWith('radarBandi/')).map(k => Object.assign({ _id: k.split('/')[1] }, dati.get(k)));
const SARA = 'sara@spaceup.it', COLLEGA = 'collega@revilaw.it', ESTERNO = 'marco@consulenti.example', AIUTO = 'aiuto@revilaw.it', CLIENTE = 'lucia@officine.it';
function azzera() {
    dati.clear(); accessi.clear(); spedite = []; mailGuasta = 0;
    dati.set('utenti/' + SMISTA, { attivo: true, ruolo: 'admin', nome: 'Alessandro Missori' });
    dati.set('utenti/' + SARA, { attivo: true, ruolo: 'staff', nome: 'Sara Ventura', radar: true });
    dati.set('utenti/' + COLLEGA, { attivo: true, ruolo: 'staff', nome: 'Collega Senza Radar' });
    // lavora a nome di Sara: vede quello che vede lei, ma firma con il suo nome
    dati.set('utenti/' + AIUTO, { attivo: true, ruolo: 'collaboratore', collaboratoreDi: SARA, nome: 'Anna Aiuto' });
    dati.set('radarEsterni/' + ESTERNO, { email: ESTERNO, nome: 'Marco Verdi', societa: 'Space Up S.r.l.', attivo: true, creato: 1 });
}
// una richiesta arrivata dal sito; `come`: 'da-smistare' (cosi' com'e'), 'condivisa', 'riservata'
async function arriva(come, campi) {
    const prima = richieste().map(x => x._id);
    const r = await chiama(richiesta(campi));
    if (!r.corpo.ok) throw new Error('la richiesta non e\' arrivata: ' + JSON.stringify(r.corpo));
    const id = richieste().map(x => x._id).filter(x => prima.indexOf(x) < 0)[0];
    if (come === 'condivisa' || come === 'riservata') await dallArea(SMISTA, { azione: 'riserva', id: id, riservata: come === 'riservata' });
    spedite = [];
    avanza(1000);
    return id;
}
const diario = id => dati.get('radarDiari/' + id);
const scrive = (chi, id, testo, eco) => dallArea(chi, Object.assign({ azione: 'diario-scrivi', id: id, testo: testo }, eco ? { eco: eco } : {}));
const apre = (chi, id) => dallArea(chi, { azione: 'diario', id: id });
// il collegamento personale, com'e' scritto in una mail: { r, t, url }
function collegamentoIn(mail) {
    const m = /https:\/\/nextgenerationbusiness\.it\/bandi\/radar\/diario\/\?r=([A-Za-z0-9-]+)&(?:amp;)?t=([A-Za-z0-9_-]+)/.exec(String((mail && mail.text) || ''));
    return m ? { url: m[0], r: m[1], t: m[2] } : { url: '', r: '', t: '' };
}
const aChi = m => String(m.to || '').toLowerCase();
const MIN = 60 * 1000;

const prove = [];
function prova(titolo, fn) { prove.push({ titolo: titolo, fn: fn }); }

prova('Il primo messaggio apre il diario e avvisa il cliente, senza portargli il testo', async () => {
    azzera();
    const id = await arriva('da-smistare');
    let r = await apre(SMISTA, id);
    esigi(r.stato === 200 && r.corpo.diario.aperto === false && r.corpo.diario.messaggi.length === 0 && !diario(id), 'prima di scrivere il diario non c\'e\': si apre vuoto, e in archivio non nasce niente');
    r = await scrive(SMISTA, id, 'Buongiorno Lucia,\nabbiamo visto la vostra richiesta: il <b>bando macchinari</b> apre a gennaio.\n\nCi sentiamo?');
    const d = diario(id) || {};
    const m = (d.messaggi || [])[0] || {};
    esigi(r.stato === 200 && r.corpo.ok === true && r.corpo.avviso === 'fatto', 'risposta: ok, e l\'avviso al cliente e\' partito', JSON.stringify(r.corpo).slice(0, 200));
    esigi(d.messaggi.length === 1 && m.da === 'studio' && m.autore === SMISTA && m.nome === 'Alessandro Missori' && /\nabbiamo visto/.test(m.testo) && /<b>bando macchinari<\/b>/.test(m.testo) && /\n\nCi sentiamo\?$/.test(m.testo),
        'il messaggio e\' in archivio (radarDiari, stesso identificativo della richiesta) con chi l\'ha scritto, il suo nome e gli a capo', JSON.stringify(m));
    esigi(d.richiesta === id && d.apertoDa === SMISTA && d.giro === 1 && d.aperto > 0, 'il diario sa di quale richiesta e\', chi l\'ha aperto e a che giro e\' il collegamento');
    const sint = (dati.get('radarBandi/' + id) || {}).diario || {};
    esigi(sint.messaggi === 1 && sint.ultimoDa === 'studio' && sint.ultimo === m.quando && sint.ultimoCliente === 0, 'sulla richiesta resta la sintesi: un messaggio, l\'ultimo e\' dello studio', JSON.stringify(sint));
    esigi(r.corpo.diario.aperto === true && r.corpo.diario.messaggi.length === 1 && r.corpo.richiesta.diario.messaggi === 1 && r.corpo.richiesta.diario.daLeggere === false,
        'all\'area torna il diario aggiornato, e la richiesta con la sua sintesi');
    const mail = spedite[0] || {};
    esigi(spedite.length === 1 && aChi(mail) === CLIENTE && !mail.cc && !mail.bcc, 'parte UNA mail, a chi ha mandato la richiesta', spedite.map(aChi).join(' | '));
    esigi(mail.subject === 'Radar Bandi: hai una nuova comunicazione - Next Generation Business' && /Hai una nuova comunicazione/.test(mail.html) && /Buongiorno Lucia/.test(mail.text),
        'lo avvisa che c\'e\' una nuova comunicazione, salutandolo per nome', mail.subject);
    esigi(!/bando macchinari|Ci sentiamo|abbiamo visto/.test(mail.html + mail.text + mail.subject), 'il TESTO del messaggio nella mail NON c\'e\': si legge solo dalla pagina');
    esigi(!/Officine|333 1234567|tornitura|Meccanica/.test(mail.html + mail.text), 'e nemmeno i testi liberi della richiesta: solo la data e gli ambiti scelti dall\'elenco');
    esigi(/09\/12\/2026/.test(mail.text) && /Macchinari, impianti e attrezzature e altro/.test(mail.text) && /Te l'ha scritta Alessandro Missori\./.test(mail.text), 'dice di quale richiesta si parla e chi ha scritto');
    const c = collegamentoIn(mail);
    esigi(c.r === id && c.t.length === 40 && mail.html.includes('href="' + c.url.replace('&', '&amp;') + '"') && N.firmaRadarDiarioValida(id, 1, c.t),
        'con il collegamento personale alla pagina del diario: richiesta e firma', c.url);
    esigi(/senza nome utente e senza password/.test(mail.text) && /Non inoltrare questa mail/.test(mail.text) && /le risposte a questa mail non finiscono nel diario/.test(mail.text),
        'spiega che si entra senza nome utente e password, di non inoltrarla e di rispondere dalla pagina');
    esigi(mail.replyTo === SMISTA && /^<!doctype html>/.test(mail.html), 'chi risponde alla mail scrive comunque a chi smista le richieste', String(mail.replyTo));
    esigi(d.avvisoCliente > 0 && d.clienteDaAvvisare === false && d.daRitentare === false, 'sul diario resta scritto che l\'avviso e\' partito');
});

prova('Il collegamento apre il diario senza nome utente e password: conta solo la firma', async () => {
    azzera();
    const id = await arriva('da-smistare');
    await scrive(SMISTA, id, 'Il bando macchinari apre a gennaio.');
    const c = collegamentoIn(spedite[0]);
    avanza(5 * MIN);
    let r = await dalSito({ azione: 'leggi', r: c.r, t: c.t });
    const dd = r.corpo.diario || {};
    esigi(r.stato === 200 && r.corpo.ok === true && dd.messaggi.length === 1 && dd.messaggi[0].testo === 'Il bando macchinari apre a gennaio.' && dd.messaggi[0].da === 'studio' && dd.messaggi[0].nome === 'Alessandro Missori',
        'con il collegamento della mail si leggono i messaggi, con il nome di chi ha scritto', JSON.stringify(r.corpo).slice(0, 300));
    esigi(dd.richiesta.azienda === 'Officine Bianchi Srl' && dd.richiesta.nome === 'Lucia' && dd.richiesta.ambiti.join('|') === 'Macchinari, impianti e attrezzature|Energia, fotovoltaico ed efficienza' && dd.richiesta.quando > 0 && dd.massimo === DIARIO.MAX_TESTO,
        'e della richiesta quel tanto che serve a riconoscerla');
    esigi(!/revilaw\.it|staff@|autore|333 1234567|lucia@officine|giro|letture|eco/.test(JSON.stringify(r.corpo)), 'alla pagina non arrivano indirizzi, recapiti ne\' i dati di servizio del diario', JSON.stringify(r.corpo));
    esigi(diario(id).lettoCliente === Date.now(), 'resta scritto quando il cliente ha aperto la pagina');
    r = await apre(SMISTA, id);
    esigi(r.corpo.diario.lettoCliente === diario(id).lettoCliente && r.corpo.diario.avvisoCliente > 0, 'e chi segue la richiesta lo vede: "letto dal cliente il..."');
    esigi(!/"t"|collegamento":"|\?r=/.test(JSON.stringify(r.corpo)) && !JSON.stringify(r.corpo).includes(c.t), 'il collegamento personale invece all\'area NON torna: e\' del cliente');

    // le porte chiuse: tutte la stessa risposta
    const idAltra = await arriva('da-smistare', { email: 'altra@impresa.it', azienda: 'Altra Impresa Spa' });
    await scrive(SMISTA, idAltra, 'Messaggio per un\'altra impresa.');
    const cAltra = collegamentoIn(spedite[0]);
    const idMuta = await arriva('da-smistare', { email: 'muta@impresa.it', azienda: 'Muta Srl' });
    const casi = [
        ['firma sbagliata', { r: id, t: c.t.slice(0, -1) + (c.t.slice(-1) === 'A' ? 'B' : 'A') }],
        ['firma di un\'altra richiesta', { r: id, t: cAltra.t }],
        ['firma troppo corta', { r: id, t: 'abc' }],
        ['senza firma', { r: id }],
        ['richiesta che non esiste', { r: '2026-01-01T00-00-00-000Z-deadbeef', t: c.t }],
        ['identificativo non valido', { r: '../utenti', t: c.t }],
        ['richiesta senza diario', { r: idMuta, t: N.firmaRadarDiario(idMuta, 1) }]
    ];
    const risposte = [];
    for (const [nome, corpo] of casi) {
        const l = await dalSito(Object.assign({ azione: 'leggi' }, corpo));
        const s = await dalSito(Object.assign({ azione: 'scrivi', testo: 'provo a entrare' }, corpo));
        risposte.push(JSON.stringify([l.stato, l.corpo, s.stato, s.corpo]));
        esigi(l.stato === 403 && l.corpo.motivo === 'collegamento' && !l.corpo.diario && s.stato === 403, nome + ': non si legge e non si scrive');
    }
    esigi(new Set(risposte).size === 1, 'e la risposta e\' identica in tutti i casi: non lascia capire che cosa non va');
    esigi(diario(id).messaggi.length === 1 && diario(idAltra).messaggi.length === 1 && !diario(idMuta), 'nei diari non e\' entrato niente');
    esigi((await dalSito({ azione: 'leggi', r: cAltra.r, t: cAltra.t })).corpo.diario.richiesta.azienda === 'Altra Impresa Spa', 'ogni collegamento apre il suo diario, e solo quello');
});

prova('La risposta del cliente si scrive nel diario e avvisa chi lo segue', async () => {
    azzera();
    const id = await arriva('da-smistare');
    await scrive(SMISTA, id, 'Il bando macchinari apre a gennaio.');
    const c = collegamentoIn(spedite[0]);
    spedite = [];
    avanza(30 * MIN);
    await dalSito({ azione: 'leggi', r: c.r, t: c.t });
    avanza(2 * MIN);
    const r = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Grazie!\nSiamo interessati: <script>alert(1)</script> quando possiamo sentirci?' });
    const d = diario(id);
    const m = d.messaggi[1] || {};
    esigi(r.stato === 200 && r.corpo.ok === true && r.corpo.diario.messaggi.length === 2 && r.corpo.diario.messaggi[1].da === 'cliente', 'risposta: ok, con il diario aggiornato', JSON.stringify(r.corpo).slice(0, 200));
    esigi(d.messaggi.length === 2 && m.da === 'cliente' && m.autore === '' && m.nome === 'Lucia Bianchi' && /^Grazie!\nSiamo interessati: <script>/.test(m.testo), 'la risposta e\' in archivio, a nome di chi ha mandato la richiesta, cosi\' com\'e\' scritta', JSON.stringify(m));
    const sint = dati.get('radarBandi/' + id).diario;
    esigi(sint.messaggi === 2 && sint.ultimoDa === 'cliente' && sint.ultimoCliente === m.quando, 'la sintesi sulla richiesta dice che l\'ultimo messaggio e\' del cliente');
    const mail = spedite[0] || {};
    esigi(spedite.length === 1 && aChi(mail) === SMISTA && mail.replyTo === CLIENTE, 'parte UNA mail, a chi ha scritto nel diario, con "Rispondi" verso il cliente', spedite.map(aChi).join(' | '));
    esigi(mail.subject === 'Radar Bandi - Officine Bianchi Srl: risposta nel diario' && /Lucia Bianchi \(Officine Bianchi Srl\) ha risposto/.test(mail.text), 'dice chi ha risposto', mail.subject);
    esigi(/Siamo interessati/.test(mail.text) && /Grazie!<br>Siamo interessati: &lt;script&gt;alert\(1\)&lt;\/script&gt;/.test(mail.html) && !/<script>/.test(mail.html), 'porta il testo della risposta, con l\'HTML neutralizzato e gli a capo');
    esigi(/area-riservata/.test(mail.html) && /scrivi nel diario/.test(mail.text) && /fuori dal diario/.test(mail.text) && !mail.html.includes(c.t) && !/diario\/\?r=/.test(mail.html + mail.text),
        'rimanda all\'area riservata per rispondere, e NON contiene il collegamento del cliente');
    esigi(!spedite.some(x => aChi(x) === CLIENTE), 'al cliente, per la sua stessa risposta, non parte niente');

    // l'elenco dell'area: una risposta da leggere, finche' non si apre il diario
    let e = await dallArea(SMISTA, { azione: 'elenco' });
    let riga = e.corpo.richieste.find(x => x.id === id) || {};
    esigi(riga.diario.messaggi === 2 && riga.diario.ultimoDa === 'cliente' && riga.diario.daLeggere === true && !('letture' in riga.diario), 'nell\'elenco la richiesta ha una risposta da leggere (e niente altro del diario)', JSON.stringify(riga.diario));
    avanza(MIN);
    const a = await apre(SMISTA, id);
    esigi(a.corpo.diario.messaggi.length === 2 && a.corpo.diario.messaggi[1].nome === 'Lucia Bianchi' && a.corpo.richiesta.diario.daLeggere === false, 'aprendo il diario si leggono i messaggi, e la risposta non e\' piu\' da leggere');
    e = await dallArea(SMISTA, { azione: 'elenco' });
    riga = e.corpo.richieste.find(x => x.id === id) || {};
    esigi(riga.diario.daLeggere === false, 'nemmeno nell\'elenco');
    const scritture = JSON.stringify(dati.get('radarDiari/' + id));
    await apre(SMISTA, id);
    esigi(JSON.stringify(dati.get('radarDiari/' + id)) === scritture, 'riaprire un diario gia\' letto non riscrive niente');
});

prova('Gli avvisi non si ripetono a raffica', async () => {
    azzera();
    const id = await arriva('da-smistare');
    let r = await scrive(SMISTA, id, 'Primo messaggio.');
    const c = collegamentoIn(spedite[0]);
    avanza(3 * MIN);
    r = await scrive(SMISTA, id, 'Secondo, tre minuti dopo.');
    esigi(r.corpo.avviso === 'gia-avvisato' && spedite.length === 1 && diario(id).messaggi.length === 2, 'un secondo messaggio a tre minuti dal primo, che il cliente non ha ancora letto: si salva, ma non parte un\'altra mail', r.corpo.avviso + ' ' + spedite.length);
    avanza(8 * MIN);
    r = await scrive(SMISTA, id, 'Terzo, undici minuti dopo il primo.');
    esigi(r.corpo.avviso === 'fatto' && spedite.length === 2, 'passati dieci minuti dall\'ultimo avviso, la mail riparte');
    avanza(MIN);
    await dalSito({ azione: 'leggi', r: c.r, t: c.t });
    avanza(MIN);
    r = await scrive(SMISTA, id, 'Quarto: il cliente intanto ha letto.');
    esigi(r.corpo.avviso === 'fatto' && spedite.length === 3, 'e riparte subito se nel frattempo il cliente ha aperto il diario');

    // dall'altra parte: le risposte del cliente
    spedite = [];
    avanza(MIN);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Prima risposta.' });
    avanza(2 * MIN);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Dimenticavo una cosa.' });
    esigi(spedite.length === 1 && diario(id).messaggi.length === 6, 'due risposte a due minuti l\'una dall\'altra, e nessuno ha ancora aperto il diario: un avviso solo', String(spedite.length));
    avanza(MIN);
    await apre(SMISTA, id);
    avanza(MIN);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Terza risposta, dopo che avete letto.' });
    esigi(spedite.length === 2 && /Terza risposta/.test(spedite[1].text) && /Dimenticavo una cosa/.test(spedite[1].text) && /Prima risposta/.test(spedite[1].text),
        'dopo che lo studio ha letto, una nuova risposta avvisa di nuovo, con tutte le risposte rimaste senza replica');
    avanza(MIN);
    await scrive(SMISTA, id, 'Replica dello studio.');
    avanza(20 * MIN);
    spedite = [];
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Quarta risposta.' });
    esigi(spedite.length === 1 && /Quarta risposta/.test(spedite[0].text) && !/Terza risposta|Prima risposta/.test(spedite[0].text), 'dopo una replica dello studio, nell\'avviso ci sono solo le risposte nuove');
});

prova('Il diario segue le regole della richiesta: chi non la vede non lo legge e non ci scrive', async () => {
    azzera();
    const id = await arriva('da-smistare');
    await scrive(SMISTA, id, 'Scrive chi smista, prima di decidere.');
    const c = collegamentoIn(spedite[0]);
    for (const chi of [SARA, ESTERNO, AIUTO]) {
        const l = await apre(chi, id), s = await scrive(chi, id, 'Provo a scrivere.'), a = await dallArea(chi, { azione: 'diario-avvisa', id: id }), g = await dallArea(chi, { azione: 'diario-collegamento', id: id });
        esigi(l.stato === 404 && s.stato === 404 && a.stato === 404 && (g.stato === 404 || g.stato === 403) && !l.corpo.diario, chi + ': una richiesta ancora da smistare non la vede, e il suo diario per lui non esiste', [l.stato, s.stato, a.stato, g.stato].join(' '));
    }
    let r = await apre(COLLEGA, id);
    esigi(r.stato === 403 && (await scrive(COLLEGA, id, 'x')).stato === 403, 'chi non e\' abilitato al Radar Bandi resta fuori');
    r = await apre('', id);
    esigi(r.stato === 401, 'e senza accesso non si entra');
    esigi(diario(id).messaggi.length === 1, 'nel diario non e\' entrato niente');

    // condivisa: scrivono anche l'utente abilitata, chi lavora a suo nome e il collaboratore esterno
    await dallArea(SMISTA, { azione: 'riserva', id: id, riservata: false });
    spedite = [];
    avanza(15 * MIN);
    r = await scrive(SARA, id, 'Sono Sara: seguo io la pratica.');
    avanza(15 * MIN);
    const r2 = await scrive(ESTERNO, id, 'Sono Marco, vi mando la scheda del bando.');
    avanza(15 * MIN);
    const r3 = await scrive(AIUTO, id, 'Sono Anna, vi chiamo domani.');
    const mm = diario(id).messaggi;
    esigi(r.stato === 200 && r2.stato === 200 && r3.stato === 200 && mm.length === 4, 'condivisa la richiesta, nel diario scrive chi ha accesso alla sezione', [r.stato, r2.stato, r3.stato].join(' '));
    esigi(mm[1].autore === SARA && mm[1].nome === 'Sara Ventura' && mm[2].autore === ESTERNO && mm[2].nome === 'Marco Verdi', 'ogni messaggio e\' firmato da chi l\'ha scritto: l\'utente abilitata, il collaboratore esterno');
    esigi(mm[3].autore === AIUTO && mm[3].nome === 'Anna Aiuto', 'chi lavora a nome di un altro firma con il SUO nome', JSON.stringify(mm[3]));
    esigi(spedite.length === 3 && spedite.every(x => aChi(x) === CLIENTE) && !/Space Up/i.test(spedite.map(x => x.html + x.text + x.subject).join(' ')),
        'al cliente arrivano gli avvisi, e nelle mail non compare la societa\' del collaboratore esterno');
    const visto = (await dalSito({ azione: 'leggi', r: c.r, t: c.t })).corpo;
    esigi(visto.diario.messaggi.map(x => x.nome).join('|') === 'Alessandro Missori|Sara Ventura|Marco Verdi|Anna Aiuto' && !/Space Up|spaceup|consulenti\.example/i.test(JSON.stringify(visto)),
        'sulla pagina il cliente legge i nomi delle persone, non le societa\' ne\' gli indirizzi', JSON.stringify(visto).slice(0, 200));
    r = await apre(ESTERNO, id);
    esigi(r.stato === 200 && r.corpo.diario.messaggi.length === 4, 'e il collaboratore esterno legge tutto il diario');

    // la risposta del cliente: a ciascuno di quelli che hanno scritto, con una mail sua
    spedite = [];
    avanza(MIN);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Grazie a tutti.' });
    esigi(spedite.length === 4 && spedite.map(aChi).sort().join('|') === [AIUTO, ESTERNO, SARA, SMISTA].sort().join('|') && spedite.every(x => !x.cc && !x.bcc && !/,/.test(String(x.to))),
        'la risposta del cliente avvisa tutti quelli che hanno scritto, ciascuno con una mail sua (gli indirizzi non girano)', spedite.map(aChi).join(' | '));
    let e = await dallArea(SARA, { azione: 'elenco' });
    esigi((e.corpo.richieste.find(x => x.id === id) || {}).diario.daLeggere === true, 'per Sara c\'e\' una risposta da leggere');
    await apre(SARA, id);
    e = await dallArea(SARA, { azione: 'elenco' });
    const perSmista = (await dallArea(SMISTA, { azione: 'elenco' })).corpo.richieste.find(x => x.id === id) || {};
    esigi((e.corpo.richieste.find(x => x.id === id) || {}).diario.daLeggere === false && perSmista.diario.daLeggere === true, 'la legge lei: per lei non lo e\' piu\', per chi smista si\' (ognuno ha la sua lettura)');

    // chi non ha piu' accesso non riceve piu' gli avvisi
    dati.get('radarEsterni/' + ESTERNO).attivo = false;
    dati.get('utenti/' + SARA).radar = false;
    spedite = [];
    avanza(20 * MIN);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Seconda risposta.' });
    esigi(spedite.length === 1 && aChi(spedite[0]) === SMISTA, 'sospeso l\'esterno e tolta l\'abilitazione a Sara (e con lei a chi lavora a suo nome), l\'avviso va solo a chi vede ancora la sezione', spedite.map(aChi).join(' | '));
    dati.get('radarEsterni/' + ESTERNO).attivo = true;
    dati.get('utenti/' + SARA).radar = true;

    // riservata: torna visibile solo a chi smista, diario compreso
    await dallArea(SMISTA, { azione: 'riserva', id: id, riservata: true });
    r = await apre(SARA, id);
    esigi(r.stato === 404 && (await scrive(ESTERNO, id, 'ci sono ancora?')).stato === 404, 'riservata la richiesta, il diario sparisce per gli altri: anche per chi ci aveva scritto');
    spedite = [];
    avanza(20 * MIN);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Terza risposta.' });
    esigi(spedite.length === 1 && aChi(spedite[0]) === SMISTA, 'e la risposta del cliente arriva solo a chi l\'ha riservata', spedite.map(aChi).join(' | '));
    esigi((await dalSito({ azione: 'leggi', r: c.r, t: c.t })).stato === 200, 'per il cliente non cambia niente: il suo collegamento apre sempre il diario');
});

prova('Se chi ha scritto non c\'e\' piu\', la risposta arriva a chi smista', async () => {
    azzera();
    const id = await arriva('condivisa');
    await scrive(SARA, id, 'Scrive solo Sara.');
    const c = collegamentoIn(spedite[0]);
    dati.delete('utenti/' + SARA);
    spedite = [];
    avanza(MIN);
    const r = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'C\'e\' qualcuno?' });
    esigi(r.stato === 200 && spedite.length === 1 && aChi(spedite[0]) === SMISTA, 'nessuno di quelli che hanno scritto ha piu\' accesso: l\'avviso va a chi smista le richieste', spedite.map(aChi).join(' | '));
});

prova('Lo stesso messaggio spedito due volte si scrive una volta sola', async () => {
    azzera();
    const id = await arriva('da-smistare');
    let r = await scrive(SMISTA, id, 'Messaggio con contrassegno.', 'eco-studio-0001');
    const c = collegamentoIn(spedite[0]);
    const r2 = await scrive(SMISTA, id, 'Messaggio con contrassegno.', 'eco-studio-0001');
    esigi(r.corpo.avviso === 'fatto' && r2.stato === 200 && r2.corpo.avviso === 'doppione' && diario(id).messaggi.length === 1 && spedite.length === 1 && r2.corpo.diario.messaggi.length === 1,
        'dallo studio: la seconda spedizione (la pagina che riprova) non scrive e non avvisa di nuovo', r2.corpo.avviso + ' ' + diario(id).messaggi.length);
    r = await scrive(SMISTA, id, 'Messaggio con contrassegno.', 'eco-studio-0002');
    esigi(diario(id).messaggi.length === 2, 'lo stesso testo con un altro contrassegno e\' un altro messaggio');
    spedite = [];
    avanza(MIN);
    r = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Risposta.', eco: 'eco-cliente-0001' });
    const r3 = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Risposta.', eco: 'eco-cliente-0001' });
    esigi(r.stato === 200 && r3.stato === 200 && r3.corpo.diario.messaggi.length === 3 && diario(id).messaggi.length === 3 && spedite.length === 1, 'dal cliente: lo stesso', diario(id).messaggi.length + ' ' + spedite.length);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Senza contrassegno.' });
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Senza contrassegno.' });
    esigi(diario(id).messaggi.length === 5, 'senza contrassegno ogni spedizione vale (un contrassegno malformato non conta)');
});

prova('I testi: vuoti e troppo lunghi no; i tetti del diario', async () => {
    azzera();
    const id = await arriva('da-smistare');
    let r = await scrive(SMISTA, id, '   \n  ');
    esigi(r.stato === 400 && r.corpo.campo === 'testo' && !diario(id), 'un messaggio vuoto non si scrive (e non apre il diario)');
    r = await scrive(SMISTA, id, 'x'.repeat(DIARIO.MAX_TESTO + 1));
    esigi(r.stato === 400 && r.corpo.campo === 'testo' && !diario(id) && spedite.length === 0, 'ne\' uno piu\' lungo di ' + DIARIO.MAX_TESTO + ' caratteri');
    r = await scrive(SMISTA, 'abc', 'x');
    esigi(r.stato === 400, 'ne\' su un identificativo non valido');
    r = await scrive(SMISTA, '2026-01-01T00-00-00-000Z-deadbeef', 'x');
    esigi(r.stato === 404, 'ne\' su una richiesta che non c\'e\'');
    r = await dallArea(SMISTA, { azione: 'diario-avvisa', id: id });
    esigi(r.stato === 400 && spedite.length === 0, '"Rimanda l\'avviso" su un diario mai aperto: niente da rimandare');
    r = await scrive(SMISTA, id, 'x'.repeat(DIARIO.MAX_TESTO));
    esigi(r.stato === 200 && diario(id).messaggi[0].testo.length === DIARIO.MAX_TESTO, 'giusto ' + DIARIO.MAX_TESTO + ' caratteri: passa');
    const c = collegamentoIn(spedite[0]);
    r = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: '' });
    const r2 = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'y'.repeat(DIARIO.MAX_TESTO + 1) });
    esigi(r.stato === 400 && r2.stato === 400 && diario(id).messaggi.length === 1, 'lo stesso per le risposte del cliente');

    // trenta risposte al giorno
    for (let i = 0; i < DIARIO.MAX_RISPOSTE_AL_GIORNO; i++) await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Risposta numero ' + (i + 1) });
    r = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Una di troppo.' });
    esigi(r.stato === 429 && diario(id).messaggi.length === 1 + DIARIO.MAX_RISPOSTE_AL_GIORNO, 'dal cliente al massimo ' + DIARIO.MAX_RISPOSTE_AL_GIORNO + ' risposte al giorno', r.stato + ' ' + diario(id).messaggi.length);
    avanza(24 * 60 * MIN);
    r = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Il giorno dopo.' });
    esigi(r.stato === 200, 'il giorno dopo si riparte');

    // il tetto dei messaggi
    const d = diario(id);
    while (d.messaggi.length < DIARIO.MAX_MESSAGGI) d.messaggi.push({ id: 'riempitivo' + d.messaggi.length, quando: Date.now(), da: 'studio', autore: SMISTA, nome: 'Alessandro Missori', testo: 'riempitivo', eco: '' });
    spedite = [];
    r = await scrive(SMISTA, id, 'Non ci sta piu\'.');
    const r3 = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Nemmeno questo.' });
    esigi(r.stato === 409 && r.corpo.pieno === true && r3.stato === 409 && diario(id).messaggi.length === DIARIO.MAX_MESSAGGI && spedite.length === 0, 'a ' + DIARIO.MAX_MESSAGGI + ' messaggi il diario e\' pieno, per tutti e due', r.stato + ' ' + r3.stato);
    esigi((await apre(SMISTA, id)).corpo.diario.pieno === true && (await dalSito({ azione: 'leggi', r: c.r, t: c.t })).corpo.diario.pieno === true, 'e lo dice a chi lo apre');
});

prova('Con la posta giu\' il messaggio e\' salvo, e l\'avviso si rimanda', async () => {
    azzera();
    const id = await arriva('da-smistare');
    mailGuasta = 1;
    let r = await scrive(SMISTA, id, 'La posta e\' giu\', ma il messaggio resta.');
    let d = diario(id);
    esigi(r.stato === 200 && r.corpo.ok === true && r.corpo.avviso === 'non-partito' && d.messaggi.length === 1 && spedite.length === 0, 'il messaggio e\' in archivio, e la risposta dice che l\'avviso non e\' partito', JSON.stringify(r.corpo).slice(0, 160));
    esigi(d.clienteDaAvvisare === true && d.daRitentare === true && d.avvisoCliente === 0 && r.corpo.diario.clienteDaAvvisare === true, 'resta segnato che l\'avviso manca: lo vede chi apre il diario');
    r = await dallArea(SARA, { azione: 'diario-avvisa', id: id });
    esigi(r.stato === 404, '"Rimanda l\'avviso" da chi non vede la richiesta: non trovata');
    r = await dallArea(SMISTA, { azione: 'diario-avvisa', id: id });
    d = diario(id);
    esigi(r.stato === 200 && r.corpo.avviso === 'fatto' && spedite.length === 1 && aChi(spedite[0]) === CLIENTE && d.clienteDaAvvisare === false && d.daRitentare === false && d.avvisoCliente > 0 && r.corpo.diario.clienteDaAvvisare === false,
        '"Rimanda l\'avviso": la mail parte, e il segno si toglie', JSON.stringify(r.corpo).slice(0, 160));
    r = await dallArea(SMISTA, { azione: 'diario-avvisa', id: id });
    esigi(r.stato === 429 && spedite.length === 1, 'subito dopo non si rimanda: prima passano due minuti');
    avanza(DIARIO.PAUSA_A_MANO_MS + 1000);
    r = await dallArea(SMISTA, { azione: 'diario-avvisa', id: id });
    esigi(r.stato === 200 && spedite.length === 2 && collegamentoIn(spedite[1]).t === collegamentoIn(spedite[0]).t, 'poi si\', con lo stesso collegamento');
    mailGuasta = 1;
    avanza(DIARIO.PAUSA_A_MANO_MS + 1000);
    r = await dallArea(SMISTA, { azione: 'diario-avvisa', id: id });
    esigi(r.stato === 502 && r.corpo.ok === false && diario(id).clienteDaAvvisare === true, 'se la posta e\' giu\' anche stavolta lo dice, e il segno torna');

    // il lavoro programmato del mattino riprova da se'
    process.env.CRON_SECRET = 'segreto-cron';
    const giro = async () => {
        let stato = 0, corpo = null;
        const res = { setHeader() { }, status(s) { stato = s; return res; }, json(c) { corpo = c; return res; }, end() { return res; } };
        const veri = [console.error, console.warn, console.log];
        console.error = console.warn = console.log = () => { };
        try { await lavoroProgrammato({ method: 'GET', headers: { authorization: 'Bearer segreto-cron' } }, res); }
        finally { [console.error, console.warn, console.log] = veri; }
        return { stato: stato, corpo: corpo || {} };
    };
    sitoBandi = null;       // il sito dei bandi non risponde: il confronto salta, gli avvisi del diario no
    spedite = [];
    let g = await giro();
    d = diario(id);
    esigi(g.stato === 200 && g.corpo.diario && g.corpo.diario.diari === 1 && g.corpo.diario.alCliente === 1 && spedite.length === 1 && aChi(spedite[0]) === CLIENTE && d.clienteDaAvvisare === false && d.daRitentare === false,
        'il lavoro programmato rimanda l\'avviso rimasto indietro (anche se il confronto con i bandi quel giro non riesce)', JSON.stringify(g.corpo));
    g = await giro();
    esigi(g.corpo.diario.diari === 0 && spedite.length === 1, 'una volta sola: al giro dopo non c\'e\' piu\' niente da rimandare');

    // la risposta del cliente con la posta giu'
    const c = collegamentoIn(spedite[0]);
    spedite = [];
    mailGuasta = 5;
    avanza(MIN);
    r = await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Risposta mentre la posta e\' giu\'.' });
    d = diario(id);
    esigi(r.stato === 200 && r.corpo.ok === true && d.messaggi.length === 2 && d.studioDaAvvisare === true && d.daRitentare === true && spedite.length === 0, 'la risposta del cliente e\' salva, a lui si dice "ok", e resta segnato che lo studio non e\' stato avvisato');
    mailGuasta = 0;
    g = await giro();
    d = diario(id);
    esigi(g.corpo.diario.alloStudio === 1 && spedite.length === 1 && aChi(spedite[0]) === SMISTA && /Risposta mentre la posta/.test(spedite[0].text) && d.studioDaAvvisare === false && d.daRitentare === false,
        'e il lavoro programmato avvisa lo studio appena la posta torna', JSON.stringify(g.corpo.diario));

    // la posta che non torna: dopo un po' si smette di riprovare, ma il segno resta
    avanza(20 * MIN);
    mailGuasta = 1000;
    await scrive(SMISTA, id, 'Altro messaggio, posta giu\' per giorni.');
    let giri = 0;
    while (diario(id).daRitentare === true && giri < 40) { await giro(); giri++; }
    d = diario(id);
    esigi(giri === DIARIO.MAX_TENTATIVI && d.daRitentare === false && d.clienteDaAvvisare === true, 'dopo ' + DIARIO.MAX_TENTATIVI + ' tentativi a vuoto il lavoro programmato smette, e l\'avviso resta segnato come mancante', giri + ' ' + JSON.stringify([d.daRitentare, d.clienteDaAvvisare, d.tentativi]));
    mailGuasta = 0;
    spedite = [];
    avanza(MIN);
    r = await scrive(SMISTA, id, 'La posta e\' tornata.');
    d = diario(id);
    esigi(r.corpo.avviso === 'fatto' && spedite.length === 1 && d.clienteDaAvvisare === false && d.tentativi === 0, 'al messaggio successivo l\'avviso riparte, e il conto si azzera');

    // un diario rimasto senza richiesta
    dati.set('radarDiari/2026-01-01T00-00-00-000Z-0rfan000', { richiesta: '2026-01-01T00-00-00-000Z-0rfan000', giro: 1, messaggi: [{ id: 'm1', quando: 1, da: 'studio', autore: SMISTA, nome: '', testo: 'orfano', eco: '' }], daRitentare: true, clienteDaAvvisare: true });
    g = await giro();
    esigi(g.corpo.diario.orfani === 1 && !dati.has('radarDiari/2026-01-01T00-00-00-000Z-0rfan000'), 'un diario rimasto senza la sua richiesta viene cancellato');
    delete process.env.CRON_SECRET;
});

prova('Il collegamento si rigenera (solo l\'amministratore) e si puo\' chiedere di nuovo', async () => {
    azzera();
    const id = await arriva('condivisa');
    await scrive(SARA, id, 'Primo messaggio.');
    const vecchio = collegamentoIn(spedite[0]);
    let r = await dallArea(SARA, { azione: 'diario-collegamento', id: id });
    esigi(r.stato === 403 && diario(id).giro === 1, 'un utente abilitato non rigenera il collegamento');
    r = await dallArea(ESTERNO, { azione: 'diario-collegamento', id: id });
    esigi(r.stato === 403 && diario(id).giro === 1, 'ne\' un collaboratore esterno');
    spedite = [];
    avanza(MIN);
    r = await dallArea(SMISTA, { azione: 'diario-collegamento', id: id });
    esigi(r.stato === 200 && diario(id).giro === 2 && diario(id).giroDa === SMISTA && r.corpo.diario.collegamentoRigenerato === true && r.corpo.diario.messaggi.length === 1 && spedite.length === 0,
        'l\'amministratore si\': il giro avanza, i messaggi restano, e NON parte nessuna mail', JSON.stringify(r.corpo).slice(0, 200));
    r = await dalSito({ azione: 'leggi', r: vecchio.r, t: vecchio.t });
    esigi(r.stato === 403 && r.corpo.motivo === 'collegamento' && (await dalSito({ azione: 'scrivi', r: vecchio.r, t: vecchio.t, testo: 'con il vecchio' })).stato === 403 && diario(id).messaggi.length === 1,
        'il collegamento spedito prima non apre piu\' niente');
    r = await dallArea(SMISTA, { azione: 'diario-collegamento', id: (await arriva('da-smistare', { email: 'nuova@impresa.it' })) });
    esigi(r.stato === 400, 'su un diario mai aperto non c\'e\' niente da rigenerare');

    // "mandami di nuovo il collegamento", dalla pagina
    spedite = [];
    r = await dalSito({ azione: 'collegamento', r: id });
    const nuovo = collegamentoIn(spedite[0]);
    esigi(r.stato === 200 && JSON.stringify(r.corpo) === '{"ok":true}' && spedite.length === 1 && aChi(spedite[0]) === CLIENTE && spedite[0].subject === 'Radar Bandi: il collegamento al tuo diario - Next Generation Business',
        'chiesto dalla pagina, il collegamento parte all\'indirizzo scritto sulla richiesta (e solo a quello)', spedite.map(x => aChi(x) + ' ' + x.subject).join(' | '));
    esigi(nuovo.t && nuovo.t !== vecchio.t && /Se non l'hai chiesto tu/.test(spedite[0].text) && (await dalSito({ azione: 'leggi', r: nuovo.r, t: nuovo.t })).stato === 200, 'e\' quello nuovo, e apre il diario');
    r = await dalSito({ azione: 'collegamento', r: id });
    esigi(r.stato === 200 && JSON.stringify(r.corpo) === '{"ok":true}' && spedite.length === 1, 'chiesto di nuovo subito: stessa risposta, ma non parte un\'altra mail');
    for (let i = 0; i < 6; i++) { avanza(DIARIO.PAUSA_COLLEGAMENTO_MS + 1000); await dalSito({ azione: 'collegamento', r: id }); }
    esigi(spedite.length === DIARIO.MAX_COLLEGAMENTI_AL_GIORNO, 'al massimo ' + DIARIO.MAX_COLLEGAMENTI_AL_GIORNO + ' volte al giorno', String(spedite.length));
    spedite = [];
    const casi = [{ r: '2026-01-01T00-00-00-000Z-deadbeef' }, { r: '../x' }, {}, { r: richieste().find(x => x.email === 'nuova@impresa.it')._id }];
    const viste = [];
    for (const corpo of casi) viste.push(JSON.stringify((await dalSito(Object.assign({ azione: 'collegamento' }, corpo))).corpo));
    esigi(new Set(viste).size === 1 && viste[0] === '{"ok":true}' && spedite.length === 0, 'per una richiesta che non c\'e\', un identificativo sbagliato o un diario mai aperto la risposta e\' la stessa, e non parte niente');
    mailGuasta = 1;
    avanza(24 * 60 * MIN);
    r = await dalSito({ azione: 'collegamento', r: id });
    esigi(r.stato === 200 && r.corpo.ok === true && diario(id).clienteDaAvvisare === false && diario(id).daRitentare === false, 'con la posta giu\' la risposta non cambia, e non resta niente da ritentare (lo richiedera\' lui)');
});

prova('Cancellando la richiesta si cancella il diario', async () => {
    azzera();
    const id = await arriva('condivisa');
    await scrive(SARA, id, 'Primo messaggio.');
    const c = collegamentoIn(spedite[0]);
    await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Una risposta.' });
    let r = await dallArea(SARA, { azione: 'elimina', id: id });
    esigi(r.stato === 403 && !!diario(id), 'chi non e\' amministratore non cancella niente');
    r = await dallArea(SMISTA, { azione: 'elimina', id: id });
    esigi(r.stato === 200 && !dati.has('radarBandi/' + id) && !dati.has('radarDiari/' + id) && conta('radarDiari') === 0, 'l\'amministratore cancella la richiesta, e con lei il diario e i suoi messaggi');
    r = await dalSito({ azione: 'leggi', r: c.r, t: c.t });
    esigi(r.stato === 403 && r.corpo.motivo === 'collegamento' && (await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'ci siete?' })).stato === 403 && conta('radarDiari') === 0,
        'da quel momento il collegamento del cliente non apre piu\' niente (e scrivere non fa rinascere il diario)');
});

prova('La porta della pagina: solo le sue azioni, e un freno per indirizzo', async () => {
    azzera();
    const id = await arriva('da-smistare');
    await scrive(SMISTA, id, 'Messaggio.');
    const c = collegamentoIn(spedite[0]);
    let r = await invoca(pagina, { azione: 'leggi', r: c.r, t: c.t }, '', 'GET');
    esigi(r.stato === 405, 'si entra solo con POST');
    r = await invoca(pagina, {}, '', 'OPTIONS');
    esigi(r.stato === 204, 'alla richiesta di verifica del browser risponde senza fare niente');
    for (const azione of ['', 'elenco', 'diario', 'diario-scrivi', 'elimina', 'riserva', 'constructor', '__proto__', 'toString', 'hasOwnProperty']) {
        r = await dalSito({ azione: azione, r: c.r, t: c.t, id: id, idToken: 'token-' + SMISTA, testo: 'x' });
        esigi(r.stato === 400 && !r.corpo.diario && !r.corpo.richieste, 'azione "' + azione + '": non e\' di questa porta');
    }
    for (const corpo of [null, 7, 'leggi', [{ azione: 'leggi', r: c.r, t: c.t }], true]) {
        r = await dalSito(corpo);
        esigi(r.stato === 400 && !r.corpo.diario, 'un corpo che non e\' un oggetto (' + JSON.stringify(corpo).slice(0, 24) + ') e\' respinto, senza errori');
    }
    // il corpo arriva come testo: se non e' JSON, e' respinto
    {
        let stato = 0;
        const res = { setHeader() { }, status(x) { stato = x; return res; }, json() { return res; }, end() { return res; } };
        await pagina({ method: 'POST', headers: { 'x-forwarded-for': '10.9.9.9' }, body: '{"azione":"leggi"' }, res);
        esigi(stato === 400, 'un corpo che non e\' JSON e\' respinto');
        stato = 0;
        await pagina({ method: 'POST', headers: { 'x-forwarded-for': '10.9.9.9' }, body: { azione: 'leggi', r: c.r, t: c.t } }, res);
        esigi(stato === 200, 'un corpo gia\' letto come oggetto vale come quello spedito come testo');
    }
    let ultima = null;
    for (let i = 0; i < 16; i++) ultima = await dalSito({ azione: 'scrivi', r: c.r, t: 'firma-sbagliata-firma-sbagliata-0000' }, '203.0.113.77');
    esigi(ultima.stato === 429 && (await dalSito({ azione: 'scrivi', r: c.r, t: c.t, testo: 'Da un altro indirizzo.' }, '203.0.113.78')).stato === 200, 'dopo quindici scritture in dieci minuti dallo stesso indirizzo IP la porta si ferma (per quell\'indirizzo)', String(ultima.stato));
    r = await dalSito({ azione: 'leggi', r: c.r, t: c.t }, '203.0.113.77');
    esigi(r.stato === 200, 'le letture hanno un tetto loro: chi legge non resta fuori');
});

prova('La firma di chi scrive: solo quello che sembra un nome', async () => {
    azzera();
    const casi = [['Sara Ventura', 'Sara Ventura'], ['  Maria   Rosa  D\'Angelo-Rossi ', 'Maria Rosa D\'Angelo-Rossi'], ['Dott. Rossi', 'Dott. Rossi'], ['Sara <b>x</b>', ''],
        ['https://esempio.it', ''], ['Sara (Space Up)', ''], ['', ''], ['x'.repeat(61), ''], ['12345', '']];
    for (const [nome, atteso] of casi) esigi(DIARIO.nomeFirma(nome) === atteso, JSON.stringify(nome.slice(0, 30)) + ' -> ' + JSON.stringify(atteso), DIARIO.nomeFirma(nome));
    dati.get('utenti/' + SARA).nome = 'Sara (Space Up) <sara@spaceup.it>';
    const id = await arriva('condivisa');
    await scrive(SARA, id, 'Messaggio firmato male.');
    const c = collegamentoIn(spedite[0]);
    const visto = (await dalSito({ azione: 'leggi', r: c.r, t: c.t })).corpo;
    esigi(diario(id).messaggi[0].nome === '' && visto.diario.messaggi[0].nome === '' && !/Space Up|spaceup/i.test(spedite[0].html + spedite[0].text + JSON.stringify(visto)) && !/Te l'ha scritta/.test(spedite[0].text),
        'un nome che non e\' un nome non arriva al cliente: ne\' nella mail ne\' sulla pagina');
});

prova('La pagina del diario: non indicizzata, non manda in giro il collegamento, non nomina chi collabora', async () => {
    const file = path.join(RADICE, '..', 'bandi', 'radar', 'diario', 'index.html');
    const html = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
    esigi(html.length > 2000, 'la pagina c\'e\': bandi/radar/diario/index.html');
    esigi(DIARIO.PAGINA === 'https://nextgenerationbusiness.it/bandi/radar/diario/', 'ed e\' quella a cui porta il collegamento delle mail', DIARIO.PAGINA);
    esigi(/<meta name="robots" content="noindex, nofollow">/.test(html), 'non va nei motori di ricerca');
    esigi(/<meta name="referrer" content="no-referrer">/.test(html), 'non passa il suo indirizzo (che contiene la firma) ai siti a cui rimanda');
    esigi(!/analytics\.js|googletagmanager|iubenda\.com\/.*\.js|fonts\.googleapis/.test(html), 'non carica statistiche ne\' risorse di altri: l\'indirizzo con la firma non esce dal sito');
    esigi(/revilaw-email\.vercel\.app\/api\/radar-diario/.test(html) && /text\/plain/.test(html), 'parla con la porta del diario, senza richiesta di verifica preliminare');
    esigi(/azione: 'leggi'/.test(html) && /azione: 'scrivi'/.test(html) && /azione: 'collegamento'/.test(html), 'con le tre azioni della porta');
    esigi(!/space\s*up/i.test(html), 'e non nomina chi collabora al servizio');
    esigi(new RegExp('maxlength="' + DIARIO.MAX_TESTO + '"').test(html), 'il tetto dei caratteri e\' quello del servizio', String(DIARIO.MAX_TESTO));
    const sitemap = path.join(RADICE, '..', 'sitemap.xml');
    esigi(!fs.existsSync(sitemap) || !/radar\/diario/.test(fs.readFileSync(sitemap, 'utf8')), 'e non e\' nella mappa del sito');
});

(async () => {
    for (const p of prove) {
        console.log('\n' + p.titolo);
        try { await p.fn(); }
        catch (e) { ko++; console.log('  ROSSO  la prova si e\' interrotta: ' + (e && e.stack || e)); }
    }
    console.log('\n' + ok + ' verdi, ' + ko + ' rossi');
    process.exit(ko ? 1 : 0);
})();
