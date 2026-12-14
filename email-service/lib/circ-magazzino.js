/* ============================================================
   Strumenti di revisione: la verifica di magazzino, incarico per
   incarico
   ------------------------------------------------------------
   La check list dell'inventario (la carta «Inventario di
   magazzino» degli Strumenti di revisione) diventa una scheda per
   incarico e per esercizio: ogni passo si segna fatto (o non
   necessario, con il perche'), con chi e quando; i documenti
   chiesti alla societa' si segnano ricevuti; i solleciti che il
   team manda dalla propria casella si segnano come inviati.

   IL PORTALE NON MANDA EMAIL. Il testo dell'email alla societa' e
   quello dei solleciti (con i soli documenti che mancano) li
   prepara l'area riservata: il team li copia e li manda dalla sua
   casella. Qui resta traccia di quando e di che cosa e' stato
   sollecitato.

   Il passo 30 della carta (il modulo per i controlli di qualita')
   non e' nella check list: resta nella carta. I passi seguono la
   numerazione della carta: se la carta cambia, cambiano insieme.

   I dati stanno in `circMagazzino`, un documento per incarico ed
   esercizio (`<incarico>~<anno>`). Come le altre raccolte delle
   circolarizzazioni non ha regole Firestore: la legge e la scrive
   solo il servizio, che controlla chi puo' vedere e chi puo'
   modificare (api/circolarizzazioni.js). Ogni modifica lascia una
   voce nel registro delle operazioni (circRegistro, area
   "magazzino").
   ============================================================ */
'use strict';

const C = require('./circ-comune');

const COLL = 'circMagazzino';
const AREA = 'magazzino';
const NOME_AREA = 'Verifica di magazzino';
const MAX_NOTA = 1000, MAX_TESTO = 300, MAX_SOLLECITI = 100;

const FASI = [
    { id: 'prima', nome: 'Prima dell\'inizio dell\'inventario' },
    { id: 'durante', nome: 'Durante l\'inventario' },
    { id: 'verifica', nome: 'Verifica del revisore' },
    { id: 'chiusura', nome: 'Analisi finale e chiusura' }
];
/* I documenti e le risposte che si chiedono alla societa'. Le date
   dell'inventario e la risposta sulle merci presso terzi non sono un
   file: sono "arrivate" quando nella scheda ci sono le date e il si'/no. */
const RICHIESTE = [
    { id: 'date', nome: 'Conferma delle date di inizio e di fine dell\'inventario', passo: 2, quando: 'prima', derivata: 'date' },
    { id: 'procedura', nome: 'Procedura di inventario (o l\'allegato 1 compilato)', passo: 3, quando: 'prima' },
    { id: 'planimetrie', nome: 'Planimetrie dei locali del magazzino', passo: 4, quando: 'prima' },
    { id: 'perizia', nome: 'Perizia', passo: 5, quando: 'prima', nonServe: 'Non c\'è perizia' },
    { id: 'merciTerzi', nome: 'Risposta sulle merci di proprietà presso terzi', passo: 6, quando: 'prima', derivata: 'merciTerzi' },
    { id: 'attestazione', nome: 'Attestazione firmata (allegato 2 dell\'email)', passo: 15, quando: 'dopo' },
    { id: 'valorizzazione', nome: 'Valorizzazione del magazzino in Excel (allegato 4 dell\'email)', passo: 15, quando: 'dopo' },
    { id: 'bilancio', nome: 'Bilancio di verifica alla data dell\'inventario, con il totale delle rimanenze', passo: 15, quando: 'dopo' },
    { id: 'bolle', nome: 'Bolle (DDT) di entrata e di uscita a cavallo dell\'inventario', passo: 15, quando: 'dopo' },
    { id: 'tabulati', nome: 'Tabulati usati per la conta', passo: 15, quando: 'dopo' },
    { id: 'contabile', nome: 'Copia della contabilità di magazzino', passo: 15, quando: 'dopo' }
];
/* I passi della carta, dall'1 al 29. tipo:
     spunta     si segna fatto o non necessario (con il perche');
     richieste  e' fatto quando i suoi documenti sono arrivati (o non servono);
   campi: quello che si scrive oltre alla spunta (data, testo). */
const PASSI = [
    { n: 1, fase: 'prima', tipo: 'spunta', testo: 'Inviare l\'email alla società revisionata, con i quattro allegati.', campi: { data: 'Inviata il', testo: 'A chi' } },
    { n: 2, fase: 'prima', tipo: 'richieste', testo: 'Sollecitare la conferma della data di inizio e di fine dell\'inventario.', richieste: ['date'] },
    { n: 3, fase: 'prima', tipo: 'richieste', testo: 'Sollecitare l\'invio della procedura di inventario o dell\'allegato 1 dell\'email.', richieste: ['procedura'] },
    { n: 4, fase: 'prima', tipo: 'richieste', testo: 'Sollecitare l\'invio delle planimetrie dei locali del magazzino.', richieste: ['planimetrie'] },
    { n: 5, fase: 'prima', tipo: 'richieste', testo: 'Sollecitare l\'eventuale perizia.', richieste: ['perizia'] },
    { n: 6, fase: 'prima', tipo: 'richieste', testo: 'Chiedere se ci sono merci di proprietà presso terzi.', richieste: ['merciTerzi'] },
    { n: 7, fase: 'prima', tipo: 'spunta', testo: 'Eventualmente circolarizzare il depositario della merce presso terzi (riferire al responsabile qualità), con la lettera delle circolarizzazioni obbligatorie.', dipende: 'merciTerzi' },
    { n: 8, fase: 'prima', tipo: 'spunta', testo: 'Chiedere se nei magazzini della società ci sono merci di terzi (conto deposito, conto lavorazione, vendite con consegna differita), da tenere separate ed escludere dalle rimanenze; se significative, chiederne conferma ai proprietari.', campi: { testo: 'Risposta della società' } },
    { n: 9, fase: 'prima', tipo: 'spunta', testo: 'Valutare le istruzioni di inventario della società con il memorandum dell\'inventario fisico e, se la conta non è alla data di chiusura, prevedere il roll-back.' },
    { n: 10, fase: 'prima', tipo: 'spunta', testo: 'Completare, se non già fatto, la carta di lavoro 3.4.4 Pianificazione.' },
    { n: 11, fase: 'durante', tipo: 'spunta', testo: 'Partecipare alla conta fisica del magazzino per verificare quanto indicato dalla società, nonché i tabulati ciechi.', campi: { data: 'Il', testo: 'Chi ha partecipato' } },
    { n: 12, fase: 'durante', tipo: 'spunta', testo: 'Verificare che la conta segua le istruzioni (cartellini quadrati, merci contrassegnate, seconda conta, nessun movimento non documentato, giro finale) e annotarlo nel memorandum.' },
    { n: 13, fase: 'durante', tipo: 'spunta', testo: 'Durante la conta verificare la presenza di merce obsoleta, danneggiata o a lento rigiro e di merci di terzi, e documentarla.' },
    { n: 14, fase: 'durante', tipo: 'spunta', testo: 'Prima di lasciare il magazzino annotare gli ultimi DDT di entrata e di uscita (per il cut-off) e prendere copia dei cartellini o dei tabulati.', campi: { testo: 'Ultimi DDT di entrata e di uscita' } },
    { n: 15, fase: 'verifica', tipo: 'richieste', testo: 'Chiedere l\'invio dell\'attestazione, della valorizzazione e di un bilancio di verifica (con bolle, tabulati e contabilità di magazzino).', richieste: ['attestazione', 'valorizzazione', 'bilancio', 'bolle', 'tabulati', 'contabile'] },
    { n: 16, fase: 'verifica', tipo: 'spunta', testo: 'Importare la valorizzazione in Revisoft e fare il campionamento statistico (o usare il foglio di campionamento MUS).' },
    { n: 17, fase: 'verifica', tipo: 'spunta', testo: 'Tornare in azienda per la verifica del campione e riconciliare con DDT e fatture; se la verifica non è alla data di chiusura, fare il roll-back.', campi: { data: 'Il' } },
    { n: 18, fase: 'verifica', tipo: 'spunta', testo: 'Svolgere la verifica dal fisico al contabile, con almeno un articolo scelto sul posto fuori dal campione.' },
    { n: 19, fase: 'verifica', tipo: 'spunta', testo: 'Svolgere la verifica slow moving.' },
    { n: 20, fase: 'verifica', tipo: 'spunta', testo: 'Svolgere il price test (per prodotti finiti e semilavorati anche sulla distinta base).' },
    { n: 21, fase: 'verifica', tipo: 'spunta', testo: 'Svolgere il market test (costo confrontato con il valore di realizzo).' },
    { n: 22, fase: 'verifica', tipo: 'spunta', testo: 'Svolgere il cut-off, partendo dagli ultimi DDT annotati durante la conta.' },
    { n: 23, fase: 'chiusura', tipo: 'spunta', testo: 'Confrontare le rimanenze con l\'esercizio precedente (rotazione, giorni di giacenza, margine) e farsi spiegare le variazioni significative.' },
    { n: 24, fase: 'chiusura', tipo: 'spunta', testo: 'Verificare gli acconti a fornitori per l\'acquisto di merci: documentazione e recuperabilità.' },
    { n: 25, fase: 'chiusura', tipo: 'spunta', testo: 'Verificare che i criteri di valutazione siano costanti e che classificazione in bilancio e nota integrativa siano complete e coerenti.' },
    { n: 26, fase: 'chiusura', tipo: 'spunta', testo: 'Segnalare all\'azienda gli eventuali errori al di sopra dell\'errore trascurabile e la merce obsoleta, per la svalutazione del magazzino.' },
    { n: 27, fase: 'chiusura', tipo: 'spunta', testo: 'Riportare nella scheda «Errori rilevati» di Revisoft le anomalie rilevate e non corrette.' },
    { n: 28, fase: 'chiusura', tipo: 'spunta', testo: 'Documentare nelle note di Revisoft le attività svolte, allegando carte di lavoro e documenti probativi (foto e altri documenti utili).' },
    { n: 29, fase: 'chiusura', tipo: 'spunta', testo: 'Redigere il verbale di verifica del magazzino.', campi: { data: 'Data del verbale' } }
];
const STATI_PASSO = { '': 'da fare', fatto: 'fatto', nonServe: 'non necessario' };
const STATI_RICHIESTA = { attesa: 'in attesa', ricevuto: 'ricevuto', nonServe: 'non serve' };
const MERCI_TERZI = { '': 'da chiedere', si: 'sì, ci sono', no: 'no, non ci sono' };
const DATI = { inizio: 'Inizio dell\'inventario', fine: 'Fine dell\'inventario', luoghi: 'Magazzini e luoghi della conta', referente: 'Responsabile di magazzino della società', merciTerzi: 'Merci di proprietà presso terzi', nota: 'Note' };

const passoDi = n => PASSI.find(p => p.n === Number(n)) || null;
const richiestaDi = id => RICHIESTE.find(r => r.id === String(id)) || null;
const riga = (v, max) => C.unaRiga(v, max);
const testoLibero = (v, max) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
const GIORNO_RE = /^\d{4}-\d{2}-\d{2}$/;
function giornoValido(g) {
    if (!GIORNO_RE.test(String(g || ''))) return false;
    const d = new Date(String(g) + 'T12:00:00Z');
    return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === String(g);
}
const giornoDetto = g => (g ? C.dataBreve(g) : '');

/* L'esercizio di cui si parla. L'inventario dell'anno si fa fra dicembre e
   gennaio e le verifiche durano fino alla primavera: fino ad agosto vale
   l'anno prima. */
function esercizioCorrente() {
    const oggi = C.giornoRoma();
    const anno = Number(oggi.slice(0, 4)), mese = Number(oggi.slice(5, 7));
    return mese >= 9 ? anno : anno - 1;
}
function esercizioValido(v) {
    const n = Number(v);
    return Number.isInteger(n) && n >= 2020 && n <= 2100 ? n : 0;
}
function esercizi() { const e = esercizioCorrente(); return [e + 1, e, e - 1, e - 2]; }
const idScheda = (incaricoId, esercizio) => String(incaricoId) + '~' + esercizio;

/* ---------- lo stato dei passi e dei documenti ---------- */
function richiestaStato(doc, r) {
    doc = doc || {};
    const dati = doc.dati || {};
    if (r.derivata === 'date') return dati.inizio && dati.fine ? { stato: 'ricevuto', data: '' } : { stato: 'attesa' };
    if (r.derivata === 'merciTerzi') return dati.merciTerzi ? { stato: 'ricevuto', data: '' } : { stato: 'attesa' };
    const x = (doc.richieste || {})[r.id] || {};
    return { stato: STATI_RICHIESTA[x.stato] ? x.stato : 'attesa', data: x.data || '', nota: x.nota || '', da: x.da || '', nome: x.nome || '', il: x.il || 0 };
}
function passoStato(doc, p) {
    doc = doc || {};
    if (p.tipo === 'richieste') {
        const st = p.richieste.map(id => richiestaStato(doc, richiestaDi(id)).stato);
        if (st.every(s => s === 'ricevuto' || s === 'nonServe')) return st.every(s => s === 'nonServe') ? 'nonServe' : 'fatto';
        return st.some(s => s === 'ricevuto' || s === 'nonServe') ? 'inCorso' : '';
    }
    // il depositario si circolarizza solo se ci sono merci presso terzi
    if (p.dipende === 'merciTerzi' && (doc.dati || {}).merciTerzi === 'no') return 'nonServe';
    const x = (doc.passi || {})[String(p.n)] || {};
    return STATI_PASSO[x.stato] !== undefined && x.stato ? x.stato : '';
}
function riepilogo(doc) {
    if (!doc) return null;
    const stati = PASSI.map(p => passoStato(doc, p));
    const chieste = RICHIESTE.map(r => richiestaStato(doc, r).stato).filter(s => s !== 'nonServe');
    const dati = doc.dati || {};
    const solleciti = doc.solleciti || [];
    return {
        passiFatti: stati.filter(s => s === 'fatto' || s === 'nonServe').length, passiTotali: PASSI.length,
        documentiArrivati: chieste.filter(s => s === 'ricevuto').length, documentiChiesti: chieste.length,
        inizio: dati.inizio || '', fine: dati.fine || '',
        nonApplicabile: !!doc.nonApplicabile,
        // perche' non si svolge, chi l'ha segnato e quando: l'elenco lo mostra senza aprire la scheda
        nonApplicabileNote: doc.nonApplicabile ? String(doc.nonApplicabile.motivo || '') : '',
        nonApplicabileDa: doc.nonApplicabile ? String(doc.nonApplicabile.nome || doc.nonApplicabile.da || '') : '',
        nonApplicabileIl: doc.nonApplicabile ? (doc.nonApplicabile.il || 0) : 0,
        solleciti: solleciti.length, ultimoSollecito: solleciti.length ? (solleciti[solleciti.length - 1].il || 0) : 0,
        aggiornato: (doc.aggiornato || {}).il || 0, aggiornatoDa: (doc.aggiornato || {}).nome || ''
    };
}
/* La scheda come la vede l'area riservata: ogni passo e ogni documento con il
   suo stato, anche quelli mai toccati. */
function perArea(doc, incaricoId, esercizio) {
    const d = doc || {};
    return {
        id: idScheda(incaricoId, esercizio), incaricoId: String(incaricoId), esercizio: esercizio, esiste: !!doc,
        dati: Object.assign({ inizio: '', fine: '', luoghi: '', referente: '', merciTerzi: '', nota: '' }, d.dati || {}),
        passi: PASSI.map(p => {
            const x = (d.passi || {})[String(p.n)] || {};
            return { n: p.n, stato: passoStato(d, p), data: x.data || '', testo: x.testo || '', nota: x.nota || '', da: x.da || '', nome: x.nome || '', il: x.il || 0 };
        }),
        richieste: RICHIESTE.map(r => Object.assign({ id: r.id }, richiestaStato(d, r))),
        solleciti: (d.solleciti || []).slice(),
        nonApplicabile: d.nonApplicabile || null,
        creato: d.creato || null, aggiornato: d.aggiornato || null,
        riepilogo: riepilogo(d)
    };
}

/* ---------- letture ---------- */
async function leggi(db, incaricoId, esercizio) {
    const s = await db.collection(COLL).doc(idScheda(incaricoId, esercizio)).get();
    return s.exists ? (s.data() || {}) : null;
}
/* Tutte le schede di un esercizio, per incarico: una lettura sola. */
async function perEsercizio(db, esercizio) {
    const q = await db.collection(COLL).where('esercizio', '==', esercizio).get();
    const out = new Map();
    q.docs.forEach(s => { const d = s.data() || {}; if (d.incaricoId) out.set(String(d.incaricoId), d); });
    return out;
}

/* ---------- le modifiche ----------
   Ognuna in una transazione: due persone del team che spuntano passi diversi
   nello stesso momento non si cancellano a vicenda. Torna le differenze in
   parole, per il registro. */
const timbro = prof => ({ da: String(prof.email || ''), nome: riga(prof.nome, 120), il: Date.now() });
function no(msg) { return { ok: false, stato: 400, msg: msg }; }

function applica(doc, m) {
    const campi = [];
    const cambia = (nome, prima, dopo) => { if (String(prima) !== String(dopo)) campi.push({ campo: nome, prima: String(prima) || 'vuoto', dopo: String(dopo) || 'vuoto' }); };
    const cosa = String((m && m.cosa) || '');
    if (cosa === 'passo') {
        const p = passoDi(m.n);
        if (!p) return no('Passo non riconosciuto.');
        if (p.tipo !== 'spunta') return no('Questo passo si completa segnando i documenti ricevuti.');
        if (p.dipende === 'merciTerzi' && (doc.dati || {}).merciTerzi === 'no') return no('Non ci sono merci presso terzi: il passo non serve.');
        const stato = String(m.stato || '');
        if (!Object.prototype.hasOwnProperty.call(STATI_PASSO, stato)) return no('Stato del passo non valido.');
        const data = String(m.data || '');
        if (data && !giornoValido(data)) return no('Data non valida.');
        const nota = testoLibero(m.nota, MAX_NOTA), testo = riga(m.testo, MAX_TESTO);
        if (stato === 'nonServe' && !nota) return no('Scrivi perché il passo non è necessario.');
        const prima = (doc.passi || {})[String(p.n)] || {};
        const campiPasso = p.campi || {};
        cambia('Stato', STATI_PASSO[prima.stato || ''] || 'da fare', STATI_PASSO[stato]);
        if (campiPasso.data) cambia(campiPasso.data, giornoDetto(prima.data), giornoDetto(data));
        if (campiPasso.testo) cambia(campiPasso.testo, prima.testo || '', testo);
        cambia('Nota', prima.nota || '', nota);
        doc.passi = doc.passi || {};
        doc.passi[String(p.n)] = { stato: stato, data: campiPasso.data ? data : '', testo: campiPasso.testo ? testo : '', nota: nota };
        return { ok: true, campi: campi, oggetto: 'Passo ' + p.n + ': ' + p.testo, dati: { passo: p.n } };
    }
    if (cosa === 'richiesta') {
        const r = richiestaDi(m.id);
        if (!r) return no('Documento non riconosciuto.');
        if (r.derivata) return no('Questo si indica nei dati dell\'inventario.');
        const stato = String(m.stato || '');
        if (!Object.prototype.hasOwnProperty.call(STATI_RICHIESTA, stato)) return no('Stato del documento non valido.');
        const data = stato === 'ricevuto' ? String(m.data || C.giornoRoma()) : '';
        if (data && !giornoValido(data)) return no('Data non valida.');
        const nota = testoLibero(m.nota, MAX_NOTA);
        const prima = (doc.richieste || {})[r.id] || {};
        cambia('Stato', STATI_RICHIESTA[prima.stato || 'attesa'], STATI_RICHIESTA[stato]);
        cambia('Ricevuto il', giornoDetto(prima.data), giornoDetto(data));
        cambia('Nota', prima.nota || '', nota);
        doc.richieste = doc.richieste || {};
        doc.richieste[r.id] = { stato: stato, data: data, nota: nota };
        return { ok: true, campi: campi, oggetto: 'Documento: ' + r.nome, dati: { documento: r.id } };
    }
    if (cosa === 'dati') {
        const v = (m && m.campi) || {};
        const dati = Object.assign({}, doc.dati || {});
        const nuovi = {};
        if ('inizio' in v) { const g = String(v.inizio || ''); if (g && !giornoValido(g)) return no('Data di inizio non valida.'); nuovi.inizio = g; }
        if ('fine' in v) { const g = String(v.fine || ''); if (g && !giornoValido(g)) return no('Data di fine non valida.'); nuovi.fine = g; }
        if ('luoghi' in v) nuovi.luoghi = riga(v.luoghi, MAX_TESTO);
        if ('referente' in v) nuovi.referente = riga(v.referente, MAX_TESTO);
        if ('merciTerzi' in v) { const x = String(v.merciTerzi || ''); if (!Object.prototype.hasOwnProperty.call(MERCI_TERZI, x)) return no('Risposta sulle merci presso terzi non valida.'); nuovi.merciTerzi = x; }
        if ('nota' in v) nuovi.nota = testoLibero(v.nota, MAX_NOTA);
        const dopo = Object.assign({}, dati, nuovi);
        if (dopo.inizio && dopo.fine && dopo.fine < dopo.inizio) return no('La fine dell\'inventario viene prima dell\'inizio.');
        Object.keys(nuovi).forEach(k => {
            const detto = x => k === 'inizio' || k === 'fine' ? giornoDetto(x) : (k === 'merciTerzi' ? MERCI_TERZI[x || ''] : (x || ''));
            cambia(DATI[k], detto(dati[k] || ''), detto(nuovi[k]));
        });
        doc.dati = dopo;
        return { ok: true, campi: campi, oggetto: 'Dati dell\'inventario', dati: {} };
    }
    if (cosa === 'applicabile') {
        const senza = m.nonApplicabile === true;
        const motivo = testoLibero(m.motivo, MAX_NOTA);
        if (senza && !motivo) return no('Scrivi nelle note perché la verifica di magazzino non si svolge.');
        const prima = doc.nonApplicabile || null;
        cambia('Verifica di magazzino', prima ? 'non si svolge' : 'da svolgere', senza ? 'non si svolge' : 'da svolgere');
        cambia('Note', prima ? prima.motivo || '' : '', senza ? motivo : '');
        // le note restano nel campo «motivo», come nelle schede gia' salvate
        doc.nonApplicabile = senza ? { motivo: motivo } : null;
        return { ok: true, campi: campi, oggetto: senza ? 'La verifica di magazzino non si svolge. Note: «' + C.unaRiga(motivo, 300) + '»' : 'La verifica di magazzino si svolge di nuovo', dati: {}, azione: 'magazzino-applicabile' };
    }
    return no('Modifica non riconosciuta.');
}

/* `inc`: l'incarico come lo vede chi chiama (gia' controllato: lo puo'
   modificare). */
async function salva(db, inc, esercizio, m, prof) {
    if (!esercizioValido(esercizio)) return no('Esercizio non valido.');
    const ref = db.collection(COLL).doc(idScheda(inc.id, esercizio));
    return db.runTransaction(async tx => {
        const s = await tx.get(ref);
        const doc = s.exists ? (s.data() || {}) : { incaricoId: String(inc.id), esercizio: esercizio, creato: timbro(prof) };
        const r = applica(doc, m);
        if (!r.ok) return r;
        if (!r.campi.length) return Object.assign(r, { scheda: perArea(s.exists ? doc : null, inc.id, esercizio), invariata: true });
        // chi ha cambiato il passo o il documento, e quando
        const t = timbro(prof);
        if (m.cosa === 'passo') Object.assign(doc.passi[String(Number(m.n))], t);
        if (m.cosa === 'richiesta') Object.assign(doc.richieste[String(m.id)], t);
        if (m.cosa === 'applicabile' && doc.nonApplicabile) Object.assign(doc.nonApplicabile, t);
        doc.cliente = riga(inc.cliente, 160);
        doc.incaricoId = String(inc.id); doc.esercizio = esercizio;
        doc.aggiornato = t;
        tx.set(ref, doc);
        return Object.assign(r, { scheda: perArea(doc, inc.id, esercizio) });
    });
}
/* Il team ha mandato un sollecito dalla sua casella: quando e per quali documenti. */
async function sollecito(db, inc, esercizio, ids, nota, prof) {
    if (!esercizioValido(esercizio)) return no('Esercizio non valido.');
    const scelti = Array.from(new Set((Array.isArray(ids) ? ids : []).map(String))).filter(id => richiestaDi(id));
    if (!scelti.length) return no('Indica quali documenti hai sollecitato.');
    const ref = db.collection(COLL).doc(idScheda(inc.id, esercizio));
    return db.runTransaction(async tx => {
        const s = await tx.get(ref);
        const doc = s.exists ? (s.data() || {}) : { incaricoId: String(inc.id), esercizio: esercizio, creato: timbro(prof) };
        const t = timbro(prof);
        const voce = Object.assign({ richieste: scelti, nota: testoLibero(nota, MAX_NOTA) }, t);
        doc.solleciti = (doc.solleciti || []).concat([voce]).slice(-MAX_SOLLECITI);
        doc.cliente = riga(inc.cliente, 160);
        doc.incaricoId = String(inc.id); doc.esercizio = esercizio;
        doc.aggiornato = t;
        tx.set(ref, doc);
        return { ok: true, voce: voce, nomi: scelti.map(id => richiestaDi(id).nome), scheda: perArea(doc, inc.id, esercizio) };
    });
}

module.exports = {
    COLL, AREA, NOME_AREA, FASI, PASSI, RICHIESTE, STATI_PASSO, STATI_RICHIESTA, MERCI_TERZI,
    esercizioCorrente, esercizioValido, esercizi, idScheda, passoStato, richiestaStato, riepilogo, perArea,
    leggi, perEsercizio, salva, sollecito, giornoValido
};
