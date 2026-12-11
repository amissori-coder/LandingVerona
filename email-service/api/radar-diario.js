/* ============================================================
   Radar Bandi - il diario dei messaggi, DALLA PARTE DEL CLIENTE
   ------------------------------------------------------------
   La porta della pagina /bandi/radar/diario/: chi ha mandato una
   richiesta al Radar Bandi ci arriva dal collegamento personale che
   riceve per email quando chi segue la richiesta gli scrive
   (lib/radar-diario.js). NON c'e' un accesso con nome utente e
   password: apre il diario solo la firma del collegamento.

   Azioni (POST, corpo JSON spedito come text/plain: nessuna richiesta
   di verifica preliminare del browser):
     leggi         { r, t }             i messaggi del diario;
     scrivi        { r, t, testo, eco } la risposta del cliente: si
                                        scrive nel diario e parte
                                        l'avviso a chi lo segue;
     collegamento  { r }                "mandami di nuovo il
                                        collegamento": parte solo
                                        all'indirizzo della richiesta, e
                                        la risposta e' sempre "ok".
   r e' l'identificativo della richiesta, t la firma.

   COSA NON DICE. Un collegamento che non apre (firma sbagliata,
   collegamento rigenerato, richiesta cancellata, diario mai aperto)
   riceve sempre la stessa risposta, 403 con motivo 'collegamento'.

   I FRENI. Per indirizzo IP, in memoria (come api/iscrizione-nuova.js:
   valgono per l'istanza, bastano a fermare una raffica): letture,
   scritture e richieste del collegamento hanno ciascuna il suo tetto.
   Quelli che contano davvero stanno sul diario, in archivio: trenta
   risposte al giorno, tre richieste del collegamento al giorno, il
   tetto dei messaggi.
   ============================================================ */

const N = require('../lib/newsletter');
const DIARIO = require('../lib/radar-diario');

const FINESTRA_MS = 10 * 60 * 1000;
const TETTI = { leggi: 90, scrivi: 15, collegamento: 6 };
const viste = { leggi: new Map(), scrivi: new Map(), collegamento: new Map() };
function troppe(azione, ip) {
    if (!ip) return false;
    const mappa = viste[azione], ora = Date.now();
    const elenco = (mappa.get(ip) || []).filter(t => ora - t < FINESTRA_MS);
    if (elenco.length >= TETTI[azione]) { mappa.set(ip, elenco); return true; }
    elenco.push(ora);
    mappa.set(ip, elenco);
    // ogni tanto si buttano gli indirizzi che non si vedono piu'
    if (mappa.size > 5000) for (const [k, v] of mappa) if (!v.length || ora - v[v.length - 1] > FINESTRA_MS) mappa.delete(k);
    return false;
}

module.exports = async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', process.env.ALLOWED_ORIGIN || '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    // i messaggi di un diario non si conservano in nessuna copia intermedia
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'POST') { res.status(405).json({ ok: false, msg: 'Metodo non consentito' }); return; }

    try {
        let body;
        try { body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {}); }
        catch (_) { res.status(400).json({ ok: false, msg: 'Richiesta non valida.' }); return; }
        // un corpo che non e' un oggetto (null, un numero, un elenco) non e' una richiesta
        if (!body || typeof body !== 'object' || Array.isArray(body)) { res.status(400).json({ ok: false, msg: 'Richiesta non valida.' }); return; }
        const azione = String(body.azione || '');
        // solo le tre azioni di questa porta: non un nome qualunque che un oggetto ha gia' di suo ("constructor")
        if (!Object.prototype.hasOwnProperty.call(TETTI, azione)) { res.status(400).json({ ok: false, msg: 'Azione non riconosciuta.' }); return; }
        const ip = String((req.headers || {})['x-forwarded-for'] || '').split(',')[0].trim();
        if (troppe(azione, ip)) { res.status(429).json({ ok: false, msg: 'Troppe richieste in poco tempo: aspetta qualche minuto e riprova.' }); return; }

        N.initAdmin();
        const db = N.admin.firestore();
        const r = azione === 'leggi' ? await DIARIO.leggiCliente(db, body.r, body.t)
            : azione === 'scrivi' ? await DIARIO.scriviCliente(db, body.r, body.t, body.testo, { eco: body.eco })
                : await DIARIO.richiediCollegamento(db, body.r);
        // nei log: che cosa e su quale richiesta, mai il testo e mai la firma
        if (azione !== 'leggi') console.log('Radar bandi, diario dal sito: ' + azione + ' su ' + String(body.r || '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 80) + ' -> ' + r.stato);
        res.status(r.stato).json(r.corpo);
    } catch (e) {
        console.error('Radar bandi, diario dal sito: operazione non riuscita:', String((e && e.message) || 'errore').slice(0, 200));
        res.status(500).json({ ok: false, msg: 'Operazione non riuscita: riprova fra poco.' });
    }
};
