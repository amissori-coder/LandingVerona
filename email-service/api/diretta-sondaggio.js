/* ============================================================
   Diretta degli eventi: il SONDAGGIO DOPO L'EVENTO e la richiesta di
   un incontro B2B in videocall
   ------------------------------------------------------------
   La porta della pagina /diretta/sondaggio/, che si apre dai pulsanti
   dell'email dopo l'evento (lib/diretta-dopo.js). Niente accesso con la
   password: il collegamento PERSONALE dell'email ({ e, t }: l'evento e
   la persona, con la firma del servizio) dice di chi e' la risposta.
   POST JSON, un'azione per chiamata:
     { azione: 'leggi', e, t }
         -> { ok, evento: { titolo, giorno }, nome, contatti: { nome,
              cognome, email, telefono, azienda, ruolo } (i dati della
              persona stessa, da proporre nel modulo), prova, risposta:
              { voti, commento, temi, aggiornato } | null,
              richieste: [{ quando, argomento }], maxRichieste }
     { azione: 'invia', e, t, voti: { complessivo, utilita, relatori,
       collegamento } (1-5 o null), commento, temi, b2b: { vuole,
       argomento 'webinar'|'altri'|'entrambi', richiesta,
       disponibilita }, contatti: { nome, cognome, email, telefono,
       azienda, ruolo } (tutti obbligatori) }
         -> come 'leggi', con b2b: true se c'era una richiesta
     errori: 400 'collegamento' (rovinato), 403 'collegamento' (firma
             sbagliata) / 'non-iscritto', 404 'evento', 410 'chiuso'
             (60 giorni dopo la fine) / 'scaduto' (una prova), 400 sui
             campi (il codice e' il nome del campo: 'nome', 'email',
             'telefono'...; 'contatti': la pagina di prima, da
             ricaricare), 429 'attendi' (troppe chiamate dallo stesso IP) /
             'troppe' (piu' di 3 richieste di B2B)
   Nessuna risposta si salva nelle cache.
   ============================================================ */
'use strict';
const C = require('../lib/diretta-comune');
const D = require('../lib/diretta-dati');
const S = require('../lib/diretta-dopo');
const { contesto } = require('../lib/diretta-firebase');

const AZIONI = {
    'leggi': (ctx, req, b) => S.leggi(ctx, req, b),
    'invia': (ctx, req, b) => S.invia(ctx, req, b)
};

module.exports = async (req, res) => {
    if (C.cors(req, res, 'POST')) return;
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') { res.status(405).json({ ok: false, codice: 'metodo', msg: 'Metodo non consentito' }); return; }
    const b = C.corpo(req);
    const azione = String(b.azione || '');
    try {
        const fn = Object.prototype.hasOwnProperty.call(AZIONI, azione) ? AZIONI[azione] : null;
        if (!fn) throw C.errore(400, 'Azione sconosciuta', 'azione');
        const r = (await fn(contesto(), req, b)) || {};
        res.status(200).json(Object.assign({}, r, { ok: true }));
    } catch (e) {
        D.rispondi(res, e, 'sondaggio ' + azione.slice(0, 30));
    }
};
