/* ============================================================
   Invio di una comunicazione (email) dall'Area riservata Revilaw
   ------------------------------------------------------------
   A differenza di invia-email.js (reimpostazione password), qui l'utente
   compone liberamente oggetto/testo/destinatari. Per NON diventare un
   relay aperto di spam, l'invio e' consentito SOLO a un utente abilitato
   e autenticato: il client passa il proprio ID token Firebase, che qui
   viene verificato con l'Admin SDK. Rate limit per utente.

   COME ARRIVA A PIU' DESTINATARI. Lo sceglie chi scrive, nel compositore:
   - separatamente (il comportamento di sempre): nessuno vede gli altri. Se
     il testo usa le variabili personali parte una mail a testa, altrimenti
     un invio solo con gli indirizzi in copia nascosta;
   - un'unica mail a tutti (destinatariVisibili: true): gli indirizzi stanno
     nel campo "A", cosi' ognuno vede chi l'ha ricevuta e puo' rispondere a
     tutti. Chi scrive e' in copia (Cc). Qui le variabili personali non hanno
     senso (il testo e' uno solo) e la richiesta viene respinta.

   Nessuna credenziale nel codice: tutto dalle variabili d'ambiente Vercel
   (le stesse gia' configurate per invia-email.js).
   ============================================================ */

const admin = require('firebase-admin');
const { utenteEffettivo } = require('../lib/utente-effettivo');
const REVISORE = require('../lib/revisore');
const nodemailer = require('nodemailer');
// Impaginazione e firma delle mail: un posto solo, cosi' quello che parte da qui
// e quello che parte dagli invii programmati e' identico (lib/mail-layout.js)
const { avvolgi, senzaTrattiniLunghi } = require('../lib/mail-layout');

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

function trasporto() {
    return nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT) || 465,
        secure: (Number(process.env.SMTP_PORT) || 465) === 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
}

// Rate limit per mittente: pausa minima + tetto orario (contro invii accidentali
// a raffica e abusi). Transazione: robusto anche a richieste concorrenti.
const RL_PAUSA_MS = 20 * 1000;        // almeno 20s tra un invio e il successivo
const RL_MAX_ORA = 30;                // massimo 30 invii/ora per utente
const RL_ORA_MS = 60 * 60 * 1000;
async function consumaGettone(email) {
    const ref = admin.firestore().collection('comunicazioni_throttle').doc(email);
    return admin.firestore().runTransaction(async (tx) => {
        const snap = await tx.get(ref);
        const ora = Date.now();
        const d = snap.exists ? snap.data() : { inizioFinestra: 0, conteggio: 0, ultimo: 0 };
        const stessaFinestra = (ora - (d.inizioFinestra || 0)) < RL_ORA_MS;
        const conteggio = stessaFinestra ? (d.conteggio || 0) : 0;
        if ((ora - (d.ultimo || 0)) < RL_PAUSA_MS || conteggio >= RL_MAX_ORA) return false;
        tx.set(ref, { ultimo: ora, inizioFinestra: stessaFinestra ? d.inizioFinestra : ora, conteggio: conteggio + 1 }, { merge: true });
        return true;
    });
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const MAX_DEST = 100;
// un riepilogo di richiesta va a chi l'ha scritta, a chi la riceve e a chi e' in copia
const MAX_DEST_REVISORE = 12;

function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

// Variabili di personalizzazione: {nome} {cognome} {nome_completo} {email} {incarichi}
const RE_VARIABILI = /\{(nome_completo|nome|cognome|email|incarichi)\}/;
function haVariabili(s) { return RE_VARIABILI.test(String(s || '')); }
function applicaVariabili(s, d) {
    d = d || {};
    const nc = (d.nome && d.cognome) ? (d.nome + ' ' + d.cognome) : (d.nome || d.cognome || '');
    // funzioni di sostituzione: valore inserito LETTERALE (un "$" nel testo non e' un riferimento speciale)
    return String(s == null ? '' : s)
        .replace(/\{nome_completo\}/g, () => nc).replace(/\{nome\}/g, () => d.nome || '').replace(/\{cognome\}/g, () => d.cognome || '')
        .replace(/\{email\}/g, () => d.email || '').replace(/\{incarichi\}/g, () => d.incarichi || '');
}
// come sopra, ma per contenuto HTML: i valori sostituiti vengono escaped
function applicaVariabiliHtml(s, d) {
    d = d || {};
    // {incarichi} e' una TABELLA HTML gia' pronta (incarichiHtml): va inserita RAW, non escaped
    return applicaVariabili(s, { nome: esc(d.nome || ''), cognome: esc(d.cognome || ''), email: esc(d.email || ''), incarichi: (d.incarichiHtml != null ? d.incarichiHtml : esc(d.incarichi || '')) });
}
// converte l'HTML del messaggio in testo semplice (per la parte text/plain della mail)
function htmlToText(h) {
    return String(h || '')
        .replace(/<\s*br\s*\/?>/gi, '\n')
        .replace(/<\/(td|th)>/gi, '\t')
        .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '\n')
        .replace(/<li[^>]*>/gi, '- ')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
        .replace(/\n{3,}/g, '\n\n').trim();
}


module.exports = async (req, res) => {
    const origin = process.env.ALLOWED_ORIGIN || '*';
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'POST') { res.status(405).json({ ok: false, msg: 'Metodo non consentito' }); return; }

    try {
        initAdmin();
        const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});

        // 1) autenticazione: verifica l'ID token Firebase del mittente
        const idToken = String(body.idToken || '');
        if (!idToken) { res.status(401).json({ ok: false, msg: 'Autenticazione mancante' }); return; }
        let decoded;
        try { decoded = await admin.auth().verifyIdToken(idToken); }
        catch (e) { res.status(401).json({ ok: false, msg: 'Sessione non valida: rientra e riprova.' }); return; }
        const mittente = String(decoded.email || '').toLowerCase();
        if (!EMAIL_RE.test(mittente)) { res.status(401).json({ ok: false, msg: 'Utente non valido' }); return; }

        // 2) autorizzazione: dev'essere un utente abilitato e attivo. Un collaboratore
        //    vale quanto il suo utente di riferimento e scrive a nome suo: le risposte
        //    tornano al riferimento (lib/utente-effettivo.js)
        const ue = await utenteEffettivo(admin.firestore(), mittente);
        if (!ue.ok) { res.status(403).json({ ok: false, msg: ue.msg || 'Utenza non abilitata all\'invio.' }); return; }
        const rispondiA = ue.email;

        // 3) validazione contenuto
        const oggetto = String(body.oggetto || '').trim();
        const testo = String(body.testo || '').trim();
        if (!oggetto) { res.status(400).json({ ok: false, msg: 'Oggetto mancante.' }); return; }
        if (!testo) { res.status(400).json({ ok: false, msg: 'Testo del messaggio mancante.' }); return; }
        // destinatari: array di stringhe (email) o oggetti {email, nome, cognome, incarichi}
        const grezzi = Array.isArray(body.destinatari) ? body.destinatari : [];
        const perEmail = {};
        grezzi.forEach(d => {
            const o = (d && typeof d === 'object') ? d : { email: d };
            const email = String(o.email || '').trim().toLowerCase();
            if (!EMAIL_RE.test(email) || perEmail[email]) return;
            perEmail[email] = { email: email, nome: String(o.nome || ''), cognome: String(o.cognome || ''), incarichi: String(o.incarichi || ''), incarichiHtml: String(o.incarichiHtml || '') };
        });
        const destinatari = Object.keys(perEmail).map(k => perEmail[k]);
        if (!destinatari.length) { res.status(400).json({ ok: false, msg: 'Nessun destinatario valido.' }); return; }
        if (destinatari.length > MAX_DEST) { res.status(400).json({ ok: false, msg: 'Troppi destinatari (max ' + MAX_DEST + ' per invio).' }); return; }

        // 3-bis) il Revisore non scrive a chi vuole: dall'area gli partono solo i riepiloghi
        //        delle sue richieste di correzione, quindi gli indirizzi ammessi sono quelli
        //        delle persone di quelle richieste e degli equity partner a cui si indirizzano
        //        (lib/revisore.js). Prima, con un accesso da revisore, da qui si poteva
        //        spedire qualunque email a chiunque con il mittente dello studio.
        const daRevisore = REVISORE.eRevisore(ue);
        if (daRevisore) {
            const ammessi = await REVISORE.destinatariAmmessi(admin.firestore(), ue);
            const fuori = destinatari.filter(d => !ammessi.has(d.email));
            if (fuori.length || destinatari.length > MAX_DEST_REVISORE) {
                res.status(403).json({ ok: false, msg: 'Con il ruolo Revisore dall\'area riservata partono solo i riepiloghi delle richieste di correzione, alle persone che le riguardano.' });
                return;
            }
        }

        // 3-ter) un'unica mail a tutti, con i destinatari in chiaro. La scelta e' di chi
        //        scrive e vale solo se i destinatari sono piu' di uno. Non per il Revisore:
        //        i suoi riepiloghi partono sempre come prima. Con le variabili personali
        //        ({nome}, {incarichi}...) non si puo': il testo e' uno solo per tutti, e
        //        mandare a ciascuno il proprio vorrebbe dire ignorare la scelta in silenzio.
        //        Si risponde PRIMA del rate limit, cosi' chi corregge il testo non deve
        //        anche aspettare la pausa fra due invii.
        const visibili = !daRevisore && body.destinatariVisibili === true && destinatari.length > 1;
        if (visibili && (haVariabili(oggetto) || haVariabili(testo))) {
            res.status(400).json({ ok: false, msg: 'Con un\'unica mail a tutti i destinatari non si possono usare le variabili personali ({nome}, {cognome}, {nome_completo}, {email}, {incarichi}): toglile dal testo oppure scegli l\'invio separato a ogni destinatario.' });
            return;
        }

        // 4) rate limit
        const consentito = await consumaGettone(mittente);
        if (!consentito) { res.status(429).json({ ok: false, msg: 'Troppi invii ravvicinati: attendi qualche istante e riprova.' }); return; }

        // 5) invio: mittente autenticato SMTP dello studio, Reply-To = chi scrive.
        // Piu destinatari => in copia nascosta (BCC), per non esporre gli indirizzi;
        // oppure, se chi scrive lo ha scelto, tutti in chiaro nel campo "A" (visibili).
        const fromEmail = process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER;
        // il nome del mittente lo sceglie chi scrive, ma non un revisore: il suo e' quello della scheda utente
        const nomeScelto = daRevisore ? String((ue.dati && ue.dati.nome) || '') : body.mittenteNome;
        const fromName = String(nomeScelto || process.env.SMTP_FROM_NAME || 'Revilaw S.p.A.').replace(/[\r\n]/g, ' ').slice(0, 80);
        const from = '"' + fromName + '" <' + fromEmail + '>';
        const trans = trasporto();
        // il messaggio puo essere HTML (editor formattato) o testo semplice (vecchi client)
        const isHtml = String(body.formato || '') === 'html';
        const wrap = inner => avvolgi(inner);
        const corpoHtml = txt => isHtml ? wrap(txt) : wrap(esc(txt).replace(/\n/g, '<br>'));
        const corpoText = txt => isHtml ? htmlToText(txt) : txt;
        const sostBody = (s, d) => isHtml ? applicaVariabiliHtml(s, d) : applicaVariabili(s, d);
        // invio immediato: {periodo} dipende dalla frequenza (che qui non c'e) -> viene rimosso
        // niente trattini lunghi nelle mail: si normalizzano qui, cosi' vale anche
        // per il testo scritto a mano nell'editor (spesso incollato da Word)
        const oggBase = senzaTrattiniLunghi(oggetto.replace(/\{periodo\}/g, '').trim()) || '(senza oggetto)';
        const testoBase = senzaTrattiniLunghi(testo.replace(/\{periodo\}/g, ''));

        // se il testo/oggetto usa variabili: una mail PERSONALIZZATA per ogni destinatario;
        // altrimenti un unico invio (BCC se piu destinatari), piu efficiente.
        // (con "visibili" qui non si arriva: variabili + unica mail e' gia' stato respinto)
        if (haVariabili(oggBase) || haVariabili(testoBase)) {
            let inviati = 0; const falliti = [];
            for (const d of destinatari) {
                const ogg = applicaVariabili(oggBase, d).trim() || '(senza oggetto)';
                const txt = sostBody(testoBase, d);
                try {
                    await trans.sendMail({ from: from, replyTo: rispondiA, to: d.email, subject: ogg, text: corpoText(txt), html: corpoHtml(txt) });
                    inviati++;
                } catch (e) {
                    const motivo = String((e && e.message) || 'errore sconosciuto').slice(0, 200);
                    console.error('Invio personalizzato a', d.email, 'non riuscito:', motivo);
                    falliti.push({ email: d.email, motivo: motivo });
                }
            }
            if (!inviati) { res.status(502).json({ ok: false, msg: 'Nessuna mail inviata (errore del server di posta).', falliti: falliti.slice(0, 100) }); return; }
            res.status(200).json({ ok: true, inviati: inviati, falliti: falliti.slice(0, 100), modo: 'personale' });
            return;
        }

        const emails = destinatari.map(d => d.email);
        const setEmails = new Set(emails.map(e => e.toLowerCase()));
        const messaggio = { from: from, replyTo: rispondiA, subject: oggBase, text: corpoText(testoBase), html: corpoHtml(testoBase) };
        if (emails.length === 1) messaggio.to = emails[0];
        else if (visibili) {
            // UN'UNICA MAIL A TUTTI: gli indirizzi stanno nel campo "A", in chiaro, cosi'
            // ognuno vede chi altro l'ha ricevuta e con "Rispondi a tutti" scrive al
            // gruppo (la risposta torna anche a chi ha scritto, che e' il Reply-To).
            // Chi scrive resta in copia, come nell'invio in copia nascosta dove e' lui
            // il destinatario visibile: se e' gia' fra i destinatari non si ripete.
            messaggio.to = emails;
            if (!setEmails.has(rispondiA)) messaggio.cc = rispondiA;
        } else {
            // l'utente effettivo (per un collaboratore, il suo riferimento) e' gia' il
            // destinatario visibile: se compare anche tra gli indirizzi scelti (capita
            // quando ci si mette in copia, come nei riepiloghi delle richieste di
            // correzione) non va ripetuto in BCC, altrimenti riceve due volte la stessa
            // mail. L'indirizzo reale del collaboratore non deve comparire: e' a nome
            // del riferimento che si scrive.
            messaggio.to = rispondiA;
            messaggio.bcc = emails.filter(em => em.toLowerCase() !== rispondiA);
        }
        // cattura i destinatari rifiutati dal server di posta (es. superamento limiti Aruba, indirizzi non validi)
        let falliti = [];
        try {
            const info = await trans.sendMail(messaggio);
            const motivo = String((info && info.response) || 'rifiutato dal server di posta').slice(0, 200);
            falliti = ((info && info.rejected) || []).map(em => String(em).toLowerCase()).filter(em => setEmails.has(em)).map(em => ({ email: em, motivo: motivo }));
        } catch (e) {
            const motivo = String((e && e.message) || 'errore del server di posta').slice(0, 200);
            falliti = emails.map(em => ({ email: em, motivo: motivo }));
        }
        const inviatiN = emails.length - falliti.length;
        if (!inviatiN) { res.status(502).json({ ok: false, msg: 'Nessuna mail inviata (errore del server di posta).', falliti: falliti.slice(0, 100) }); return; }
        // "modo" dice in una parola com'e' partita (personale, singola, visibile, nascosta):
        // l'area riservata lo scrive nello storico, per i dettagli dell'invio
        res.status(200).json({ ok: true, inviati: inviatiN, falliti: falliti.slice(0, 100), modo: emails.length === 1 ? 'singola' : (visibili ? 'visibile' : 'nascosta') });
    } catch (e) {
        console.error('Invio comunicazione non riuscito:', e);
        res.status(500).json({ ok: false, msg: 'Invio non riuscito. Riprova.' });
    }
};
