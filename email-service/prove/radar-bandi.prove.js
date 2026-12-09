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
global.fetch = async (url, opz) => {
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
process.env.APP_BASE_URL = 'https://nextgenerationbusiness.it';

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
    dati.clear(); accessi.clear(); spedite = []; mailGuasta = 0; gettoniVisti = [];
    dati.set('utenti/staff@revilaw.it', { attivo: true, ruolo: 'admin', nome: 'Staff' });
    dati.set('utenti/sara@spaceup.it', { attivo: true, ruolo: 'staff', nome: 'Sara', radar: true });
    dati.set('utenti/newsletter@revilaw.it', { attivo: true, ruolo: 'staff', newsletter: true });
    dati.set('utenti/collega@revilaw.it', { attivo: true, ruolo: 'staff' });
    dati.set('utenti/spento@revilaw.it', { attivo: false, ruolo: 'admin' });
}
const DUE = 'a.missori@emvas.tax, dott.venturasara@gmail.com';

const prove = [];
function prova(titolo, fn) { prove.push({ titolo: titolo, fn: fn }); }

prova('La richiesta si salva, arriva ai due destinatari e la ricevuta non ripete i testi liberi', async () => {
    azzera();
    const r = await chiama(richiesta());
    esigi(r.stato === 200 && JSON.stringify(r.corpo) === '{"ok":true}', 'risposta: ok, e nient\'altro', JSON.stringify(r.corpo));
    const d = richieste();
    esigi(d.length === 1 && d[0].email === 'lucia@officine.it' && JSON.stringify(d[0].ambiti) === '["macchinari","energia"]'
        && d[0].importo === '200-500' && d[0].tempi === '3-6' && d[0].regione === 'veneto' && d[0].dimensione === 'piccola'
        && /\nCon <b>/.test(d[0].note), 'salvata in radarBandi, con le chiavi delle risposte e gli a capo delle note', JSON.stringify(d[0]));
    esigi(d[0].stato === 'nuova' && d[0].storia.length === 1 && d[0].storia[0].stato === 'nuova' && d[0].storia[0].da === 'sito'
        && d[0].privacy === true && d[0].consenso.versione === 'radar-bandi-1', 'nasce "nuova", con la storia e il consenso');
    esigi(d[0].avvisati === 2 && d[0].confermato === true, 'con l\'esito delle due mail');
    const interna = spedite.find(m => m.to === DUE) || {};
    esigi(spedite.length === 2 && interna.replyTo === 'lucia@officine.it', 'a a.missori@emvas.tax e dott.venturasara@gmail.com, e "Rispondi" scrive a Lucia', spedite.map(m => m.to).join(' | '));
    esigi(interna.subject === 'Radar Bandi - Officine Bianchi Srl - Macchinari, impianti e attrezzature e altro', 'oggetto: azienda e primo ambito', interna.subject);
    esigi(/Macchinari, impianti e attrezzature; Energia, fotovoltaico ed efficienza/.test(interna.text) && /Da 200\.000 a 500\.000 €/.test(interna.text)
        && /Fra 3 e 6 mesi/.test(interna.text) && /Veneto/.test(interna.text) && /Da 10 a 49 \(piccola impresa\)/.test(interna.text)
        && /Ricavi ultimo esercizio: Da 2 a 10 milioni €/.test(interna.text) && /Polizza catastrofale: Sì, già stipulata/.test(interna.text)
        && /Meccanica di precisione/.test(interna.text) && /333 1234567/.test(interna.text) && /Amministratore/.test(interna.text), 'con tutte le risposte, scritte per esteso');
    esigi(/nuova linea di tornitura/.test(interna.html) && /Con &lt;b&gt;fotovoltaico&lt;\/b&gt;/.test(interna.html) && /<br>Con/.test(interna.html)
        && /^<!doctype html>/.test(interna.html), 'le note ci sono, con l\'HTML neutralizzato e gli a capo');
    esigi(/area-riservata/.test(interna.html) && /Radar Bandi/.test(interna.html), 'e rimanda alla sezione dell\'area riservata');
    const ric = spedite.find(m => m.to === 'lucia@officine.it') || {};
    esigi(/^Radar Bandi: da ora i bandi li seguiamo noi/.test(ric.subject) && ric.replyTo === DUE, 'la ricevuta a Lucia, con "Rispondi" verso chi segue i bandi', ric.subject);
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
    const interna = spedite.find(m => m.to === DUE) || {};
    esigi(/L'IMPRESA/.test(interna.text) && /Partita IVA: 12345678903/.test(interna.text) && /Forma giuridica: Società di capitali/.test(interna.text)
        && /Attiva da: Più di 5 anni/.test(interna.text) && /Codice ATECO: 25\.62\.00/.test(interna.text), 'nella mail a noi c\'e\' il blocco dell\'impresa', interna.text);
    esigi(/Certificazioni: ISO 9001 \(qualità\); ISO 14001 \(ambiente\); IATF 16949/.test(interna.text) && /Caratteristiche: Impresa femminile; Impresa artigiana/.test(interna.text)
        && /De minimis, ultimi tre anni: Meno di 100\.000 €/.test(interna.text) && /DURC: In regola/.test(interna.text), '...con certificazioni (anche quelle scritte a mano), caratteristiche, de minimis e DURC');
    esigi(/L&#39;impresa/.test(interna.html) && /ISO 9001/.test(interna.html) && !/<b>/.test(interna.html.split('25.62.00')[1].slice(0, 20)), '...anche nella versione in HTML');
    const ric = spedite.find(m => m.to === 'lucia@officine.it') || {};
    esigi(!/12345678903|IATF|25\.62|ISO 9001|milioni/.test(ric.html + ric.text), 'la ricevuta al cliente non ripete i dati dell\'impresa');

    r = await chiama(richiesta({ email: 'senza@polizza.it', polizza: 'no', certificazioni: ['nessuna'], ricavi: 'nessuno', dimensione: 'da-costituire' }));
    const senza = spedite.filter(m => m.to === DUE).pop() || {};
    const dn = richieste().find(x => x.email === 'senza@polizza.it') || {};
    esigi(r.corpo.ok === true && /Polizza catastrofale: No, non ancora \(da verificare: per molti incentivi è un requisito di accesso\)/.test(senza.text), 'senza polizza: la mail a noi lo segnala', senza.text);
    esigi(JSON.stringify(dn.certificazioni) === '["nessuna"]' && /Certificazioni: Nessuna/.test(senza.text) && /Nessun bilancio ancora/.test(senza.text), '"nessuna certificazione" e\' una risposta, e si legge');

    r = await chiama(richiesta({ email: 'minimo@officine.it', piva: '', forma: '', anni: '', ateco: '', deminimis: '', durc: '', certificazioni: [], certificazioniAltre: '', profilo: [] }));
    const dm = richieste().find(x => x.email === 'minimo@officine.it') || {};
    const minima = spedite.filter(m => m.to === DUE).pop() || {};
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

prova('Con la posta giu\' la richiesta e\' salva; BANDI_DESTINATARI cambia i destinatari', async () => {
    azzera();
    mailGuasta = 2;
    let r = await chiama(richiesta());
    let d = richieste()[0] || {};
    esigi(r.corpo.ok === true && d.avvisati === 0 && d.confermato === false && spedite.length === 0, 'posta giu\': "ok", richiesta salva, esito delle mail a zero');
    process.env.BANDI_DESTINATARI = 'bandi@studio.it; ALTRO@studio.it, non-un-indirizzo';
    try {
        r = await chiama(richiesta({ email: 'due@officine.it' }));
        const interna = spedite.find(m => m.replyTo === 'due@officine.it') || {};
        esigi(r.corpo.ok === true && interna.to === 'bandi@studio.it, altro@studio.it', 'i destinatari sono quelli di BANDI_DESTINATARI, gli stessi delle richieste dei bandi', interna.to);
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
        const interna = spedite.find(m => m.to === DUE) || {};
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
    let r = await dallArea('sara@spaceup.it', { azione: 'elenco' });
    const el = r.corpo.richieste || [];
    esigi(el.length === 2 && el[0].azienda === 'Seconda Srl' && el[1].azienda === 'Prima Srl', 'dalla piu\' recente', el.map(x => x.azienda).join(', '));
    esigi(r.corpo.conti.nuova === 2 && r.corpo.conti.evasa === 0 && r.corpo.etichette.ambiti.export === 'Internazionalizzazione e fiere'
        && r.corpo.etichette.stati['in-monitoraggio'] === 'In monitoraggio' && r.corpo.destinatari.length === 2, 'con i conti per stato, le etichette e i destinatari delle mail');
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
