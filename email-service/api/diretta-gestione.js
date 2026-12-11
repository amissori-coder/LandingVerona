/* ============================================================
   Diretta degli eventi: la gestione (solo GESTORI)
   ------------------------------------------------------------
   POST JSON con Authorization: Bearer <idToken del gestore>. Passa
   solo un account con l'email nell'elenco DIRETTA_ADMIN_EMAILS,
   verificata, con il claim "gestore" (lo mette solo 'gestore-accesso'
   di diretta-accesso) e un token non revocato: vedi verificaGestore in
   lib/diretta-comune.js.

   Le azioni (campo `azione`) e dove sta la logica:
     chi-sono, eventi, evento-salva, evento-stato, evento-video,
     evento-player, evento-sorgente, evento-avviso, evento-iscrizioni,
     link-firmato, anteprima, crea, partecipanti, partecipante,
     connessi, esporta                         -> lib/diretta-dati.js
     prova-link                                -> lib/diretta-prova-link.js
     ascolti                                   -> lib/diretta-ascolti.js
     relatore-segna, domande, domanda-segna    -> lib/diretta-domande.js
                      (anche 'eventi' ed 'evento-salva' portano i
                      relatori dell'evento: evento.relatori, gli uid dei
                      partecipanti segnati come relatori)
     email-prova, email-accoda, email-avanza,
     email-stato, email-esiti                  -> lib/diretta-invio.js

   Il video (arriva SOLO dalla web TV Azoto, in due modalita':
   tipoPlayer 'azoto' = il player di Azoto in un iframe, la
   predefinita; 'flusso' = il flusso diretto .m3u8 nel nostro player):
     evento-salva     evento: { ..., tipoPlayer, azotoUrl, videoUrl,
                      riservaUrl, firma }
                      azotoUrl: il codice che da' Azoto o l'indirizzo
                      del player; si salva SOLO l'indirizzo, e solo se
                      e' https di cdn.azotosolutions.com (400 campo
                      'azoto' altrimenti). videoUrl e riservaUrl: il
                      flusso diretto, solo HLS o DASH (l'indirizzo di
                      Azoto li' -> 400 campo 'video'). tipoPlayer
                      'flusso' senza il flusso principale -> 400 campo
                      'tipoPlayer'. '' toglie un indirizzo, assente lo
                      lascia com'e'. firma { schema, segreto?,
                      durataOre?, parametri? } (i link firmati del
                      flusso): la chiave non torna MAI indietro, la
                      risposta dice solo firma.segretoImpostato.
                      inizioVideo (secondi interi, 0-43200; assente lo
                      lascia com'e'): con un video di YouTube, «Parti dal
                      punto» della registrazione che sembra una diretta
                      (400 campo 'inizioVideo' altrimenti). L'evento porta
                      anche onda { secondi, da } (il tempo in onda, scritto
                      da evento-stato) e videoYouTube (si' o no, mai il link)
     evento-video     { idEvento, azotoUrl?, videoUrl?, videoId?,
                      riservaUrl? } il cambio degli indirizzi durante
                      la diretta (solo quelli che arrivano)
     evento-differita { idEvento, url?, attiva? } -> { evento }: il link
                      del video della differita (Mux, Castr o YouTube; '' lo
                      toglie) e la modalita' (attiva: differita, se no
                      webinar); ai partecipanti il video arriva solo a
                      evento terminato (lib/diretta-dati.js, LA
                      DIFFERITA); 400 campo 'differita'
     evento-player    { idEvento, tipoPlayer: 'azoto'|'flusso' }
                      -> { evento }: la regia passa tutti a quella
                      modalita', anche in onda; serve il suo indirizzo
                      (400 campo 'tipoPlayer'); anche ripetere la
                      stessa scelta vale (aggiorna videoAggiornato)
     evento-sorgente  { idEvento, sorgente: 'principale'|'riserva' }
                      la regia sceglie per tutti quale flusso usare;
                      anche ripetere la stessa scelta vale (aggiorna
                      videoAggiornato): riporta chi era passato da
                      solo all'altro link dopo un guasto
     prova-link       { link, idEvento? } -> { esito, tipo, valore,
                      titolo, righe, problemi, info, urlProva }: la
                      prova del link prima di salvarlo (al massimo 30
                      al minuto per gestore; con idEvento un flusso si
                      prova firmato, come lo ricevera' chi guarda; una
                      pagina che non e' il player di Azoto e' l'errore
                      grave 'non-azoto')
     link-firmato     { idEvento, sorgente } -> { url, scade, validoSecondi }
                      per l'anteprima della regia; solo in modalita'
                      'flusso' (409 'non-flusso' con il player Azoto)
   L'IMPORT DEI PARTECIPANTI (per EMAIL: non esiste un nome utente)
     anteprima        { idEvento, righe: [{ riga?, nome, cognome, email,
                      azienda, escludi? }] } (al massimo 5000)
                      -> { righe, conteggi, pronto }: riga per riga
                      l'esito ('nuovo', 'gia-presente', 'gia-iscritto',
                      'doppia-nel-file', 'escluso', e da correggere
                      'email-mancante', 'email-non-valida',
                      'nome-mancante', 'nome-non-valido',
                      'email-condivisa'), i problemi e `crea` (le righe
                      da mandare a 'crea'); pronto = niente da
                      correggere. I dettagli in lib/diretta-email.js
                      (analizzaImport)
     crea             { idEvento, righe: [{ riga, nome, cognome, email,
                      azienda }] } (al massimo 50) -> { risultati: [{
                      riga, esito ('creato'|'aggiunto'|'gia-iscritto'|
                      'errore'), uid, codice, motivo }] }. NON manda
                      email: le credenziali partono solo da «Invia le
                      credenziali» (email-accoda + email-avanza)
     partecipante-aggiungi { idEvento, nome, cognome, email, azienda? }
                      -> { esito ('creato'|'aggiunto'|'gia-iscritto'),
                      motivo, partecipante }: una persona aggiunta a mano,
                      con le regole del caricamento da file e origine
                      'manuale' (chi e quando sulla voce dell'evento).
                      NON manda email. 400 sul campo, 409 'email-condivisa'.
                      Dopo, «Invia ora le credenziali» e' l'operazione
                      'invia' di 'partecipante': solo da «da inviare», e
                      parte la password o «Sei iscritto anche a...» a chi
                      ne ha gia' una (come «Invia le credenziali»)
     partecipanti     { idEvento } -> { partecipanti: [{ uid, nome, cognome,
                      email, azienda, stato, idEvento, eventi, invio
                      (stato, tipo 'credenziali'|'anche', ...),
                      ultimoAccesso, authCreato, origine 'import'|'modulo'|'manuale' }] }
     partecipante     { uid, idEvento, operazione: 'reinvia' | 'invia' | 'rigenera'
                      | 'disattiva' | 'riattiva' | 'rimuovi-evento' |
                      'correggi' }. correggi { nome, cognome, azienda,
                      email? } -> { partecipante, emailCambiata,
                      emailPrecedente } (409 'email-occupata' se l'email
                      e' di un'altra persona; se l'email cambia le
                      credenziali gia' partite tornano "da inviare")
     esporta          { idEvento } -> { evento, nota, partecipanti (come
                      sopra, con presenza), accessi: [{ quando, email,
                      nome, cognome, azienda, dispositivo }] }
     evento-iscrizioni { idEvento, iscrizioniAutomatiche: true|false }
                      -> { evento }: l'interruttore «Invia la password a
                      chi si iscrive dal modulo del sito, dopo che ha
                      confermato l'indirizzo»
                      (anche dentro evento-salva: evento.iscrizioniAutomatiche);
                      acceso vuole la pagina dell'evento (400 'pagina'),
                      una pagina lo puo' avere acceso su un evento solo
                      (409 'iscrizioni-doppie')
     da-verificare    { idEvento } -> { righe: [{ id, motivo
                      ('email-condivisa'|'email-non-valida'), nome,
                      cognome, azienda, email, esistente, quando, volte,
                      origine 'modulo' }] }: le iscrizioni dal modulo del
                      sito che la diretta non ha trasformato in un
                      account (niente email partita), non ancora viste
                      -> lib/diretta-iscrizione.js
     da-verificare-archivia { idEvento, id } -> { id }: «Segna come
                      vista» (la riga resta, con chi e quando; 404 se
                      non e' di quell'evento)
     ascolti          { idEvento } -> il riepilogo degli ascolti per la
                      scheda «Ascolti» (curva minuto per minuto, picco,
                      programma, ingressi, dispositivi, persone; formato
                      in `risultato` di lib/diretta-ascolti.js); tenuto
                      in cache 60 s a evento in corso o appena finito,
                      10 minuti altrimenti; 404 se l'evento non c'e'
     ascolti-iscrizioni { idEvento } -> { sito, collegati, persone: [{ uid,
                      azienda, ruolo, telefono, profilo, settore,
                      dimensione, interessi, iscritto, data, altraPagina }] }:
                      per «Stampa il riepilogo», i dati dell'iscrizione dal
                      modulo del sito di chi si e' collegato (letti in sola
                      lettura dal progetto dello studio, al momento:
                      iscrizioniCollegati di lib/diretta-ascolti.js);
                      sito: false senza la chiave dello studio
     evento-azzera    { idEvento, anteprima: true } -> { idEvento, stato,
                      inizio, possibile, conteggi: { presenze, accessi,
                      ascolti }, parola }: che cosa toglierebbe;
                      { idEvento, conferma: 'AZZERA', accessi?: false }
                      -> { evento, tolti }: «Torna alla fase iniziale»,
                      l'evento com'era prima del primo «Vai in onda» (solo
                      PRIMA dell'orario di inizio: 409 'iniziato')
                                              -> lib/diretta-azzera.js
     email-prova      { idEvento, tipo: 'credenziali'|'iscritto-anche'|
                      'promemoria-giorno'|'promemoria-ora' }
   LE EMAIL PROGRAMMATE (sezione della scheda Email) -> lib/diretta-programmate.js
     programmate      { idEvento } -> { adesso, automatici (giorno prima,
                      un'ora prima: stato, orario, persone), coda
                      (credenziali in coda), iscrizioniAutomatiche,
                      programmate (i promemoria in piu', in ordine di
                      ora, con gli avvisi della differita), tettoGiorno,
                      inviateOggi, percentoProgrammate, personeTutti,
                      personeMaiEntrati, personeAssenti, differita,
                      differitaPronta, eventoChiuso }
     programmata-salva { idEvento, id? (per modificare), genere?
                      ('differita': l'avviso della differita), data
                      'AAAA-MM-GG', ora 'HH:MM' (Roma), destinatari
                      'tutti'|'mai-entrati' (per la differita
                      'tutti'|'assenti'), oggetto, titolo, nota (solo
                      testo, al massimo 500 caratteri) } -> { programmata,
                      persone }: 400 campo 'quando' (passata, dopo la
                      fine; per la differita oltre 60 giorni),
                      'oggetto'/'titolo'/'nota' (vuoti, lunghi, HTML o
                      collegamenti); 409 'cominciato' (si puo' solo
                      fermare), 'terminato', 'troppe', 'differita' (la
                      modalita' differita non e' scelta)
     programmata-annulla { idEvento, id } -> { programmata }: annullata
                      prima del primo giro, fermata dopo
     programmata-anteprima { idEvento, genere?, data?, ora?, oggetto, titolo, nota }
                      -> { oggetto, testo }: l'email come la riceve un
                      partecipante (nome di esempio), in testo semplice
     programmata-prova { come l'anteprima } -> la prova al gestore, con
                      la scritta EMAIL DI PROVA
     dopo-evento      { idEvento } -> { config: { attivo, minuti,
                      destinatari }, invio: { stato, motivo, da, a,
                      persone, inviate, ultimoGiro }, risposte: { totale,
                      conVoti, richieste, medie, elenco } }: l'email dopo
                      l'evento, con il sondaggio e la richiesta di B2B
                      (lib/diretta-dopo.js)
     dopo-evento-salva { idEvento, attivo, minuti (0-1440), differita
                      (annuncia la differita: si' se manca), destinatari
                      (gli indirizzi che ricevono le richieste di B2B) }
                      -> come dopo-evento; 400 'destinatari', 'minuti',
                      'differita'
     dopo-evento-prova { idEvento, differita? } -> l'email al gestore, con un nome di
                      esempio e i pulsanti che funzionano (le risposte di
                      prova restano a parte)

   Il modulo delle email si carica solo quando serve (e' un file a parte:
   se mancasse, il resto della gestione funziona lo stesso).
   ============================================================ */
'use strict';
const C = require('../lib/diretta-comune');
const D = require('../lib/diretta-dati');
const F = require('../lib/diretta-firma');
const PL = require('../lib/diretta-prova-link');
const I = require('../lib/diretta-iscrizione');
const Z = require('../lib/diretta-azzera');
const A = require('../lib/diretta-ascolti');
const P = require('../lib/diretta-programmate');
const Q = require('../lib/diretta-domande');
const { contesto } = require('../lib/diretta-firebase');

const TIPI_PROVA = ['credenziali', 'iscritto-anche', 'promemoria-giorno', 'promemoria-ora'];
const CHI_ACCODA = ['da-inviare', 'non-ricevuta', 'da-confermare', 'solo-avviso'];
const PROVE_LINK_MINUTO = 30;

// l'email dopo l'evento (sondaggio e B2B): si carica quando serve
function dopo() { return require('../lib/diretta-dopo'); }
function invio() {
    try {
        return require('../lib/diretta-invio');
    } catch (e) {
        if (e && e.code === 'MODULE_NOT_FOUND' && /diretta-invio/.test(String(e.message))) {
            throw C.errore(503, 'L\'invio delle email non è ancora disponibile.', 'invio-assente');
        }
        throw e;
    }
}

/* verificaGestore, con un messaggio utile quando l'email e' giusta ma
   l'account di gestione non e' ancora stato attivato (niente claim o
   email non verificata: per esempio chi si e' registrato da solo). Il
   token in quel punto e' gia' stato verificato: leggerne il contenuto
   serve solo a scegliere la frase. */
async function gestore(ctx, req) {
    try {
        return await C.verificaGestore(ctx, req);
    } catch (e) {
        if (e && e.stato === 403) {
            const m = /^Bearer\s+(.+)$/i.exec(String((req.headers || {}).authorization || ''));
            let t = {};
            try { t = JSON.parse(Buffer.from(String(m && m[1]).split('.')[1] || '', 'base64url').toString('utf8')) || {}; } catch (_) { /* niente */ }
            if (C.eGestore(t.email) && (t.gestore !== true || t.email_verified !== true)) {
                throw C.errore(403, 'Usa «Primo accesso o password dimenticata» per attivare l\'account di gestione.', 'da-attivare');
            }
            throw C.errore(403, 'Questo account non è tra i gestori della diretta.', 'non-gestore');
        }
        throw e;
    }
}

/* prova-link: il servizio scarica il link e dice che cosa ha capito.
   Con idEvento, se l'evento usa i link firmati, un flusso si prova
   firmato (come lo ricevera' chi guarda; il player di Azoto no: la
   firma e' solo per il flusso, e provaLink la usa solo li'). Un tetto
   per gestore: ogni prova sono fino a qualche richiesta verso
   l'esterno. */
async function provaLink(ctx, b, g) {
    if (!await C.consumaGettone(ctx, 'limiti', 'provalink_' + g.uid, { maxFinestra: PROVE_LINK_MINUTO, finestraMs: 60 * 1000 })) {
        throw D.errorePubblico(429, 'attendi', 'Troppe prove di link in un minuto: riprova tra poco.', { attesaSecondi: 60 });
    }
    let firma = null;
    if (b.idEvento) {
        const id = D.controllaIdEvento(b.idEvento);
        const ris = await ctx.db.collection('eventiRiservati').doc(id).get();
        const f = F.pulita(ris.exists ? ris.data().firma : null);
        if (F.attiva(f)) firma = url => F.firma(url, f, ctx.adesso()).url;
    }
    return PL.provaLink(b.link, { firma: firma || undefined });
}

const AZIONI = {
    'chi-sono': async (ctx, b, g) => ({ email: g.email }),
    // con gli eventi anche i loro relatori (lib/diretta-domande.js, relatoriEventi)
    'eventi': async ctx => {
        const eventi = await D.elencoEventi(ctx);
        const rel = await Q.relatoriDiEventi(ctx, eventi.map(e => e.id));
        eventi.forEach(e => { e.relatori = rel[e.id] || []; });
        return { eventi: eventi };
    },
    // l'evento torna con i suoi relatori, come in 'eventi' (si segnano dalla scheda Partecipanti: 'relatore-segna')
    'evento-salva': async (ctx, b) => {
        const evento = await D.salvaEvento(ctx, b.evento || {});
        evento.relatori = await Q.relatoriDi(ctx, evento.id);
        return { evento: evento };
    },
    // { idEvento, uid, relatore: true|false }: un partecipante dell'evento e' (o non e' piu') un relatore
    'relatore-segna': async (ctx, b, g) => ({ relatori: await Q.segnaRelatore(ctx, { idEvento: b.idEvento, uid: b.uid, relatore: b.relatore }, g.email) }),
    // le domande dei partecipanti al relatore: la regia le vede e le segna come il relatore
    'domande': async (ctx, b, g) => Q.elenco(ctx, b.idEvento, { email: g.email, ruolo: 'gestore' }),
    'domanda-segna': async (ctx, b, g) => Q.segna(ctx, { idEvento: b.idEvento, idDomanda: b.idDomanda, risposta: b.risposta }, { email: g.email, ruolo: 'gestore' }),
    'evento-stato': async (ctx, b) => ({ evento: await D.cambiaStato(ctx, { idEvento: b.idEvento, stato: b.stato, ripresa: b.ripresa }) }),
    'evento-video': async (ctx, b) => ({ evento: await D.cambiaVideo(ctx, { idEvento: b.idEvento, azotoUrl: b.azotoUrl, videoUrl: b.videoUrl, videoId: b.videoId, riservaUrl: b.riservaUrl }) }),
    'evento-differita': async (ctx, b) => ({ evento: await D.cambiaDifferita(ctx, { idEvento: b.idEvento, url: b.url, attiva: b.attiva }) }),
    'evento-player': async (ctx, b) => ({ evento: await D.cambiaPlayer(ctx, { idEvento: b.idEvento, tipoPlayer: b.tipoPlayer }) }),
    'evento-sorgente': async (ctx, b) => ({ evento: await D.cambiaSorgente(ctx, { idEvento: b.idEvento, sorgente: b.sorgente }) }),
    'link-firmato': async (ctx, b) => D.linkVideo(ctx, { idEvento: b.idEvento, sorgente: b.sorgente, soloInOnda: false }),
    'prova-link': async (ctx, b, g) => provaLink(ctx, b, g),
    'evento-avviso': async (ctx, b) => ({ evento: await D.cambiaAvviso(ctx, { idEvento: b.idEvento, avviso: b.avviso }) }),
    'evento-iscrizioni': async (ctx, b) => ({ evento: await D.cambiaIscrizioni(ctx, { idEvento: b.idEvento, iscrizioniAutomatiche: b.iscrizioniAutomatiche }) }),
    'anteprima': async (ctx, b) => D.anteprima(ctx, { idEvento: b.idEvento, righe: b.righe }),
    'crea': async (ctx, b) => D.crea(ctx, { idEvento: b.idEvento, righe: b.righe }),
    'partecipante-aggiungi': async (ctx, b, g) => D.aggiungiAMano(ctx, { idEvento: b.idEvento, nome: b.nome, cognome: b.cognome, email: b.email, azienda: b.azienda }, g.email),
    'partecipanti': async (ctx, b) => ({ partecipanti: await D.elencoPartecipanti(ctx, b.idEvento) }),
    'partecipante': async (ctx, b) => D.operazionePartecipante(ctx, b),
    'connessi': async (ctx, b) => D.connessi(ctx, b.idEvento),
    'esporta': async (ctx, b) => D.esporta(ctx, b.idEvento),
    'evento-azzera': async (ctx, b, g) => (b.anteprima === true
        ? Z.situazione(ctx, b.idEvento)
        : Z.azzera(ctx, { idEvento: b.idEvento, conferma: b.conferma, accessi: b.accessi }, g.email)),
    'da-verificare': async (ctx, b) => I.elencoDaVerificare(ctx, b.idEvento),
    'da-verificare-archivia': async (ctx, b, g) => I.archiviaDaVerificare(ctx, { idEvento: b.idEvento, id: b.id }, g.email),
    'ascolti': async (ctx, b) => A.ascolti(ctx, b.idEvento),
    'ascolti-iscrizioni': async (ctx, b) => A.iscrizioniCollegati(ctx, b.idEvento),

    'email-prova': async (ctx, b, g) => {
        const idEvento = D.controllaIdEvento(b.idEvento);
        const tipo = TIPI_PROVA.indexOf(b.tipo) >= 0 ? b.tipo : 'credenziali';
        return invio().inviaProva(ctx, { a: g.email, idEvento: idEvento, tipo: tipo });
    },
    'email-accoda': async (ctx, b) => {
        const idEvento = D.controllaIdEvento(b.idEvento);
        if (CHI_ACCODA.indexOf(b.chi) < 0) throw C.errore(400, 'A chi mandare le credenziali?', 'chi');
        return invio().accoda(ctx, { idEvento: idEvento, chi: b.chi });
    },
    'email-avanza': async (ctx, b) => invio().avanzaCoda(ctx, { idEvento: D.controllaIdEvento(b.idEvento), budgetMs: 40000 }),
    'email-stato': async (ctx, b) => invio().statoCoda(ctx, { idEvento: D.controllaIdEvento(b.idEvento) }),
    'email-esiti': async (ctx, b) => invio().aggiornaEsiti(ctx, { idEvento: D.controllaIdEvento(b.idEvento) }),

    'programmate': async (ctx, b) => P.elenco(ctx, b.idEvento),
    'programmata-salva': async (ctx, b, g) => P.salva(ctx, b, g.email),
    'programmata-annulla': async (ctx, b, g) => P.annulla(ctx, b, g.email),
    'programmata-anteprima': async (ctx, b) => P.anteprima(ctx, b),
    'programmata-prova': async (ctx, b, g) => P.prova(ctx, b, g.email),

    // l'email dopo l'evento: sondaggio e richiesta di B2B (lib/diretta-dopo.js)
    'dopo-evento': async (ctx, b) => dopo().situazione(ctx, b.idEvento),
    'dopo-evento-salva': async (ctx, b, g) => dopo().salva(ctx, b, g.email),
    'dopo-evento-prova': async (ctx, b, g) => dopo().prova(ctx, b, g.email)
};

module.exports = async (req, res) => {
    if (C.cors(req, res, 'POST')) return;
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') { res.status(405).json({ ok: false, codice: 'metodo', msg: 'Metodo non consentito' }); return; }
    const b = C.corpo(req);
    const azione = String(b.azione || '');
    try {
        const ctx = contesto();
        const g = await gestore(ctx, req);
        const fn = Object.prototype.hasOwnProperty.call(AZIONI, azione) ? AZIONI[azione] : null;
        if (!fn) throw C.errore(400, 'Azione sconosciuta', 'azione');
        const r = (await fn(ctx, b, g)) || {};
        // l'invio delle email puo' rispondere { ok: false, ... }: passa cosi' com'e'
        if (r.ok === false) { res.status(502).json(Object.assign({ codice: 'invio', msg: 'Invio non riuscito.' }, r)); return; }
        res.status(200).json(Object.assign({}, r, { ok: true }));
    } catch (e) {
        // i gestori vedono anche il motivo degli errori previsti del servizio (per esempio dell'invio)
        D.rispondi(res, e, 'gestione ' + azione.slice(0, 30), true);
    }
};
