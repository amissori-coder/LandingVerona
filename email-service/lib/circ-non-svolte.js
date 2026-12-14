/* ============================================================
   Strumenti di revisione: le procedure che per una societa' NON
   si svolgono
   ------------------------------------------------------------
   Non tutte le societa' hanno bisogno di tutte le procedure: chi
   non ha crediti verso clienti non fa la circolarizzazione dei
   clienti, chi non ha magazzino non fa la verifica di magazzino.
   Il team lo segna, incarico per incarico e per esercizio, con
   le NOTE OBBLIGATORIE che spiegano perche'. Chi controlla trova
   la procedura chiusa con il motivo, e il registro dice chi l'ha
   segnata e quando (o riaperta).

   Qui stanno le due aree delle circolarizzazioni (obbligatorie,
   clienti e fornitori). La verifica di magazzino ha lo stesso
   segno dentro la sua check list (lib/circ-magazzino.js,
   `nonApplicabile`), perche' la scheda dell'incarico c'e' gia'.

   Un documento per incarico, area ed esercizio
   (`<incarico>~<area>~<anno>`) in `circNonSvolte`. Come le altre
   raccolte delle circolarizzazioni non ha regole Firestore: la
   legge e la scrive solo il servizio (api/circolarizzazioni.js),
   che controlla chi puo' modificare l'incarico. Quando la
   procedura si riapre il documento si cancella: la storia resta
   nel registro delle operazioni.
   ============================================================ */
'use strict';

const C = require('./circ-comune');

const COLL = 'circNonSvolte';
const MAX_NOTE = 1000;

const testoLibero = (v, max) => String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);

/* L'esercizio di cui si sta facendo la revisione: fino ad agosto quello
   dell'anno prima, da settembre quello in corso (come la verifica di
   magazzino). */
function esercizioCorrente() {
    const oggi = C.giornoRoma();
    const anno = Number(oggi.slice(0, 4)), mese = Number(oggi.slice(5, 7));
    return mese >= 9 ? anno : anno - 1;
}
function esercizioValido(v) {
    const n = Number(v);
    return Number.isInteger(n) && n >= 2020 && n <= 2100 ? n : 0;
}
/* L'esercizio di una lettera: l'anno della data di bilancio. */
function esercizioDiBilancio(bilancio) { return esercizioValido(String(bilancio || '').slice(0, 4)); }

const ambitoValido = a => Object.prototype.hasOwnProperty.call(C.AMBITI, String(a || '')) ? String(a) : '';
const idDoc = (incaricoId, ambito, esercizio) => String(incaricoId) + '~' + ambito + '~' + esercizio;

/* Come la vede l'area riservata. */
function perArea(d) {
    if (!d) return null;
    return { ambito: d.ambito, esercizio: d.esercizio, note: d.note || '', da: d.da || '', nome: d.nome || '', il: d.il || 0 };
}

/* ---------- letture ---------- */
/* Tutte quelle di un esercizio: incarico -> { area -> segno }. Una lettura sola. */
async function perEsercizio(db, esercizio) {
    const q = await db.collection(COLL).where('esercizio', '==', esercizio).get();
    const out = {};
    q.docs.forEach(s => {
        const d = s.data() || {};
        if (!d.incaricoId || !ambitoValido(d.ambito)) return;
        (out[String(d.incaricoId)] = out[String(d.incaricoId)] || {})[d.ambito] = perArea(d);
    });
    return out;
}
/* Quelle di un incarico per un esercizio: { area -> segno }. */
async function diIncarico(db, incaricoId, esercizio) {
    const refs = Object.keys(C.AMBITI).map(a => db.collection(COLL).doc(idDoc(incaricoId, a, esercizio)));
    const snaps = await Promise.all(refs.map(r => r.get()));
    const out = {};
    snaps.forEach(s => { if (s.exists) { const d = s.data() || {}; if (ambitoValido(d.ambito)) out[d.ambito] = perArea(d); } });
    return out;
}
async function segnata(db, incaricoId, ambito, esercizio) {
    if (!ambitoValido(ambito) || !esercizioValido(esercizio)) return null;
    const s = await db.collection(COLL).doc(idDoc(incaricoId, ambito, esercizio)).get();
    return s.exists ? perArea(s.data() || {}) : null;
}

/* ---------- la modifica ----------
   `nonSvolta`: true la chiude (servono le note), false la riapre.
   `lettere`: le lettere dell'incarico in quell'area e in quell'esercizio
   (non annullate): se ce ne sono, la procedura si sta gia' svolgendo e non
   si puo' segnare che non si svolge. Torna le differenze in parole, per il
   registro. */
function no(msg, stato) { return { ok: false, stato: stato || 400, msg: msg }; }
async function segna(db, inc, ambito, esercizio, nonSvolta, note, prof, lettere) {
    const amb = ambitoValido(ambito);
    if (!amb) return no('Area non indicata.');
    const es = esercizioValido(esercizio);
    if (!es) return no('Esercizio non valido.');
    const testo = testoLibero(note, MAX_NOTE);
    if (nonSvolta && !testo) return no('Scrivi nelle note perché la procedura non si svolge.');
    if (nonSvolta && lettere > 0) {
        return no('Per l\'esercizio ' + es + ' ci sono già ' + (lettere === 1 ? 'una lettera' : lettere + ' lettere') + ' in «' + C.AMBITI[amb] + '»: la procedura si sta svolgendo. Se le lettere non servono, annullale prima.', 409);
    }
    const ref = db.collection(COLL).doc(idDoc(inc.id, amb, es));
    return db.runTransaction(async tx => {
        const s = await tx.get(ref);
        const prima = s.exists ? (s.data() || {}) : null;
        const campi = [];
        const cambia = (nome, a, b) => { if (String(a) !== String(b)) campi.push({ campo: nome, prima: String(a) || 'vuoto', dopo: String(b) || 'vuoto' }); };
        cambia(C.AMBITI[amb] + ' ' + es, prima ? 'non si svolge' : 'da svolgere', nonSvolta ? 'non si svolge' : 'da svolgere');
        cambia('Note', prima ? prima.note || '' : '', nonSvolta ? testo : '');
        if (!campi.length) return { ok: true, invariata: true, segno: perArea(prima) };
        if (nonSvolta) {
            const doc = {
                incaricoId: String(inc.id), cliente: C.unaRiga(inc.cliente, 160), ambito: amb, esercizio: es, note: testo,
                da: String(prof.email || ''), nome: C.unaRiga(prof.nome, 120), il: Date.now()
            };
            tx.set(ref, doc);
            return { ok: true, campi: campi, segno: perArea(doc), oggetto: C.AMBITI[amb] + ': per l\'esercizio ' + es + ' non si svolge' };
        }
        tx.delete(ref);
        return { ok: true, campi: campi, segno: null, oggetto: C.AMBITI[amb] + ': per l\'esercizio ' + es + ' si svolge di nuovo' };
    });
}

module.exports = { COLL, MAX_NOTE, esercizioCorrente, esercizioValido, esercizioDiBilancio, ambitoValido, idDoc, perArea, perEsercizio, diIncarico, segnata, segna };
