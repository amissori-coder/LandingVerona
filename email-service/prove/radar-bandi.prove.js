/* ============================================================
   PROVE - Radar Bandi (lib/radar-bandi.js, api/radar-bandi.js)
   ------------------------------------------------------------
       node prove/radar-bandi.prove.js

   Niente da installare: Firestore, la posta, Cloudflare e l'accesso
   sono finti e stanno qui dentro. Esce con 1 se qualcosa e' rosso.

   COSA DIMOSTRANO. Il questionario di /bandi/radar/ raccoglie
   l'investimento che un'impresa vuole finanziare e i suoi recapiti;
   la richiesta deve arrivare a chi segue i bandi, restare in archivio
   e potersi seguire dall'area riservata:
     - la richiesta si salva (`radarBandi`) con le sole risposte che
       il servizio conosce, nasce "nuova" e arriva ai DUE destinatari
       delle richieste dei bandi, con "Rispondi" verso chi ha scritto;
     - a chi ha scritto parte una ricevuta che riepiloga le risposte a
       scelta fissa e NON ripete i testi liberi (note, settore,
       azienda);
     - il campo nascosto pieno: "ok" e niente; un modulo spedito in
       meno di tre secondi: 400; i campi obbligatori; il telefono per
       chi vuole essere chiamato; il consenso;
     - con TURNSTILE_SECRET serve il gettone, e di QUESTO modulo;
     - con la posta giu' la richiesta e' salva e la risposta e' "ok";
     - tre richieste al giorno per indirizzo;
     - chi spunta la newsletter dei bandi viene iscritto con il doppio
       consenso, senza un secondo gettone;
     - l'area riservata: solo chi e' abilitato alla sezione (non basta
       la Newsletter), elenco dalla piu' recente con i conti, cambio
       di stato con la storia, nota interna, cancellazione solo
       dell'amministratore;
     - lo smistamento: una richiesta nuova arriva per email a UNA
       persona sola (chi smista) e nell'area la vede solo lei, finche'
       non decide: se la riserva a se' resta solo sua (per un altro
       amministratore, la collega abilitata, il collaboratore esterno
       non esiste); se la condivide la vedono tutti e la mail della
       richiesta parte anche agli altri referenti, una volta sola;
     - il confronto giornaliero con i bandi pubblicati
       (lib/radar-riscontri.js, api/radar-riscontri.js): quando un
       bando e' riconducibile a una richiesta (territorio e finalita'),
       un avviso per i soli bandi nuovi, una volta sola; per le
       richieste riservate o ancora da smistare l'avviso arriva solo a
       chi smista, per quelle condivise a tutti i referenti;
       se il sito non risponde o la posta non parte non si perde
       niente e si riprova;
     - la pagina e il servizio hanno le stesse voci.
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
async function invoca(funzione, corpo, ip) {
    let stato = 0, risposta = null;
    const res = { setHeader() { }, status(s) { stato = s; return res; }, json(c) { risposta = c; return res; }, end() { return res; } };
    const errVero = console.error, avvVero = console.warn;
    console.error = () => { }; console.warn = () => { };
    try {
        await funzione({ method: 'POST', headers: { 'x-forwarded-for': ip || ('10.9.' + (ipProgressivo++ % 250) + '.1') }, body: JSON.stringify(corpo) }, res);
    } finally { console.error = errVero; console.warn = avvVero; }
    return { stato: stato, corpo: risposta || {} };
}
const chiama = (corpo, ip) => invoca(servizio, corpo, ip);
const dallArea = (chi, corpo) => invoca(area, Object.assign({ idToken: chi ? 'token-' + chi : '' }, corpo));
function richiesta(campi) {
    return Object.assign({
        azione: 'bandi-radar',
        ambiti: ['macchinari', 'energia'], importo: '200-500', tempi: '3-6', regione: 'veneto', dimensione: 'piccola',
        ricavi: '2000-10000', polizza: 'si',
        settore: 'Meccanica di precisione', note: 'Vogliamo una nuova linea di tornitura.\nCon <b>fotovoltaico</b> sul tetto.',
        nome: 'Lucia', cognome: 'Bianchi', azienda: 'Officine Bianchi Srl', ruolo: 'Amministratore',
        email: 'Lucia@Officine.it', telefono: '333 1234567', contatto: 'email',
        newsletter: false, privacy: true, captcha: '', sito: '', ms: 20000
    }, campi || {});
}
const conta = coll => [...dati.keys()].filter(k => k.startsWith(coll + '/')).length;
const richieste = () => [...dati.keys()].filter(k => k.startsWith('radarBandi/')).map(k => Object.assign({ _id: k.split('/')[1] }, dati.get(k)));
function azzera() {
    dati.clear(); accessi.clear(); spedite = []; mailGuasta = 0; gettoniVisti = []; sitoBandi = null; lettureDelSito = 0;
    dati.set('utenti/staff@revilaw.it', { attivo: true, ruolo: 'admin', nome: 'Staff' });
    dati.set('utenti/sara@spaceup.it', { attivo: true, ruolo: 'staff', nome: 'Sara', radar: true });
    dati.set('utenti/newsletter@revilaw.it', { attivo: true, ruolo: 'staff', newsletter: true });
    dati.set('utenti/collega@revilaw.it', { attivo: true, ruolo: 'staff' });
    dati.set('utenti/spento@revilaw.it', { attivo: false, ruolo: 'admin' });
}
const DUE = 'a.missori@emvas.tax, dott.venturasara@gmail.com';
// chi smista decide: la condivide con chi segue la sezione (aTutti) oppure la riserva a se'
const smista = (id, aTutti) => dallArea(SMISTA, { azione: 'riserva', id: id, riservata: !aTutti });
// molte prove partono da richieste gia' condivise: chi smista le condivide tutte
async function condividiTutte() {
    for (const x of richieste()) if (x.daSmistare === true) await smista(x._id, true);
}

const prove = [];
function prova(titolo, fn) { prove.push({ titolo: titolo, fn: fn }); }

prova('La richiesta si salva, arriva solo a chi smista e la ricevuta non ripete i testi liberi', async () => {
    azzera();
    const r = await chiama(richiesta());
    esigi(r.stato === 200 && JSON.stringify(r.corpo) === '{"ok":true}', 'risposta: ok, e nient\'altro', JSON.stringify(r.corpo));
    const d = richieste();
    esigi(d.length === 1 && d[0].email === 'lucia@officine.it' && JSON.stringify(d[0].ambiti) === '["macchinari","energia"]'
        && d[0].importo === '200-500' && d[0].tempi === '3-6' && d[0].regione === 'veneto' && d[0].dimensione === 'piccola'
        && /\nCon <b>/.test(d[0].note), 'salvata in radarBandi, con le chiavi delle risposte e gli a capo delle note', JSON.stringify(d[0]));
    esigi(d[0].stato === 'nuova' && d[0].storia.length === 1 && d[0].storia[0].stato === 'nuova' && d[0].storia[0].da === 'sito'
        && d[0].privacy === true && d[0].consenso.versione === 'radar-bandi-1', 'nasce "nuova", con la storia e il consenso');
    esigi(d[0].avvisati === 1 && d[0].confermato === true, 'con l\'esito delle due mail');
    esigi(d[0].daSmistare === true && d[0].altriAvvisati === false && !d[0].riservata, 'nasce "da smistare": agli altri referenti non e\' ancora arrivata');
    const interna = spedite.find(m => m.to === SMISTA) || {};
    esigi(spedite.length === 2 && interna.replyTo === 'lucia@officine.it', 'la mail della richiesta va a UNA persona sola, chi smista, e "Rispondi" scrive a Lucia', spedite.map(m => m.to).join(' | '));
    esigi(!spedite.some(m => /a\.missori|venturasara/.test([m.to, m.cc, m.bcc, m.replyTo].join(' '))), 'agli altri referenti dei bandi non parte niente: ne\' in copia, ne\' come indirizzo di risposta');
    esigi(/arrivata solo a te/.test(interna.html) && /arrivata solo a te/.test(interna.text) && /riservarla a te oppure condividerla/.test(interna.text), 'e la mail lo dice: decidi tu se riservarla o condividerla');
    esigi(interna.subject === 'Radar Bandi - Officine Bianchi Srl - Macchinari, impianti e attrezzature e altro', 'oggetto: azienda e primo ambito', interna.subject);
    esigi(/Macchinari, impianti e attrezzature; Energia, fotovoltaico ed efficienza/.test(interna.text) && /Da 200\.000 a 500\.000 €/.test(interna.text)
        && /Fra 3 e 6 mesi/.test(interna.text) && /Veneto/.test(interna.text) && /Da 10 a 49 \(piccola impresa\)/.test(interna.text)
        && /Ricavi ultimo esercizio: Da 2 a 10 milioni €/.test(interna.text) && /Polizza catastrofale: Sì, già stipulata/.test(interna.text)
        && /Meccanica di precisione/.test(interna.text) && /333 1234567/.test(interna.text) && /Amministratore/.test(interna.text), 'con tutte le risposte, scritte per esteso');
    esigi(/nuova linea di tornitura/.test(interna.html) && /Con &lt;b&gt;fotovoltaico&lt;\/b&gt;/.test(interna.html) && /<br>Con/.test(interna.html)
        && /^<!doctype html>/.test(interna.html), 'le note ci sono, con l\'HTML neutralizzato e gli a capo');
    esigi(/area-riservata/.test(interna.html) && /Radar Bandi/.test(interna.html), 'e rimanda alla sezione dell\'area riservata');
    const ric = spedite.find(m => m.to === 'lucia@officine.it') || {};
    esigi(/^Radar Bandi: da ora i bandi li seguiamo noi/.test(ric.subject) && ric.replyTo === SMISTA, 'la ricevuta a Lucia, con "Rispondi" verso chi smista (non verso tutti i referenti)', ric.subject + ' ' + ric.replyTo);
    esigi(/Buongiorno Lucia/.test(ric.text) && /Macchinari, impianti e attrezzature/.test(ric.text) && /Da 200\.000 a 500\.000 €/.test(ric.text) && /Veneto/.test(ric.text),
        'saluta per nome e riepiloga le risposte a scelta fissa');
    esigi(!/tornitura|fotovoltaico<|Officine|Meccanica di precisione|333 1234567|Amministratore/.test(ric.html + ric.text + ric.subject), 'ma NON ripete note, settore, azienda, ruolo e telefono');
    esigi(/gratuito/.test(ric.text) && /newsletter dei bandi/.test(ric.text) && /bandi\/#newsletter/.test(ric.html), 'dice che e\' gratuito e invita alla newsletter dei bandi');
    esigi(conta('iscrizioni') === 0 && conta('bandiNewsletter') === 0, 'nessuna riga fra le iscrizioni, e nessuna iscrizione alla newsletter non chiesta');
});

prova('Si accettano solo le risposte che il servizio conosce', async () => {
    azzera();
    let r = await chiama(richiesta({ ambiti: ['macchinari', 'inventato', 'macchinari', '<script>'], settore: 'x'.repeat(300), origine: 'newsletter-dicembre' }));
    const d = richieste()[0] || {};
    esigi(r.corpo.ok === true && JSON.stringify(d.ambiti) === '["macchinari"]' && d.settore.length === 120 && d.origine === 'newsletter-dicembre', 'voci sconosciute e doppioni via, testi accorciati, origine tenuta', JSON.stringify(d.ambiti));
    r = await chiama(richiesta({ ambiti: 'energia,export', email: 'due@officine.it' }));
    esigi(r.corpo.ok === true && JSON.stringify(richieste().find(x => x.email === 'due@officine.it').ambiti) === '["energia","export"]', 'gli ambiti valgono anche scritti di fila, e restano nell\'ordine dell\'elenco');
    const casi = [
        [{ ambiti: [] }, 'ambiti'], [{ ambiti: ['inventato'] }, 'ambiti'], [{ importo: 'tanto' }, 'importo'], [{ tempi: '' }, 'tempi'],
        [{ regione: 'atlantide' }, 'regione'], [{ dimensione: 'enorme' }, 'dimensione'], [{ note: 'n'.repeat(2001) }, 'note'],
        [{ ricavi: '' }, 'ricavi'], [{ ricavi: 'tantissimi' }, 'ricavi'], [{ polizza: '' }, 'polizza'], [{ polizza: 'forse' }, 'polizza'],
        [{ piva: '12345678901' }, 'piva'], [{ piva: '1234' }, 'piva'], [{ piva: 'non la so' }, 'piva'],
        [{ nome: ' ' }, 'nome'], [{ cognome: '' }, 'cognome'], [{ azienda: '' }, 'azienda'], [{ email: 'lucia@officine' }, 'email'],
        [{ email: 'a@b.it, c@d.it' }, 'email'], [{ telefono: '12' }, 'telefono'], [{ contatto: 'telefono', telefono: '' }, 'telefono'], [{ privacy: false }, 'privacy']
    ];
    const prima = conta('radarBandi');
    let giusti = 0; const sbagliati = [];
    for (const [campi, campo] of casi) {
        const x = await chiama(richiesta(Object.assign({ email: 'casi@officine.it' }, campi)));
        if (x.stato === 400 && x.corpo.campo === campo && x.corpo.msg) giusti++; else sbagliati.push(campo + ':' + x.stato + ':' + x.corpo.campo);
    }
    esigi(giusti === casi.length && conta('radarBandi') === prima, casi.length + ' risposte mancanti o sbagliate: 400 con il campo, e niente in archivio', sbagliati.join(' '));
    r = await chiama(richiesta({ email: 'senza@officine.it', telefono: '', settore: '', ruolo: '', note: '', contatto: '' }));
    esigi(r.corpo.ok === true && richieste().find(x => x.email === 'senza@officine.it').contatto === 'email', 'telefono, settore, ruolo e note sono facoltativi; il contatto vale "per email"');
});

prova('I dati dell\'impresa: ricavi, addetti, polizza, certificazioni e gli altri requisiti dei bandi', async () => {
    azzera();
    let r = await chiama(richiesta({
        piva: 'IT 123 456 789 03', forma: 'capitali', anni: 'oltre-5', ateco: '25.62.00 <b>', deminimis: 'fino-100', durc: 'regolare',
        certificazioni: ['iso-14001', 'iso-9001', 'inventata', 'nessuna'], certificazioniAltre: 'IATF 16949', profilo: ['artigiana', 'femminile', 'x']
    }));
    const d = richieste()[0] || {};
    esigi(r.corpo.ok === true && d.ricavi === '2000-10000' && d.polizza === 'si' && d.dimensione === 'piccola', 'ricavi, polizza e addetti in archivio, come chiavi', JSON.stringify([d.ricavi, d.polizza, d.dimensione]));
    esigi(d.piva === '12345678903' && d.ateco === '25.62.00 b', 'la partita IVA resta di undici cifre (via "IT" e spazi), il codice ATECO senza segni', JSON.stringify([d.piva, d.ateco]));
    esigi(d.forma === 'capitali' && d.anni === 'oltre-5' && d.deminimis === 'fino-100' && d.durc === 'regolare', 'forma giuridica, anzianita\', de minimis e DURC');
    esigi(JSON.stringify(d.certificazioni) === '["iso-9001","iso-14001"]' && d.certificazioniAltre === 'IATF 16949', 'certificazioni: solo quelle dell\'elenco, nel suo ordine; "nessuna" cade se ce n\'e\' una vera', JSON.stringify(d.certificazioni));
    esigi(JSON.stringify(d.profilo) === '["femminile","artigiana"]', 'caratteristiche: solo quelle dell\'elenco', JSON.stringify(d.profilo));
    const interna = spedite.find(m => m.to === SMISTA) || {};
    esigi(/L'IMPRESA/.test(interna.text) && /Partita IVA: 12345678903/.test(interna.text) && /Forma giuridica: Società di capitali/.test(interna.text)
        && /Attiva da: Più di 5 anni/.test(interna.text) && /Codice ATECO: 25\.62\.00/.test(interna.text), 'nella mail a noi c\'e\' il blocco dell\'impresa', interna.text);
    esigi(/Certificazioni: ISO 9001 \(qualità\); ISO 14001 \(ambiente\); IATF 16949/.test(interna.text) && /Caratteristiche: Impresa femminile; Impresa artigiana/.test(interna.text)
        && /De minimis, ultimi tre anni: Meno di 100\.000 €/.test(interna.text) && /DURC: In regola/.test(interna.text), '...con certificazioni (anche quelle scritte a mano), caratteristiche, de minimis e DURC');
    esigi(/L&#39;impresa/.test(interna.html) && /ISO 9001/.test(interna.html) && !/<b>/.test(interna.html.split('25.62.00')[1].slice(0, 20)), '...anche nella versione in HTML');
    const ric = spedite.find(m => m.to === 'lucia@officine.it') || {};
    esigi(!/12345678903|IATF|25\.62|ISO 9001|milioni/.test(ric.html + ric.text), 'la ricevuta al cliente non ripete i dati dell\'impresa');

    r = await chiama(richiesta({ email: 'senza@polizza.it', polizza: 'no', certificazioni: ['nessuna'], ricavi: 'nessuno', dimensione: 'da-costituire' }));
    const senza = spedite.filter(m => m.to === SMISTA).pop() || {};
    const dn = richieste().find(x => x.email === 'senza@polizza.it') || {};
    esigi(r.corpo.ok === true && /Polizza catastrofale: No, non ancora \(da verificare: per molti incentivi è un requisito di accesso\)/.test(senza.text), 'senza polizza: la mail a noi lo segnala', senza.text);
    esigi(JSON.stringify(dn.certificazioni) === '["nessuna"]' && /Certificazioni: Nessuna/.test(senza.text) && /Nessun bilancio ancora/.test(senza.text), '"nessuna certificazione" e\' una risposta, e si legge');

    r = await chiama(richiesta({ email: 'minimo@officine.it', piva: '', forma: '', anni: '', ateco: '', deminimis: '', durc: '', certificazioni: [], certificazioniAltre: '', profilo: [] }));
    const dm = richieste().find(x => x.email === 'minimo@officine.it') || {};
    const minima = spedite.filter(m => m.to === SMISTA).pop() || {};
    esigi(r.corpo.ok === true && dm.piva === '' && dm.forma === '' && JSON.stringify(dm.certificazioni) === '[]', 'partita IVA, forma, anzianita\', ATECO, de minimis, DURC, certificazioni e caratteristiche sono facoltativi');
    esigi(!/Partita IVA|Forma giuridica|Certificazioni|Caratteristiche|De minimis|DURC|Codice ATECO/.test(minima.text), '...e le righe vuote nella mail non compaiono', minima.text);

    esigi(R.partitaIva('12345678903') === '12345678903' && R.partitaIva('00488410010') === '00488410010' && R.partitaIva('12345678901') === '' && R.partitaIva('') === '', 'la cifra di controllo della partita IVA');

    const e = (await dallArea('staff@revilaw.it', { azione: 'elenco' })).corpo;
    const prima = (e.richieste || []).find(x => x.email === 'lucia@officine.it') || {};
    esigi(prima.ricavi === '2000-10000' && prima.polizza === 'si' && prima.piva === '12345678903' && JSON.stringify(prima.certificazioni) === '["iso-9001","iso-14001"]'
        && prima.certificazioniAltre === 'IATF 16949' && JSON.stringify(prima.profilo) === '["femminile","artigiana"]' && prima.deminimis === 'fino-100' && prima.durc === 'regolare',
        'l\'area riservata riceve i dati dell\'impresa', JSON.stringify(prima));
    esigi(e.etichette && e.etichette.ricavi['2000-10000'] === 'Da 2 a 10 milioni €' && e.etichette.polizze.no === 'No, non ancora' && e.etichette.certificazioni['iso-9001'] === 'ISO 9001 (qualità)'
        && !!e.etichette.forme.capitali && !!e.etichette.anni['oltre-5'] && !!e.etichette.deminimis['100-300'] && !!e.etichette.durc.regolare && !!e.etichette.profili.femminile,
        '...con le etichette per leggerli');
});

prova('Il campo nascosto e il modulo troppo veloce', async () => {
    azzera();
    let r = await chiama(richiesta({ sito: 'http://spam.example' }));
    esigi(r.stato === 200 && r.corpo.ok === true && conta('radarBandi') === 0 && spedite.length === 0, 'campo nascosto pieno: "ok", niente in archivio e nessuna mail');
    r = await chiama(richiesta({ ms: 900 }));
    esigi(r.stato === 400 && /premi di nuovo/.test(r.corpo.msg) && conta('radarBandi') === 0, 'spedito in meno di tre secondi: 400 con "premi di nuovo"', JSON.stringify(r.corpo));
    r = await chiama(richiesta({ ms: undefined }));
    esigi(r.stato === 400 && conta('radarBandi') === 0, 'senza il tempo: 400');
});

prova('Con TURNSTILE_SECRET serve il gettone, e di questo modulo', async () => {
    azzera();
    process.env.TURNSTILE_SECRET = 'segreto-turnstile';
    try {
        let r = await chiama(richiesta({ captcha: '' }));
        esigi(r.stato === 400 && r.corpo.captchaKo === true && conta('radarBandi') === 0, 'senza gettone: 400 con captchaKo');
        r = await chiama(richiesta({ captcha: 'gettone-richiesta' }));
        esigi(r.stato === 400 && r.corpo.captchaKo === true && conta('radarBandi') === 0, 'il gettone del modulo delle richieste qui non vale');
        gettoniVisti = [];
        r = await chiama(richiesta({ captcha: 'gettone-radar', nome: '' }));
        esigi(r.stato === 400 && r.corpo.campo === 'nome' && gettoniVisti.length === 0, 'un campo sbagliato si dice PRIMA: il gettone non si consuma');
        r = await chiama(richiesta({ captcha: 'gettone-radar' }));
        esigi(r.corpo.ok === true && conta('radarBandi') === 1, 'con il gettone giusto passa');
    } finally { delete process.env.TURNSTILE_SECRET; }
});

prova('Con la posta giu\' la richiesta e\' salva; BANDI_DESTINATARI dice a chi va quando viene condivisa', async () => {
    azzera();
    mailGuasta = 2;
    let r = await chiama(richiesta());
    let d = richieste()[0] || {};
    esigi(r.corpo.ok === true && d.avvisati === 0 && d.confermato === false && spedite.length === 0, 'posta giu\': "ok", richiesta salva, esito delle mail a zero');
    process.env.BANDI_DESTINATARI = 'bandi@studio.it; ALTRO@studio.it, non-un-indirizzo';
    try {
        r = await chiama(richiesta({ email: 'due@officine.it' }));
        const interna = spedite.find(m => m.replyTo === 'due@officine.it') || {};
        esigi(r.corpo.ok === true && interna.to === SMISTA, 'anche con BANDI_DESTINATARI la richiesta nuova arriva solo a chi smista', interna.to);
        spedite = [];
        const c = await smista(idDi('due@officine.it'), true);
        esigi(c.stato === 200 && c.corpo.inoltro === 'fatto' && spedite.length === 1 && spedite[0].to === 'bandi@studio.it, altro@studio.it' && spedite[0].replyTo === 'due@officine.it',
            'condivisa: l\'inoltro va agli altri referenti, quelli di BANDI_DESTINATARI', (spedite[0] || {}).to);
        // chi smista e' fra i referenti: l'inoltro non gli torna indietro
        process.env.BANDI_DESTINATARI = SMISTA + ', altro@studio.it';
        await chiama(richiesta({ email: 'tre@officine.it' }));
        spedite = [];
        await smista(idDi('tre@officine.it'), true);
        esigi(spedite.length === 1 && spedite[0].to === 'altro@studio.it', 'se chi smista e\' fra i referenti, l\'inoltro va solo agli altri', spedite.map(m => m.to).join(' | '));
        // nessun altro referente: non c'e' niente da inoltrare
        process.env.BANDI_DESTINATARI = SMISTA;
        await chiama(richiesta({ email: 'quattro@officine.it' }));
        spedite = [];
        const solo = await smista(idDi('quattro@officine.it'), true);
        esigi(solo.corpo.inoltro === 'nessuno' && spedite.length === 0 && dati.get('radarBandi/' + idDi('quattro@officine.it')).altriAvvisati === true, 'se non ci sono altri referenti non parte nessun inoltro');
    } finally { delete process.env.BANDI_DESTINATARI; }
});

prova('Tre richieste al giorno per indirizzo', async () => {
    azzera();
    for (let i = 0; i < 3; i++) await chiama(richiesta({ email: 'L.ucia@officine.it' }));
    esigi(conta('radarBandi') === 3, 'le prime tre passano');
    let r = await chiama(richiesta({ email: 'l.ucia@officine.it' }));
    esigi(r.stato === 429 && conta('radarBandi') === 3, 'la quarta no: 429', JSON.stringify(r.corpo));
    r = await chiama(richiesta({ email: 'altra@officine.it' }));
    esigi(r.corpo.ok === true, 'un altro indirizzo non c\'entra');
    avanza(24 * 3600 * 1000);
    r = await chiama(richiesta({ email: 'l.ucia@officine.it' }));
    esigi(r.corpo.ok === true && conta('radarBandi') === 5, 'il giorno dopo si riparte');
});

prova('La newsletter dei bandi, per chi la chiede: doppio consenso e nessun secondo gettone', async () => {
    azzera();
    process.env.TURNSTILE_SECRET = 'segreto-turnstile';
    try {
        gettoniVisti = [];
        const r = await chiama(richiesta({ newsletter: true, captcha: 'gettone-radar' }));
        const d = richieste()[0] || {};
        esigi(r.corpo.ok === true && d.newsletter === true && d.newsletterEsito === 'richiesta', 'richiesta salva, con la newsletter chiesta', JSON.stringify(r.corpo) + ' ' + d.newsletterEsito);
        esigi(gettoniVisti.length === 1, 'il gettone e\' stato controllato una volta sola', String(gettoniVisti.length));
        const schede = [...dati.keys()].filter(k => k.startsWith('bandiNewsletter/')).map(k => dati.get(k));
        esigi(schede.length === 1 && schede[0].email === 'lucia@officine.it' && schede[0].stato === 'attesa' && schede[0].origine === 'radar'
            && schede[0].azienda === 'Officine Bianchi Srl', 'scheda della newsletter "in attesa", con origine radar', JSON.stringify(schede[0] || {}));
        const conferma = spedite.find(m => m.to === 'lucia@officine.it' && /conferma/i.test(m.subject)) || {};
        esigi(spedite.length === 3 && !!conferma.subject && /bandi\/newsletter\/\?d=/.test(conferma.html || ''), 'tre mail: a noi, la ricevuta e la conferma dell\'iscrizione con il suo collegamento', spedite.map(m => m.subject).join(' | '));
        const ric = spedite.find(m => m.to === 'lucia@officine.it' && /^Radar Bandi/.test(m.subject)) || {};
        esigi(/seconda mail/.test(ric.text) && /confermare/.test(ric.text), 'la ricevuta dice di confermare dalla seconda mail');
        const interna = spedite.find(m => m.to === SMISTA) || {};
        esigi(/ha dato il consenso e chiesto l'iscrizione/.test(interna.text), 'e a noi lo si dice');
        // il consenso alla newsletter e' un altro consenso: resta scritto quando, e su quale testo
        const NB = require('../lib/newsletter-bandi');
        const cn = d.consensoNewsletter || {};
        esigi(!!NB.VERSIONE_CONSENSO && cn.versione === NB.VERSIONE_CONSENSO && cn.quando === d.quando && cn.quando > 0
            && cn.versione !== (d.consenso || {}).versione, 'sulla richiesta resta il consenso alla newsletter: quando, e la versione del testo (quello di /bandi/)', JSON.stringify(cn));
        esigi((schede[0].consenso || {}).versione === cn.versione, 'la stessa versione che resta sulla scheda dell\'iscritto', JSON.stringify(schede[0].consenso || {}));
        const el = await dallArea('staff@revilaw.it', { azione: 'elenco' });
        esigi(el.corpo.richieste[0].newsletter === true && el.corpo.richieste[0].newsletterConsenso === d.quando, 'e l\'area riservata vede quando e\' stato dato', String(el.corpo.richieste[0].newsletterConsenso));
    } finally { delete process.env.TURNSTILE_SECRET; }

    // chi non spunta la casella non ha dato nessun consenso alla newsletter: non lo si inventa
    azzera();
    for (const v of [false, undefined, null, 'no', 0, '']) {
        await chiama(richiesta({ newsletter: v, email: 'no' + String(v) + '@officine.it' }));
    }
    const senza = richieste();
    esigi(senza.length === 6 && senza.every(x => x.newsletter === false && !('consensoNewsletter' in x)) && conta('bandiNewsletter') === 0,
        'senza la spunta (casella vuota, campo assente, "no"): nessun consenso scritto e nessuna iscrizione', senza.map(x => String(x.newsletter)).join(','));
    const el2 = await dallArea('staff@revilaw.it', { azione: 'elenco' });
    esigi(el2.corpo.richieste.every(x => x.newsletter === false && x.newsletterConsenso === 0), 'e in area riservata risulta "no"');
});

prova('L\'area riservata: chi puo\' entrare', async () => {
    azzera();
    await chiama(richiesta());
    await condividiTutte();
    let r = await dallArea('', { azione: 'elenco' });
    esigi(r.stato === 401, 'senza accesso: 401');
    r = await invoca(area, { idToken: 'falso', azione: 'elenco' });
    esigi(r.stato === 401, 'con un accesso non valido: 401');
    r = await dallArea('collega@revilaw.it', { azione: 'elenco' });
    esigi(r.stato === 403 && !r.corpo.richieste, 'un utente non abilitato: 403, e nessun dato', JSON.stringify(r.corpo).slice(0, 120));
    r = await dallArea('newsletter@revilaw.it', { azione: 'elenco' });
    esigi(r.stato === 403 && /Radar Bandi/.test(r.corpo.msg), 'il permesso della Newsletter non basta: e\' un permesso a parte');
    r = await dallArea('spento@revilaw.it', { azione: 'elenco' });
    esigi(r.stato === 403, 'un\'utenza disattivata non entra, nemmeno da amministratore');
    r = await dallArea('sconosciuto@altrove.it', { azione: 'elenco' });
    esigi(r.stato === 403, 'chi non ha una scheda utente non entra');
    r = await dallArea('sara@spaceup.it', { azione: 'elenco' });
    esigi(r.stato === 200 && r.corpo.ok === true && r.corpo.richieste.length === 1 && r.corpo.admin === false, 'chi e\' abilitato alla sezione vede le richieste');
    esigi(r.corpo.richieste[0].origine === dati.get('radarBandi/' + r.corpo.richieste[0].id).origine && !!r.corpo.richieste[0].origine, '...con la provenienza (pagina o newsletter)', r.corpo.richieste[0].origine);
    r = await dallArea('staff@revilaw.it', { azione: 'elenco' });
    esigi(r.stato === 200 && r.corpo.richieste.length === 1 && r.corpo.admin === true, 'e l\'amministratore anche');
    // il titolare dello studio ha i poteri dell'amministratore qualunque ruolo abbia la sua scheda
    const TITOLARE = require('../lib/utente-effettivo').PROPRIETARIO;
    dati.set('utenti/' + TITOLARE, { attivo: true, ruolo: 'staff', nome: 'Titolare' });
    r = await dallArea(TITOLARE, { azione: 'elenco' });
    esigi(r.stato === 200 && r.corpo.richieste.length === 1 && r.corpo.admin === true, 'il titolare entra da amministratore anche senza il ruolo');
    dati.delete('utenti/' + TITOLARE);
    r = await invoca(area, { idToken: 'token-staff@revilaw.it', azione: 'inventata' });
    esigi(r.stato === 400, 'un\'azione che non esiste: 400');
});

prova('L\'area riservata: elenco, stati, storia, nota interna, cancellazione', async () => {
    azzera();
    await chiama(richiesta({ email: 'prima@officine.it', azienda: 'Prima Srl' }));
    avanza(60000);
    await chiama(richiesta({ email: 'seconda@officine.it', azienda: 'Seconda Srl', ambiti: ['export'] }));
    await condividiTutte();
    let r = await dallArea('sara@spaceup.it', { azione: 'elenco' });
    const el = r.corpo.richieste || [];
    esigi(el.length === 2 && el[0].azienda === 'Seconda Srl' && el[1].azienda === 'Prima Srl', 'dalla piu\' recente', el.map(x => x.azienda).join(', '));
    esigi(r.corpo.conti.nuova === 2 && r.corpo.conti.evasa === 0 && r.corpo.etichette.ambiti.export === 'Internazionalizzazione e fiere'
        && r.corpo.etichette.stati['in-monitoraggio'] === 'In monitoraggio' && r.corpo.destinatari.length === 2, 'con i conti per stato, le etichette e i destinatari delle mail');
    esigi(r.corpo.smista === SMISTA && Array.isArray(r.corpo.altri) && r.corpo.altri.join(', ') === DUE, 'e dice chi smista le richieste nuove e a chi parte la mail quando ne condivide una', JSON.stringify([r.corpo.smista, r.corpo.altri]));
    esigi(el[0].note && el[0].email === 'seconda@officine.it' && el[0].telefono === '333 1234567' && el[0].stato === 'nuova', 'ogni richiesta porta risposte, note e recapiti');
    const id = el[1].id;

    avanza(60000);
    r = await dallArea('sara@spaceup.it', { azione: 'aggiorna', id: id, stato: 'presa-in-carico' });
    esigi(r.stato === 200 && r.corpo.richiesta.stato === 'presa-in-carico' && r.corpo.richiesta.storia.length === 2
        && r.corpo.richiesta.storia[1].da === 'sara@spaceup.it' && r.corpo.richiesta.storia[1].stato === 'presa-in-carico', 'presa in carico: lo stato cambia e la storia dice chi e quando', JSON.stringify(r.corpo).slice(0, 200));
    r = await dallArea('sara@spaceup.it', { azione: 'aggiorna', id: id, stato: 'presa-in-carico' });
    esigi(r.stato === 200 && r.corpo.richiesta.storia.length === 2, 'lo stesso stato due volte non allunga la storia');
    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: id, stato: 'in-monitoraggio', notaInterna: 'Sentita al telefono.\nAspetta il bando regionale.' });
    esigi(r.corpo.richiesta.stato === 'in-monitoraggio' && /\nAspetta/.test(r.corpo.richiesta.notaInterna) && r.corpo.richiesta.storia.length === 3
        && r.corpo.richiesta.aggiornatoDa === 'staff@revilaw.it', 'in monitoraggio, con la nota interna');
    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: id, notaInterna: 'Solo la nota.' });
    esigi(r.corpo.richiesta.notaInterna === 'Solo la nota.' && r.corpo.richiesta.stato === 'in-monitoraggio' && r.corpo.richiesta.storia.length === 3, 'la sola nota non tocca lo stato ne\' la storia');
    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: id, stato: 'evasa' });
    const conti = (await dallArea('staff@revilaw.it', { azione: 'elenco' })).corpo.conti;
    esigi(r.corpo.richiesta.stato === 'evasa' && conti.evasa === 1 && conti.nuova === 1, 'evasa: i conti seguono', JSON.stringify(conti));
    const salvata = dati.get('radarBandi/' + id);
    esigi(salvata.email === 'prima@officine.it' && salvata.note && salvata.ambiti.length === 2, 'i dati della richiesta restano quelli');

    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: id, stato: 'archiviata' });
    esigi(r.stato === 400, 'uno stato che non esiste: 400');
    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: id });
    esigi(r.stato === 400, 'niente da cambiare: 400');
    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: id, notaInterna: 'n'.repeat(2001) });
    esigi(r.stato === 400, 'una nota troppo lunga: 400');
    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: '2026-12-09T00-00-00-000Z-inesistente', stato: 'evasa' });
    esigi(r.stato === 404, 'una richiesta che non c\'e\': 404');
    r = await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: '../utenti/staff@revilaw.it', stato: 'evasa' });
    esigi(r.stato === 400 && dati.get('utenti/staff@revilaw.it').stato === undefined, 'un identificativo che prova a uscire dalla raccolta: 400');
    r = await dallArea('collega@revilaw.it', { azione: 'aggiorna', id: id, stato: 'nuova' });
    esigi(r.stato === 403 && dati.get('radarBandi/' + id).stato === 'evasa', 'chi non e\' abilitato non cambia niente');

    r = await dallArea('sara@spaceup.it', { azione: 'elimina', id: id });
    esigi(r.stato === 403 && dati.has('radarBandi/' + id), 'cancellare: solo l\'amministratore');
    r = await dallArea('staff@revilaw.it', { azione: 'elimina', id: id });
    esigi(r.stato === 200 && !dati.has('radarBandi/' + id) && conta('radarBandi') === 1, 'l\'amministratore la toglie');
    r = await dallArea('staff@revilaw.it', { azione: 'elimina', id: id });
    esigi(r.stato === 404, 'due volte: 404');
});

const MARCO = 'marco@consulenti.example';
prova('I collaboratori esterni: li aggiunge, li sospende e li toglie solo l\'amministratore', async () => {
    azzera();
    await chiama(richiesta());
    await condividiTutte();
    for (const chi of ['sara@spaceup.it', 'collega@revilaw.it', 'newsletter@revilaw.it', '']) {
        const a = await dallArea(chi, { azione: 'esterni' });
        const b = await dallArea(chi, { azione: 'esterno-salva', email: MARCO, nome: 'Marco Verdi' });
        const c = await dallArea(chi, { azione: 'esterno-elimina', email: MARCO });
        esigi([a, b, c].every(r => (r.stato === 403 || r.stato === 401) && !r.corpo.esterni) && conta('radarEsterni') === 0,
            (chi || 'chi non ha fatto l\'accesso') + ': non vede e non tocca gli accessi', [a.stato, b.stato, c.stato].join(','));
    }
    let r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: '  Marco@Consulenti.Example ', nome: ' Marco   Verdi ', societa: 'Consulenti Finanza Agevolata Srl' });
    const scheda = dati.get('radarEsterni/' + MARCO) || {};
    esigi(r.stato === 200 && r.corpo.ok === true && r.corpo.nuovo === true && scheda.attivo === true && scheda.nome === 'Marco Verdi'
        && scheda.societa === 'Consulenti Finanza Agevolata Srl' && scheda.creatoDa === 'staff@revilaw.it' && scheda.creato > 0,
        'l\'amministratore aggiunge un esterno: scheda attiva, indirizzo in minuscolo, con chi l\'ha creata', JSON.stringify(scheda));
    esigi(!dati.has('utenti/' + MARCO), 'e NON nasce una scheda fra gli utenti dell\'area');
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: 'non-un-indirizzo', nome: 'Tizio' });
    esigi(r.stato === 400 && r.corpo.campo === 'email', 'indirizzo non valido: respinto');
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: 'nuova@consulenti.example', nome: '   ' });
    esigi(r.stato === 400 && r.corpo.campo === 'nome' && conta('radarEsterni') === 1, 'senza nome: respinto');
    for (const gia of ['collega@revilaw.it', 'spento@revilaw.it', 'Staff@Revilaw.it']) {
        r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: gia, nome: 'Già Utente' });
        esigi(r.stato === 409 && r.corpo.giaUtente === true && conta('radarEsterni') === 1, gia + ' è già un utente dell\'area (anche se disattivato): non diventa un esterno', JSON.stringify(r.corpo));
    }
    r = await dallArea('staff@revilaw.it', { azione: 'esterni' });
    esigi(r.stato === 200 && r.corpo.esterni.length === 1 && r.corpo.esterni[0].email === MARCO && r.corpo.esterni[0].attivo === true && r.corpo.esterni[0].ultimoAccesso === 0,
        'l\'elenco degli esterni, per l\'amministratore', JSON.stringify(r.corpo.esterni));
    avanza(60000);
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, attivo: false });
    const sospesa = dati.get('radarEsterni/' + MARCO) || {};
    esigi(r.stato === 200 && r.corpo.nuovo === false && sospesa.attivo === false && sospesa.nome === 'Marco Verdi' && sospesa.creato === scheda.creato && sospesa.aggiornato > scheda.creato,
        'sospeso: restano nome e data di creazione', JSON.stringify(sospesa));
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, attivo: true, nome: 'Marco Verdi Rossi' });
    esigi(r.stato === 200 && dati.get('radarEsterni/' + MARCO).attivo === true && dati.get('radarEsterni/' + MARCO).nome === 'Marco Verdi Rossi', 'riattivato, con il nome corretto');
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-elimina', email: MARCO });
    esigi(r.stato === 200 && conta('radarEsterni') === 0, 'tolto: la scheda non c\'è più');
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-elimina', email: MARCO });
    esigi(r.stato === 404, 'toglierlo due volte: non trovato');
    for (let i = 0; i < ESTERNI.MAX_ESTERNI; i++) dati.set('radarEsterni/e' + i + '@consulenti.example', { email: 'e' + i + '@consulenti.example', nome: 'Esterno ' + i, attivo: true });
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, nome: 'Marco Verdi' });
    esigi(r.stato === 400 && !dati.has('radarEsterni/' + MARCO), 'c\'è un tetto al numero di esterni', JSON.stringify(r.corpo));
});

prova('Un collaboratore esterno vede e lavora solo il Radar Bandi', async () => {
    azzera();
    await chiama(richiesta());
    await condividiTutte();
    const id = richieste()[0]._id;
    let r = await dallArea(MARCO, { azione: 'profilo' });
    let e = await dallArea(MARCO, { azione: 'elenco' });
    esigi(r.stato === 403 && e.stato === 403 && !e.corpo.richieste, 'chi non è né utente né esterno: fuori, senza dati');
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, nome: 'Marco Verdi', societa: 'Consulenti Srl' });

    r = await dallArea(MARCO, { azione: 'profilo' });
    esigi(r.stato === 200 && r.corpo.esterno === true && r.corpo.admin === false && r.corpo.nome === 'Marco Verdi' && r.corpo.email === MARCO, 'aggiunto: il servizio lo riconosce come esterno, mai come amministratore', JSON.stringify(r.corpo));
    esigi(dati.get('radarEsterni/' + MARCO).ultimoAccesso > 0, 'e segna il suo ultimo accesso');
    e = await dallArea(MARCO, { azione: 'elenco' });
    const daAdmin = await dallArea('staff@revilaw.it', { azione: 'elenco' });
    esigi(e.stato === 200 && e.corpo.richieste.length === 1 && e.corpo.richieste[0].azienda === 'Officine Bianchi Srl' && e.corpo.admin === false && e.corpo.esterno === true, 'vede le richieste del Radar Bandi');
    esigi(e.corpo.destinatari.length === 0 && daAdmin.corpo.destinatari.length === 2 && !JSON.stringify(e.corpo).includes('emvas'), 'ma non gli indirizzi interni a cui arrivano gli avvisi', JSON.stringify(e.corpo.destinatari));
    esigi(e.corpo.smista === '' && Array.isArray(e.corpo.altri) && e.corpo.altri.length === 0 && daAdmin.corpo.smista === SMISTA && !JSON.stringify(e.corpo).includes(SMISTA), 'ne\' chi smista le richieste', JSON.stringify([e.corpo.smista, e.corpo.altri]));
    r = await dallArea(MARCO, { azione: 'aggiorna', id: id, stato: 'presa-in-carico', notaInterna: 'La seguo io.' });
    const dopo = dati.get('radarBandi/' + id);
    esigi(r.stato === 200 && dopo.stato === 'presa-in-carico' && dopo.notaInterna === 'La seguo io.' && dopo.storia[dopo.storia.length - 1].da === MARCO, 'la prende in carico e scrive la nota: nella storia resta il suo indirizzo', JSON.stringify(dopo.storia));
    r = await dallArea(MARCO, { azione: 'elimina', id: id });
    esigi(r.stato === 403 && dati.has('radarBandi/' + id), 'non cancella le richieste');
    const a = await dallArea(MARCO, { azione: 'esterni' });
    const b = await dallArea(MARCO, { azione: 'esterno-salva', email: 'amico@consulenti.example', nome: 'Un Amico' });
    const c = await dallArea(MARCO, { azione: 'esterno-elimina', email: MARCO });
    esigi(a.stato === 403 && b.stato === 403 && c.stato === 403 && conta('radarEsterni') === 1 && !a.corpo.esterni, 'non vede gli altri accessi e non ne aggiunge');

    // tutto il resto dell'area: senza una scheda utente non c'e' da dove partire
    const UE = require('../lib/utente-effettivo');
    const N = require('../lib/newsletter');
    esigi((await UE.utenteEffettivo(db, MARCO)).ok === false, 'per il resto del servizio non è un utente');
    esigi((await N.autorizza('token-' + MARCO)).stato === 403, 'la Newsletter non lo riconosce');
    const porte = ['abilita-utente', 'andamento-newsletter', 'circolarizzazioni', 'importa-iscrizioni', 'invia-comunicazione', 'invia-newsletter',
        'iscrizioni', 'newsletter', 'presenze', 'programma-newsletter', 'revisore', 'sblocco-incarico'];
    // lo sblocco di un incarico ha due azioni che chiedono l'accesso (le altre passano dal collegamento firmato della mail)
    const AZIONI = { 'sblocco-incarico': ['richiedi', 'annulla'] };
    const esiti = [];
    for (const p of porte) {
        for (const azione of (AZIONI[p] || ['elenco'])) {
            let esito;
            try {
                const porta = require(path.join(RADICE, 'api', p + '.js'));
                const rr = await invoca(porta, { idToken: 'token-' + MARCO, azione: azione, email: MARCO, incaricoId: 'x', motivo: 'prova di accesso', oggetto: 'x', testo: 'x', destinatari: ['x@y.example'] });
                esito = rr.stato;
            } catch (err) { esito = 'errore: ' + String(err && err.message).slice(0, 80); }
            esiti.push(p + (AZIONI[p] ? ':' + azione : '') + '=' + esito);
        }
    }
    esigi(esiti.every(x => /=403$/.test(x)), 'tutte le altre porte del servizio che chiedono un accesso lo respingono (403)', esiti.join(' '));
    const tutteLePorte = fs.readdirSync(path.join(RADICE, 'api')).filter(f => /\.js$/.test(f) && !/^diretta-/.test(f) && f !== 'radar-bandi.js'
        && /idToken/.test(fs.readFileSync(path.join(RADICE, 'api', f), 'utf8'))).map(f => f.replace(/\.js$/, '')).sort();
    esigi(JSON.stringify(tutteLePorte) === JSON.stringify(porte.slice().sort()), 'e sono tutte: una porta nuova che chiede un accesso va aggiunta a questa prova', tutteLePorte.join(','));

    // sospeso, riattivato, tolto: vale dalla chiamata dopo
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, attivo: false });
    r = await dallArea(MARCO, { azione: 'elenco' });
    const pr = await dallArea(MARCO, { azione: 'profilo' });
    const ag = await dallArea(MARCO, { azione: 'aggiorna', id: id, stato: 'evasa' });
    esigi(r.stato === 403 && pr.stato === 403 && ag.stato === 403 && !r.corpo.richieste && dati.get('radarBandi/' + id).stato === 'presa-in-carico', 'sospeso: non legge e non scrive più niente, subito');
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, attivo: true });
    esigi((await dallArea(MARCO, { azione: 'elenco' })).stato === 200, 'riattivato: rientra');
    // se diventa un utente dell'area vale la sua scheda utenti, e basta
    dati.set('utenti/' + MARCO, { attivo: true, ruolo: 'staff', nome: 'Marco' });
    r = await dallArea(MARCO, { azione: 'elenco' });
    esigi(r.stato === 403 && /Gestisci accessi/.test(r.corpo.msg), 'diventato un utente dell\'area senza il permesso del Radar: conta la scheda utente, non quella da esterno', JSON.stringify(r.corpo));
    dati.set('utenti/' + MARCO, { attivo: false, ruolo: 'staff', nome: 'Marco', radar: true });
    esigi((await dallArea(MARCO, { azione: 'elenco' })).stato === 403, 'e un utente disattivato non rientra dalla porta degli esterni');
    dati.delete('utenti/' + MARCO);
    await dallArea('staff@revilaw.it', { azione: 'esterno-elimina', email: MARCO });
    r = await dallArea(MARCO, { azione: 'elenco' });
    esigi(r.stato === 403 && !r.corpo.richieste, 'tolto dagli accessi: fuori');
});

prova('L\'accesso di un esterno nuovo parte pulito: si entra solo dalla mail d\'invito', async () => {
    azzera();
    await chiama(richiesta());
    await condividiTutte();
    // qualcuno si e' creato da se' un accesso con l'indirizzo del consulente, e ha una sessione aperta
    const SUA = 'Password-Scelta-Da-Un-Altro-1';
    accessi.set(MARCO, { uid: 'uid-altrui', password: SUA, validoDa: 0, daChi: 'altri' });
    const vecchio = 'token-' + MARCO + '#' + (++istante);
    let r = await invoca(area, { idToken: vecchio, azione: 'elenco' });
    esigi(r.stato === 403 && !r.corpo.richieste, 'finché l\'indirizzo non è fra gli esterni, quell\'accesso non apre niente');
    // tentativi che NON creano un esterno: l'accesso di nessuno viene toccato
    accessi.set('collega@revilaw.it', { uid: 'uid-collega', password: 'Sua-Di-Sempre-1', validoDa: 0, daChi: 'altri' });
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: 'collega@revilaw.it', nome: 'Già Utente' });
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, nome: '   ' });
    await dallArea(MARCO, { azione: 'esterno-salva', email: MARCO, nome: 'Marco Da Solo' });
    esigi(accessi.get('collega@revilaw.it').password === 'Sua-Di-Sempre-1' && accessi.get('collega@revilaw.it').validoDa === 0
        && accessi.get(MARCO).password === SUA && accessi.get(MARCO).validoDa === 0 && conta('radarEsterni') === 0,
        'un\'aggiunta respinta (già utente, senza nome, chiesta da chi non è amministratore) non tocca la password di nessuno');

    r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, nome: 'Marco Verdi' });
    const dopo = accessi.get(MARCO);
    esigi(r.stato === 200 && r.corpo.nuovo === true && dopo.uid === 'uid-altrui' && dopo.password !== SUA && dopo.password.length >= 40 && dopo.daChi === 'servizio',
        'aggiunto: la password scelta da un altro non vale più, ora è una stringa casuale che nessuno conosce', dopo.password.length);
    esigi(dopo.validoDa > 0, '...e le sessioni aperte con quell\'indirizzo sono chiuse');
    r = await invoca(area, { idToken: vecchio, azione: 'elenco' });
    const pr = await invoca(area, { idToken: vecchio, azione: 'profilo' });
    const ag = await invoca(area, { idToken: vecchio, azione: 'aggiorna', id: richieste()[0]._id, stato: 'evasa' });
    esigi(r.stato === 401 && pr.stato === 401 && ag.stato === 401 && !r.corpo.richieste && richieste()[0].stato === 'nuova',
        'il gettone di prima dell\'invito non entra: né elenco, né profilo, né modifiche', [r.stato, pr.stato, ag.stato].join(','));
    r = await invoca(area, { idToken: 'token-' + MARCO + '#' + (++istante), azione: 'elenco' });
    esigi(r.stato === 200 && r.corpo.esterno === true && r.corpo.richieste.length === 1, 'chi entra dopo (con la password impostata dalla mail) lavora normalmente');

    // sospendere, riattivare, cambiare nome: non e' un esterno nuovo, la sua password resta la sua
    const prima = Object.assign({}, accessi.get(MARCO));
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, attivo: false });
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, attivo: true, nome: 'Marco Verdi Rossi' });
    esigi(accessi.get(MARCO).password === prima.password && accessi.get(MARCO).validoDa === prima.validoDa, 'sospendere, riattivare o correggere il nome non gli cambia la password');
    // tolto e riaggiunto: si riparte dalla mail
    await dallArea('staff@revilaw.it', { azione: 'esterno-elimina', email: MARCO });
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, nome: 'Marco Verdi' });
    esigi(accessi.get(MARCO).password !== prima.password && accessi.get(MARCO).validoDa > prima.validoDa, 'tolto e riaggiunto: si riparte dalla mail, con una password nuova');

    // un indirizzo che non ha mai avuto un accesso: glielo crea il servizio
    r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: 'nuova@consulenti.example', nome: 'Nuova Arrivata' });
    const creato = accessi.get('nuova@consulenti.example') || {};
    esigi(r.stato === 200 && creato.daChi === 'servizio' && String(creato.password || '').length >= 40, 'a chi non ha mai avuto un accesso lo crea il servizio, con una password casuale');

    // se l'accesso non si riesce a mettere in sicurezza, l'esterno non viene aggiunto
    const authVero = admin.auth;
    admin.auth = () => Object.assign(authVero(), { getUserByEmail: async () => { throw erroreAuth('auth/internal-error'); } });
    let scritto;
    try {
        const zitto = console.error; console.error = () => { };
        r = await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: 'sfortunato@consulenti.example', nome: 'Sfortunato' });
        console.error = zitto;
        scritto = dati.has('radarEsterni/sfortunato@consulenti.example');
    } finally { admin.auth = authVero; }
    esigi(r.stato === 500 && scritto === false, 'se l\'accesso non si può mettere in sicurezza, l\'esterno NON viene aggiunto', r.stato + ' ' + scritto);
});

prova('La mail per impostare la password arriva anche al collaboratore esterno', async () => {
    azzera();
    const posta = require(path.join(RADICE, 'api/invia-email.js'));
    let r = await invoca(posta, { email: MARCO, tipo: 'attivazione' });
    esigi(r.stato === 200 && spedite.length === 0, 'a chi non è né utente né esterno non si scrive (e non lo si dice)', JSON.stringify(r.corpo));
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, nome: 'Marco Verdi' });
    r = await invoca(posta, { email: MARCO.toUpperCase(), tipo: 'attivazione' });
    const m = spedite[0] || {};
    esigi(r.stato === 200 && r.corpo.ok === true && !r.corpo.saltato && spedite.length === 1 && m.to === MARCO && /Imposta la password/.test(m.subject), 'all\'esterno arriva la mail per impostare la password', JSON.stringify(r.corpo));
    esigi(/sezione Radar Bandi/.test(m.text) && !/Area riservata incarichi/.test(m.text), '...che gli dice che entra nella sezione Radar Bandi');
    esigi(/area-riservata\/reimposta\.html\?mode=resetPassword&oobCode=codice-/.test(m.html) && !/firebaseapp\.com/.test(m.html), '...con il collegamento sul dominio dello studio');
    avanza(6 * 60 * 1000);
    r = await invoca(posta, { email: MARCO, tipo: 'recupero' });
    esigi(spedite.length === 2 && /Reimposta la password/.test(spedite[1].subject), '"Password dimenticata" funziona anche per lui');
    avanza(6 * 60 * 1000);
    await dallArea('staff@revilaw.it', { azione: 'esterno-salva', email: MARCO, attivo: false });
    r = await invoca(posta, { email: MARCO, tipo: 'attivazione' });
    esigi(r.stato === 200 && spedite.length === 2, 'sospeso: niente mail');
    // un utente dell'area continua a ricevere la sua, con il testo di sempre
    avanza(6 * 60 * 1000);
    r = await invoca(posta, { email: 'collega@revilaw.it', tipo: 'attivazione' });
    esigi(spedite.length === 3 && /Area riservata incarichi/.test(spedite[2].text) && !/Radar Bandi/.test(spedite[2].text), 'per gli utenti dell\'area non cambia niente');
    r = await invoca(posta, { email: 'spento@revilaw.it', tipo: 'attivazione' });
    esigi(spedite.length === 3, 'e a un utente disattivato non si scrive, come prima');
    // "Password dimenticata?" con un indirizzo che non c'e': lo si dice, e a chi rivolgersi
    r = await invoca(posta, { email: 'mai-visto@revilaw.it', tipo: 'recupero' });
    esigi(r.stato === 200 && r.corpo.ok === false && r.corpo.nonIscritto === true && /non risulta iscritto/.test(r.corpo.msg) && /responsabile della qualità/.test(r.corpo.msg) && spedite.length === 3,
        'recupero per un indirizzo non iscritto: avviso "non iscritto, rivolgiti al responsabile della qualità", nessuna mail', JSON.stringify(r.corpo));
    avanza(6 * 60 * 1000);
    r = await invoca(posta, { email: 'spento@revilaw.it', tipo: 'recupero' });
    esigi(r.stato === 200 && r.corpo.ok === true && !r.corpo.nonIscritto && spedite.length === 3, 'un utente disattivato che chiede il recupero: niente mail, e non viene detto "non iscritto"', JSON.stringify(r.corpo));
    avanza(6 * 60 * 1000);
    r = await invoca(posta, { email: MARCO, tipo: 'recupero' });
    esigi(r.stato === 200 && r.corpo.ok === true && !r.corpo.nonIscritto && spedite.length === 3, 'un esterno sospeso non è "non iscritto": niente mail e nessun avviso', JSON.stringify(r.corpo));
});

/* ---------- le richieste riservate e il confronto con i bandi ---------- */
// un file dei bandi come quello del sito, con le sole schede che servono alla prova
function fileBandi(bandi) {
    return '(function () {\n    var TIPOLOGIE = { \'fondo-perduto\': \'Contributo a fondo perduto\' };\n'
        + '    var FINALITA = { \'digitale\': \'Digitalizzazione e cybersecurity\', \'energia\': \'Energia e sostenibilità\', \'investimenti\': \'Investimenti produttivi\', \'startup\': \'Start up e nuove imprese\', \'export\': \'Internazionalizzazione\' };\n'
        + '    var BANDI = ' + JSON.stringify(bandi, null, 4) + ';\n    window.BANDI = BANDI;\n})();\n';
}
const bando = (id, regione, finalita, altro) => Object.assign({ id: id, titolo: 'Bando ' + id, ente: 'Ente di prova', regione: regione, tipologie: ['fondo-perduto'], finalita: finalita, importo: 'Fino a 100.000 €', aggiornata: '2026-12-01' }, altro || {});
const idDi = email => richieste().find(r => r.email === email)._id;
const inElenco = async chi => (await dallArea(chi, { azione: 'elenco' })).corpo;
const UN_GIORNO = 24 * 3600 * 1000;

prova('Lo smistamento: una richiesta nuova la vede solo chi smista, che la riserva a se\' o la condivide', async () => {
    azzera();
    dati.set('utenti/altro-admin@revilaw.it', { attivo: true, ruolo: 'viceadmin', nome: 'Altro Amministratore' });
    dati.set('utenti/aiuto@spaceup.it', { attivo: true, ruolo: 'collaboratore', collaboratoreDi: 'sara@spaceup.it' });
    dati.set('radarEsterni/consulente@fuori.it', { email: 'consulente@fuori.it', nome: 'Consulente Esterno', attivo: true, creato: 1 });
    const ALTRI = ['altro-admin@revilaw.it', 'sara@spaceup.it', 'aiuto@spaceup.it', 'consulente@fuori.it'];
    await chiama(richiesta({ email: 'riservata@cliente.it', azienda: 'Cliente Riservato Srl' }));
    avanza(60000);
    await chiama(richiesta({ email: 'di-tutti@cliente.it', azienda: 'Cliente Di Tutti Srl' }));
    const riservata = idDi('riservata@cliente.it'), diTutti = idDi('di-tutti@cliente.it');

    // appena arrivate: le vede solo chi smista
    let e = await inElenco(SMISTA);
    esigi(e.richieste.length === 2 && e.puoRiservare === true && e.richieste.every(r => r.daSmistare === true && r.riservata === false && r.daInoltrare === true),
        'appena arrivate le vede chi smista, tutte e due "da smistare"', JSON.stringify(e.richieste.map(r => [r.daSmistare, r.riservata])));
    for (const chi of ALTRI) {
        const el = await inElenco(chi);
        esigi(el.ok === true && el.richieste.length === 0 && el.puoRiservare === false && Object.values(el.conti).every(n => n === 0) && !JSON.stringify(el).includes('Cliente'),
            chi + ' non vede niente finche\' chi smista non ha deciso: ne\' richieste, ne\' conti', JSON.stringify(el.conti));
        const cambia = await dallArea(chi, { azione: 'aggiorna', id: diTutti, stato: 'presa-in-carico' });
        const decide = await dallArea(chi, { azione: 'riserva', id: diTutti, riservata: false });
        esigi(cambia.stato === 404 && decide.stato === 403 && dati.get('radarBandi/' + diTutti).stato === 'nuova' && dati.get('radarBandi/' + diTutti).daSmistare === true,
            '...non la lavora e non la smista lui', cambia.stato + ' ' + decide.stato);
    }
    esigi((await dallArea('altro-admin@revilaw.it', { azione: 'riserva', id: riservata, riservata: true })).stato === 403 && (await dallArea('altro-admin@revilaw.it', { azione: 'elimina', id: riservata })).stato === 404
        && dati.has('radarBandi/' + riservata), 'nemmeno un altro amministratore: non se la prende e non la cancella');
    esigi((await dallArea(SMISTA, { azione: 'riserva', id: 'x', riservata: true })).stato === 400, 'un identificativo che non e\' una richiesta: 400');
    esigi((await dallArea(SMISTA, { azione: 'riserva', id: 'richiesta-che-non-esiste-0001', riservata: true })).stato === 404, 'una richiesta che non c\'e\': 404');
    // chi smista la puo' lavorare anche prima di decidere
    const lavoraPrima = await dallArea(SMISTA, { azione: 'aggiorna', id: riservata, notaInterna: 'la guardo io' });
    esigi(lavoraPrima.stato === 200 && lavoraPrima.corpo.richiesta.daSmistare === true, 'chi smista la lavora anche prima di decidere, e resta da smistare');

    // la prima: riservata a se'
    spedite = [];
    const r = await smista(riservata, false);
    const scritta = dati.get('radarBandi/' + riservata);
    esigi(r.stato === 200 && r.corpo.richiesta.riservata === true && r.corpo.richiesta.daSmistare === false && !r.corpo.inoltro && scritta.riservata === SMISTA && scritta.riservataDal === orologio
        && scritta.daSmistare === false && scritta.smistata === orologio && scritta.smistataDa === SMISTA, 'riservata a se\': sulla richiesta resta scritto a chi, da quando, e che e\' stata smistata', JSON.stringify(r.corpo).slice(0, 200));
    esigi(spedite.length === 0 && scritta.altriAvvisati === false, '...e agli altri referenti non parte nessuna mail');
    esigi(scritta.azienda === 'Cliente Riservato Srl' && scritta.stato === 'nuova' && scritta.storia.length === 1 && scritta.notaInterna === 'la guardo io', 'il resto della richiesta non cambia');

    // la seconda: condivisa. Da qui la vedono gli altri, e la mail della richiesta parte anche agli altri referenti
    avanza(60000);
    const c = await smista(diTutti, true);
    const condivisa = dati.get('radarBandi/' + diTutti);
    esigi(c.stato === 200 && c.corpo.inoltro === 'fatto' && c.corpo.richiesta.daSmistare === false && c.corpo.richiesta.riservata === false && c.corpo.richiesta.daInoltrare === false
        && condivisa.daSmistare === false && condivisa.riservata === '' && condivisa.altriAvvisati === true && condivisa.inoltrata === orologio && condivisa.avvisati === 3,
        'condivisa: non e\' piu\' da smistare, e resta scritto che e\' stata inoltrata', JSON.stringify(c.corpo).slice(0, 200));
    const inoltro = spedite[0] || { html: '', text: '' };
    esigi(spedite.length === 1 && inoltro.to === DUE && inoltro.replyTo === 'di-tutti@cliente.it' && /^Radar Bandi - Cliente Di Tutti Srl/.test(inoltro.subject),
        'la mail della richiesta parte ora agli altri referenti dei bandi, con "Rispondi" verso il cliente', spedite.map(m => m.to + ' ' + m.subject).join(' | '));
    esigi(/è stata condivisa con chi segue il Radar Bandi/.test(inoltro.html) && /ricevuta il/.test(inoltro.text) && !/arrivata solo a te/.test(inoltro.html) && inoltro.html.includes('Cliente Di Tutti Srl')
        && !inoltro.html.includes('Cliente Riservato'), '...dice che e\' stata condivisa, porta la richiesta intera, e non nomina quella riservata');

    e = await inElenco(SMISTA);
    esigi(e.richieste.length === 2 && e.richieste.find(x => x.id === riservata).riservata === true && e.richieste.find(x => x.id === diTutti).riservata === false && e.richieste.every(x => !x.daSmistare),
        'chi smista continua a vederle tutte e due: una riservata, una condivisa');
    for (const chi of ALTRI) {
        const el = await inElenco(chi);
        esigi(el.ok === true && el.richieste.length === 1 && el.richieste[0].id === diTutti && el.conti.nuova === 1 && !JSON.stringify(el).includes('Cliente Riservato'),
            chi + ' vede solo quella condivisa: della riservata ne\' la riga, ne\' i conti', JSON.stringify(el.conti));
        const cambia = await dallArea(chi, { azione: 'aggiorna', id: riservata, stato: 'evasa', notaInterna: 'provo' });
        esigi(cambia.stato === 404 && dati.get('radarBandi/' + riservata).stato === 'nuova' && dati.get('radarBandi/' + riservata).notaInterna === 'la guardo io',
            '...e la riservata non la cambia: per lui non esiste', JSON.stringify(cambia));
    }
    const lavoraSara = await dallArea('sara@spaceup.it', { azione: 'aggiorna', id: diTutti, stato: 'presa-in-carico' });
    esigi(lavoraSara.stato === 200 && lavoraSara.corpo.richiesta.stato === 'presa-in-carico', 'quella condivisa la lavora chi segue la sezione, come sempre');
    const toglie = await dallArea('altro-admin@revilaw.it', { azione: 'elimina', id: riservata });
    const prende = await dallArea('altro-admin@revilaw.it', { azione: 'riserva', id: diTutti, riservata: true });
    esigi(toglie.stato === 404 && dati.has('radarBandi/' + riservata) && prende.stato === 403 && dati.get('radarBandi/' + diTutti).riservata === '',
        'un altro amministratore non cancella la riservata, e non riserva a se\' quella condivisa: smista una persona sola');

    const lavora = await dallArea(SMISTA, { azione: 'aggiorna', id: riservata, stato: 'presa-in-carico', notaInterna: 'cliente mio' });
    esigi(lavora.stato === 200 && lavora.corpo.richiesta.stato === 'presa-in-carico' && lavora.corpo.richiesta.riservata === true && dati.get('radarBandi/' + riservata).riservata === SMISTA,
        'chi l\'ha riservata la lavora come prima, e resta riservata');

    // ci ripensa: quella condivisa torna riservata (sparisce agli altri), poi di nuovo condivisa senza una seconda mail
    spedite = [];
    await smista(diTutti, false);
    esigi((await inElenco('sara@spaceup.it')).richieste.length === 0 && (await inElenco('consulente@fuori.it')).richieste.length === 0 && spedite.length === 0, 'una condivisa che torna riservata sparisce di nuovo agli altri');
    const dinuovo = await smista(diTutti, true);
    esigi(dinuovo.stato === 200 && !dinuovo.corpo.inoltro && spedite.length === 0 && (await inElenco('sara@spaceup.it')).richieste.length === 1, 'condivisa di nuovo: la rivedono, e la mail della richiesta non riparte');

    // la riservata, alla fine, viene condivisa: e' adesso che la mail parte agli altri
    avanza(60000);
    const via = await smista(riservata, true);
    esigi(via.stato === 200 && via.corpo.inoltro === 'fatto' && via.corpo.richiesta.riservata === false && dati.get('radarBandi/' + riservata).riservata === '' && spedite.length === 1 && spedite[0].to === DUE
        && spedite[0].html.includes('Cliente Riservato Srl') && (await inElenco('sara@spaceup.it')).richieste.length === 2, 'tolta la riserva: diventa di tutti, e la mail parte agli altri referenti in quel momento');
    esigi((await dallArea(SMISTA, { azione: 'elimina', id: riservata })).stato === 200 && !dati.has('radarBandi/' + riservata), 'e l\'amministratore la cancella come sempre');

    // le richieste arrivate PRIMA di questa regola non hanno il contrassegno: erano gia' di tutti, e lo restano
    dati.set('radarBandi/2026-11-01T10-00-00-000Z-vecchia01', { quando: orologio - 40 * 24 * 3600 * 1000, email: 'vecchia@cliente.it', azienda: 'Vecchia Richiesta Srl', nome: 'Anna', cognome: 'Prima', ambiti: ['digitale'], regione: 'lazio', stato: 'nuova', storia: [], avvisati: 2 });
    spedite = [];
    esigi((await inElenco('sara@spaceup.it')).richieste.some(x => x.azienda === 'Vecchia Richiesta Srl' && x.daSmistare === false && x.daInoltrare === false), 'una richiesta arrivata prima di questa regola resta visibile a tutti');
    const v1 = await smista('2026-11-01T10-00-00-000Z-vecchia01', false);
    esigi(v1.stato === 200 && v1.corpo.richiesta.riservata === true && !(await inElenco('sara@spaceup.it')).richieste.some(x => x.azienda === 'Vecchia Richiesta Srl')
        && (await inElenco(SMISTA)).richieste.some(x => x.azienda === 'Vecchia Richiesta Srl' && x.riservata === true) && spedite.length === 0,
        '...ma chi smista puo\' riservarla a se\' anche adesso: gli altri non la vedono piu\'', JSON.stringify(v1.corpo).slice(0, 200));
    const v2 = await smista('2026-11-01T10-00-00-000Z-vecchia01', true);
    esigi(v2.stato === 200 && !v2.corpo.inoltro && spedite.length === 0, '...e se viene riservata e poi condivisa non parte nessuna mail: ai referenti era gia\' arrivata');

    // senza RADAR_SMISTA chi smista e' il titolare dello studio
    const TITOLARE = require('../lib/utente-effettivo').PROPRIETARIO;
    delete process.env.RADAR_SMISTA;
    try {
        azzera();
        dati.set('utenti/' + TITOLARE, { attivo: true, ruolo: 'staff', nome: 'Titolare' });
        await chiama(richiesta({ email: 'nuova@cliente.it', azienda: 'Nuova Cliente Srl' }));
        const arrivo = spedite.find(m => m.replyTo === 'nuova@cliente.it') || {};
        esigi(R.smistatore() === TITOLARE && arrivo.to === TITOLARE && !spedite.some(m => /venturasara/.test([m.to, m.cc, m.bcc, m.replyTo].join(' '))),
            'senza RADAR_SMISTA chi smista e\' il titolare: la richiesta nuova arriva solo a lui', spedite.map(m => m.to).join(' | '));
        esigi((await inElenco(TITOLARE)).richieste.length === 1 && (await inElenco(TITOLARE)).puoRiservare === true && (await inElenco('staff@revilaw.it')).richieste.length === 0
            && (await inElenco('staff@revilaw.it')).puoRiservare === false && (await inElenco('sara@spaceup.it')).richieste.length === 0, '...la vede solo lui, e solo lui la smista');
        spedite = [];
        const cond = await dallArea(TITOLARE, { azione: 'riserva', id: idDi('nuova@cliente.it'), riservata: false });
        esigi(cond.corpo.inoltro === 'fatto' && spedite.length === 1 && spedite[0].to === 'dott.venturasara@gmail.com', 'condivisa: l\'inoltro va all\'altro referente, non di nuovo a lui', spedite.map(m => m.to).join(' | '));
    } finally { process.env.RADAR_SMISTA = SMISTA; }
});

prova('Quando un bando e\' riconducibile a una richiesta: il territorio e la finalita\'', async () => {
    const ric = campi => Object.assign({ ambiti: ['macchinari'], regione: 'veneto', dimensione: 'piccola', anni: 'oltre-5', ricavi: '2000-10000' }, campi);
    const si = (r, b) => !!RISCONTRI.riscontro(r, Object.assign({ stato: 'aperto' }, b));
    esigi(si(ric(), bando('naz', 'Nazionale', ['investimenti'])), 'un bando nazionale vale per ogni regione');
    esigi(si(ric(), bando('ven', 'Veneto', ['investimenti'])) && !si(ric(), bando('laz', 'Lazio', ['investimenti'])), 'un bando regionale vale solo per chi investe in quella regione');
    esigi(si(ric({ regione: 'friuli-venezia-giulia' }), bando('fvg', 'Friuli Venezia Giulia', ['investimenti']))
        && si(ric({ regione: 'emilia-romagna' }), bando('er', 'Emilia-Romagna', ['investimenti']))
        && si(ric({ regione: 'valle-d-aosta' }), bando('vda', 'Valle d\'Aosta', ['investimenti']))
        && si(ric({ regione: 'trentino-alto-adige' }), bando('taa', 'Trentino-Alto Adige', ['investimenti'])), 'i nomi delle regioni si riconoscono anche con trattini e apostrofi');
    esigi(si(ric({ regione: 'piu-regioni' }), bando('laz', 'Lazio', ['investimenti'])), '"piu\' regioni o tutta Italia" si confronta anche con i bandi regionali');
    esigi(!si(ric(), bando('naz', 'Nazionale', ['digitale'])) && si(ric({ ambiti: ['digitale'] }), bando('naz', 'Nazionale', ['digitale', 'export'])), 'serve almeno una finalita\' in comune');
    esigi(JSON.stringify(RISCONTRI.riscontro(ric({ ambiti: ['macchinari', 'energia'] }), bando('naz', 'Nazionale', ['energia', 'export', 'investimenti']))) === '["energia","investimenti"]',
        'il "perche\'" sono le finalita\' in comune');
    esigi(si(ric({ ambiti: ['proprieta'] }), bando('a', 'Nazionale', ['proprieta-industriale'])) && si(ric({ ambiti: ['proprieta'] }), bando('b', 'Nazionale', ['certificazioni']))
        && si(ric({ ambiti: ['immobili'] }), bando('c', 'Nazionale', ['investimenti'])) && si(ric({ ambiti: ['personale'] }), bando('d', 'Nazionale', ['lavoro'])),
        'brevetti e certificazioni, immobili, personale: ognuno la sua finalita\'');
    esigi(!si(ric({ ambiti: ['altro'] }), bando('naz', 'Nazionale', ['investimenti', 'digitale', 'energia', 'startup'])), '"Altro" da solo non fa scattare niente');
    // i bandi per le nuove imprese
    esigi(!si(ric(), bando('st', 'Veneto', ['startup', 'investimenti'])), 'un bando per le nuove imprese non si segnala a un\'impresa con piu\' di cinque anni');
    esigi(si(ric({ ambiti: ['macchinari', 'startup'] }), bando('st', 'Veneto', ['startup', 'investimenti'])), '...a meno che voglia avviarne una');
    esigi(si(ric({ anni: '1-3' }), bando('st', 'Veneto', ['startup', 'investimenti'])), '...e a un\'impresa giovane si\'');
    esigi(si(ric({ anni: 'da-costituire', dimensione: 'da-costituire', ricavi: 'nessuno' }), bando('st', 'Nazionale', ['startup']))
        && si(ric({ anni: 'meno-1' }), bando('st', 'Nazionale', ['startup'])) && !si(ric({ anni: '3-5' }), bando('st', 'Nazionale', ['startup'])),
        'chi sta avviando un\'impresa si confronta con i bandi per le nuove imprese anche se non l\'ha spuntato');

    // i bandi vivi: chiusi fuori, "in arrivo" e "in apertura" dentro
    const letti = DATI_BANDI.leggiFile(fileBandi([
        bando('aperto', 'Nazionale', ['investimenti'], { apertura: '2026-01-01', chiusura: '2026-12-31' }),
        bando('chiuso', 'Nazionale', ['investimenti'], { chiusura: '2026-12-01' }),
        bando('domani', 'Nazionale', ['investimenti'], { apertura: '2027-01-15' }),
        bando('annunciato', 'Nazionale', ['investimenti'], { atteso: true })
    ]));
    const vivi = RISCONTRI.bandiVivi(letti, '2026-12-09');
    esigi(vivi.map(b => b.id + ':' + b.stato).join() === 'aperto:aperto,domani:in-apertura,annunciato:atteso', 'i bandi chiusi non contano; quelli che devono aprire e quelli annunciati si\'', vivi.map(b => b.id + ':' + b.stato).join());
    esigi(RISCONTRI.quandoBando(vivi[0]) === 'Aperto fino al 31/12/2026' && RISCONTRI.quandoBando(vivi[1]) === 'Apre il 15/01/2027' && RISCONTRI.quandoBando(vivi[2]) === 'In arrivo', 'e lo stato si legge in chiaro');
    const ordinati = RISCONTRI.riscontri(ric({ regione: 'veneto' }), RISCONTRI.bandiVivi(DATI_BANDI.leggiFile(fileBandi([
        bando('regionale', 'Veneto', ['investimenti']), bando('nazionale-atteso', 'Nazionale', ['investimenti'], { atteso: true }), bando('nazionale', 'Nazionale', ['investimenti'])
    ])), '2026-12-09')).map(x => x.b.id);
    esigi(ordinati.join() === 'nazionale,nazionale-atteso,regionale', 'prima i nazionali e quelli gia\' aperti', ordinati.join());

    // le voci del questionario e quelle del sito vero stanno insieme
    esigi(Object.keys(R.AMBITI).every(a => Array.isArray(RISCONTRI.FINALITA_DI[a])) && Object.keys(RISCONTRI.FINALITA_DI).every(a => R.AMBITI[a]),
        'ogni voce del questionario ha le sue finalita\'');
    const veri = DATI_BANDI.leggiFile(fs.readFileSync(path.join(RADICE, '..', 'bandi', 'dati.js'), 'utf8'));
    const usate = [].concat(...Object.values(RISCONTRI.FINALITA_DI)).concat(['startup']);
    esigi(usate.every(f => veri.finalita[f]), 'e sono finalita\' che il sito conosce', usate.filter(f => !veri.finalita[f]).join());
    const viviVeri = RISCONTRI.bandiVivi(veri, '2026-12-09');
    const trovati = RISCONTRI.riscontri(ric({ ambiti: ['macchinari', 'energia', 'digitale'], regione: 'veneto' }), viviVeri);
    esigi(viviVeri.length > 10 && trovati.length > 0 && trovati.length <= RISCONTRI.MAX_RISCONTRI && trovati.every(x => x.b.stato !== 'chiuso' && (x.b.regione === 'Nazionale' || x.b.regione === 'Veneto')),
        'con i bandi veri del sito: un\'impresa veneta trova bandi nazionali e veneti, nessuno chiuso', trovati.map(x => x.b.id).join());
});

prova('Il confronto giornaliero: un avviso per i bandi nuovi, una volta sola', async () => {
    azzera();
    await chiama(richiesta({ email: 'veneto@cliente.it', azienda: 'Officine Venete Srl', ambiti: ['macchinari', 'energia'], regione: 'veneto' }));
    avanza(60000);
    await chiama(richiesta({ email: 'lazio@cliente.it', azienda: 'Studio Laziale', ambiti: ['digitale'], regione: 'lazio' }));
    avanza(60000);
    await chiama(richiesta({ email: 'chiusa@cliente.it', azienda: 'Gia Servita Spa', ambiti: ['digitale'], regione: 'lazio' }));
    avanza(60000);
    await chiama(richiesta({ email: 'niente@cliente.it', azienda: 'Senza Bandi Srl', ambiti: ['altro'], regione: 'puglia' }));
    await condividiTutte();
    await dallArea('staff@revilaw.it', { azione: 'aggiorna', id: idDi('chiusa@cliente.it'), stato: 'evasa' });
    const veneto = idDi('veneto@cliente.it'), lazio = idDi('lazio@cliente.it');
    spedite = [];
    let bandi = [
        bando('naz-digitale', 'Nazionale', ['digitale'], { titolo: 'Voucher digitale nazionale', chiusura: '2027-03-31' }),
        bando('veneto-macchinari', 'Veneto', ['investimenti'], { titolo: 'Fondo macchinari Veneto' }),
        bando('lazio-energia', 'Lazio', ['energia'], { titolo: 'Energia Lazio' }),
        bando('naz-chiuso', 'Nazionale', ['investimenti', 'digitale'], { titolo: 'Bando ormai chiuso', chiusura: '2026-11-30' })
    ];
    sitoBandi = fileBandi(bandi);

    let c = await RISCONTRI.giro(db);
    esigi(c.richieste === 3 && c.conRiscontri === 2 && c.nuovi === 2 && c.mail === 1 && c.bandi === 3, 'il primo giro guarda le richieste aperte (non quella evasa) e i bandi non chiusi', JSON.stringify(c));
    esigi(spedite.length === 1 && spedite[0].to === DUE, 'parte UNA mail, ai referenti dei bandi', spedite.map(m => m.to).join(' | '));
    const m = spedite[0] || { html: '', text: '', subject: '' };
    esigi(/2 bandi riconducibili a 2 richieste/.test(m.subject), 'l\'oggetto dice quanti bandi e quante richieste', m.subject);
    esigi(m.html.includes('Officine Venete Srl') && m.html.includes('Fondo macchinari Veneto') && m.html.includes('Studio Laziale') && m.html.includes('Voucher digitale nazionale'),
        'dentro: ogni impresa con il suo bando');
    esigi(!m.html.includes('Energia Lazio') && !m.html.includes('Bando ormai chiuso') && !m.html.includes('Gia Servita') && !m.html.includes('Senza Bandi'),
        'non ci sono il bando di un\'altra regione, quello chiuso, la richiesta evasa e quella senza riscontri');
    esigi(m.html.includes('https://nextgenerationbusiness.it/bandi/#veneto-macchinari') && m.html.includes('Perché: Investimenti produttivi') && m.html.includes('Aperto fino al 31/03/2027'),
        'di ogni bando: il collegamento alla scheda, il perche\' e fino a quando e\' aperto');
    esigi(/indicazione da verificare/.test(m.html) && /indicazione da verificare/.test(m.text) && m.text.includes('Fondo macchinari Veneto'), 'e dice che e\' un\'indicazione da verificare, anche nel testo semplice');
    let v = dati.get('radarBandi/' + veneto), l = dati.get('radarBandi/' + lazio);
    esigi(v.riscontri.length === 1 && v.riscontri[0].id === 'veneto-macchinari' && v.riscontri[0].comuni.join() === 'investimenti' && v.riscontri[0].dal === orologio && v.riscontriAvvisati.join() === 'veneto-macchinari'
        && l.riscontri[0].id === 'naz-digitale' && l.riscontri[0].chiusura === '2027-03-31', 'sulla richiesta restano i bandi riconducibili e quelli gia\' segnalati');
    esigi(!dati.get('radarBandi/' + idDi('chiusa@cliente.it')).riscontri && !dati.get('radarBandi/' + idDi('niente@cliente.it')).riscontri, 'le altre richieste non vengono toccate');
    esigi(v.stato === 'nuova' && v.azienda === 'Officine Venete Srl' && v.storia.length === 1, 'e della richiesta non cambia altro');
    const el = await inElenco('sara@spaceup.it');
    esigi(el.richieste.find(x => x.id === veneto).riscontri[0].titolo === 'Fondo macchinari Veneto' && el.richieste.find(x => x.id === veneto).riscontri[0].perche.join() === 'Investimenti produttivi'
        && el.confronto.quando === orologio, 'l\'area riservata li legge nell\'elenco, con il perche\' in chiaro e l\'ora dell\'ultimo confronto');

    // lo stesso giorno: niente
    spedite = []; lettureDelSito = 0;
    c = await RISCONTRI.giro(db);
    esigi(c.giaFatto === true && spedite.length === 0 && lettureDelSito === 0, 'un secondo giro nello stesso giorno non fa niente: nemmeno legge il sito');

    // il giorno dopo, senza novita': nessuna mail e nessuna scrittura
    avanza(UN_GIORNO);
    const primaDel = JSON.stringify(dati.get('radarBandi/' + veneto));
    c = await RISCONTRI.giro(db);
    esigi(c.mail === 0 && c.nuovi === 0 && spedite.length === 0 && JSON.stringify(dati.get('radarBandi/' + veneto)) === primaDel, 'il giorno dopo, senza bandi nuovi: nessuna mail, e la richiesta non viene riscritta', JSON.stringify(c));

    // esce un bando nuovo: si segnala solo quello
    avanza(UN_GIORNO);
    bandi = bandi.concat([bando('naz-energia', 'Nazionale', ['energia', 'export'], { titolo: 'Transizione energetica', apertura: '2027-02-01' })]);
    sitoBandi = fileBandi(bandi);
    c = await RISCONTRI.giro(db);
    esigi(c.mail === 1 && c.nuovi === 1 && spedite.length === 1 && /1 bando riconducibile a 1 richiesta - Officine Venete Srl/.test(spedite[0].subject), 'esce un bando nuovo: un avviso, per quello solo', JSON.stringify(c) + ' ' + (spedite[0] || {}).subject);
    esigi(spedite[0].html.includes('Transizione energetica') && spedite[0].html.includes('Apre il 01/02/2027') && !spedite[0].html.includes('Fondo macchinari Veneto') && !spedite[0].html.includes('Studio Laziale'),
        'nella mail c\'e\' solo il bando nuovo, non quelli gia\' segnalati');
    v = dati.get('radarBandi/' + veneto);
    esigi(v.riscontri.map(x => x.id).join() === 'naz-energia,veneto-macchinari' && v.riscontriAvvisati.join() === 'veneto-macchinari,naz-energia' && v.riscontri[1].dal < v.riscontri[0].dal,
        'sulla richiesta ora sono due, ciascuno con il giorno in cui e\' stato trovato', v.riscontri.map(x => x.id).join());

    // un bando si chiude: esce dai riscontri, senza avvisi; se riapre con lo stesso nome non si risegnala
    avanza(UN_GIORNO); spedite = [];
    bandi = bandi.map(b => b.id === 'veneto-macchinari' ? Object.assign({}, b, { chiusura: '2026-12-10' }) : b);
    sitoBandi = fileBandi(bandi);
    c = await RISCONTRI.giro(db);
    v = dati.get('radarBandi/' + veneto);
    esigi(c.mail === 0 && spedite.length === 0 && v.riscontri.map(x => x.id).join() === 'naz-energia', 'un bando che si chiude esce dai riscontri della richiesta, senza avvisi');
    avanza(UN_GIORNO);
    sitoBandi = fileBandi(bandi.map(b => b.id === 'veneto-macchinari' ? Object.assign({}, b, { chiusura: '2027-06-30' }) : b));
    c = await RISCONTRI.giro(db);
    esigi(c.mail === 0 && spedite.length === 0 && dati.get('radarBandi/' + veneto).riscontri.length === 2, 'se viene prorogato torna fra i riscontri, ma non si segnala una seconda volta');

    // una richiesta nuova si confronta con tutti i bandi che ci sono gia'
    avanza(UN_GIORNO);
    await chiama(richiesta({ email: 'nuova@cliente.it', azienda: 'Appena Arrivata Srl', ambiti: ['digitale'], regione: 'sicilia' }));
    await condividiTutte();
    spedite = [];
    c = await RISCONTRI.giro(db);
    esigi(c.mail === 1 && spedite.length === 1 && spedite[0].to === DUE && spedite[0].html.includes('Appena Arrivata Srl') && spedite[0].html.includes('Voucher digitale nazionale') && !spedite[0].html.includes('Officine Venete'),
        'una richiesta arrivata dopo (e condivisa) si confronta con i bandi che ci sono gia\'');
});

prova('A chi va l\'avviso dei bandi: riservate e da smistare solo a chi smista, condivise a tutti i referenti', async () => {
    azzera();
    await chiama(richiesta({ email: 'riservata@cliente.it', azienda: 'Cliente Riservato Srl', ambiti: ['macchinari'], regione: 'veneto' }));
    avanza(60000);
    await chiama(richiesta({ email: 'di-tutti@cliente.it', azienda: 'Cliente Di Tutti Srl', ambiti: ['macchinari'], regione: 'veneto' }));
    avanza(60000);
    await chiama(richiesta({ email: 'in-attesa@cliente.it', azienda: 'Cliente In Attesa Srl', ambiti: ['macchinari'], regione: 'veneto' }));
    const riservata = idDi('riservata@cliente.it'), diTutti = idDi('di-tutti@cliente.it'), inAttesa = idDi('in-attesa@cliente.it');
    await smista(riservata, false);
    await smista(diTutti, true);
    sitoBandi = fileBandi([bando('veneto-macchinari', 'Veneto', ['investimenti'], { titolo: 'Fondo macchinari Veneto' })]);
    spedite = [];
    let c = await RISCONTRI.giro(db);
    const aiReferenti = spedite.find(m => m.to === DUE), aLui = spedite.find(m => m.to === SMISTA);
    esigi(c.mail === 2 && spedite.length === 2 && !!aiReferenti && !!aLui, 'due mail: una ai referenti dei bandi, una a chi smista', spedite.map(m => m.to).join(' | '));
    esigi(aiReferenti && aiReferenti.html.includes('Cliente Di Tutti Srl') && !/Cliente Riservato|Cliente In Attesa/.test(aiReferenti.html + aiReferenti.text + aiReferenti.subject)
        && !/riservata@cliente\.it|in-attesa@cliente\.it/.test(aiReferenti.html + aiReferenti.text), 'nella mail dei referenti c\'e\' solo la richiesta condivisa: della riservata e di quella da smistare ne\' il nome, ne\' i recapiti');
    esigi(aLui && aLui.html.includes('Cliente Riservato Srl') && aLui.html.includes('Cliente In Attesa Srl') && !aLui.html.includes('Cliente Di Tutti') && /\(solo per te\)/.test(aLui.subject)
        && /questa mail arriva solo a te/.test(aLui.html) && !/dott\.venturasara|a\.missori/.test(String(aLui.to) + String(aLui.cc || '') + String(aLui.bcc || '')),
        'quella di chi smista ha la riservata e quella ancora da smistare, lo dice, e non va a nessun altro', aLui && aLui.subject);
    esigi(aLui && /Cliente Riservato Srl[^<]*<span[^>]*>\(riservata a te\)/.test(aLui.html) && /Cliente In Attesa Srl[^<]*<span[^>]*>\(da smistare\)/.test(aLui.html) && /riservata a te/.test(aLui.text) && /da smistare/.test(aLui.text),
        '...e di ciascuna dice se e\' riservata o ancora da smistare');
    esigi(dati.get('radarBandi/' + riservata).riscontriAvvisatiSolo.join() === 'veneto-macchinari' && !(dati.get('radarBandi/' + riservata).riscontriAvvisati || []).length
        && dati.get('radarBandi/' + inAttesa).riscontriAvvisatiSolo.join() === 'veneto-macchinari' && dati.get('radarBandi/' + diTutti).riscontriAvvisati.join() === 'veneto-macchinari'
        && dati.get('radarBandi/' + riservata).riservata === SMISTA && dati.get('radarBandi/' + inAttesa).daSmistare === true, 'sulle richieste resta scritto a chi e\' stato detto, e il confronto non le smista da se\'');
    esigi((await inElenco(SMISTA)).richieste.find(x => x.id === riservata).riscontri.length === 1 && !JSON.stringify(await inElenco('sara@spaceup.it')).includes(riservata)
        && !JSON.stringify(await inElenco('sara@spaceup.it')).includes(inAttesa), 'i loro bandi li vede solo lui anche nell\'area');

    // il giorno dopo: niente di nuovo, nessuna mail
    avanza(UN_GIORNO); spedite = [];
    c = await RISCONTRI.giro(db);
    esigi(c.mail === 0 && spedite.length === 0, 'il giorno dopo, senza novita\', non parte niente a nessuno');

    // quella da smistare viene condivisa: il bando gia' detto solo a lui, al giro dopo, arriva anche agli altri
    await smista(inAttesa, true);
    avanza(UN_GIORNO); spedite = [];
    c = await RISCONTRI.giro(db);
    esigi(c.mail === 1 && spedite.length === 1 && spedite[0].to === DUE && spedite[0].html.includes('Cliente In Attesa Srl') && spedite[0].html.includes('Fondo macchinari Veneto')
        && !/Cliente Riservato|Cliente Di Tutti/.test(spedite[0].html), 'condivisa dopo: il bando che era stato detto solo a lui ora arriva a tutti i referenti, una volta', spedite.map(m => m.to + ' ' + m.subject).join(' | '));
    avanza(UN_GIORNO); spedite = [];
    esigi((await RISCONTRI.giro(db)).mail === 0 && spedite.length === 0, '...e poi basta');

    // quella condivisa torna riservata DOPO essere stata segnalata a tutti: i bandi nuovi, da li' in avanti, solo a lui
    avanza(UN_GIORNO);
    await smista(diTutti, false);
    sitoBandi = fileBandi([bando('veneto-macchinari', 'Veneto', ['investimenti']), bando('naz-investimenti', 'Nazionale', ['investimenti'], { titolo: 'Nuova Sabatini di prova' })]);
    spedite = [];
    c = await RISCONTRI.giro(db);
    const perLui = spedite.find(m => m.to === SMISTA) || { html: '' }, perTutti = spedite.find(m => m.to === DUE) || { html: '' };
    esigi(c.mail === 2 && spedite.length === 2 && perLui.html.includes('Cliente Di Tutti Srl') && perLui.html.includes('Cliente Riservato Srl') && perLui.html.includes('Nuova Sabatini di prova')
        && !perLui.html.includes('Fondo macchinari Veneto'), 'riservata anche l\'altra: il bando nuovo, per tutte e due, arriva solo a lui (e quello gia\' segnalato non si ripete)', spedite.map(m => m.to).join(' | '));
    esigi(perTutti.html.includes('Cliente In Attesa Srl') && perTutti.html.includes('Nuova Sabatini di prova') && !/Cliente Di Tutti|Cliente Riservato/.test(perTutti.html),
        '...e ai referenti arriva solo per la richiesta che e\' rimasta condivisa');
});

prova('Se il sito non risponde o la posta non parte non si perde niente, e si riprova', async () => {
    azzera();
    await chiama(richiesta({ email: 'veneto@cliente.it', azienda: 'Officine Venete Srl', ambiti: ['macchinari'], regione: 'veneto' }));
    await condividiTutte();
    const veneto = idDi('veneto@cliente.it');
    spedite = [];
    const silenzio = async fn => { const e = console.error, w = console.warn; console.error = () => { }; console.warn = () => { }; try { return await fn(); } finally { console.error = e; console.warn = w; } };
    let c = await silenzio(() => RISCONTRI.giro(db));
    esigi(!!c.erroreSito && spedite.length === 0 && !dati.get('radarBandi/' + veneto).riscontri && !(dati.get('meta/radarRiscontri') || {}).giorno, 'il sito non risponde: nessuna mail, niente di scritto, e il giorno resta aperto', JSON.stringify(c));
    sitoBandi = fileBandi([]);
    c = await silenzio(() => RISCONTRI.giro(db));
    esigi(/vuoto/.test(String(c.erroreSito)) && !(dati.get('meta/radarRiscontri') || {}).giorno, 'un elenco dei bandi vuoto non si prende per buono', JSON.stringify(c));
    sitoBandi = 'var BANDI = qualcosa();';
    c = await silenzio(() => RISCONTRI.giro(db));
    esigi(!!c.erroreSito, 'e nemmeno un file che non si legge');

    // la posta non parte: i bandi si scrivono lo stesso, l'avviso si riprova
    sitoBandi = fileBandi([bando('veneto-macchinari', 'Veneto', ['investimenti'], { titolo: 'Fondo macchinari Veneto' })]);
    mailGuasta = 1;
    c = await silenzio(() => RISCONTRI.giro(db));
    let v = dati.get('radarBandi/' + veneto);
    esigi(c.mailFallite === 1 && c.mail === 0 && spedite.length === 0 && v.riscontri.length === 1 && !(v.riscontriAvvisati || []).length && !dati.get('meta/radarRiscontri').giorno,
        'la posta non parte: il bando e\' scritto sulla richiesta, ma non risulta segnalato e il giorno resta aperto', JSON.stringify(c));
    c = await RISCONTRI.giro(db);
    v = dati.get('radarBandi/' + veneto);
    esigi(c.mail === 1 && spedite.length === 1 && v.riscontriAvvisati.join() === 'veneto-macchinari' && /^\d{4}-\d{2}-\d{2}$/.test(dati.get('meta/radarRiscontri').giorno), 'il giro dopo, nello stesso giorno, riprova e l\'avviso parte', JSON.stringify(c));
    esigi((await RISCONTRI.giro(db)).giaFatto === true && spedite.length === 1, 'poi il giorno e\' chiuso');

    // una richiesta cancellata mentre il giro gira non torna in archivio
    azzera();
    await chiama(richiesta({ email: 'veneto@cliente.it', azienda: 'Officine Venete Srl', ambiti: ['macchinari'], regione: 'veneto' }));
    await condividiTutte();
    const id = idDi('veneto@cliente.it');
    sitoBandi = fileBandi([bando('veneto-macchinari', 'Veneto', ['investimenti'])]);
    // la cancellazione arriva dopo la lettura dell'elenco e prima della scrittura: nel momento in cui parte la mail
    spedite = [];
    const veroPush = spedite.push.bind(spedite);
    spedite.push = (...a) => { dati.delete('radarBandi/' + id); return veroPush(...a); };
    c = await silenzio(() => RISCONTRI.giro(db));
    esigi(!dati.has('radarBandi/' + id) && c.mail === 1 && spedite.length === 1, 'una richiesta cancellata durante il giro non ricompare come scheda vuota', JSON.stringify(c));

    // condivisa con la posta giu': la richiesta e' condivisa lo stesso, e l'inoltro agli altri referenti lo ritenta il giro
    azzera();
    await chiama(richiesta({ email: 'lazio@cliente.it', azienda: 'Studio Laziale', ambiti: ['altro'], regione: 'lazio' }));
    const lazio = idDi('lazio@cliente.it');
    sitoBandi = fileBandi([bando('veneto-macchinari', 'Veneto', ['investimenti'])]);
    spedite = []; mailGuasta = 1;
    const cond = await silenzio(() => smista(lazio, true));
    esigi(cond.stato === 200 && cond.corpo.inoltro === 'non-partito' && cond.corpo.richiesta.daInoltrare === true && spedite.length === 0 && dati.get('radarBandi/' + lazio).altriAvvisati === false
        && dati.get('radarBandi/' + lazio).daSmistare === false && (await inElenco('sara@spaceup.it')).richieste.length === 1,
        'condivisa con la posta giu\': la vedono lo stesso, e resta scritto che la mail agli altri referenti non e\' partita', JSON.stringify(cond.corpo).slice(0, 160));
    mailGuasta = 1;
    c = await silenzio(() => RISCONTRI.giro(db));
    esigi(c.inoltri === 0 && c.mailFallite === 1 && spedite.length === 0 && !dati.get('meta/radarRiscontri').giorno, 'il giro del mattino riprova; se la posta e\' ancora giu\' il giorno resta aperto', JSON.stringify(c));
    c = await RISCONTRI.giro(db);
    esigi(c.inoltri === 1 && c.mailFallite === 0 && spedite.length === 1 && spedite[0].to === DUE && spedite[0].replyTo === 'lazio@cliente.it' && /è stata condivisa/.test(spedite[0].html)
        && dati.get('radarBandi/' + lazio).altriAvvisati === true && dati.get('radarBandi/' + lazio).inoltrata > 0, 'al giro dopo l\'inoltro parte, ed e\' la mail della richiesta', JSON.stringify(c));
    avanza(UN_GIORNO); spedite = [];
    c = await RISCONTRI.giro(db);
    esigi(c.inoltri === 0 && spedite.length === 0, 'una volta sola');
    // una richiesta riservata, o ancora da smistare, il giro non la inoltra mai
    await chiama(richiesta({ email: 'mia@cliente.it', azienda: 'Solo Mia Srl', ambiti: ['altro'], regione: 'lazio' }));
    avanza(60000);
    await chiama(richiesta({ email: 'attesa@cliente.it', azienda: 'In Attesa Srl', ambiti: ['altro'], regione: 'lazio' }));
    await smista(idDi('mia@cliente.it'), false);
    avanza(UN_GIORNO); spedite = [];
    c = await RISCONTRI.giro(db);
    esigi(c.inoltri === 0 && spedite.length === 0 && dati.get('radarBandi/' + idDi('mia@cliente.it')).altriAvvisati === false && dati.get('radarBandi/' + idDi('attesa@cliente.it')).altriAvvisati === false,
        'una richiesta riservata, o ancora da smistare, il giro non la inoltra a nessuno', JSON.stringify(c));
});

prova('Il confronto a mano dall\'area riservata e il lavoro programmato', async () => {
    azzera();
    await chiama(richiesta({ email: 'veneto@cliente.it', azienda: 'Officine Venete Srl', ambiti: ['macchinari'], regione: 'veneto' }));
    sitoBandi = fileBandi([bando('veneto-macchinari', 'Veneto', ['investimenti'])]);
    dati.set('radarEsterni/consulente@fuori.it', { email: 'consulente@fuori.it', nome: 'Consulente Esterno', attivo: true, creato: 1 });
    spedite = [];
    for (const chi of ['sara@spaceup.it', 'consulente@fuori.it', 'collega@revilaw.it', '']) {
        const no = await dallArea(chi, { azione: 'confronta' });
        esigi((no.stato === 403 || no.stato === 401) && spedite.length === 0 && lettureDelSito === 0, (chi || 'chi non ha accesso') + ' non puo\' far partire il confronto', String(no.stato));
    }
    let r = await dallArea('staff@revilaw.it', { azione: 'confronta' });
    esigi(r.stato === 200 && r.corpo.conti.nuovi === 1 && spedite.length === 1, 'l\'amministratore lo fa partire a mano: confronta e avvisa', JSON.stringify(r.corpo));
    r = await dallArea('staff@revilaw.it', { azione: 'confronta' });
    esigi(r.stato === 429 && /appena stato fatto/.test(r.corpo.msg) && spedite.length === 1, 'due volte di fila no: c\'e\' una pausa di un paio di minuti', JSON.stringify(r.corpo));
    avanza(RISCONTRI.PAUSA_A_MANO_MS + 1000);
    r = await dallArea('staff@revilaw.it', { azione: 'confronta' });
    esigi(r.stato === 200 && r.corpo.conti.nuovi === 0 && spedite.length === 1, 'rifatto dopo la pausa, anche nello stesso giorno: confronta di nuovo, ma non risegnala', JSON.stringify(r.corpo));
    sitoBandi = null; avanza(RISCONTRI.PAUSA_A_MANO_MS + 1000);
    r = await dallArea('staff@revilaw.it', { azione: 'confronta' });
    esigi(r.stato === 502 && /bandi dal sito/.test(r.corpo.msg), 'se il sito non risponde lo dice', JSON.stringify(r.corpo));

    // il lavoro programmato: solo con il segreto
    const lancia = async intestazioni => {
        let stato = 0, corpo = null;
        const res = { setHeader() { }, status(s) { stato = s; return res; }, json(c) { corpo = c; return res; }, end() { return res; } };
        const e = console.error, w = console.warn, l = console.log; console.error = console.warn = console.log = () => { };
        try { await lavoroProgrammato({ method: 'GET', headers: intestazioni || {} }, res); } finally { console.error = e; console.warn = w; console.log = l; }
        return { stato: stato, corpo: corpo || {} };
    };
    delete process.env.CRON_SECRET;
    esigi((await lancia({ authorization: 'Bearer ' })).stato === 401, 'senza CRON_SECRET configurato il lavoro programmato non parte');
    process.env.CRON_SECRET = 'segreto-del-cron';
    esigi((await lancia({})).stato === 401 && (await lancia({ authorization: 'Bearer sbagliato' })).stato === 401, 'ne\' senza il segreto, ne\' con quello sbagliato');
    azzera();
    await chiama(richiesta({ email: 'veneto@cliente.it', azienda: 'Officine Venete Srl', ambiti: ['macchinari'], regione: 'veneto' }));
    sitoBandi = fileBandi([bando('veneto-macchinari', 'Veneto', ['investimenti'])]);
    spedite = [];
    r = await lancia({ authorization: 'Bearer segreto-del-cron' });
    esigi(r.stato === 200 && r.corpo.ok === true && r.corpo.mail === 1 && spedite.length === 1, 'con il segreto fa il confronto e avvisa', JSON.stringify(r.corpo));
    r = await lancia({ authorization: 'Bearer segreto-del-cron' });
    esigi(r.stato === 200 && r.corpo.giaFatto === true && spedite.length === 1, 'le altre volte, nello stesso giorno, trova il lavoro gia\' fatto');
    delete process.env.CRON_SECRET;

    const vercel = JSON.parse(fs.readFileSync(path.join(RADICE, 'vercel.json'), 'utf8'));
    const cron = vercel.crons.filter(x => x.path === '/api/radar-riscontri');
    const campi = cron.length === 1 ? cron[0].schedule.split(' ') : [];
    esigi(cron.length === 1 && campi.length === 5 && /^\d+$/.test(campi[0]) && campi[1].split(',').every(h => Number(h) >= 5 && Number(h) <= 11) && campi.slice(2).join(' ') === '* * *',
        'e\' programmato in vercel.json: ogni giorno, di mattina', JSON.stringify(cron));
    esigi(!!vercel.functions['api/radar-riscontri.js'] && fs.existsSync(path.join(RADICE, 'api/radar-riscontri.js')), 'con la sua funzione');
});

prova('La pagina e il servizio hanno le stesse voci', async () => {
    const file = path.join(RADICE, '..', 'bandi', 'radar', 'index.html');
    if (!fs.existsSync(file)) { esigi(false, 'la pagina bandi/radar/index.html esiste'); return; }
    const html = fs.readFileSync(file, 'utf8');
    const valoriDi = id => {
        const m = new RegExp('<select[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</select>').exec(html);
        return m ? [...m[1].matchAll(/<option value="([^"]*)"/g)].map(x => x[1]).filter(Boolean) : null;
    };
    const uguali = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const ambiti = [...html.matchAll(/<input[^>]*name="ambiti"[^>]*value="([^"]+)"/g)].map(x => x[1]);
    esigi(uguali(ambiti, Object.keys(R.AMBITI)), 'gli ambiti', ambiti.join(','));
    esigi(uguali(valoriDi('importo'), Object.keys(R.IMPORTI)), 'gli importi', String(valoriDi('importo')));
    esigi(uguali(valoriDi('tempi'), Object.keys(R.TEMPI)), 'i tempi', String(valoriDi('tempi')));
    esigi(uguali(valoriDi('regione'), Object.keys(R.REGIONI)), 'le regioni', String(valoriDi('regione')));
    esigi(uguali(valoriDi('dimensione'), Object.keys(R.DIMENSIONI)), 'le dimensioni', String(valoriDi('dimensione')));
    esigi(uguali(valoriDi('ricavi'), Object.keys(R.RICAVI)), 'i ricavi', String(valoriDi('ricavi')));
    esigi(uguali(valoriDi('polizza'), Object.keys(R.POLIZZE)), 'la polizza catastrofale', String(valoriDi('polizza')));
    esigi(uguali(valoriDi('forma'), Object.keys(R.FORME)), 'le forme giuridiche', String(valoriDi('forma')));
    esigi(uguali(valoriDi('anni'), Object.keys(R.ANZIANITA)), 'l\'anzianita\'', String(valoriDi('anni')));
    esigi(uguali(valoriDi('deminimis'), Object.keys(R.DEMINIMIS)), 'il de minimis', String(valoriDi('deminimis')));
    esigi(uguali(valoriDi('durc'), Object.keys(R.DURC)), 'il DURC', String(valoriDi('durc')));
    const caselle = nome => [...html.matchAll(new RegExp('<input[^>]*name="' + nome + '"[^>]*value="([^"]+)"><span>([^<]*)</span>', 'g'))].map(x => [x[1], x[2]]);
    esigi(uguali(caselle('certificazioni'), Object.entries(R.CERTIFICAZIONI)), 'le certificazioni, con le loro etichette', JSON.stringify(caselle('certificazioni')));
    esigi(uguali(caselle('profilo'), Object.entries(R.PROFILI)), 'le caratteristiche dell\'impresa, con le loro etichette', JSON.stringify(caselle('profilo')));
    const obbligatori = ['importo', 'tempi', 'regione', 'dimensione', 'ricavi', 'polizza'].filter(id => new RegExp('<select id="' + id + '"[^>]* required').test(html));
    esigi(obbligatori.length === 6 && !/<select id="(forma|anni|deminimis|durc)"[^>]* required/.test(html), 'obbligatori nella pagina gli stessi campi che il servizio pretende', obbligatori.join(','));
    const contatti = [...html.matchAll(/<input[^>]*name="contatto"[^>]*value="([^"]+)"/g)].map(x => x[1]);
    esigi(uguali(contatti, Object.keys(R.CONTATTI)), 'i modi di contatto', contatti.join(','));
    // anche le etichette: quello che la persona sceglie e' quello che leggiamo noi
    const etichetta = (re) => { const m = re.exec(html); return m ? m[1].replace(/\s+/g, ' ').trim().replace(/&#39;|&apos;/g, '\'').replace(/&amp;/g, '&') : ''; };
    const diverse = [];
    Object.keys(R.IMPORTI).forEach(k => { const t = etichetta(new RegExp('<option value="' + k + '">([^<]*)</option>')); if (t !== R.IMPORTI[k]) diverse.push(k + '=' + t); });
    Object.keys(R.TEMPI).forEach(k => { const t = etichetta(new RegExp('<option value="' + k + '">([^<]*)</option>')); if (t !== R.TEMPI[k]) diverse.push(k + '=' + t); });
    Object.keys(R.DIMENSIONI).forEach(k => { const t = etichetta(new RegExp('<option value="' + k + '">([^<]*)</option>')); if (t !== R.DIMENSIONI[k]) diverse.push(k + '=' + t); });
    Object.keys(R.REGIONI).forEach(k => { const t = etichetta(new RegExp('<option value="' + k + '">([^<]*)</option>')); if (t !== R.REGIONI[k]) diverse.push(k + '=' + t); });
    // le chiavi di questi elenchi si ripetono da una tendina all'altra ("nessuno", "non-so"): si guarda dentro la tendina giusta
    const inTendina = (id, elenco) => {
        const m = new RegExp('<select[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</select>').exec(html);
        const dentro = m ? m[1] : '';
        Object.keys(elenco).forEach(k => {
            const o = new RegExp('<option value="' + k + '">([^<]*)</option>').exec(dentro);
            const t = o ? o[1].replace(/\s+/g, ' ').trim().replace(/&#39;|&apos;/g, '\'').replace(/&amp;/g, '&') : '';
            if (t !== elenco[k]) diverse.push(id + ':' + k + '=' + t);
        });
    };
    inTendina('ricavi', R.RICAVI); inTendina('polizza', R.POLIZZE); inTendina('forma', R.FORME);
    inTendina('anni', R.ANZIANITA); inTendina('deminimis', R.DEMINIMIS); inTendina('durc', R.DURC);
    esigi(diverse.length === 0, 'e le stesse etichette nelle tendine', diverse.join(' | '));
});

prova('Ogni campo del questionario ha la sua descrizione', async () => {
    const html = fs.readFileSync(path.join(RADICE, '..', 'bandi', 'radar', 'index.html'), 'utf8');
    const modulo = (/<form id="radarForm"[\s\S]*?<\/form>/.exec(html) || [''])[0];
    const pulito = t => String(t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const descrizione = id => { const m = new RegExp('<(span|p)[^>]*id="' + id + '"[^>]*>([\\s\\S]*?)</\\1>').exec(modulo); return m ? pulito(m[2]) : ''; };
    // nome e cognome si spiegano da soli (li presenta l'introduzione del blocco); il campo
    // nascosto non lo vede nessuno; il consenso al servizio e' gia' una frase intera
    const SENZA = ['nome', 'cognome', 'sito', 'privacy'];
    const campi = [...modulo.matchAll(/<(input|select|textarea)\b([^>]*)>/g)].map(m => m[2]).filter(a => /\bid="/.test(a))
        .map(a => ({ id: /\bid="([^"]+)"/.exec(a)[1], descritto: (/aria-describedby="([^"]*)"/.exec(a) || ['', ''])[1].split(/\s+/) }))
        .filter(c => !SENZA.includes(c.id));
    esigi(campi.length >= 18, 'i campi del modulo si leggono', String(campi.length));
    const muti = campi.filter(c => { const a = c.descritto.find(x => /Aiuto$/.test(x)); return !a || descrizione(a).length < 20; }).map(c => c.id);
    esigi(muti.length === 0, 'ogni campo ha una descrizione, e chi usa un lettore di schermo la sente (aria-describedby)', muti.join(', '));
    // i gruppi di caselle: la descrizione sta sul gruppo
    const gruppi = [...modulo.matchAll(/<fieldset\b([^>]*)>/g)].map(m => (/aria-describedby="([^"]*)"/.exec(m[1]) || ['', ''])[1].split(/\s+/).find(x => /Aiuto$/.test(x)) || '');
    esigi(gruppi.length === 4 && gruppi.every(a => descrizione(a).length >= 20), 'e cosi\' i quattro gruppi di scelte (investimento, certificazioni, caratteristiche, contatto)', gruppi.join(','));
    const blocchi = [...modulo.matchAll(/<p class="radar-blocco-intro">([\s\S]*?)<\/p>/g)].map(m => pulito(m[1]));
    esigi(blocchi.length === 4 && blocchi.every(t => t.length >= 40), 'ogni blocco comincia dicendo che cosa si chiede e perche\'', String(blocchi.length));
    // le descrizioni non contraddicono le regole del servizio
    esigi(/300\.000 €/.test(descrizione('deminimisAiuto')) && /obbligatori[ao]/.test(descrizione('polizzaAiuto')) && /obbligatorio/.test(descrizione('contattoAiuto')),
        'le descrizioni dicono le regole giuste (tetto de minimis, polizza obbligatoria, telefono obbligatorio per chi vuole essere chiamato)');
    esigi(!/space\s*up/i.test(html), 'e la pagina non nomina i consulenti che collaborano al servizio');
});

prova('La newsletter dei bandi nel questionario: un consenso a parte, con il testo di /bandi/', async () => {
    const radar = fs.readFileSync(path.join(RADICE, '..', 'bandi', 'radar', 'index.html'), 'utf8');
    const bandi = fs.readFileSync(path.join(RADICE, '..', 'bandi', 'index.html'), 'utf8');
    const leggimi = fs.readFileSync(path.join(RADICE, 'README.md'), 'utf8').replace(/\s+/g, ' ');
    const pulito = t => String(t || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const casella = (/<input\b[^>]*id="newsletter"[^>]*>/.exec(radar) || [''])[0];
    esigi(!!casella && /type="checkbox"/.test(casella) && !/\bchecked\b/.test(casella) && !/\brequired\b/.test(casella),
        'la casella c\'e\', non e\' gia\' spuntata e non e\' obbligatoria', casella);
    const qui = pulito((/<label for="newsletter">([\s\S]*?)<\/label>/.exec(radar) || ['', ''])[1]);
    const la = pulito((/<input[^>]*id="nlPrivacy"[^>]*>\s*<span>([\s\S]*?)<\/span>/.exec(bandi) || ['', ''])[1]);
    esigi(qui.length > 60 && qui === la, 'il testo del consenso e\' quello del modulo di /bandi/, parola per parola', qui + ' || ' + la);
    esigi(leggimi.includes(qui.replace(/\.$/, '')) && leggimi.includes(require('../lib/newsletter-bandi').VERSIONE_CONSENSO),
        'ed e\' quello scritto nel README accanto alla versione del consenso');
    esigi(/ricevere via email/.test(qui) && /trattamento dei miei dati/.test(qui), 'dice che cosa si riceve e che si acconsente al trattamento');
    esigi(/<label for="newsletter">[\s\S]*?href="https:\/\/www\.iubenda\.com\/privacy-policy\/40996386"/.test(radar), 'con il collegamento alla privacy policy');
    const riquadro = pulito((/<div class="radar-nl"[\s\S]*?<\/div>\s*<\/div>/.exec(radar) || [''])[0]);
    esigi(/facoltativ/.test(riquadro) && /ti cancelli quando vuoi/.test(riquadro) && /confermare/.test(riquadro),
        'il riquadro dice che e\' facoltativa, che ci si cancella quando si vuole e che serve la conferma dalla mail', riquadro.slice(0, 160));
    // prima viene il consenso al servizio, poi (separato) quello alla newsletter
    esigi(radar.indexOf('id="privacy"') > 0 && radar.indexOf('id="privacy"') < radar.indexOf('id="newsletter"')
        && !/id="privacy"[^>]*>\s*<label[^>]*>[^<]*newsletter/i.test(radar), 'due consensi distinti: quello al servizio non porta con se\' la newsletter');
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
