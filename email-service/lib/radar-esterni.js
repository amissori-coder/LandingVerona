/* ============================================================
   I COLLABORATORI ESTERNI DEL RADAR BANDI
   ------------------------------------------------------------
   Chi segue le richieste del Radar Bandi senza far parte dello
   studio (i consulenti in finanza agevolata che collaborano al
   servizio) entra nell'area riservata e vede SOLO la sezione
   Radar Bandi. Non e' un utente dell'area: non ha una scheda in
   `utenti`, e sta in una raccolta a parte, `radarEsterni/<email>`.

   PERCHE' UNA RACCOLTA A PARTE. Tutto quello che nell'area non e'
   il Radar Bandi si apre a partire dalla scheda `utenti/<email>`:
     - le regole di Firestore (area-riservata/firestore.rules)
       consegnano gli archivi solo a chi ha una scheda attiva, e una
       raccolta che le regole non nominano resta chiusa a ogni
       browser: `radarEsterni` la legge e la scrive solo il servizio;
     - le altre porte del servizio passano da lib/utente-effettivo.js,
       che senza scheda risponde "Utenza non abilitata".
   Un esterno, quindi, non ha niente da cui partire: resta fuori da
   archivi, utenti, newsletter, eventi e da ogni altra porta SENZA
   che si debba ricordare di escluderlo, oggi e nelle sezioni che
   verranno. L'unica porta che lo riconosce e' quella del Radar
   Bandi (autorizzaRadar in lib/newsletter.js), e le richieste si
   leggono e si scrivono solo da li'.

   Se un giorno la stessa persona diventa un utente dell'area, vale
   la sua scheda `utenti` (anche disattivata): qui non si guarda
   piu'. Per questo non si puo' aggiungere come esterno chi una
   scheda ce l'ha gia'.

   Scheda: { email, nome, societa, attivo, creato, creatoDa,
             aggiornato, aggiornatoDa, ultimoAccesso }
   La scrive solo l'amministratore, da "Gestisci accessi" della
   sezione (api/radar-bandi.js: esterni, esterno-salva,
   esterno-elimina).
   ============================================================ */
'use strict';

const COLL = 'radarEsterni';
const MAX_ESTERNI = 50;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
// l'ultimo accesso si riscrive al massimo ogni dieci minuti: non una scrittura a ogni ricarica
const PAUSA_ACCESSO_MS = 10 * 60 * 1000;

function testo(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max || 200);
}
function indirizzo(v) {
    return String(v == null ? '' : v).trim().toLowerCase().slice(0, 200);
}
function perArea(email, v) {
    v = v || {};
    return {
        email: String(email || ''), nome: String(v.nome || ''), societa: String(v.societa || ''),
        attivo: v.attivo === true,
        creato: Number(v.creato) || 0, creatoDa: String(v.creatoDa || ''),
        aggiornato: Number(v.aggiornato) || 0,
        ultimoAccesso: Number(v.ultimoAccesso) || 0
    };
}

/* La scheda dell'esterno, se c'e' ED E' ATTIVA; altrimenti null. Non dice
   niente su chi ha una scheda `utenti`: quello lo decide chi chiama. */
async function attivo(db, email) {
    const e = indirizzo(email);
    if (!EMAIL_RE.test(e)) return null;
    const s = await db.collection(COLL).doc(e).get();
    if (!s.exists) return null;
    const v = s.data() || {};
    return v.attivo === true ? perArea(e, v) : null;
}

/* Tutti gli esterni, in ordine di nome. */
async function elenco(db) {
    const snap = await db.collection(COLL).limit(MAX_ESTERNI * 2).get();
    const out = [];
    snap.forEach(d => { out.push(perArea(d.id, d.data())); });
    out.sort((a, b) => (a.nome || a.email).localeCompare(b.nome || b.email, 'it', { sensitivity: 'base' }));
    return out;
}

/* Aggiunge un esterno o ne cambia nome, societa' e stato (attivo o sospeso).
   campi: { email, nome, societa, attivo }. chi: l'amministratore che lo fa.
   primaDiCreare(email): chiamata solo per un esterno NUOVO, dopo tutti i
   controlli e subito prima di scriverlo. Se fallisce non si scrive niente:
   serve a chi chiama per mettere in sicurezza il suo accesso (vedi
   api/radar-bandi.js) PRIMA che il servizio cominci a riconoscerlo. */
async function salva(db, campi, chi, primaDiCreare) {
    const c = campi || {};
    const email = indirizzo(c.email);
    if (!EMAIL_RE.test(email)) return { stato: 400, corpo: { ok: false, campo: 'email', msg: 'L\'indirizzo email non sembra valido.' } };
    const rif = db.collection(COLL).doc(email);
    const s = await rif.get();
    const prima = s.exists ? (s.data() || {}) : null;

    const nome = c.nome == null && prima ? String(prima.nome || '') : testo(c.nome, 80);
    const societa = c.societa == null && prima ? String(prima.societa || '') : testo(c.societa, 120);
    if (!nome) return { stato: 400, corpo: { ok: false, campo: 'nome', msg: 'Scrivi il nome e il cognome del collaboratore.' } };
    const attivoOra = c.attivo == null ? (prima ? prima.attivo === true : true) : c.attivo === true;

    if (!prima) {
        // chi ha gia' una scheda nell'area e' un utente: lo si abilita dall'elenco degli utenti
        const u = await db.collection('utenti').doc(email).get();
        if (u.exists) {
            return { stato: 409, corpo: { ok: false, campo: 'email', giaUtente: true, msg: 'Questo indirizzo è già un utente dell\'area riservata: abilitalo dall\'elenco degli utenti, qui sopra.' } };
        }
        const quanti = (await db.collection(COLL).limit(MAX_ESTERNI + 1).get()).size;
        if (quanti >= MAX_ESTERNI) return { stato: 400, corpo: { ok: false, msg: 'Ci sono già ' + MAX_ESTERNI + ' collaboratori esterni: togli quelli che non servono più.' } };
    }
    if (!prima && typeof primaDiCreare === 'function') await primaDiCreare(email);
    const ora = Date.now();
    const autore = testo(chi, 200) || 'amministratore';
    const patch = { email: email, nome: nome, societa: societa, attivo: attivoOra, aggiornato: ora, aggiornatoDa: autore };
    if (!prima) { patch.creato = ora; patch.creatoDa = autore; }
    await rif.set(patch, { merge: true });
    return { stato: 200, corpo: { ok: true, nuovo: !prima, esterno: perArea(email, Object.assign({}, prima || {}, patch)) } };
}

/* Toglie un esterno: da quel momento il servizio non lo riconosce piu'. */
async function elimina(db, email) {
    const e = indirizzo(email);
    if (!EMAIL_RE.test(e)) return { stato: 400, corpo: { ok: false, msg: 'Indirizzo non valido.' } };
    const rif = db.collection(COLL).doc(e);
    const s = await rif.get();
    if (!s.exists) return { stato: 404, corpo: { ok: false, msg: 'Collaboratore non trovato: forse è già stato tolto.' } };
    await rif.delete();
    return { stato: 200, corpo: { ok: true } };
}

/* Segna l'ultimo accesso (lo vede l'amministratore in "Gestisci accessi").
   Un dato di servizio: se non si scrive, l'accesso vale lo stesso. */
async function segnaAccesso(db, scheda) {
    try {
        if (!scheda || !scheda.email) return;
        const ora = Date.now();
        if (ora - (Number(scheda.ultimoAccesso) || 0) < PAUSA_ACCESSO_MS) return;
        await db.collection(COLL).doc(scheda.email).set({ ultimoAccesso: ora }, { merge: true });
    } catch (_) { /* dato di servizio */ }
}

module.exports = { attivo, elenco, salva, elimina, segnaAccesso, perArea, COLL, MAX_ESTERNI };
