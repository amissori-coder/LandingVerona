/* ============================================================
   PROVE - api/invia-comunicazione.js
   ------------------------------------------------------------
       node prove/invia-comunicazione.prove.js

   Niente da installare: Firestore, l'accesso e il server di posta
   sono finti e stanno qui dentro. Esce con 1 se qualcosa e' rosso.

   COSA DIMOSTRANO. Dal compositore delle comunicazioni chi scrive
   sceglie COME la mail arriva a piu' destinatari:
   - separatamente (il comportamento di sempre): nessuno vede gli
     altri, con una mail a testa se ci sono le variabili personali
     e un invio solo in copia nascosta se non ci sono;
   - un'unica mail a tutti (destinatariVisibili: true): gli
     indirizzi stanno nel campo "A", in chiaro, e chi scrive e' in
     copia.
   Qui si verifica che ognuna delle due strade porti dove deve, e
   soprattutto che la seconda non si apra da sola: senza la scelta
   esplicita gli indirizzi restano nascosti, e a un Revisore non
   basta chiederla.
   ============================================================ */
'use strict';
const Module = require('module');
const path = require('path');

// ---------- Firestore finto ----------
const dati = new Map();
function doc(chiave) {
    const self = {
        get: async () => ({ exists: dati.has(chiave), id: chiave.split('/').pop(), data: () => dati.get(chiave), ref: self }),
        set: async (patch, opz) => { dati.set(chiave, Object.assign({}, (opz && opz.merge) ? dati.get(chiave) : {}, patch)); }
    };
    return self;
}
const db = {
    collection: (nome) => ({ doc: (id) => doc(nome + '/' + id) }),
    runTransaction: async (fn) => {
        const scritture = [];
        const esito = await fn({ get: (r) => r.get(), set: (r, p, o) => { scritture.push([r, p, o]); } });
        for (const [r, p, o] of scritture) await r.set(p, o);
        return esito;
    }
};
// il gettone di accesso finto e' l'indirizzo stesso: 'gettone:<email>'
const admin = {
    apps: [],
    initializeApp: () => { admin.apps.push({}); },
    credential: { cert: (c) => c },
    auth: () => ({
        verifyIdToken: async (t) => {
            const m = /^gettone:(.+)$/.exec(String(t || ''));
            if (!m) throw new Error('gettone non valido');
            return { email: m[1] };
        }
    }),
    firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => 0 } })
};

// ---------- SMTP finto ----------
const posta = [];
const nodemailer = { createTransport: () => ({ sendMail: async (msg) => { posta.push(msg); return { response: '250 ok', rejected: [] }; } }) };

// ---------- intercetta i require ----------
const veroRequire = Module.prototype.require;
Module.prototype.require = function (nome) {
    if (nome === 'firebase-admin') return admin;
    if (nome === 'nodemailer') return nodemailer;
    return veroRequire.apply(this, arguments);
};

process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ private_key: 'x', client_email: 'y' });
process.env.SMTP_FROM_EMAIL = 'noreply@ngb.it';
process.env.SMTP_FROM_NAME = 'Revilaw S.p.A.';

const porta = require(path.join(__dirname, '..', 'api/invia-comunicazione.js'));

// ---------- lo studio di prova ----------
const CHI = 'anna@studio.it';
function azzera() {
    dati.clear(); posta.length = 0;
    dati.set('utenti/' + CHI, { ruolo: 'procuratore', nome: 'Anna Bianchi', attivo: true });
    dati.set('utenti/aiuto@studio.it', { ruolo: 'collaboratore', collaboratoreDi: CHI, nome: 'Aiuto Di Anna', attivo: true });
    dati.set('utenti/mario@studio.it', { ruolo: 'revisore', nome: 'Mario Rossi', attivo: true });
    dati.set('archivio/persone', { json: JSON.stringify([
        { id: 'p1', nome: 'Rossi', nomeProprio: 'Mario', email: 'mario@studio.it', attivo: true },
        { id: 'p2', nome: 'Verdi', nomeProprio: 'Elena', email: 'elena@studio.it', attivo: true, equityPartner: true },
        { id: 'p3', nome: 'Viola', nomeProprio: 'Piero', email: 'piero@studio.it', attivo: true, equityPartner: true }
    ]) });
    dati.set('archivio/incarichi', { json: '[]' });
    dati.set('archivio/richieste', { json: '[]' });
}
const TEAM = ['luca@studio.it', 'ivo@studio.it', 'paola@studio.it'];
async function chiama(email, corpo) {
    const res = { _s: 200, _j: null, setHeader() { }, status(n) { this._s = n; return this; }, json(o) { this._j = o; return this; }, end() { return this; } };
    await porta({ method: 'POST', headers: {}, body: Object.assign({ idToken: 'gettone:' + email, oggetto: 'Riunione del team', testo: 'Ci vediamo lunedì.', formato: 'testo' }, corpo) }, res);
    return Object.assign({ http: res._s }, res._j || {});
}

// ---------- il piccolo motore delle prove ----------
let ok = 0, ko = 0;
function esigi(cond, testo, dett) {
    if (cond) { ok++; console.log('  ok   ' + testo); }
    else { ko++; console.log('  KO   ' + testo + (dett !== undefined ? '\n         ' + JSON.stringify(dett).slice(0, 600) : '')); }
}
async function prova(nome, fn) { console.log('\n' + nome); await fn(); }
const forma = m => m && { to: m.to, cc: m.cc, bcc: m.bcc };


(async () => {

await prova('1) Senza la scelta: copia nascosta, come sempre', async () => {
    azzera();
    const r = await chiama(CHI, { destinatari: TEAM });
    const m = posta[0] || {};
    esigi(r.http === 200 && r.ok === true && r.inviati === 3, 'risposta: inviati 3', r);
    esigi(r.modo === 'nascosta', 'e dice com\'e\' partita: in copia nascosta (finisce nei dettagli dell\'invio)', r);
    esigi(posta.length === 1, 'un invio solo');
    esigi(m.to === CHI && (m.bcc || []).length === 3 && !m.cc, 'chi scrive nel campo "A", i tre in copia nascosta', forma(m));
});

await prova('2) Un\'unica mail a tutti: indirizzi in chiaro, chi scrive in copia', async () => {
    azzera();
    const r = await chiama(CHI, { destinatari: TEAM, destinatariVisibili: true });
    const m = posta[0] || {};
    esigi(r.http === 200 && r.ok === true && r.inviati === 3, 'risposta: inviati 3 (la copia a chi scrive non si conta)', r);
    esigi(r.modo === 'visibile', 'e dice com\'e\' partita: destinatari visibili', r);
    esigi(posta.length === 1, 'un invio solo');
    esigi(Array.isArray(m.to) && m.to.length === 3 && TEAM.every(x => m.to.includes(x)), 'i tre indirizzi sono nel campo "A", visibili', forma(m));
    esigi(!m.bcc, 'nessuno in copia nascosta', forma(m));
    esigi(m.cc === CHI, 'chi scrive e\' in copia (Cc)', forma(m));
    esigi(m.replyTo === CHI, 'e le risposte tornano a lui');
});

await prova('3) Un\'unica mail a tutti, chi scrive e\' gia\' fra i destinatari', async () => {
    azzera();
    await chiama(CHI, { destinatari: TEAM.concat(['Anna@Studio.it']), destinatariVisibili: true });
    const m = posta[0] || {};
    esigi(posta.length === 1 && Array.isArray(m.to) && m.to.length === 4, 'quattro indirizzi in chiaro', forma(m));
    esigi(!m.cc && !m.bcc, 'non viene ripetuto in copia', forma(m));
});

await prova('4) Un\'unica mail a tutti con un destinatario solo', async () => {
    azzera();
    const r = await chiama(CHI, { destinatari: ['luca@studio.it'], destinatariVisibili: true });
    const m = posta[0] || {};
    esigi(posta.length === 1 && m.to === 'luca@studio.it' && !m.cc && !m.bcc, 'una mail a lui, senza copie: la scelta non cambia niente', forma(m));
    esigi(r.modo === 'singola', 'e la risposta lo dice: una mail al solo destinatario', r);
});

await prova('5) Un\'unica mail a tutti + variabili personali: respinta, e non parte niente', async () => {
    azzera();
    const r1 = await chiama(CHI, { destinatari: TEAM, destinatariVisibili: true, testo: 'Ciao {nome}, ecco i tuoi incarichi: {incarichi}' });
    esigi(r1.http === 400 && r1.ok === false && /variabili personali/.test(r1.msg || ''), 'testo con {nome}: risposta 400 che spiega il motivo', r1);
    const r2 = await chiama(CHI, { destinatari: TEAM, destinatariVisibili: true, oggetto: 'Per {cognome}' });
    esigi(r2.http === 400, 'oggetto con {cognome}: respinta anche questa', r2);
    esigi(posta.length === 0, 'nessuna mail e\' partita');
    // la pausa fra due invii non e' stata consumata: corretto il testo, si invia subito
    const r3 = await chiama(CHI, { destinatari: TEAM, destinatariVisibili: true });
    esigi(r3.http === 200 && posta.length === 1, 'tolte le variabili parte subito, senza aspettare la pausa fra due invii', r3);
});

await prova('6) {periodo} non e\' una variabile personale: con l\'unica mail va bene', async () => {
    azzera();
    const r = await chiama(CHI, { destinatari: TEAM, destinatariVisibili: true, oggetto: 'Scadenze {periodo}' });
    esigi(r.http === 200 && posta.length === 1 && Array.isArray(posta[0].to), 'parte, con i destinatari in chiaro', r);
});

await prova('7) Variabili personali senza la scelta: una mail a testa, come sempre', async () => {
    azzera();
    const r = await chiama(CHI, { destinatari: TEAM.map(e => ({ email: e, nome: 'Nome' })), testo: 'Ciao {nome}' });
    esigi(r.http === 200 && r.inviati === 3 && posta.length === 3, 'tre mail (' + posta.length + ')', r);
    esigi(r.modo === 'personale', 'e la risposta dice che e\' partita una mail a testa', r);
    esigi(posta.every(m => typeof m.to === 'string' && !m.cc && !m.bcc), 'ognuna a un indirizzo solo');
});

await prova('8) La scelta deve essere esplicita: solo "true" apre gli indirizzi', async () => {
    for (const v of ['true', 1, 'si', {}, null]) {
        azzera();
        await chiama(CHI, { destinatari: TEAM, destinatariVisibili: v });
        const m = posta[0] || {};
        esigi(posta.length === 1 && m.to === CHI && (m.bcc || []).length === 3, 'destinatariVisibili = ' + JSON.stringify(v) + ': resta la copia nascosta', forma(m));
    }
});

await prova('9) Collaboratore: in copia va l\'utente di riferimento, non lui', async () => {
    azzera();
    await chiama('aiuto@studio.it', { destinatari: TEAM, destinatariVisibili: true });
    const m = posta[0] || {};
    esigi(posta.length === 1 && Array.isArray(m.to) && m.to.length === 3, 'una mail, tre indirizzi in chiaro', forma(m));
    esigi(m.cc === CHI && m.replyTo === CHI, 'in copia e nel "Rispondi a" c\'e\' l\'utente di riferimento', forma(m));
    esigi(!JSON.stringify(forma(m)).includes('aiuto@studio.it'), 'l\'indirizzo del collaboratore non compare da nessuna parte', forma(m));
});

await prova('10) Revisore: la scelta non vale, i suoi riepiloghi partono come prima', async () => {
    azzera();
    const r = await chiama('mario@studio.it', { destinatari: ['elena@studio.it', 'piero@studio.it'], destinatariVisibili: true });
    const m = posta[0] || {};
    esigi(r.http === 200 && posta.length === 1, 'la mail agli equity partner parte', r);
    esigi(m.to === 'mario@studio.it' && (m.bcc || []).length === 2 && !m.cc, 'ma in copia nascosta: gli indirizzi non si aprono', forma(m));
    esigi(r.modo === 'nascosta', 'e la risposta dice "copia nascosta", non quello che aveva chiesto', r);
    // e con le variabili non viene respinto per via della scelta (che per lui non esiste)
    azzera();
    const r2 = await chiama('mario@studio.it', { destinatari: ['elena@studio.it', 'piero@studio.it'], destinatariVisibili: true, testo: 'Ciao {nome}' });
    esigi(r2.http === 200 && posta.length === 2, 'con le variabili: una mail a testa, come prima', r2);
});

console.log('\n' + '-'.repeat(58));
console.log(ok + ' verifiche verdi, ' + ko + ' fallite');
process.exit(ko ? 1 : 0);
})();
