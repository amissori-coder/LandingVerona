/* ============================================================
   PROVE - il patrocinio di Regione Lombardia
   ------------------------------------------------------------
       node prove/patrocinio.prove.js

   Niente da installare: si compongono le mail e il PDF veri.

   COSA DIMOSTRANO. Il patrocinio e' stato concesso per UNA giornata,
   Milano 26 febbraio 2027, e il marchio non deve comparire altrove: non
   nel webinar del 10 dicembre (che a Milano rimanda), non a Napoli, non
   nella richiesta di sponsorizzazione. Dove compare, deve esserci tutto:
   la dizione «Con il Patrocinio di», il marchio, la riga nella versione
   in solo testo. Qui si verifica che:
     - patrocinioDi riconosca le pagine di Milano 2027 e nient'altro;
     - la mail del sito (conferma dell'iscrizione) lo porti per Milano e
       non per Napoli;
     - la lettera d'invito lo porti IN CIMA, prima della prima riga, e lo
       dica anche nella parte in testo;
     - il PDF dell'invito porti le due immagini per Milano e non altrove.
   ============================================================ */
'use strict';
process.env.FIREBASE_SERVICE_ACCOUNT = process.env.FIREBASE_SERVICE_ACCOUNT
    || JSON.stringify({ private_key: 'x', client_email: 'y' });
const path = require('path');
const P = require(path.join(__dirname, '..', 'lib', 'patrocinio.js'));
const CANALI = require(path.join(__dirname, '..', 'lib', 'canali-invito.js'));
const MNGB = require(path.join(__dirname, '..', 'lib', 'mail-ngb.js'));
const INVITO = require(path.join(__dirname, '..', 'lib', 'pdf-invito.js'));

let ok = 0, ko = 0;
function esigi(cond, testo, extra) {
    if (cond) { ok++; console.log('  verde  ' + testo); }
    else { ko++; console.log('  ROSSO  ' + testo + (extra ? '   ' + extra : '')); }
}
const prove = [];
function prova(titolo, fn) { prove.push({ titolo: titolo, fn: fn }); }

const MARCHIO = '/assets/logo-regione-lombardia.png';
const DIZIONE = '/assets/dizione-con-il-patrocinio-di.png';

prova('Quali pagine sono patrocinate', () => {
    ['Milano 26 Febbraio 2027 - Iscrizione', 'Milano 26 Febbraio 2027', 'milano-2027-02-26',
        'Milano 26 Febbraio 2027 - Aderenti'].forEach(p =>
        esigi(P.patrocinioDi(p) === P.REGIONE_LOMBARDIA, 'si: ' + p));
    ['Webinar 10 Dicembre 2026 - Iscrizione', 'webinar-2026-12-10', 'Napoli 2 Ottobre 2026',
        'napoli-2026-10-02', 'Milano 2026', 'Webinar Milano 2027', '', null].forEach(p =>
        esigi(P.patrocinioDi(p) === null, 'no: ' + JSON.stringify(p)));
});

prova('La mail del sito: Milano si, Napoli no', () => {
    const dati = pagina => ({ nome: 'Mario', cognome: 'Rossi', email: 'mario.rossi@example.it', azienda: 'Rossi Srl', pagina: pagina, data: Date.now() });
    const mi = MNGB.confermaSito(dati('Milano 26 Febbraio 2027 - Iscrizione'), 'https://example.it/c', 'https://example.it/k');
    esigi(mi.html.indexOf(MARCHIO) > 0 && mi.html.indexOf(DIZIONE) > 0, 'a Milano marchio e dizione ci sono');
    esigi(mi.html.indexOf(DIZIONE) < mi.html.indexOf(MARCHIO), 'la dizione viene prima del marchio');
    esigi(/alt="Regione Lombardia"/.test(mi.html) && /alt="Con il Patrocinio di"/.test(mi.html), 'con i testi alternativi, per chi blocca le immagini');
    esigi(mi.testo.indexOf('Con il Patrocinio di Regione Lombardia') > 0, 'e la riga nella versione in testo');
    const na = MNGB.confermaSito(dati('Napoli 2 Ottobre 2026 - Iscrizione'), 'https://example.it/c', 'https://example.it/k');
    esigi(na.html.indexOf(MARCHIO) < 0 && na.testo.indexOf('Patrocinio') < 0, 'a Napoli niente');
});

prova('La lettera d\'invito: il patrocinio in cima', () => {
    const lettera = '<p>Alla cortese attenzione del Legale Rappresentante</p><p>Spettabile {ragione_sociale},</p>';
    const a = { ragioneSociale: 'Esempio Srl', pec: 'esempio@pec.example.it' };
    const con = CANALI.messaggio('pec', a, { oggetto: 'Invito', html: lettera }, { campagna: 'invito', patrocinio: P.patrocinioDi('milano-2027-02-26') });
    const iMarchio = con.html.indexOf(MARCHIO);
    esigi(iMarchio > 0, 'il marchio c\'e\'');
    esigi(iMarchio < con.html.indexOf('Alla cortese attenzione'), 'e sta prima della prima riga della lettera');
    esigi(con.html.indexOf(MARCHIO) < con.html.indexOf('logo-revilaw'), 'lontano dal logo Revilaw, che e\' nella firma in fondo');
    esigi(/^Con il Patrocinio di Regione Lombardia\n\nAlla cortese attenzione/.test(con.text), 'la parte in testo comincia con la dizione', con.text.slice(0, 80));
    const senza = CANALI.messaggio('pec', a, { oggetto: 'Invito', html: lettera }, { campagna: 'invito' });
    esigi(senza.html.indexOf(MARCHIO) < 0 && senza.text.indexOf('Patrocinio') < 0, 'senza patrocinio la lettera resta com\'era');
});

prova('Il PDF dell\'invito', () => {
    const pdf = titolo => INVITO.pdfInvito({ nome: 'Mario Rossi', azienda: 'Rossi Srl', ruolo: '', online: false, emessoIl: '02/12/2026 10:00',
        evento: { titolo: titolo, quando: '', luogo: 'Hotel', indirizzo: 'Via Roma 1' } }).toString('latin1');
    const mi = pdf('Milano 26 Febbraio 2027');
    esigi(/\/Patrocinio\b/.test(mi) && /\/Dizione\b/.test(mi), 'a Milano le due immagini ci sono');
    const na = pdf('Napoli 2 Ottobre 2026');
    esigi(!/\/Patrocinio\b/.test(na) && !/\/Dizione\b/.test(na), 'a Napoli no');
});

console.log('\nIl patrocinio di Regione Lombardia\n');
for (const p of prove) {
    console.log('\n' + p.titolo);
    try { p.fn(); } catch (e) { ko++; console.log('  ROSSO  eccezione: ' + (e && e.stack || e)); }
}
console.log('\n' + ok + ' verdi, ' + ko + ' rossi');
process.exit(ko ? 1 : 0);
