/* ============================================================
   Diretta degli eventi: L'EMAIL DOPO L'EVENTO (sondaggio e B2B)
   ------------------------------------------------------------
   Finito l'evento, a chi aveva le credenziali parte da sola UNA email
   (lib/diretta-mail.js, dopoEvento) con due pulsanti:
     - «Rispondi al sondaggio»: quattro voti da 1 a 5 (nel complesso,
       utilita' dei temi, relatori, audio e video), un commento, i temi
       per un prossimo incontro. Niente e' obbligatorio;
     - «Chiedi un incontro B2B»: la stessa pagina, aperta sulla
       richiesta di un incontro B2B in videocall (sui temi del webinar o
       su altri), con il testo della richiesta e quando si preferisce
       essere contattati (facoltativo).
   A ogni invio (sondaggio o B2B) servono I DATI DI CHI RISPONDE, tutti
   obbligatori: nome, cognome, email, telefono, azienda, ruolo
   (leggiContatti). La pagina li propone gia' scritti: dall'ultima
   risposta, se no dall'iscrizione (telefono e ruolo l'iscrizione non li
   ha). Per questo 'leggi' restituisce i dati della persona stessa (il
   collegamento e' personale e firmato). Le risposte tengono quelli
   scritti nel modulo (l'email dell'iscrizione resta in emailIscrizione)
   e «Rispondi» della richiesta di B2B va all'email scritta nel modulo.
   Ogni richiesta di B2B arriva SUBITO per email agli indirizzi scritti
   nella gestione (inviaInterna di lib/diretta-invio.js: tutti nello
   stesso messaggio, «Rispondi» va a chi l'ha mandata). Le risposte e le
   richieste restano anche nella gestione (scheda Email, «Dopo
   l'evento»), con le medie dei voti e lo scaricamento in CSV.

   LA GESTIONE (azioni di api/diretta-gestione.js):
     'dopo-evento'        { idEvento } -> situazione()
     'dopo-evento-salva'  { idEvento, attivo, minuti, differita, destinatari }
     'dopo-evento-prova'  { idEvento, differita? }: l'email a chi la chiede, con un
                          nome di esempio e i pulsanti che funzionano (le
                          risposte di prova restano a parte, e la richiesta
                          di B2B di prova arriva solo a lui).
   La configurazione sta in dopoEvento/{idEvento} (chiusa ai browser come
   tutto quello che le regole non aprono): { attivo, minuti (0-1440,
   15 di base), differita (la frase «nei prossimi giorni metteremo a
   disposizione la differita»: si' se manca), destinatari: [email] (al
   massimo 8), aggiornato, aggiornatoDa }. Gli indirizzi non stanno nel codice (il repository e'
   pubblico) e non nel documento dell'evento (lo leggono i partecipanti).

   QUANDO PARTE. Dal lavoro programmato ogni 5 minuti (giroCron ->
   giroDopo), da `minuti` dopo la fine VERA della diretta e per due giorni
   (FINESTRA_INVIO_MS: se il tetto del giorno o un guasto la fermano a
   meta', il resto parte dopo); anche a evento «terminato». La fine vera
   (finestra()): il «Termina» della regia; se all'orario di fine la
   diretta e' ancora in onda (sfora) si aspetta «Termina», al massimo due
   ore; senza diretta, l'orario di fine dell'evento. Con la
   presa in carico dei promemoria (giroPromemoria): una volta sola per
   persona (promemoria.<idEvento>.dopo sul profilo), a chi ha le
   credenziali «inviata», l'account attivo ed e' ancora nell'evento. Se il
   gestore la spegne a meta', ci si ferma al lotto dopo. Al massimo il 90%
   del tetto giornaliero (se c'e'): il resto resta alle richieste di B2B,
   alle credenziali e a «Password dimenticata?».

   IL COLLEGAMENTO PERSONALE: /diretta/sondaggio/?e=<evento>&t=<uid>.<firma>
   (con &b2b=1#b2b per il secondo pulsante). La firma e' un HMAC-SHA256
   dell'evento e della persona con una chiave che vive solo nel servizio
   (stato/segretoSondaggio, creata al primo uso): chi ha il collegamento
   risponde a nome di quella persona e di nessun'altra. Niente email nel
   collegamento. Le prove: 'prova~<casuale>' al posto dell'uid, con il
   documento sondaggiProve/{idEvento}_{soggetto} (chi l'ha chiesta, vale
   7 giorni).

   LE RISPOSTE: sondaggi/{idEvento}_{uid} = { idEvento, uid, nome,
   cognome, email, telefono, azienda, ruolo (come scritti nel modulo),
   emailIscrizione, partecipato, voti: { complessivo, utilita,
   relatori, collegamento } (1-5 o null), commento, temi, creato,
   aggiornato, invii, richieste: [{ quando, argomento, testo, telefono,
   disponibilita, notifica: 'inviata'|'da-rifare', tentativi }],
   daNotificare }. Il sondaggio si puo' riscrivere (vale l'ultimo); le
   richieste di B2B si aggiungono, al massimo MAX_RICHIESTE per persona.
   Una notifica non partita (tetto, guasto di Brevo) resta 'da-rifare' e
   la riprova il cron (al massimo MAX_TENTATIVI volte): la richiesta non
   si perde, e la gestione la mostra comunque.

   L'API PUBBLICA (api/diretta-sondaggio.js): 'leggi' e 'invia', con il
   collegamento personale e un limite per indirizzo IP. La pagina resta
   aperta fino a 60 giorni dopo la fine dell'evento.

   Nei log solo numeri: niente indirizzi, niente testi.
   ============================================================ */
'use strict';
const crypto = require('crypto');
const C = require('./diretta-comune');
const D = require('./diretta-dati');
const E = require('./diretta-email');
const M = require('./diretta-mail');

const RACCOLTA = 'dopoEvento';
const RISPOSTE = 'sondaggi';
const PROVE = 'sondaggiProve';
const TIPO = 'dopo';
const MINUTO = 60 * 1000;
const GIORNO = 24 * 60 * MINUTO;
const MINUTI_PREDEFINITI = 15;
const MAX_MINUTI = 24 * 60;
const FINESTRA_INVIO_MS = 2 * GIORNO;
const APERTO_MS = 60 * GIORNO;
const PROVA_MS = 7 * GIORNO;
const FRAZIONE_TETTO = 0.9;
const MAX_DESTINATARI = 8;
const MAX_RICHIESTE = 3;
const MAX_TENTATIVI = 5;
const MAX_COMMENTO = 2000;
const MAX_TEMI = 1000;
const MAX_RICHIESTA = 2000;
const MIN_RICHIESTA = 10;
const MAX_DISPONIBILITA = 200;
const VOTI = ['complessivo', 'utilita', 'relatori', 'collegamento'];
const ARGOMENTI = ['webinar', 'altri', 'entrambi'];
const RE_ID_EVENTO = /^[a-z0-9][a-z0-9-]{2,40}$/;
const RE_GETTONE = /^([A-Za-z0-9_-]{1,128}|prova~[0-9a-f]{20})\.([A-Za-z0-9_-]{32})$/;
const RE_TELEFONO = /^[\d +().\/-]{6,40}$/;
const MIN_CIFRE_TELEFONO = 6;
// i dati di chi risponde, tutti obbligatori: [campo, massimo, se manca, se e' troppo lungo]
const CAMPI_CONTATTI = [
    ['nome', 80, 'Scrivi il tuo nome.', 'Il nome è troppo lungo'],
    ['cognome', 80, 'Scrivi il tuo cognome.', 'Il cognome è troppo lungo'],
    ['email', 254, 'Scrivi la tua email.', 'L\'email è troppo lunga'],
    ['telefono', 40, 'Scrivi il tuo numero di telefono.', 'Il numero di telefono è troppo lungo'],
    ['azienda', 120, 'Scrivi il nome della tua azienda.', 'Il nome dell\'azienda è troppo lungo'],
    ['ruolo', 100, 'Scrivi il tuo ruolo in azienda.', 'Il ruolo è troppo lungo']
];
// prima del collegamento, per chi era in onda: chi e' entrato da mezz'ora prima dell'inizio
const PRIMA_DELL_INIZIO_MS = 30 * MINUTO;

// lib/diretta-invio.js si carica quando serve (lui carica questo file nel giro del cron)
function invio() { return require('./diretta-invio'); }
function millis(v) {
    if (v == null) return NaN;
    if (typeof v === 'number') return v;
    if (typeof v.toMillis === 'function') return v.toMillis();
    return NaN;
}
const eProva = s => String(s || '').indexOf('prova~') === 0;

/* ---------- la chiave delle firme ---------- */
let chiaveInMemoria = null;
async function segreto(ctx) {
    const ora = Date.now();
    if (chiaveInMemoria && ora - chiaveInMemoria.letta < 10 * MINUTO) return chiaveInMemoria.chiave;
    const ref = ctx.db.collection('stato').doc('segretoSondaggio');
    const chiave = await ctx.db.runTransaction(async tx => {
        const s = await tx.get(ref);
        const c = s.exists ? String(s.data().chiave || '') : '';
        if (/^[0-9a-f]{64}$/.test(c)) return c;
        const nuova = crypto.randomBytes(32).toString('hex');
        tx.set(ref, { chiave: nuova, creata: ctx.adesso() });
        return nuova;
    });
    chiaveInMemoria = { chiave: chiave, letta: ora };
    return chiave;
}
function firma(chiave, idEvento, soggetto) {
    return crypto.createHmac('sha256', Buffer.from(chiave, 'hex')).update('sondaggio|v1|' + idEvento + '|' + soggetto, 'utf8')
        .digest('base64url').slice(0, 32);
}
function gettone(chiave, idEvento, soggetto) {
    return soggetto + '.' + firma(chiave, idEvento, soggetto);
}
function linkSondaggio(chiave, idEvento, soggetto, b2b) {
    return C.baseSito() + '/diretta/sondaggio/?e=' + encodeURIComponent(C.eventoNelLink(idEvento))
        + '&t=' + encodeURIComponent(gettone(chiave, idEvento, soggetto)) + (b2b ? '&b2b=1#b2b' : '');
}
const ERRORE_LINK = 'Il collegamento non è valido: aprilo di nuovo dall\'email, senza modificarlo.';
async function soggettoDi(ctx, idEvento, t) {
    const m = RE_GETTONE.exec(String(t || '').trim());
    if (!m) throw C.errore(400, ERRORE_LINK, 'collegamento');
    const atteso = Buffer.from(firma(await segreto(ctx), idEvento, m[1]));
    const dato = Buffer.from(m[2]);
    if (atteso.length !== dato.length || !crypto.timingSafeEqual(atteso, dato)) throw C.errore(403, ERRORE_LINK, 'collegamento');
    return m[1];
}

/* ---------- la configurazione ---------- */
function configDi(d) {
    const x = d || {};
    const m = Number(x.minuti);
    return {
        attivo: x.attivo === true,
        minuti: Number.isInteger(m) && m >= 0 && m <= MAX_MINUTI ? m : MINUTI_PREDEFINITI,
        // la frase «nei prossimi giorni metteremo a disposizione la differita»: si', se il gestore non l'ha tolta
        differita: x.differita !== false,
        destinatari: Array.isArray(x.destinatari) ? x.destinatari.filter(e => E.emailValida(e)).slice(0, MAX_DESTINATARI) : []
    };
}
// gli indirizzi scritti nella gestione (separati da virgole, spazi o a capo) -> [email], o 400
function leggiDestinatari(v) {
    const pezzi = (Array.isArray(v) ? v : String(v == null ? '' : v).split(/[\s,;]+/))
        .map(x => String(x == null ? '' : x).trim()).filter(Boolean);
    const out = [];
    for (const p of pezzi) {
        const e = E.normalizzaEmail(p);
        if (!E.emailValida(e)) throw C.errore(400, 'Questo indirizzo non è valido: «' + p.slice(0, 80) + '».', 'destinatari');
        if (out.indexOf(e) < 0) out.push(e);
    }
    if (out.length > MAX_DESTINATARI) throw C.errore(400, 'Al massimo ' + MAX_DESTINATARI + ' indirizzi.', 'destinatari');
    return out;
}
// [da, a): da quando a quando l'email puo' partire. null se l'evento non ha l'orario di fine
/* Quando parte: N minuti dopo la FINE VERA della diretta.
   - La regia ha premuto «Termina» (dopo l'inizio): da li'. Se la diretta
     sfora, l'email aspetta; se finisce prima, parte prima.
   - Ancora in onda o in pausa: si aspetta «Termina», ma al massimo fino a
     ATTESA_MAX_MS dopo l'orario di fine (la regia puo' dimenticarsene).
   - Altrimenti (mai andata in onda, riportata alla fase iniziale):
     l'orario di fine dell'evento.
   Un «Termina» di prima dell'inizio (una prova la mattina) non conta.
   -> { da, a, fine (la fine usata), attesa (si aspetta «Termina») } o null */
const ATTESA_MAX_MS = 2 * 60 * MINUTO;
function finestra(ev, cfg) {
    const fine = millis(ev && ev.fine);
    if (!Number.isFinite(fine)) return null;
    const inizio = millis(ev.inizio);
    const cambio = millis(ev.statoAggiornato);
    let base = fine, attesa = false;
    if (ev.stato === 'terminato' && Number.isFinite(cambio) && !(cambio < inizio)) base = cambio;
    else if (ev.stato === 'in_onda' || ev.stato === 'pausa') { base = fine + ATTESA_MAX_MS; attesa = true; }
    const da = base + cfg.minuti * MINUTO;
    return { da: da, a: da + FINESTRA_INVIO_MS, fine: base, attesa: attesa };
}

/* ---------- chi c'era ----------
   Collegato alla diretta: una presenza con dei minuti in onda, o con un
   segnale da mezz'ora prima dell'inizio in poi (se la regia non avesse
   messo «In onda», i minuti resterebbero a zero). -> Set di uid */
async function presenti(ctx, idEvento, ev) {
    const inizio = millis(ev && ev.inizio);
    const snap = await ctx.db.collection('presenze').where('idEvento', '==', idEvento).select('uid', 'secondi', 'ultimo').get();
    const out = new Set();
    snap.docs.forEach(d => {
        const p = d.data();
        const ultimo = millis(p.ultimo);
        if (p.uid && (Number(p.secondi) > 0 || (Number.isFinite(inizio) && ultimo >= inizio - PRIMA_DELL_INIZIO_MS))) out.add(String(p.uid));
    });
    return out;
}

/* ============================================================
   LA GESTIONE
   ============================================================ */
async function profiliConCredenziali(ctx, idEvento) {
    const I = invio();
    const snap = await I.conStato(ctx, idEvento, I.STATI_PROMEMORIA[0]).select(
        'stato', 'authCreato', 'email', 'emailNorm', 'eventi',
        new ctx.FieldPath('invii', idEvento, 'stato'), new ctx.FieldPath('promemoria', idEvento)
    ).get();
    return snap.docs.map(d => d.data());
}
function medie(righe) {
    const out = {};
    VOTI.forEach(k => {
        const v = righe.map(r => r.voti && r.voti[k]).filter(x => Number.isInteger(x));
        out[k] = v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10 : null;
        out[k + 'Quanti'] = v.length;
    });
    return out;
}
function rispostaJSON(d) {
    return {
        nome: d.nome || '', cognome: d.cognome || '', email: d.email || '', azienda: d.azienda || '',
        telefono: d.telefono || '', ruolo: d.ruolo || '', emailIscrizione: d.emailIscrizione || '',
        partecipato: d.partecipato === true, voti: votiDi(d.voti), commento: d.commento || '', temi: d.temi || '',
        aggiornato: millis(d.aggiornato) || null, creato: millis(d.creato) || null,
        richieste: (Array.isArray(d.richieste) ? d.richieste : []).map(r => ({
            quando: millis(r.quando) || null, argomento: r.argomento || '', testo: r.testo || '', telefono: r.telefono || '',
            disponibilita: r.disponibilita || '', notifica: r.notifica || ''
        }))
    };
}
function votiDi(v) {
    const out = {};
    VOTI.forEach(k => { out[k] = v && Number.isInteger(v[k]) && v[k] >= 1 && v[k] <= 5 ? v[k] : null; });
    return out;
}
/* -> { config, invio: { stato, motivo, da, a, persone, inviate, ultimoGiro },
        risposte: { totale, conVoti, richieste, medie, elenco } } */
async function situazione(ctx, idEvento) {
    const id = D.controllaIdEvento(idEvento);
    const I = invio();
    const ev = await I.leggiEvento(ctx, id);
    const ora = ctx.adesso();
    const [cfgSnap, codaSnap, risSnap] = await Promise.all([
        ctx.db.collection(RACCOLTA).doc(id).get(),
        ctx.db.collection('code').doc(id).get(),
        ctx.db.collection(RISPOSTE).where('idEvento', '==', id).get()
    ]);
    const cfg = configDi(cfgSnap.exists ? cfgSnap.data() : {});
    const segno = ((codaSnap.exists && codaSnap.data().promemoria) || {})[TIPO] || {};
    const f = finestra(ev, cfg);
    let stato, motivo = '';
    if (!cfg.attivo) stato = 'spento';
    else if (segno.finito) stato = 'partito';
    else if (!f) { stato = 'non-partira'; motivo = 'l\'evento non ha l\'orario di fine'; }
    else if (ora < f.da) stato = 'programmata';
    else if (ora < f.a) stato = 'in-corso';
    else if (Number(segno.inviate) > 0) stato = 'partito';
    else { stato = 'non-partira'; motivo = 'la sua finestra è passata (due giorni dopo la fine)'; }
    const aperto = !!f && ora < f.a && !segno.finito;
    const persone = aperto ? (await profiliConCredenziali(ctx, id)).filter(d => I.vuolePromemoria(d, id, TIPO)).length : 0;
    const righe = risSnap.docs.map(d => d.data());
    const elenco = righe.map(rispostaJSON).sort((a, b) => (b.aggiornato || 0) - (a.aggiornato || 0));
    return {
        config: cfg,
        invio: {
            stato: stato, motivo: motivo, da: f ? f.da : null, a: f ? f.a : null, attesa: !!(f && f.attesa), persone: persone,
            inviate: Number(segno.inviate) || 0, ultimoGiro: Number(segno.quando) || null
        },
        risposte: {
            totale: elenco.length,
            conVoti: elenco.filter(r => VOTI.some(k => r.voti[k] != null)).length,
            richieste: elenco.reduce((n, r) => n + r.richieste.length, 0),
            medie: medie(elenco),
            elenco: elenco
        }
    };
}

async function salva(ctx, b, chi) {
    const id = D.controllaIdEvento(b && b.idEvento);
    await invio().leggiEvento(ctx, id);
    const o = b || {};
    if (typeof o.attivo !== 'boolean') throw C.errore(400, 'Valore non valido per «Invia l\'email dopo l\'evento».', 'attivo');
    const minuti = Number(o.minuti);
    if (!Number.isInteger(minuti) || minuti < 0 || minuti > MAX_MINUTI) {
        throw C.errore(400, 'I minuti dopo la fine vanno da 0 a ' + MAX_MINUTI + '.', 'minuti');
    }
    // assente (una pagina di gestione di prima): la differita si annuncia
    if (o.differita != null && typeof o.differita !== 'boolean') throw C.errore(400, 'Valore non valido per «Annuncia la differita».', 'differita');
    const differita = o.differita !== false;
    const destinatari = leggiDestinatari(o.destinatari);
    if (o.attivo && !destinatari.length) {
        throw C.errore(400, 'Scrivi almeno un indirizzo a cui mandare le richieste di B2B.', 'destinatari');
    }
    await ctx.db.collection(RACCOLTA).doc(id).set({
        attivo: o.attivo, minuti: minuti, differita: differita, destinatari: destinatari,
        aggiornato: ctx.Timestamp.fromMillis(ctx.adesso()), aggiornatoDa: String(chi || '').slice(0, 254)
    });
    console.log('[diretta-dopo] ' + JSON.stringify({ idEvento: id, azione: 'salvata', attivo: o.attivo, minuti: minuti, differita: differita, destinatari: destinatari.length }));
    return situazione(ctx, id);
}

/* La prova: l'email come la riceve un partecipante, con un nome di
   esempio, a chi la chiede; i pulsanti funzionano, con un soggetto di
   prova (le sue risposte restano in sondaggiProve, e la sua richiesta di
   B2B arriva solo a lui). */
async function prova(ctx, b, emailGestore) {
    const id = D.controllaIdEvento(b && b.idEvento);
    const a = E.normalizzaEmail(emailGestore);
    if (!E.emailValida(a)) throw C.errore(400, 'Indirizzo per la prova non valido', 'a');
    const ev = await invio().leggiEvento(ctx, id);
    // la differita come nel modulo (anche non ancora salvato), se no come e' salvata
    const cfgSnap = await ctx.db.collection(RACCOLTA).doc(id).get();
    const differita = typeof b.differita === 'boolean' ? b.differita : configDi(cfgSnap.exists ? cfgSnap.data() : {}).differita;
    const soggetto = 'prova~' + crypto.randomBytes(10).toString('hex');
    await ctx.db.collection(PROVE).doc(id + '_' + soggetto).set({ idEvento: id, email: a, creato: ctx.adesso() });
    const chiave = await segreto(ctx);
    const mail = M.dopoEvento({
        evento: ev, idEvento: id, nome: 'Mario', cognome: 'Rossi', partecipato: true, prova: true, differita: differita,
        linkSondaggio: linkSondaggio(chiave, id, soggetto, false), linkB2b: linkSondaggio(chiave, id, soggetto, true),
        assistenza: C.assistenza(), adesso: ctx.adesso()
    });
    await invio().inviaInterna(ctx, { a: [a], mail: mail, custom: 'diretta|' + id + '|prova', tipo: 'prova-dopo' });
    return { ok: true };
}

/* ============================================================
   IL GIRO DEL CRON (da giroCron di lib/diretta-invio.js)
   `statoCode`: code/{id}.promemoria per evento (gia' letti dal cron).
   ============================================================ */
async function giroDopo(ctx, statoCode, scadenza) {
    const I = invio();
    const out = [];
    const snap = await ctx.db.collection(RACCOLTA).where('attivo', '==', true).get();
    for (const doc of snap.docs) {
        if (Date.now() >= scadenza) break;
        const idEvento = doc.id;
        if (!RE_ID_EVENTO.test(idEvento)) continue;
        const cfg = configDi(doc.data());
        const fatti = (statoCode && statoCode[idEvento]) || {};
        if (fatti[TIPO] && fatti[TIPO].finito) continue;
        let ev;
        try { ev = await I.leggiEvento(ctx, idEvento); } catch (e) { continue; }
        const f = finestra(ev, cfg);
        const ora = ctx.adesso();
        if (!f || ora < f.da || ora >= f.a) continue;
        let r;
        try {
            const [chiave, chiCera] = await Promise.all([segreto(ctx), presenti(ctx, idEvento, ev)]);
            const extra = {
                frazione: FRAZIONE_TETTO,
                mail: base => M.dopoEvento(Object.assign({}, base, {
                    partecipato: chiCera.has(String(base.uid)),
                    differita: cfg.differita,
                    linkSondaggio: linkSondaggio(chiave, idEvento, base.uid, false),
                    linkB2b: linkSondaggio(chiave, idEvento, base.uid, true)
                })),
                // prima di ogni lotto: e' ancora accesa? (spenta dal gestore nel frattempo: ci si ferma)
                attivo: async () => { const s = await doc.ref.get(); return s.exists && s.data().attivo === true; }
            };
            r = await I.giroPromemoria(ctx, idEvento, ev, TIPO, scadenza, extra);
        } catch (e) {
            console.error('[diretta-dopo] giro non riuscito: ' + D.perLog(e));
            continue;
        }
        const riga = { idEvento: idEvento, inviate: r.inviate, respinte: r.respinte, errori: r.errori, incerti: r.incerti, finito: r.finito };
        if (r.fermato) riga.fermato = true;
        if (r.limiteGiorno) riga.limiteGiorno = true;
        if (r.occupato) riga.occupato = true;
        console.log('[diretta-dopo] giro: ' + JSON.stringify(riga));
        out.push(Object.assign({ dopo: true }, r));
    }
    // le notifiche di B2B non partite (tetto del giorno, guasto di Brevo): si riprovano
    if (Date.now() < scadenza) {
        try { await rifaiNotifiche(ctx, scadenza); } catch (e) { console.error('[diretta-dopo] notifiche da rifare: ' + D.perLog(e)); }
    }
    return out;
}

/* ============================================================
   LA PAGINA DEL SONDAGGIO (api/diretta-sondaggio.js)
   ============================================================ */
const ERRORE_CHIUSO = 'Il sondaggio di questo evento è chiuso. Per un incontro scrivi a ';
async function apri(ctx, b) {
    const idEvento = C.eventoDalLink(b && b.e);
    if (!RE_ID_EVENTO.test(idEvento)) throw C.errore(400, ERRORE_LINK, 'collegamento');
    const soggetto = await soggettoDi(ctx, idEvento, b && b.t);
    const evSnap = await ctx.db.collection('eventi').doc(idEvento).get();
    if (!evSnap.exists) throw C.errore(404, 'Questo evento non c\'è più.', 'evento');
    const ev = Object.assign({ id: idEvento }, evSnap.data());
    const fine = millis(ev.fine);
    if (Number.isFinite(fine) && ctx.adesso() >= fine + APERTO_MS) {
        throw C.errore(410, ERRORE_CHIUSO + C.assistenza().email + '.', 'chiuso');
    }
    if (eProva(soggetto)) {
        const p = await ctx.db.collection(PROVE).doc(idEvento + '_' + soggetto).get();
        if (!p.exists || !(ctx.adesso() - Number(p.data().creato) < PROVA_MS)) throw C.errore(410, 'Questa prova è scaduta: mandane un\'altra dalla gestione.', 'scaduto');
        return { idEvento: idEvento, soggetto: soggetto, prova: true, ev: ev, persona: { nome: 'Mario', cognome: 'Rossi', email: p.data().email, azienda: '' }, rif: p.ref };
    }
    const s = await ctx.db.collection('partecipanti').doc(soggetto).get();
    const d = s.exists ? s.data() : null;
    if (!d || !Array.isArray(d.eventi) || d.eventi.indexOf(idEvento) < 0 || d.stato === 'disattivato') {
        throw C.errore(403, 'Non risulti più iscritto a questo evento. Per un incontro scrivi a ' + C.assistenza().email + '.', 'non-iscritto');
    }
    return {
        idEvento: idEvento, soggetto: soggetto, prova: false, ev: ev,
        persona: { nome: d.nome || '', cognome: d.cognome || '', email: d.emailNorm || E.normalizzaEmail(d.email), azienda: d.azienda || '' },
        rif: ctx.db.collection(RISPOSTE).doc(idEvento + '_' + soggetto)
    };
}
/* I limiti anti-abuso. Per indirizzo IP larghi: dietro lo stesso IP
   (l'ufficio, la rete di un'azienda) possono rispondere in tanti nello
   stesso momento. Per persona (il collegamento firmato) piu' stretti:
   nessuno ha bisogno di mandare il modulo venti volte in un'ora. */
const TROPPE = 'Troppe richieste in poco tempo: aspetta qualche minuto e riprova.';
async function limiteIp(ctx, req, quale, opz) {
    const ok = await C.consumaGettone(ctx, 'limitiSondaggio', quale + '_' + C.improntaIp(C.ipDi(req)), opz);
    if (!ok) throw C.errore(429, TROPPE, 'attendi');
}
async function limitePersona(ctx, a) {
    const ok = await C.consumaGettone(ctx, 'limitiSondaggio', 'persona_' + C.impronta(a.idEvento + '|' + a.soggetto), { maxFinestra: 20, finestraMs: 60 * MINUTO });
    if (!ok) throw C.errore(429, TROPPE, 'attendi');
}
/* I dati da proporre nel modulo: quelli scritti l'ultima volta, se no
   quelli dell'iscrizione (telefono e ruolo restano da scrivere). Solo i
   dati della persona stessa: il collegamento e' suo e firmato. */
function contattiPerPagina(a, r) {
    const c = (a.prova ? (r && r.contatti) : r) || {};
    const p = a.persona || {};
    const valore = (k, max) => String(c[k] || p[k] || '').slice(0, max);
    const out = {};
    CAMPI_CONTATTI.forEach(([k, max]) => { out[k] = valore(k, max); });
    return out;
}
function perPagina(a, dati) {
    const d = dati || {};
    const r = a.prova ? (d.risposta || null) : (d.idEvento ? d : null);
    const richieste = r && Array.isArray(r.richieste) ? r.richieste : [];
    return {
        evento: { titolo: String(a.ev.titolo || ''), giorno: Number.isFinite(millis(a.ev.inizio)) ? C.dataEstesa(millis(a.ev.inizio)) : '' },
        nome: String(a.persona.nome || '').slice(0, 80),
        contatti: contattiPerPagina(a, r),
        prova: a.prova,
        risposta: r && (r.creato || r.aggiornato) ? {
            voti: votiDi(r.voti), commento: r.commento || '', temi: r.temi || '', aggiornato: millis(r.aggiornato) || Number(r.aggiornato) || null
        } : null,
        richieste: richieste.map(x => ({ quando: millis(x.quando) || Number(x.quando) || null, argomento: x.argomento || '' })),
        maxRichieste: MAX_RICHIESTE
    };
}
async function leggi(ctx, req, b) {
    await limiteIp(ctx, req, 'leggi', { maxFinestra: 300, finestraMs: 10 * MINUTO });
    const a = await apri(ctx, b);
    const s = await a.rif.get();
    return perPagina(a, s.exists ? s.data() : null);
}

// testo di piu' righe: niente caratteri di controllo (gli a capo restano), al massimo `max`
function testoLungo(v, max, campo, nome) {
    const t = String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029]/g, ' ')
        .split('\n').map(r => r.replace(/\s{2,}/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    if (t.length > max) throw C.errore(400, nome + ' è troppo lungo (al massimo ' + max + ' caratteri).', campo);
    return t;
}
/* I dati di chi risponde (CAMPI_CONTATTI): tutti obbligatori, su una
   riga. Senza `contatti` la pagina e' quella di prima (aperta prima
   dell'aggiornamento): si chiede di ricaricarla. */
const ERRORE_PAGINA_VECCHIA = 'Il modulo è stato aggiornato: ricarica la pagina e invia di nuovo.';
function leggiContatti(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) throw C.errore(400, ERRORE_PAGINA_VECCHIA, 'contatti');
    const out = {};
    // nell'ordine della pagina: il primo campo che non va
    CAMPI_CONTATTI.forEach(([k, max, manca, lungo]) => {
        let t = String(x[k] == null ? '' : x[k]).replace(/[\u0000-\u001f\u007f\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
        if (!t) throw C.errore(400, manca, k);
        if (t.length > max) throw C.errore(400, lungo + ' (al massimo ' + max + ' caratteri).', k);
        if (k === 'email') {
            t = E.normalizzaEmail(t);
            if (!E.emailValida(t)) throw C.errore(400, 'L\'email non sembra valida: controllala.', 'email');
        }
        if (k === 'telefono' && (!RE_TELEFONO.test(t) || t.replace(/\D/g, '').length < MIN_CIFRE_TELEFONO)) {
            throw C.errore(400, 'Il numero di telefono non sembra valido: solo cifre, spazi e +.', 'telefono');
        }
        out[k] = t;
    });
    return out;
}
function leggiRisposte(b) {
    const o = b || {};
    const voti = {};
    VOTI.forEach(k => {
        const v = o.voti && o.voti[k];
        if (v == null || v === '') { voti[k] = null; return; }
        const n = Number(v);
        if (!Number.isInteger(n) || n < 1 || n > 5) throw C.errore(400, 'Voto non valido.', 'voti');
        voti[k] = n;
    });
    const commento = testoLungo(o.commento, MAX_COMMENTO, 'commento', 'Il commento');
    const temi = testoLungo(o.temi, MAX_TEMI, 'temi', 'Il testo dei temi');
    let b2b = null;
    const x = o.b2b || {};
    if (x.vuole === true) {
        const argomento = ARGOMENTI.indexOf(x.argomento) >= 0 ? x.argomento : 'webinar';
        const testo = testoLungo(x.richiesta, MAX_RICHIESTA, 'richiesta', 'La richiesta');
        if (testo.length < MIN_RICHIESTA) throw C.errore(400, 'Scrivi in qualche parola che cosa vorresti approfondire nell\'incontro.', 'richiesta');
        const disponibilita = C.testo(x.disponibilita, MAX_DISPONIBILITA + 1);
        if (disponibilita.length > MAX_DISPONIBILITA) throw C.errore(400, 'Il testo su quando contattarti è troppo lungo (al massimo ' + MAX_DISPONIBILITA + ' caratteri).', 'disponibilita');
        // il telefono e' quello dei dati di chi risponde (qui sotto)
        b2b = { argomento: argomento, testo: testo, telefono: '', disponibilita: disponibilita };
    }
    const qualcosa = VOTI.some(k => voti[k] != null) || commento || temi || b2b;
    if (!qualcosa) throw C.errore(400, 'Rispondi almeno a una domanda, o chiedi un incontro B2B.', 'vuoto');
    const contatti = leggiContatti(o.contatti);
    if (b2b) b2b.telefono = contatti.telefono;
    return { voti: voti, commento: commento, temi: temi, b2b: b2b, contatti: contatti };
}

function destinatariDi(cfgSnap) {
    const cfg = configDi(cfgSnap && cfgSnap.exists ? cfgSnap.data() : {});
    return cfg.destinatari.length ? cfg.destinatari : [C.assistenza().email];
}
// persona: i dati scritti nel modulo { nome, cognome, email, telefono, azienda, ruolo, emailIscrizione }
function mailRichiesta(ev, persona, r, risposta, partecipato, prova) {
    return M.richiestaB2b({
        evento: ev, nome: persona.nome, cognome: persona.cognome, email: persona.email, azienda: persona.azienda,
        ruolo: persona.ruolo, emailIscrizione: persona.emailIscrizione,
        telefono: r.telefono || persona.telefono, argomento: r.argomento, disponibilita: r.disponibilita, richiesta: r.testo,
        voti: risposta.voti, commento: risposta.commento, temi: risposta.temi, partecipato: partecipato, prova: prova, adesso: Date.now()
    });
}

async function invia(ctx, req, b) {
    await limiteIp(ctx, req, 'invia', { maxFinestra: 100, finestraMs: 60 * MINUTO });
    const a = await apri(ctx, b);
    await limitePersona(ctx, a);
    const dati = leggiRisposte(b);
    const ora = ctx.adesso();
    const I = invio();

    if (a.prova) {
        // la prova: le risposte restano nel suo documento, la richiesta di B2B arriva solo a chi l'ha chiesta
        const s = await a.rif.get();
        const prima = (s.data() || {}).risposta || {};
        const richieste = Array.isArray(prima.richieste) ? prima.richieste.slice() : [];
        if (dati.b2b && richieste.length >= MAX_RICHIESTE) throw C.errore(429, 'Hai già mandato ' + MAX_RICHIESTE + ' richieste di incontro: ti contatteremo presto.', 'troppe');
        if (dati.b2b) richieste.push({ quando: ora, argomento: dati.b2b.argomento });
        const soloB2b = !!dati.b2b && !VOTI.some(k => dati.voti[k] != null) && !dati.commento && !dati.temi && !!prima.creato;
        const risposta = {
            voti: soloB2b ? votiDi(prima.voti) : dati.voti, commento: soloB2b ? (prima.commento || '') : dati.commento,
            temi: soloB2b ? (prima.temi || '') : dati.temi, contatti: dati.contatti,
            aggiornato: ora, creato: prima.creato || ora, richieste: richieste
        };
        await a.rif.set({ risposta: risposta }, { merge: true });
        if (dati.b2b) {
            // solo a chi ha chiesto la prova, qualunque email sia scritta nel modulo
            await I.inviaInterna(ctx, {
                a: [a.persona.email],
                mail: mailRichiesta(a.ev, Object.assign({}, dati.contatti, { emailIscrizione: a.persona.email }), dati.b2b, risposta, true, true),
                custom: 'diretta|' + a.idEvento + '|prova', tipo: 'prova-b2b'
            });
        }
        return Object.assign(perPagina(a, { risposta: risposta }), { b2b: !!dati.b2b });
    }

    const partecipato = (await presenti(ctx, a.idEvento, a.ev)).has(a.soggetto);
    let indice = -1;
    const dopo = await D.transazione(ctx, async tx => {
        const s = await tx.get(a.rif);
        const prima = s.exists ? s.data() : {};
        const richieste = Array.isArray(prima.richieste) ? prima.richieste.slice() : [];
        if (dati.b2b && richieste.length >= MAX_RICHIESTE) {
            throw C.errore(429, 'Hai già mandato ' + MAX_RICHIESTE + ' richieste di incontro: ti contatteremo presto.', 'troppe');
        }
        indice = -1;
        if (dati.b2b) {
            // 'invio' mentre parte qui sotto: il cron la riprende solo se resta cosi' piu' di 10 minuti (processo caduto)
            richieste.push(Object.assign({ quando: ctx.Timestamp.fromMillis(ora), notifica: 'invio', tentativi: 0 }, dati.b2b));
            indice = richieste.length - 1;
        }
        // solo una richiesta di B2B, senza sondaggio: le risposte date prima restano come sono
        const soloB2b = !!dati.b2b && !VOTI.some(k => dati.voti[k] != null) && !dati.commento && !dati.temi && !!prima.creato;
        const c = dati.contatti;
        const nuovo = {
            idEvento: a.idEvento, uid: a.soggetto, nome: c.nome, cognome: c.cognome, email: c.email, telefono: c.telefono,
            azienda: c.azienda, ruolo: c.ruolo, emailIscrizione: a.persona.email, partecipato: partecipato,
            voti: soloB2b ? votiDi(prima.voti) : dati.voti, commento: soloB2b ? (prima.commento || '') : dati.commento,
            temi: soloB2b ? (prima.temi || '') : dati.temi,
            creato: prima.creato || ctx.Timestamp.fromMillis(ora), aggiornato: ctx.Timestamp.fromMillis(ora),
            invii: (Number(prima.invii) || 0) + 1, richieste: richieste,
            daNotificare: richieste.some(r => inSospeso(r))
        };
        tx.set(a.rif, nuovo);
        return nuovo;
    });

    let b2bInviata = false;
    if (dati.b2b) {
        const cfgSnap = await ctx.db.collection(RACCOLTA).doc(a.idEvento).get();
        try {
            await I.inviaInterna(ctx, {
                a: destinatariDi(cfgSnap), mail: mailRichiesta(a.ev, dopo, dati.b2b, dopo, partecipato, false),
                rispondiA: dopo.email, custom: 'diretta|' + a.idEvento + '|' + a.soggetto, tipo: 'richiesta-b2b'
            });
            b2bInviata = true;
            await segnaNotifica(ctx, a.rif, indice, 'inviata');
        } catch (e) {
            // la richiesta e' salvata: la notifica la riprova il cron
            console.error('[diretta-dopo] notifica di B2B non partita (la riprova il cron): ' + D.perLog(e));
            // il tetto del giorno pieno non e' un tentativo: si riprova finche' c'e' posto (domani)
            await segnaNotifica(ctx, a.rif, indice, 'da-rifare', !(e && e.codice === 'limite')).catch(() => { /* resta da rifare */ });
        }
    }
    console.log('[diretta-dopo] ' + JSON.stringify({ idEvento: a.idEvento, azione: 'risposta', b2b: !!dati.b2b, notificata: b2bInviata }));
    return Object.assign(perPagina(a, dopo), { b2b: !!dati.b2b });
}
// una notifica non ancora partita (e non abbandonata dopo MAX_TENTATIVI)
function inSospeso(r) {
    return !!r && (r.notifica === 'da-rifare' || r.notifica === 'invio') && (Number(r.tentativi) || 0) < MAX_TENTATIVI;
}
// da riprovare adesso: 'da-rifare', o 'invio' da piu' di 10 minuti (chi la mandava si e' fermato a meta')
function daRifare(r, ora) {
    return inSospeso(r) && (r.notifica === 'da-rifare' || ora - millis(r.quando) > 10 * MINUTO);
}
async function segnaNotifica(ctx, rif, indice, stato, tentativo) {
    if (indice < 0) return;
    await D.transazione(ctx, async tx => {
        const s = await tx.get(rif);
        if (!s.exists) return;
        const richieste = (s.data().richieste || []).slice();
        if (!richieste[indice]) return;
        richieste[indice] = Object.assign({}, richieste[indice], {
            notifica: stato, tentativi: (Number(richieste[indice].tentativi) || 0) + (tentativo ? 1 : 0)
        });
        if (stato === 'inviata') richieste[indice].notificata = ctx.Timestamp.fromMillis(ctx.adesso());
        tx.update(rif, { richieste: richieste, daNotificare: richieste.some(r => inSospeso(r)) });
    });
}
async function rifaiNotifiche(ctx, scadenza) {
    const snap = await ctx.db.collection(RISPOSTE).where('daNotificare', '==', true).limit(20).get();
    for (const doc of snap.docs) {
        if (Date.now() >= scadenza) break;
        const d = doc.data();
        const evSnap = await ctx.db.collection('eventi').doc(d.idEvento).get();
        if (!evSnap.exists) continue;
        const ev = Object.assign({ id: d.idEvento }, evSnap.data());
        const cfgSnap = await ctx.db.collection(RACCOLTA).doc(d.idEvento).get();
        const richieste = Array.isArray(d.richieste) ? d.richieste : [];
        for (let i = 0; i < richieste.length; i++) {
            const r = richieste[i];
            if (!daRifare(r, ctx.adesso())) continue;
            try {
                await invio().inviaInterna(ctx, {
                    a: destinatariDi(cfgSnap),
                    mail: mailRichiesta(ev, d, r, d, d.partecipato, false),
                    rispondiA: d.email, custom: 'diretta|' + d.idEvento + '|' + d.uid, tipo: 'richiesta-b2b'
                });
                await segnaNotifica(ctx, doc.ref, i, 'inviata');
                console.log('[diretta-dopo] notifica di B2B rifatta');
            } catch (e) {
                await segnaNotifica(ctx, doc.ref, i, 'da-rifare', !(e && e.codice === 'limite')).catch(() => { /* al giro dopo */ });
                console.error('[diretta-dopo] notifica di B2B ancora non partita: ' + D.perLog(e));
            }
        }
    }
}

module.exports = {
    situazione, salva, prova, giroDopo, leggi, invia,
    // per le prove
    configDi, leggiDestinatari, finestra, presenti, leggiRisposte, leggiContatti, linkSondaggio, segreto, soggettoDi,
    RACCOLTA, RISPOSTE, PROVE, TIPO, MAX_RICHIESTE, MINUTI_PREDEFINITI
};
