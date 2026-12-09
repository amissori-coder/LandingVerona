/* ============================================================
   Radar Bandi (Area riservata Revilaw)
   ------------------------------------------------------------
   Le esigenze di investimento raccolte dal questionario del sito
   (/bandi/radar/, lib/radar-bandi.js), per la sezione Radar Bandi
   dell'area riservata. Azioni:
     elenco    tutte le richieste, dalla piu' recente, con i conti
               per stato e le etichette delle risposte;
     aggiorna  cambia lo stato di una richiesta (nuova, presa in
               carico, in monitoraggio, evasa) e/o la nota interna;
               ogni cambio di stato resta nella storia, con chi l'ha
               fatto;
     elimina   toglie una richiesta dall'archivio (prove, doppioni,
               richieste di cancellazione): solo l'amministratore.

   Sono dati personali: l'endpoint NON e' pubblico. Chi chiama deve
   essere autenticato e abilitato alla sezione Radar Bandi
   (lib/newsletter.js, autorizzaRadar): l'amministratore, e chi ha il
   contrassegno `radar` sulla scheda utente. E' un permesso diverso da
   quello della Newsletter.
   ============================================================ */

const N = require('../lib/newsletter');
const R = require('../lib/radar-bandi');

module.exports = async (req, res) => {
    const origin = process.env.ALLOWED_ORIGIN || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'POST') { res.status(405).json({ ok: false, msg: 'Metodo non consentito' }); return; }

    try {
        N.initAdmin();
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

        const aut = await N.autorizzaRadar(body.idToken);
        if (!aut.ok) { res.status(aut.stato).json({ ok: false, msg: aut.msg }); return; }

        const db = N.admin.firestore();
        const azione = String(body.azione || 'elenco');

        if (azione === 'elenco') {
            res.status(200).json(Object.assign({ ok: true, aggiornato: Date.now(), admin: aut.admin === true }, await R.elenco(db)));
            return;
        }
        if (azione === 'aggiorna') {
            const cambi = {};
            if (body.stato != null) cambi.stato = body.stato;
            if (body.notaInterna != null) cambi.notaInterna = body.notaInterna;
            // nella storia finisce l'utente effettivo: un collaboratore lavora a nome del suo riferimento
            const r = await R.aggiorna(db, body.id, cambi, aut.email);
            res.status(r.stato).json(r.corpo);
            return;
        }
        if (azione === 'elimina') {
            if (!aut.admin) { res.status(403).json({ ok: false, msg: 'Solo l\'amministratore può cancellare una richiesta.' }); return; }
            const r = await R.elimina(db, body.id);
            res.status(r.stato).json(r.corpo);
            return;
        }
        res.status(400).json({ ok: false, msg: 'Azione non riconosciuta.' });
    } catch (e) {
        const motivo = String((e && e.message) || 'errore').slice(0, 200);
        console.error('Radar bandi: operazione non riuscita:', motivo);
        res.status(500).json({ ok: false, msg: 'Operazione non riuscita: riprova fra poco.' });
    }
};
