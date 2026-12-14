/* ============================================================
   Radar Bandi (Area riservata Revilaw)
   ------------------------------------------------------------
   Le esigenze di investimento raccolte dal questionario del sito
   (/bandi/radar/, lib/radar-bandi.js), per la sezione Radar Bandi
   dell'area riservata. Azioni:
     elenco    le richieste che chi chiama puo' vedere, dalla piu'
               recente, con i conti per stato, le etichette delle
               risposte e i bandi pubblicati riconducibili a ciascuna
               (all'amministratore anche l'elenco dei collaboratori
               esterni). Le richieste che un amministratore ha
               riservato a se' le vede solo lui;
     aggiorna  cambia lo stato di una richiesta (nuova, presa in
               carico, in monitoraggio, evasa) e/o la nota interna;
               ogni cambio di stato resta nella storia, con chi l'ha
               fatto;
     elimina   toglie una richiesta dall'archivio (prove, doppioni,
               richieste di cancellazione): solo l'amministratore;
     riserva   smista una richiesta: la riserva a chi chiama
               (riservata: true) oppure la condivide con chi ha accesso
               alla sezione (riservata: false). Lo fa UNA persona sola,
               chi smista le richieste (lib/radar-bandi.js, smistatore),
               entrata con il suo accesso: e' anche l'unica a cui
               arrivano le richieste nuove, e finche' non decide le vede
               solo lei. Condividendo, la mail della richiesta parte
               anche agli altri referenti dei bandi (`inoltro`);
     confronta rifa' adesso il confronto fra le richieste aperte e i
               bandi pubblicati (lib/radar-riscontri.js), che di suo
               gira ogni mattina (api/radar-riscontri.js): solo
               l'amministratore;
     profilo   chi sta chiamando: amministratore, utente abilitato o
               collaboratore esterno. Serve all'area riservata per far
               entrare un esterno, che non ha una scheda utente da
               leggere.
   Il diario dei messaggi con chi ha mandato la richiesta
   (lib/radar-diario.js). Lo usa chiunque VEDA la richiesta, esterni
   compresi; i messaggi portano il nome di chi e' entrato:
     diario              apre il diario: i messaggi e lo stato degli
                         avvisi. Chi lo apre ha letto le risposte;
     diario-scrivi       scrive un messaggio al cliente (il primo apre
                         il diario) e lo avvisa per email: nella mail
                         c'e' il collegamento personale alla pagina dei
                         messaggi, non il testo;
     diario-avvisa       rimanda subito la mail con il collegamento;
     diario-collegamento rigenera il collegamento personale (quelli
                         spediti prima non aprono piu' niente): solo
                         l'amministratore.
   I collaboratori esterni (lib/radar-esterni.js), solo per
   l'amministratore:
     esterni          l'elenco;
     esterno-salva    aggiunge un esterno, o ne cambia nome, societa'
                      e stato (attivo o sospeso). A un esterno nuovo
                      azzera la password e chiude le sessioni aperte:
                      si entra solo dalla mail d'invito;
     esterno-elimina  lo toglie.

   Sono dati personali: l'endpoint NON e' pubblico. Chi chiama deve
   essere autenticato e abilitato alla sezione Radar Bandi
   (lib/newsletter.js, autorizzaRadar): l'amministratore, chi ha il
   contrassegno `radar` sulla scheda utente, e i collaboratori esterni
   attivi. E' un permesso diverso da quello della Newsletter. Un
   esterno vede e lavora le richieste come un utente abilitato; non le
   cancella, non gestisce gli accessi e non legge gli indirizzi interni
   a cui arrivano gli avvisi.
   ============================================================ */

const crypto = require('crypto');
const N = require('../lib/newsletter');
const R = require('../lib/radar-bandi');
const ESTERNI = require('../lib/radar-esterni');
const RISCONTRI = require('../lib/radar-riscontri');
const DIARIO = require('../lib/radar-diario');

/* L'ACCESSO DI UN ESTERNO NUOVO PARTE PULITO.
   Chiunque puo' creare un accesso (email e password) per un indirizzo
   qualsiasi: finche' quell'indirizzo non e' abilitato non apre niente. Ma se
   qualcuno l'avesse creato PRIMA, con una password sua, per l'indirizzo di un
   consulente che poi l'amministratore aggiunge, da quel momento entrerebbe al
   posto suo. Quindi, nel momento in cui un esterno viene aggiunto:
     - se un accesso con quell'indirizzo c'e' gia', la password diventa una
       stringa casuale che nessuno conosce e le sessioni aperte si chiudono
       (autorizzaRadar, per gli esterni, rifiuta i gettoni emessi prima);
     - se non c'e', lo si crea, con una password casuale.
   In tutti e due i casi alla password si arriva solo dal collegamento della
   mail d'invito, cioe' solo chi legge quella casella. */
async function accessoPulito(email) {
    const auth = N.admin.auth();
    const segreta = crypto.randomBytes(36).toString('base64url') + 'aZ9!';
    let utente = null;
    try { utente = await auth.getUserByEmail(email); }
    catch (e) { if (!e || e.code !== 'auth/user-not-found') throw e; }
    if (!utente) { await auth.createUser({ email: email, password: segreta }); return; }
    await auth.updateUser(utente.uid, { password: segreta });
    await auth.revokeRefreshTokens(utente.uid);
}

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

        if (azione === 'profilo') {
            if (aut.esterno) await ESTERNI.segnaAccesso(db, aut.scheda);
            res.status(200).json({
                ok: true, email: aut.sessione, admin: aut.admin === true, esterno: aut.esterno === true,
                nome: aut.esterno ? String((aut.scheda || {}).nome || '') : '', societa: aut.esterno ? String((aut.scheda || {}).societa || '') : ''
            });
            return;
        }
        // l'indirizzo con cui si e' entrati: e' quello che conta per le richieste riservate
        const vede = String(aut.sessione || '').toLowerCase();
        // smista le richieste (le riserva a se' o le condivide) UNA persona sola: chi smista, entrato
        // con il suo accesso (non chi lavora a suo nome). E' anche l'unico a cui arrivano le nuove.
        const puoRiservare = aut.admin === true && vede === String(aut.email || '').toLowerCase() && vede === R.smistatore();
        if (azione === 'elenco') {
            const dati = await R.elenco(db, vede);
            dati.puoRiservare = puoRiservare;
            dati.confronto = await RISCONTRI.ultimo(db);
            // gli indirizzi a cui arrivano gli avvisi sono interni: a un esterno non servono
            if (aut.esterno) { dati.destinatari = []; dati.altri = []; dati.smista = ''; }
            // all'amministratore anche l'elenco dei collaboratori esterni: gli serve per
            // contare chi vede la sezione e per leggere per nome chi ha lavorato una richiesta
            if (aut.admin) dati.esterni = await ESTERNI.elenco(db);
            res.status(200).json(Object.assign({ ok: true, aggiornato: Date.now(), admin: aut.admin === true, esterno: aut.esterno === true }, dati));
            return;
        }
        if (azione === 'esterni' || azione === 'esterno-salva' || azione === 'esterno-elimina') {
            if (!aut.admin) { res.status(403).json({ ok: false, msg: 'Solo l\'amministratore gestisce gli accessi al Radar Bandi.' }); return; }
            if (azione === 'esterni') { res.status(200).json({ ok: true, esterni: await ESTERNI.elenco(db) }); return; }
            const r = azione === 'esterno-salva'
                ? await ESTERNI.salva(db, { email: body.email, nome: body.nome, societa: body.societa, attivo: body.attivo }, aut.email, accessoPulito)
                : await ESTERNI.elimina(db, body.email);
            if (r.corpo.ok) console.log('Radar bandi, accessi: ' + azione + ' ' + String(body.email || '').toLowerCase().slice(0, 200) + ' da ' + aut.email);
            res.status(r.stato).json(r.corpo);
            return;
        }
        if (azione === 'aggiorna') {
            const cambi = {};
            if (body.stato != null) cambi.stato = body.stato;
            if (body.notaInterna != null) cambi.notaInterna = body.notaInterna;
            // nella storia finisce l'utente effettivo: un collaboratore lavora a nome del suo riferimento
            const r = await R.aggiorna(db, body.id, cambi, aut.email, vede);
            res.status(r.stato).json(r.corpo);
            return;
        }
        if (azione === 'riserva') {
            if (!puoRiservare) { res.status(403).json({ ok: false, msg: 'Solo chi smista le richieste, entrato con il suo accesso, può riservarle a sé o condividerle.' }); return; }
            const r = await R.riserva(db, body.id, body.riservata === true, vede);
            if (r.corpo.ok) console.log('Radar bandi: richiesta ' + String(body.id).slice(0, 80) + (body.riservata === true ? ' riservata a ' : ' condivisa da ') + vede + (r.corpo.inoltro ? ' (inoltro agli altri referenti: ' + r.corpo.inoltro + ')' : ''));
            res.status(r.stato).json(r.corpo);
            return;
        }
        if (azione === 'confronta') {
            if (!aut.admin) { res.status(403).json({ ok: false, msg: 'Solo l\'amministratore può rifare il confronto con i bandi.' }); return; }
            const conti = await RISCONTRI.giro(db, { forza: true });
            if (conti.troppoPresto) { res.status(429).json({ ok: false, msg: 'Il confronto è appena stato fatto: riprova fra un paio di minuti.' }); return; }
            if (conti.erroreSito) { res.status(502).json({ ok: false, msg: 'Non riesco a leggere i bandi dal sito in questo momento: riprova fra poco.' }); return; }
            console.log('Radar bandi, confronto a mano da ' + aut.email + ':', JSON.stringify(conti));
            res.status(200).json({ ok: true, conti: conti });
            return;
        }
        if (azione === 'diario' || azione === 'diario-scrivi' || azione === 'diario-avvisa' || azione === 'diario-collegamento') {
            // la firma dei messaggi e' di chi e' entrato: un collaboratore scrive con il suo nome
            const chi = { email: vede, nome: String(aut.nome || '') };
            let r;
            if (azione === 'diario') r = await DIARIO.leggi(db, body.id, chi);
            else if (azione === 'diario-scrivi') r = await DIARIO.scrivi(db, body.id, body.testo, chi, { eco: body.eco });
            else if (azione === 'diario-avvisa') r = await DIARIO.avvisa(db, body.id, chi);
            else if (!aut.admin) r = { stato: 403, corpo: { ok: false, msg: 'Solo l\'amministratore può rigenerare il collegamento del cliente.' } };
            else r = await DIARIO.rigenera(db, body.id, chi);
            // nei log: chi e che cosa, mai il testo dei messaggi
            if (r.corpo.ok && azione !== 'diario') console.log('Radar bandi, diario: ' + azione + ' su ' + String(body.id).slice(0, 80) + ' da ' + vede + (r.corpo.avviso ? ' (avviso al cliente: ' + r.corpo.avviso + ')' : ''));
            res.status(r.stato).json(r.corpo);
            return;
        }
        if (azione === 'elimina') {
            if (!aut.admin) { res.status(403).json({ ok: false, msg: 'Solo l\'amministratore può cancellare una richiesta.' }); return; }
            const r = await R.elimina(db, body.id, vede);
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
