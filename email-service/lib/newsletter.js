/* ============================================================
   Parti in comune dei tre endpoint della newsletter
   ------------------------------------------------------------
   Sta qui (e non copiato in ogni file) quello che DEVE restare
   identico ovunque: la firma del collegamento di disiscrizione.
   Se il calcolo divergesse fra chi invia e chi riceve, i
   collegamenti smetterebbero di funzionare senza che nessuno se
   ne accorga fino alla prima segnalazione.

   Non e' una funzione Vercel: la cartella delle funzioni e' solo
   "api/". Qui non c'e' nessun dato, solo codice.
   ============================================================ */

const crypto = require('crypto');
const admin = require('firebase-admin');
const { utenteEffettivo, firmaCollaboratore, eRuoloAdmin, PROPRIETARIO } = require('./utente-effettivo');
const RADAR_ESTERNI = require('./radar-esterni');
// il "ruolo" con cui l'area riservata presenta un collaboratore esterno del Radar Bandi:
// non e' un ruolo delle schede utenti, e' solo il nome di chi entra da lib/radar-esterni.js
const RUOLO_RADAR_ESTERNO = 'radar_esterno';

function leggiServiceAccount() {
    const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || '').trim();
    if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT mancante');
    let testo = raw;
    if (testo[0] !== '{') {
        try {
            const dec = Buffer.from(testo, 'base64').toString('utf8').trim();
            if (dec[0] === '{') testo = dec;
        } catch (_) { /* lo segnala JSON.parse */ }
    }
    let cred;
    try { cred = JSON.parse(testo); }
    catch (_) { throw new Error('FIREBASE_SERVICE_ACCOUNT non valido'); }
    if (cred.private_key && cred.private_key.includes('\\n')) {
        cred.private_key = cred.private_key.replace(/\\n/g, '\n');
    }
    return cred;
}

let appPronta = false;
function initAdmin() {
    if (appPronta) return;
    admin.initializeApp({ credential: admin.credential.cert(leggiServiceAccount()) });
    appPronta = true;
}

/* --- segreto della firma ---
   Variabile dedicata NEWSLETTER_SECRET se c'e'; altrimenti si ricava dalla
   chiave privata dell'account di servizio, che e' gia' segreta e gia'
   configurata: la disiscrizione funziona senza aggiungere configurazione.
   ATTENZIONE: cambiando l'una o l'altra, i collegamenti gia' spediti
   smettono di funzionare (chi ci clicca vede il messaggio di errore con
   l'indirizzo a cui scrivere). */
let _segreto = null;
function segreto() {
    if (_segreto) return _segreto;
    const esplicito = String(process.env.NEWSLETTER_SECRET || '').trim();
    if (esplicito) { _segreto = esplicito; return _segreto; }
    const cred = leggiServiceAccount();
    _segreto = crypto.createHash('sha256').update('newsletter|' + String(cred.private_key || '')).digest('hex');
    return _segreto;
}
function firma(email) {
    return crypto.createHmac('sha256', segreto())
        .update('disiscrizione|' + String(email || '').trim().toLowerCase())
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
// confronto a tempo costante: non lascia capire quanto della firma era giusto
function firmaValida(email, token) {
    const attesa = Buffer.from(firma(email));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del collegamento "completa i dati dei partecipanti" (iscrizioni
   inserite a mano): stesso segreto, contesto diverso, cosi' un token di
   disiscrizione non apre i dati di un'iscrizione e viceversa. Si firma
   l'IDENTIFICATIVO DEL DOCUMENTO, quindi il collegamento vale per quella
   sola scheda. */
function firmaCompleta(idDoc) {
    return crypto.createHmac('sha256', segreto())
        .update('completa-iscrizione|' + String(idDoc || ''))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaCompletaValida(idDoc, token) {
    const attesa = Buffer.from(firmaCompleta(idDoc));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del collegamento agli incontri B2B PER AZIENDA. Contesto suo, e non
   quello di `firmaCompleta`, per una ragione precisa: lo stesso token che
   apre il modulo B2B apre anche /completa_iscrizione/, che SCRIVE (cambia i
   nominativi dei partecipanti di quella scheda). Il collegamento d'azienda
   gira fra tutti i referenti - e' fatto apposta - e riusare quel contesto
   darebbe a ciascuno la facolta' di riscrivere l'iscrizione di un collega.
   Il segreto invece e' lo stesso: toccarlo invaliderebbe in un colpo le
   disiscrizioni, i completamenti e gli inviti gia' spediti. */
function firmaAzienda(evento, aziendaId) {
    return crypto.createHmac('sha256', segreto())
        .update('b2b-azienda|' + String(evento || '') + '|' + String(aziendaId || ''))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaAziendaValida(evento, aziendaId, token) {
    const attesa = Buffer.from(firmaAzienda(evento, aziendaId));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del collegamento "programma un nuovo incontro", la pagina che si apre
   DOPO il convegno: chi non e' riuscito a fare il suo incontro B2B indica di
   nuovo gli argomenti, senza orario.
   Si firma l'identificativo del DOCUMENTO e non l'azienda, per una ragione
   precisa: questa mail va anche a chi ha seguito online, e chi ha seguito
   online spesso non ha nessuna azienda fra quelle invitate ai tavoli. Con la
   firma d'azienda quelle persone non avrebbero un collegamento.
   Contesto suo, come tutti gli altri: il token che apre questa pagina non deve
   aprire /completa_iscrizione/, che riscrive i nominativi dei partecipanti, ne'
   il modulo B2B dell'impresa.
   E DENTRO LA FIRMA C'E' IL MOMENTO DEL RICHIAMO, che il servizio scrive sulla
   scheda nello stesso istante in cui spedisce. Senza, un collegamento sarebbe
   buono per sempre: inoltrato per sbaglio, o rimasto nei messaggi inviati di
   una casella condivisa, lascerebbe a chiunque l'anagrafica di quella persona
   e la facolta' di riscriverle la richiesta - anche mesi dopo, anche quando lo
   staff l'aveva gia' chiusa. Cosi' invece un richiamo nuovo invalida da se'
   quelli vecchi, ed e' il comportamento giusto: l'ultimo collegamento mandato
   e' l'unico che vale. */
function firmaNuovoIncontro(idDoc, quando) {
    return crypto.createHmac('sha256', segreto())
        .update('nuovo-incontro|' + String(idDoc || '') + '|' + String(Number(quando) || 0))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaNuovoIncontroValida(idDoc, token, quando) {
    const attesa = Buffer.from(firmaNuovoIncontro(idDoc, quando));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del collegamento "conferma il tuo indirizzo email", nella mail di
   conferma dell'iscrizione. Contesto suo, stesso segreto: il token che
   conferma un indirizzo non deve aprire /completa_iscrizione/, che SCRIVE
   (cambia i nominativi dei partecipanti), e viceversa. Si firma
   l'identificativo del documento: vale per quella sola scheda. */
function firmaConfermaEmail(idDoc) {
    return crypto.createHmac('sha256', segreto())
        .update('conferma-email|' + String(idDoc || ''))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaConfermaEmailValida(idDoc, token) {
    const attesa = Buffer.from(firmaConfermaEmail(idDoc));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del collegamento "completa i dati per la fattura", nell'avviso a chi
   e' stato spostato fra gli aderenti. Contesto suo: apre la pagina degli
   aderenti con i dati di QUELLA scheda (iscrizioniAderenti) e lascia
   aggiornare solo quella, senza toccare l'iscrizione all'evento. */
function firmaFatturaAderente(idDoc) {
    return crypto.createHmac('sha256', segreto())
        .update('fattura-aderente|' + String(idDoc || ''))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaFatturaAderenteValida(idDoc, token) {
    if (!idDoc) return false;
    const attesa = Buffer.from(firmaFatturaAderente(idDoc));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del collegamento "i tuoi consensi", nella mail che chiede il
   consenso partner a chi si e' gia' iscritto (lib/consensi-partner.js).
   Contesto suo: apre la pagina /consensi/ su QUELLA scheda, che mostra i
   consensi gia' espressi e lascia aggiungere il solo consenso partner. */
function firmaConsensi(idDoc) {
    return crypto.createHmac('sha256', segreto())
        .update('consensi|' + String(idDoc || ''))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaConsensiValida(idDoc, token) {
    if (!idDoc) return false;
    const attesa = Buffer.from(firmaConsensi(idDoc));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del "numero verificato": il modulo di iscrizione la riceve quando
   la persona scrive il codice arrivato per SMS, e la rimanda con il resto
   dei dati (lib/iscrizione-verificata.js). Contesto suo, come le altre:
   dentro ci sono l'evento, il numero e la SCADENZA, quindi vale per quel
   numero, per quell'evento e per un tempo limitato. */
function firmaSms(evento, numero, scade) {
    return crypto.createHmac('sha256', segreto())
        .update('sms-verificato|' + String(evento || '') + '|' + String(numero || '') + '|' + String(Number(scade) || 0))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaSmsValida(evento, numero, scade, token) {
    const attesa = Buffer.from(firmaSms(evento, numero, scade));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma dello STATO dell'iscrizione, che la pagina di Milano rilegge dopo
   l'invio per accorgersi da sola della conferma dell'email. Contesto suo:
   apre solo la lettura di due s/no (indirizzo confermato, invito partito)
   di quella scheda, non i dati e non la modifica. */
function firmaStato(idDoc) {
    return crypto.createHmac('sha256', segreto())
        .update('stato-iscrizione|' + String(idDoc || ''))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaStatoValida(idDoc, token) {
    const attesa = Buffer.from(firmaStato(idDoc));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Le due firme della newsletter dei bandi (lib/newsletter-bandi.js), ognuna
   con il suo contesto, come tutte le altre: stesso segreto, porte diverse.

   - CONFERMA dell'iscrizione: si firmano la scheda dell'iscritto e il
     MOMENTO della richiesta. Il collegamento vale cosi' per quella richiesta
     e scade (la libreria lo accetta per trenta giorni), e una disiscrizione
     successiva lo rende inutile: lo decide la libreria confrontando le date.
   - DISISCRIZIONE dai soli bandi: si firma l'indirizzo, come per la
     newsletter dello studio, ma con un contesto diverso. Il collegamento in
     fondo agli aggiornamenti sui bandi non deve togliere nessuno dalla
     newsletter generale, e quello della newsletter generale non deve
     togliere nessuno dai bandi. */
function firmaBandiConferma(idDoc, quando) {
    return crypto.createHmac('sha256', segreto())
        .update('bandi-conferma|' + String(idDoc || '') + '|' + String(Number(quando) || 0))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaBandiConfermaValida(idDoc, quando, token) {
    if (!idDoc || !Number(quando)) return false;
    const attesa = Buffer.from(firmaBandiConferma(idDoc, quando));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}
function firmaBandiDisiscrizione(email) {
    return crypto.createHmac('sha256', segreto())
        .update('bandi-disiscrizione|' + String(email || '').trim().toLowerCase())
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 32);
}
function firmaBandiDisiscrizioneValida(email, token) {
    if (!email) return false;
    const attesa = Buffer.from(firmaBandiDisiscrizione(email));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

/* Firma del COLLEGAMENTO PERSONALE AL DIARIO di una richiesta del Radar Bandi
   (lib/radar-diario.js): e' quello che fa entrare chi ha mandato la richiesta
   nella pagina dei messaggi senza nome utente e senza password. Contesto suo:
   nessun altro collegamento del sito apre un diario, e questo non apre altro.
   Si firmano l'identificativo della richiesta e il GIRO del collegamento, un
   numero scritto sul diario: portarlo avanti (dall'area riservata, "Rigenera
   il collegamento") rende inservibili tutti i collegamenti spediti prima. */
function firmaRadarDiario(idRichiesta, giro) {
    return crypto.createHmac('sha256', segreto())
        .update('radar-diario|' + String(idRichiesta || '') + '|' + String(Number(giro) || 0))
        .digest('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '').slice(0, 40);
}
function firmaRadarDiarioValida(idRichiesta, giro, token) {
    if (!idRichiesta || !(Number(giro) > 0)) return false;
    const attesa = Buffer.from(firmaRadarDiario(idRichiesta, giro));
    const data = Buffer.from(String(token || ''));
    if (attesa.length !== data.length) return false;
    return crypto.timingSafeEqual(attesa, data);
}

const BASE = String(process.env.APP_BASE_URL || 'https://nextgenerationbusiness.it').replace(/\/+$/, '');
const PAGINA_DISISCRIZIONE = BASE + '/newsletter/disiscriviti.html';
const PAGINA_COMPLETA = BASE + '/completa_iscrizione/';
function linkCompleta(idDoc) {
    return PAGINA_COMPLETA + '?d=' + encodeURIComponent(String(idDoc || ''))
        + '&t=' + encodeURIComponent(firmaCompleta(idDoc));
}
// la pagina che conferma l'indirizzo: stessa forma, firma con il suo contesto
const PAGINA_CONFERMA_EMAIL = BASE + '/conferma_email/';
function linkConfermaEmail(idDoc) {
    return PAGINA_CONFERMA_EMAIL + '?d=' + encodeURIComponent(String(idDoc || ''))
        + '&t=' + encodeURIComponent(firmaConfermaEmail(idDoc));
}
/* Modulo degli incontri B2B: stessa firma della scheda (stesso perimetro:
   quella sola iscrizione), pagina diversa. */
const PAGINA_B2B = BASE + '/incontri_b2b/';
function linkB2B(idDoc) {
    return PAGINA_B2B + '?d=' + encodeURIComponent(String(idDoc || ''))
        + '&t=' + encodeURIComponent(firmaCompleta(idDoc));
}
/* Modulo degli incontri B2B PER AZIENDA: lo stesso indirizzo, con l'azienda
   e l'evento al posto della scheda. E' il collegamento che l'invito manda a
   tutti i referenti, ed e' lo stesso per tutti: chi lo apre vede e modifica
   le scelte dell'impresa, non le proprie. */
function linkB2BAzienda(evento, aziendaId) {
    return PAGINA_B2B + '?a=' + encodeURIComponent(String(aziendaId || ''))
        + '&e=' + encodeURIComponent(String(evento || ''))
        + '&t=' + encodeURIComponent(firmaAzienda(evento, aziendaId));
}
/* La pagina del nuovo incontro: stessa forma delle altre, firma con il suo
   contesto. */
const PAGINA_NUOVO_INCONTRO = BASE + '/nuovo_incontro/';
function linkNuovoIncontro(idDoc, quando) {
    return PAGINA_NUOVO_INCONTRO + '?d=' + encodeURIComponent(String(idDoc || ''))
        + '&t=' + encodeURIComponent(firmaNuovoIncontro(idDoc, quando));
}
/* Collegamento personale mostrato in fondo alla mail (pagina di conferma). */
function linkDisiscrizione(email, campagna) {
    return PAGINA_DISISCRIZIONE + '?e=' + encodeURIComponent(email) + '&t=' + encodeURIComponent(firma(email))
        + (campagna ? '&c=' + encodeURIComponent(String(campagna).slice(0, 60)) : '');
}
/* Indirizzo che i client di posta chiamano da soli (un clic, senza aprire nulla). */
function baseApi() {
    return String(process.env.NEWSLETTER_API_BASE || (BASE.indexOf('nextgenerationbusiness') >= 0 ? 'https://revilaw-email.vercel.app' : BASE)).replace(/\/+$/, '');
}
function linkUnClic(email, campagna) {
    return baseApi() + '/api/disiscrizione?e=' + encodeURIComponent(email) + '&t=' + encodeURIComponent(firma(email))
        + (campagna ? '&c=' + encodeURIComponent(String(campagna).slice(0, 60)) : '');
}

/* I collegamenti della newsletter dei bandi: la pagina /bandi/newsletter/
   conferma l'iscrizione (con d, q, t) e toglie dagli aggiornamenti (con e,
   t). L'"un clic" dei programmi di posta passa da /api/disiscrizione con
   l=bandi, che tocca solo l'elenco dei bandi. */
const PAGINA_BANDI_NEWSLETTER = BASE + '/bandi/newsletter/';
function linkBandiConferma(idDoc, quando) {
    return PAGINA_BANDI_NEWSLETTER + '?d=' + encodeURIComponent(String(idDoc || ''))
        + '&q=' + encodeURIComponent(String(Number(quando) || 0))
        + '&t=' + encodeURIComponent(firmaBandiConferma(idDoc, quando));
}
function linkBandiDisiscrizione(email) {
    return PAGINA_BANDI_NEWSLETTER + '?e=' + encodeURIComponent(email) + '&t=' + encodeURIComponent(firmaBandiDisiscrizione(email));
}
function linkBandiUnClic(email) {
    return baseApi() + '/api/disiscrizione?l=bandi&e=' + encodeURIComponent(email) + '&t=' + encodeURIComponent(firmaBandiDisiscrizione(email));
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/* =========================================================
   BREVO
   ---------------------------------------------------------
   La newsletter esce da Brevo, non dalla casella dello studio: quella
   regge poche centinaia di email al giorno. Le email di servizio
   (password, comunicazioni) restano invece su Aruba, dove sono.

   Il dominio e' gia' autenticato per Brevo (chiavi DKIM brevo1/brevo2
   pubblicate), quindi non servono modifiche ai DNS.

   Basta la variabile BREVO_API_KEY: se manca, l'invio torna da solo
   sulla casella SMTP di prima. Cosi' si puo' accendere e spegnere senza
   toccare il codice.
========================================================= */
const BREVO_API = 'https://api.brevo.com/v3';
function brevoAttivo() { return !!String(process.env.BREVO_API_KEY || '').trim(); }

async function chiamataBrevo(percorso, opz) {
    opz = opz || {};
    const chiave = String(process.env.BREVO_API_KEY || '').trim();
    if (!chiave) throw new Error('BREVO_API_KEY mancante');
    const intestazioni = { 'api-key': chiave, 'accept': 'application/json' };
    if (opz.corpo) intestazioni['content-type'] = 'application/json';
    // in prova non parte niente: Brevo risponde ok e non spedisce (X-Sib-Sandbox)
    if (opz.sandbox) intestazioni['X-Sib-Sandbox'] = 'drop';
    /* Tempo massimo di attesa. Senza, una risposta lenta di Brevo blocca la
       funzione fino al suo limite: nella lettura dell'elenco (che di Brevo puo'
       fare a meno) significherebbe una sezione che non si apre.
       `opz.attesa` lo stringe per UNA chiamata: l'SMS che segue la mail di
       conferma sta dentro la risposta al modulo, e venticinque secondi dopo
       quelli del server di posta sarebbero troppi. */
    const attesa = Number(opz.attesa) || Number(process.env.BREVO_TIMEOUT_MS) || (opz.metodo === 'POST' ? 25000 : 6000);
    const r = await fetch(BREVO_API + percorso, {
        method: opz.metodo || 'GET',
        headers: intestazioni,
        body: opz.corpo ? JSON.stringify(opz.corpo) : undefined,
        signal: (typeof AbortSignal !== 'undefined' && AbortSignal.timeout) ? AbortSignal.timeout(attesa) : undefined
    });
    const testo = await r.text();
    let dati = null;
    try { dati = testo ? JSON.parse(testo) : null; } catch (_) { dati = null; }
    return { stato: r.status, ok: r.ok, dati: dati, testo: testo.slice(0, 500) };
}

/* Chi Brevo non contatta piu': disiscritti dal SUO pulsante, rimbalzi duri,
   segnalazioni di spam. E' un elenco separato dal nostro, e va letto: il
   pulsante "Annulla iscrizione" che i programmi di posta mostrano accanto al
   mittente lo mette Brevo e non si puo' sostituire con il nostro, quindi chi
   lo usa finisce li' e non nella nostra collezione. Senza questa lettura la
   sezione continuerebbe a contarlo fra i raggiungibili. */
async function bloccatiBrevo() {
    const out = {};
    if (!brevoAttivo()) return out;
    let offset = 0;
    const limite = 100;
    // tetto di sicurezza: l'endpoint consente 300 chiamate l'ora, non si esagera
    for (let giro = 0; giro < 20; giro++) {
        const r = await chiamataBrevo('/smtp/blockedContacts?limit=' + limite + '&offset=' + offset);
        if (!r.ok) {
            if (r.stato === 404) break;   // nessun bloccato: Brevo risponde 404
            throw new Error('blocklist Brevo non leggibile (' + r.stato + ')');
        }
        const righe = (r.dati && r.dati.contacts) || [];
        righe.forEach(c => {
            const em = String((c && c.email) || '').toLowerCase();
            if (em) out[em] = { motivo: String((c && c.reason && c.reason.code) || (c && c.reason) || 'bloccato'), quando: c && c.blockedAt ? Date.parse(c.blockedAt) || 0 : 0 };
        });
        if (righe.length < limite) break;
        offset += limite;
    }
    return out;
}

/* --- chi puo' usare la sezione Newsletter ---
   Amministratore, oppure contrassegno "newsletter" sulla scheda utente.
   NON si guarda l'elenco condiviso `archivio/newsletterConfig`, che pure
   esiste e pilota il menu dell'area riservata: quel documento, per le regole
   di Firestore, e' scrivibile da qualunque utente dello staff, quindi
   chiunque potrebbe aggiungerci il proprio indirizzo e concedersi da solo
   la rubrica completa e l'invio a nome dello studio. La scheda in `utenti`
   la scrive invece solo l'amministratore: e' l'unico permesso di cui fidarsi.
   L'area riservata scrive comunque entrambi (elenco + scheda), quindi per chi
   usa l'interfaccia non cambia nulla. */
async function autorizza(idToken) {
    if (!idToken) return { ok: false, stato: 401, msg: 'Autenticazione mancante' };
    let decoded;
    try { decoded = await admin.auth().verifyIdToken(String(idToken)); }
    catch (e) { return { ok: false, stato: 401, msg: 'Sessione non valida: rientra e riprova.' }; }
    const email = String(decoded.email || '').toLowerCase();
    if (!EMAIL_RE.test(email)) return { ok: false, stato: 401, msg: 'Utente non valido' };

    // un collaboratore vale quanto il suo utente di riferimento e lavora a nome suo
    // (lib/utente-effettivo.js): "email" restituita = l'utente effettivo, quello che
    // firma le campagne e a cui tornano le risposte; "sessione" = chi ha premuto
    const ue = await utenteEffettivo(admin.firestore(), email);
    if (!ue.ok) return { ok: false, stato: 403, msg: ue.msg || 'Utenza non abilitata.' };
    const dati = ue.dati;
    const ruolo = ue.ruolo;
    if (eRuoloAdmin(ruolo) || dati.newsletter === true) {
        // collab = il collaboratore reale, da mettere nei timbri accanto a "da" (l'area lo mostra solo al riferimento)
        return { ok: true, email: ue.email, sessione: email, collab: firmaCollaboratore(ue), ruolo: ruolo, admin: eRuoloAdmin(ruolo) };
    }
    return {
        ok: false, stato: 403,
        msg: 'Non sei abilitato alla sezione Newsletter. Chiedi all\'amministratore di abilitarti da "Gestisci accessi".'
    };
}

/* La sezione Radar Bandi dell'area riservata (le esigenze di investimento
   raccolte dal sito, lib/radar-bandi.js). Come la Newsletter non passa dai
   ruoli: la vede l'amministratore e chi e' stato abilitato a mano, con il
   contrassegno `radar` sulla sua scheda. E' un permesso A PARTE da quello
   della Newsletter: chi segue le richieste dei bandi non deve per questo
   poter spedire email a nome dello studio.

   E' anche l'UNICA porta che riconosce i collaboratori esterni del Radar
   Bandi (lib/radar-esterni.js): persone che non sono utenti dell'area, non
   hanno una scheda `utenti` e per questo restano fuori da tutto il resto.
   Si guardano solo quando una scheda `utenti` NON c'e': chi ce l'ha, anche
   disattivata, e' un utente dell'area e vale quella. Un esterno non e' mai
   amministratore: non cancella richieste e non gestisce gli accessi. */
async function autorizzaRadar(idToken) {
    if (!idToken) return { ok: false, stato: 401, msg: 'Autenticazione mancante' };
    let decoded;
    try { decoded = await admin.auth().verifyIdToken(String(idToken)); }
    catch (e) { return { ok: false, stato: 401, msg: 'Sessione non valida: rientra e riprova.' }; }
    const email = String(decoded.email || '').toLowerCase();
    if (!EMAIL_RE.test(email)) return { ok: false, stato: 401, msg: 'Utente non valido' };
    const a = await accessoRadar(admin.firestore(), email);
    if (a.ok && a.esterno) {
        // Un esterno arriva alla password solo dalla mail d'invito: quando lo si
        // aggiunge, le sessioni aperte prima con il suo indirizzo vengono chiuse
        // (api/radar-bandi.js, accessoPulito). Qui si controlla che il gettone
        // non sia uno di quelli: un gettone revocato resterebbe buono per un'ora.
        try { await admin.auth().verifyIdToken(String(idToken), true); }
        catch (e) { return { ok: false, stato: 401, msg: 'Sessione scaduta: rientra e riprova.' }; }
    }
    return a;
}
/* Lo stesso giudizio, dato l'INDIRIZZO con cui una persona entra: ha accesso
   al Radar Bandi? Lo usa autorizzaRadar (dopo aver controllato il gettone) e
   lo usa il diario dei messaggi (lib/radar-diario.js) per decidere a chi
   mandare l'avviso di una risposta del cliente: solo a chi, in quel momento,
   la sezione la vede ancora. Risponde come autorizzaRadar; `nome` e' il nome
   della persona che e' entrata (per un collaboratore il suo, non quello
   dell'utente a nome del quale lavora): e' la firma dei suoi messaggi. */
async function accessoRadar(db, email) {
    const ue = await utenteEffettivo(db, email);
    if (!ue.ok) {
        const scheda = await db.collection('utenti').doc(email).get();
        if (!scheda.exists) {
            const est = await RADAR_ESTERNI.attivo(db, email);
            if (est) return { ok: true, email: email, sessione: email, nome: String(est.nome || ''), collab: '', ruolo: RUOLO_RADAR_ESTERNO, admin: false, esterno: true, scheda: est };
        }
        return { ok: false, stato: 403, msg: ue.msg || 'Utenza non abilitata.' };
    }
    // il titolare ha sempre i poteri dell'amministratore, come nell'area riservata
    const capo = eRuoloAdmin(ue.ruolo) || ue.email === PROPRIETARIO;
    if (capo || ue.dati.radar === true) {
        return { ok: true, email: ue.email, sessione: email, nome: String((ue.sessione || {}).nome || ''), collab: firmaCollaboratore(ue), ruolo: ue.ruolo, admin: capo };
    }
    return {
        ok: false, stato: 403,
        msg: 'Non sei abilitato alla sezione Radar Bandi. Chiedi all\'amministratore di abilitarti da "Gestisci accessi".'
    };
}

/* Elenco degli indirizzi che hanno chiesto di non ricevere piu' nulla.
   Lo consultano sia la sezione (per mostrarli) sia l'invio (per saltarli). */
async function disiscritti(db) {
    const out = {};
    const snap = await db.collection('newsletterDisiscritti').get();
    snap.forEach(d => {
        const v = d.data() || {};
        const em = String(v.email || d.id || '').toLowerCase();
        if (em) out[em] = { quando: v.quando || 0, origine: v.origine || '' };
    });
    return out;
}

function testo(v, max) {
    return String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max || 200);
}

module.exports = {
    leggiServiceAccount, initAdmin, admin,
    firma, firmaValida, linkDisiscrizione, linkUnClic,
    firmaCompleta, firmaCompletaValida, linkCompleta, linkB2B,
    firmaAzienda, firmaAziendaValida, linkB2BAzienda,
    firmaConfermaEmail, firmaConfermaEmailValida, linkConfermaEmail,
    firmaFatturaAderente, firmaFatturaAderenteValida,
    firmaConsensi, firmaConsensiValida,
    firmaNuovoIncontro, firmaNuovoIncontroValida, linkNuovoIncontro,
    firmaSms, firmaSmsValida, firmaStato, firmaStatoValida,
    firmaBandiConferma, firmaBandiConfermaValida, firmaBandiDisiscrizione, firmaBandiDisiscrizioneValida,
    linkBandiConferma, linkBandiDisiscrizione, linkBandiUnClic, PAGINA_BANDI_NEWSLETTER,
    PAGINA_DISISCRIZIONE, PAGINA_COMPLETA, PAGINA_B2B, PAGINA_CONFERMA_EMAIL,
    PAGINA_NUOVO_INCONTRO, BASE,
    firmaRadarDiario, firmaRadarDiarioValida,
    EMAIL_RE, autorizza, autorizzaRadar, accessoRadar, RUOLO_RADAR_ESTERNO, disiscritti, testo,
    brevoAttivo, chiamataBrevo, bloccatiBrevo
};
